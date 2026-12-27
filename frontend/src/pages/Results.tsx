import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  ChevronDown,
  ChevronRight,
  Download,
  FileSpreadsheet,
  FileText,
} from 'lucide-react';

import { ApiError } from '../api/client';
import {
  formatResultDate,
  formatShortName,
  getTestingResults,
  type TestResultSummary,
  type TestingResultSummary,
} from '../api/results';
import { EmptyState } from '../components/EmptyState';

type Outcome = 'passed' | 'waiting' | 'failed';
type StatusFilter = 'all' | Outcome;
type AdditionalFilter = 'all' | 'none' | Outcome;
type ResultRow = {
  result: TestingResultSummary;
  main: TestResultSummary | null;
  additional: TestResultSummary | null;
  additionalStatus: 'none' | Outcome;
  totalStatus: 'passed' | 'passedAdditional' | 'waiting' | 'failed';
};

const outcomeStyles: Record<Outcome, string> = {
  passed: 'bg-[#12271F] text-[#3FB950]',
  waiting: 'bg-[#3B321B] text-[#D29922]',
  failed: 'bg-[#3D2020] text-[#F85149]',
};

const outcomeLabels: Record<Outcome, string> = {
  passed: 'Прошёл',
  waiting: 'Ожидание',
  failed: 'Не прошёл',
};

const StatusBadge = ({ type, label }: { type: Outcome; label: string }) => (
  <span className={`inline-flex min-w-28 items-center gap-2 rounded-md px-2.5 py-1 text-xs font-medium ${outcomeStyles[type]}`}>
    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-current" />
    {label}
  </span>
);

const getResultRow = (result: TestingResultSummary): ResultRow => {
  const orderedTests = [...result.test_results].sort(
    (first, second) =>
      (first.order_index ?? Number.MAX_SAFE_INTEGER) -
      (second.order_index ?? Number.MAX_SAFE_INTEGER),
  );
  const mainTests = orderedTests.filter((test) => test.is_entry === true);
  const additionalTests = orderedTests.filter((test) => test.is_entry === false);
  const main = mainTests.at(-1) ?? orderedTests[0] ?? null;
  const additional = additionalTests.at(-1) ?? null;
  const additionalAssigned =
    additional !== null ||
    result.current_step?.is_entry === false ||
    result.last_attempted_step?.is_entry === false;

  let additionalStatus: ResultRow['additionalStatus'] = 'none';
  if (additionalAssigned) {
    additionalStatus =
      !additional || additional.status === 'in_progress' || additional.passed === null
        ? 'waiting'
        : additional.passed
          ? 'passed'
          : 'failed';
  }

  let totalStatus: ResultRow['totalStatus'] = 'waiting';
  if (result.status === 'completed' && additionalStatus !== 'waiting') {
    if (additional) {
      totalStatus = additional.passed ? 'passedAdditional' : 'failed';
    } else if (main?.passed === true) {
      totalStatus = 'passed';
    } else if (main?.passed === false) {
      totalStatus = 'failed';
    }
  }

  return { result, main, additional, additionalStatus, totalStatus };
};

const formatScore = (test: TestResultSummary | null) =>
  !test || test.total_score === null ? '—' : String(test.total_score);

const FilterSelect = ({
  value,
  onChange,
  placeholder,
  options,
  className = '',
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  options: { value: string; label: string }[];
  className?: string;
}) => (
  <div className="relative">
    <select
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className={`h-9 appearance-none rounded-lg border border-dark-border bg-input-bg pl-3 pr-7 text-sm text-text-main outline-none focus:border-accent ${className}`}
    >
      <option value="all">{placeholder}</option>
      {options.map((option) => (
        <option key={option.value} value={option.value}>{option.label}</option>
      ))}
    </select>
    <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />
  </div>
);

const statusOptions = [
  { value: 'passed', label: 'Прошёл' },
  { value: 'waiting', label: 'Ожидание' },
  { value: 'failed', label: 'Не прошёл' },
];

const additionalOptions = [
  { value: 'none', label: 'Не назначен' },
  { value: 'waiting', label: 'Назначен · ждёт' },
  { value: 'passed', label: 'Пройден' },
  { value: 'failed', label: 'Не пройден' },
];

const tableHeaders = [
  { label: 'Студент', className: '' },
  { label: 'Дата осн.', className: 'w-28' },
  { label: 'Баллы осн.', className: 'w-28' },
  { label: 'Доп. тест', className: 'w-44' },
  { label: 'Итог', className: 'w-36' },
  { label: '', className: 'w-8' },
];

export const Results = () => {
  const navigate = useNavigate();
  const [results, setResults] = useState<TestingResultSummary[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [additionalFilter, setAdditionalFilter] = useState<AdditionalFilter>('all');
  const [testingFilter, setTestingFilter] = useState('all');

  useEffect(() => {
    const controller = new AbortController();
    let isMounted = true;

    getTestingResults({
      student: search.trim(),
      signal: controller.signal,
    })
      .then((items) => {
        if (isMounted) {
          setResults(items);
          setError('');
        }
      })
      .catch((requestError: unknown) => {
        if (!isMounted || controller.signal.aborted) return;
        setError(
          requestError instanceof ApiError
            ? requestError.message
            : 'Не удалось загрузить результаты. Проверьте соединение и попробуйте ещё раз.',
        );
      })
      .finally(() => {
        if (isMounted && !controller.signal.aborted) setIsLoading(false);
      });

    return () => {
      isMounted = false;
      controller.abort();
    };
  }, [search, reloadKey]);

  const rows = useMemo(() => results.map(getResultRow), [results]);
  const selectedRows = useMemo(
    () =>
      testingFilter === 'all'
        ? rows
        : rows.filter((row) => row.result.testing_name === testingFilter),
    [rows, testingFilter],
  );
  const filteredRows = useMemo(
    () =>
      selectedRows.filter((row) => {
        const matchesStatus =
          statusFilter === 'all' ||
          (statusFilter === 'passed' &&
            (row.totalStatus === 'passed' || row.totalStatus === 'passedAdditional')) ||
          row.totalStatus === statusFilter;
        const matchesAdditional =
          additionalFilter === 'all' || row.additionalStatus === additionalFilter;
        return matchesStatus && matchesAdditional;
      }),
    [selectedRows, statusFilter, additionalFilter],
  );

  const testingOptions = useMemo(
    () =>
      [...new Set(results.map((result) => result.testing_name))]
        .sort((first, second) => first.localeCompare(second, 'ru'))
        .map((name) => ({ value: name, label: name })),
    [results],
  );
  const currentTesting = selectedRows[0]?.result.testing_name;
  const mainTestTitle = selectedRows.find((row) => row.main)?.main?.test_title;
  const additionalTestTitle = selectedRows.find((row) => row.additional)?.additional?.test_title;

  const stats = useMemo(() => {
    const mainPassed = selectedRows.filter((row) => row.main?.passed === true).length;
    const mainFailed = selectedRows.filter((row) => row.main?.passed === false).length;
    const additionalAssigned = selectedRows.filter((row) => row.additionalStatus !== 'none').length;
    const additionalPassed = selectedRows.filter((row) => row.additionalStatus === 'passed').length;
    const totalPassed = selectedRows.filter(
      (row) => row.totalStatus === 'passed' || row.totalStatus === 'passedAdditional',
    ).length;
    const percent = (count: number) =>
      selectedRows.length > 0 ? `${((count / selectedRows.length) * 100).toFixed(1)}%` : '—';

    return [
      { id: 'main-passed', title: 'Прошли основной', value: mainPassed, description: percent(mainPassed), color: 'text-text-main' },
      { id: 'main-failed', title: 'Не прошли', value: mainFailed, description: percent(mainFailed), color: 'text-[#F85149]' },
      { id: 'additional-assigned', title: 'Доп. назначен', value: additionalAssigned, description: 'всего участников', color: 'text-[#BC8CFF]' },
      { id: 'additional-passed', title: 'Доп. пройден', value: additionalPassed, description: percent(additionalPassed), color: 'text-[#3FB950]' },
      { id: 'total-passed', title: 'Итог прошли', value: totalPassed, description: 'осн. или доп.', color: 'text-text-main' },
    ];
  }, [selectedRows]);

  const resetFilters = () => {
    if (search) setIsLoading(true);
    setSearch('');
    setStatusFilter('all');
    setAdditionalFilter('all');
    setTestingFilter('all');
  };

  const exportCSV = () => {
    const headers = ['Студент', 'Дата основного теста', 'Баллы основного теста', 'Дополнительный тест', 'Итог'];
    const rowsToExport = filteredRows.map(({ result, main, additional, additionalStatus, totalStatus }) => {
      const additionalLabel =
        additionalStatus === 'none'
          ? '—'
          : additionalStatus === 'waiting'
            ? 'назначен · ждёт'
            : `${outcomeLabels[additionalStatus]} · ${formatScore(additional)}`;
      const totalLabel =
        totalStatus === 'passedAdditional'
          ? 'Прошёл (доп.)'
          : totalStatus === 'passed'
            ? 'Прошёл'
            : totalStatus === 'failed'
              ? 'Не прошёл'
              : 'Ожидание';

      return [
        formatShortName(result.user),
        formatResultDate(main?.started_at ?? result.started_at),
        `${formatScore(main)} / ${main?.passing_score ?? '—'}`,
        additionalLabel,
        totalLabel,
      ];
    });
    const content = [headers, ...rowsToExport]
      .map((row) => row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(';'))
      .join('\n');
    const url = URL.createObjectURL(new Blob(['\uFEFF' + content], { type: 'text/csv;charset=utf-8;' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'testcore-results.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const exportActions = [
    { icon: Download, label: 'CSV', onClick: exportCSV },
    { icon: FileSpreadsheet, label: 'XLSX', onClick: exportCSV },
    { icon: FileText, label: 'Отчёт', onClick: () => window.print() },
  ];

  const selectedStatus = (value: string) => {
    if (value === 'all' || value === 'passed' || value === 'waiting' || value === 'failed') {
      setStatusFilter(value);
    }
  };
  const selectedAdditional = (value: string) => {
    if (value === 'all' || value === 'none' || value === 'passed' || value === 'waiting' || value === 'failed') {
      setAdditionalFilter(value);
    }
  };

  return (
    <div className="flex h-full min-h-0 flex-col p-3 md:p-5 lg:p-6">
      <div className="mx-auto flex min-h-0 w-full max-w-400 flex-1 flex-col">
        <div className="mb-4 flex shrink-0 flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold text-text-main">
              Результаты{currentTesting ? ` · ${currentTesting}` : ''}
            </h1>
            <p className="mt-1 text-xs text-text-muted">
              {mainTestTitle ? `Основной: ${mainTestTitle}` : 'Результаты прохождения тестирований'}
              {additionalTestTitle ? ` · Доп.: ${additionalTestTitle}` : ''}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {exportActions.map((action) => (
              <button
                key={action.label}
                type="button"
                onClick={action.onClick}
                className="flex h-8 items-center gap-1.5 rounded-lg border border-dark-border bg-dark-panel px-2.5 text-xs text-text-main transition-colors hover:bg-dark-hover"
              >
                <action.icon className="h-3.5 w-3.5" />
                {action.label}
              </button>
            ))}
          </div>
        </div>

        <section className="mb-4 grid shrink-0 grid-cols-2 gap-3 lg:grid-cols-5">
          {stats.map((stat) => (
            <div key={stat.id} className="flex min-h-24 flex-col justify-between rounded-lg border border-dark-border bg-dark-panel p-3.5">
              <h2 className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">{stat.title}</h2>
              <p className={`text-2xl font-semibold ${stat.color}`}>{stat.value}</p>
              <p className="text-[11px] text-text-muted">{stat.description}</p>
            </div>
          ))}
        </section>

        <div className="mb-3 flex shrink-0 flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-56">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
              <input
                type="text"
                value={search}
                onChange={(event) => {
                  if (event.target.value !== search) setIsLoading(true);
                  setSearch(event.target.value);
                }}
                placeholder="Поиск студента..."
                className="h-9 w-full rounded-lg border border-dark-border bg-input-bg pl-9 pr-3 text-sm text-text-main outline-none placeholder:text-[#6E7681] focus:border-accent"
              />
            </div>
            <FilterSelect
              value={testingFilter}
              onChange={setTestingFilter}
              placeholder="Все тестирования"
              options={testingOptions}
              className="max-w-48"
            />
            <FilterSelect
              value={statusFilter}
              onChange={selectedStatus}
              placeholder="Статус"
              options={statusOptions}
              className="w-28"
            />
            <FilterSelect
              value={additionalFilter}
              onChange={selectedAdditional}
              placeholder="Доп. тест"
              options={additionalOptions}
              className="w-36"
            />
          </div>
          <span className="whitespace-nowrap text-xs text-text-muted">
            Показано {filteredRows.length} из {selectedRows.length}
          </span>
        </div>

        <div className="min-h-0 w-full flex-1 overflow-auto">
          {isLoading ? (
            <EmptyState icon="⏳" title="Загружаем результаты" description="Получаем данные с сервера." />
          ) : error ? (
            <EmptyState
              icon="⚠️"
              title="Не удалось загрузить результаты"
              description={error}
              actions={
                <button
                  type="button"
                  onClick={() => setReloadKey((key) => key + 1)}
                  className="rounded-lg border border-dark-border px-4 py-2 text-sm text-text-main hover:bg-dark-hover"
                >
                  Повторить
                </button>
              }
            />
          ) : rows.length === 0 ? (
            <EmptyState
              icon="👥"
              title="Пока нет результатов"
              description="Результаты появятся, когда участники начнут проходить тестирование."
            />
          ) : filteredRows.length === 0 ? (
            <EmptyState
              icon="🔎"
              title="Ничего не найдено"
              description="Измените фильтры или поисковый запрос."
              actions={
                <button type="button" onClick={resetFilters} className="rounded-lg border border-dark-border px-4 py-2 text-sm text-text-main hover:bg-dark-hover">
                  Сбросить фильтры
                </button>
              }
            />
          ) : (
            <table className="w-full min-w-[760px] border-collapse text-left">
              <thead className="sticky top-0 z-10 bg-dark-panel">
                <tr className="h-10 border-b border-dark-border text-[10px] font-semibold uppercase tracking-wider text-text-muted">
                  <th className="w-10 bg-dark-panel px-2"><span className="sr-only">Выбрать</span></th>
                  {tableHeaders.map((header) => (
                    <th key={header.label || 'details'} className={`bg-dark-panel px-2 ${header.className}`}>
                      {header.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-dark-hover">
                {filteredRows.map(({ result, main, additional, additionalStatus, totalStatus }) => {
                  const totalType: Outcome =
                    totalStatus === 'passed' || totalStatus === 'passedAdditional'
                      ? 'passed'
                      : totalStatus === 'failed'
                        ? 'failed'
                        : 'waiting';
                  const totalLabel =
                    totalStatus === 'passedAdditional'
                      ? 'Прошёл (доп.)'
                      : totalStatus === 'passed'
                        ? 'Прошёл'
                        : totalStatus === 'failed'
                          ? 'Не прошёл'
                          : 'Ожидание';

                  return (
                    <tr key={result.attempt_id} className="h-12 transition-colors hover:bg-dark-panel">
                      <td className="px-2">
                        <input type="checkbox" aria-label={`Выбрать ${formatShortName(result.user)}`} className="h-4 w-4 cursor-pointer accent-accent" />
                      </td>
                      <td className="px-2">
                        <button
                          type="button"
                          onClick={() => navigate(`/results/${result.attempt_id}`)}
                          className="text-left text-sm font-semibold text-text-main hover:text-accent"
                        >
                          {formatShortName(result.user)}
                        </button>
                      </td>
                      <td className="whitespace-nowrap px-2 text-xs text-text-main">
                        {formatResultDate(main?.started_at ?? result.started_at)}
                      </td>
                      <td className="px-2">
                        <span className={`text-sm font-medium ${main?.passed === false ? 'text-[#F85149]' : 'text-text-main'}`}>
                          {formatScore(main)} / {main?.passing_score ?? '—'}
                        </span>
                      </td>
                      <td className="px-2">
                        {additionalStatus === 'none' ? (
                          <span className="text-sm text-text-muted">—</span>
                        ) : additionalStatus === 'waiting' ? (
                          <StatusBadge type="waiting" label="назначен · ждёт" />
                        ) : (
                          <StatusBadge
                            type={additionalStatus}
                            label={`${outcomeLabels[additionalStatus]} · ${formatScore(additional)}`}
                          />
                        )}
                      </td>
                      <td className="px-2">
                        <StatusBadge type={totalType} label={totalLabel} />
                      </td>
                      <td className="px-2 text-center">
                        <button
                          type="button"
                          aria-label={`Подробнее: ${formatShortName(result.user)}`}
                          onClick={() => navigate(`/results/${result.attempt_id}`)}
                          className="text-text-muted transition-colors hover:text-accent"
                        >
                          <ChevronRight className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};
