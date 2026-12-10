
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import {
  Search,
  ChevronDown,
  ChevronRight,
  Download,
  FileSpreadsheet,
  FileText,
} from 'lucide-react';

import {
  resultStats,
  mockResultsData,
} from '../data/results';

import { EmptyState } from '../components/EmptyState';

type StatusFilter = 'all' | 'passed' | 'waiting' | 'failed';

type AdditionalFilter =
  | 'all'
  | 'none'
  | 'waiting'
  | 'passed'
  | 'failed';

const statusStyles = {
  passed: 'bg-[#12271F] text-[#3FB950]',
  waiting: 'bg-[#3B321B] text-[#D29922]',
  failed: 'bg-[#3D2020] text-[#F85149]',
};

const StatusBadge = ({
  type,
  label,
}: {
  type: 'passed' | 'waiting' | 'failed';
  label: string;
}) => {
  return (
    <div
      className={`flex min-w-40 items-center gap-2 rounded-md px-2.5 py-1 text-xs font-medium ${statusStyles[type]}`}
    >
      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-current" />
      {label}
    </div>
  );
};

export const Results = () => {
  const navigate = useNavigate();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] =
    useState<StatusFilter>('all');

  const [additionalFilter, setAdditionalFilter] =
    useState<AdditionalFilter>('all');

  const filteredResults = useMemo(() => {
    return mockResultsData.filter((result) => {
      const searchValue = search.toLowerCase().trim();

      const matchesSearch = result.student
        .toLowerCase()
        .includes(searchValue);

      const matchesStatus =
        statusFilter === 'all' ||
        (statusFilter === 'passed' &&
          (result.totalStatus === 'passed' ||
            result.totalStatus === 'passedAdditional')) ||
        (statusFilter === 'waiting' &&
          result.totalStatus === 'waiting') ||
        (statusFilter === 'failed' &&
          result.totalStatus === 'failed');

      const matchesAdditional =
        additionalFilter === 'all' ||
        result.additionalStatus === additionalFilter;

      return (
        matchesSearch &&
        matchesStatus &&
        matchesAdditional
      );
    });
  }, [search, statusFilter, additionalFilter]);

  const resetFilters = () => {
    setSearch('');
    setStatusFilter('all');
    setAdditionalFilter('all');
  };

  const exportCSV = () => {
    const headers = [
      'Студент',
      'Дата основного теста',
      'Баллы основного теста',
      'Проходной балл',
      'Дополнительный тест',
      'Баллы дополнительного теста',
      'Итог',
    ];

    const rows = filteredResults.map((result) => [
      result.student,
      result.date,
      result.mainScore,
      result.passingScore,
      result.additionalLabel,
      result.additionalScore ?? '—',
      result.totalLabel,
    ]);

    const csvContent = [
      headers,
      ...rows,
    ]
      .map((row) =>
        row
          .map((value) =>
            `"${String(value).replace(/"/g, '""')}"`,
          )
          .join(';'),
      )
      .join('\n');

    const blob = new Blob(
      ['\uFEFF' + csvContent],
      { type: 'text/csv;charset=utf-8;' },
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');

    link.href = url;
    link.download = 'testcore-results.csv';
    link.click();

    URL.revokeObjectURL(url);
  };

  const exportPDF = () => {
    window.print();
  };

  const activeFilters =
    Number(search.trim() !== '') +
    Number(statusFilter !== 'all') +
    Number(additionalFilter !== 'all');

  return (
    <div className="flex h-full min-h-0 flex-col p-3 md:p-5 lg:p-6">

      <div className="mx-auto flex min-h-0 w-full max-w-400 flex-1 flex-col">

        {/* Заголовок */}
        <div className="mb-4 flex shrink-0 flex-wrap items-center justify-between gap-3">

          <div>
            <h1 className="text-xl font-semibold text-text-main">
              Результаты · Набор аналитиков
            </h1>

            <p className="mt-1 text-xs text-text-muted">
              Основной: Основы алгоритмов · Доп.: SQL для аналитика
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">

            <button
              type="button"
              onClick={exportCSV}
              className="flex h-8 items-center gap-1.5 rounded-lg border border-dark-border bg-dark-panel px-2.5 text-xs text-text-main transition-colors hover:bg-dark-hover"
            >
              <Download className="h-3.5 w-3.5" />
              CSV
            </button>

            <button
              type="button"
              onClick={exportCSV}
              className="flex h-8 items-center gap-1.5 rounded-lg border border-dark-border bg-dark-panel px-2.5 text-xs text-text-main transition-colors hover:bg-dark-hover"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              XLSX
            </button>

            <button
              type="button"
              onClick={exportPDF}
              className="flex h-8 items-center gap-1.5 rounded-lg border border-dark-border bg-dark-panel px-2.5 text-xs text-text-main transition-colors hover:bg-dark-hover"
            >
              <FileText className="h-3.5 w-3.5" />
              Отчёт
            </button>

          </div>
        </div>

        {/* Статистика */}
        <section className="mb-4 grid shrink-0 grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">

          {resultStats.map((stat) => (
            <div
              key={stat.id}
              className="flex min-h-25 flex-col justify-between rounded-lg border border-dark-border bg-dark-panel p-3.5"
            >

              <h2 className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                {stat.title}
              </h2>

              <p className={`text-2xl font-semibold ${stat.color}`}>
                {stat.value}
              </p>

              <p className="text-xs text-text-muted">
                {stat.description}
              </p>

            </div>
          ))}

        </section>

        {/* Поиск и фильтры */}
        <div className="mb-3 flex shrink-0 flex-wrap items-center justify-between gap-3">

          <div className="flex flex-wrap items-center gap-3">

            {/* Поиск студента */}
            <div className="relative w-full sm:w-79.5">

              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />

              <input
                type="text"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Поиск студента..."
                className="h-9 w-full rounded-lg border border-dark-border bg-input-bg pl-9 pr-3 text-sm text-text-main outline-none placeholder:text-[#6E7681] focus:border-accent"
              />

            </div>

            {/* Статус */}
            <div className="relative">

              <select
                value={statusFilter}
                onChange={(event) =>
                  setStatusFilter(event.target.value as StatusFilter)
                }
                className="h-9 w-24 cursor-pointer appearance-none rounded-lg border border-dark-border bg-input-bg pl-3 pr-7 text-sm text-text-main outline-none focus:border-accent"
              >
                <option value="all">Статус</option>
                <option value="passed">Прошёл</option>
                <option value="waiting">Ожидание</option>
                <option value="failed">Не прошёл</option>
              </select>

              <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />

            </div>

            {/* Дополнительный тест */}
            <div className="relative">

              <select
                value={additionalFilter}
                onChange={(event) =>
                  setAdditionalFilter(
                    event.target.value as AdditionalFilter,
                  )
                }
                className="h-9 w-28 cursor-pointer appearance-none rounded-lg border border-dark-border bg-input-bg pl-3 pr-7 text-sm text-text-main outline-none focus:border-accent"
              >
                <option value="all">Доп. тест</option>
                <option value="none">Не назначен</option>
                <option value="waiting">Назначен</option>
                <option value="passed">Пройден</option>
                <option value="failed">Не пройден</option>
              </select>

              <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />

            </div>

          </div>

          <span className="whitespace-nowrap text-xs text-text-muted">
            Показано {filteredResults.length} из 312
          </span>

        </div>

        {/* Таблица результатов */}
        <div className="min-h-0 w-full flex-1 overflow-auto">

          {mockResultsData.length === 0 ? (

            <EmptyState
              icon="👥"
              title="Пока нет результатов"
              description="Как только студенты начнут проходить тестирование, здесь появятся результаты и статистика."
              hint="Результаты прохождения будут доступны автоматически."
            />

          ) : filteredResults.length === 0 ? (

            <EmptyState
              icon="🔎"
              title="Ничего не найдено"
              description="По заданным фильтрам нет результатов. Попробуйте изменить условия поиска."
              actions={
                <button
                  type="button"
                  onClick={resetFilters}
                  className="rounded-lg border border-dark-border bg-dark-panel px-3 py-2 text-sm text-text-main transition-colors hover:bg-dark-hover"
                >
                  Сбросить фильтры
                </button>
              }
              hint={`Активных фильтров: ${activeFilters}`}
            />

          ) : (

            <table className="w-full min-w-225 border-collapse text-left">

              <thead className="sticky top-0 z-10 bg-dark-panel">

                <tr className="h-10 border-b border-dark-border text-xs font-semibold uppercase tracking-wider text-text-muted">

                  <th className="w-11 bg-dark-panel px-3">
                    <span className="sr-only">Выбрать</span>
                  </th>

                  <th className="bg-dark-panel px-3">
                    Студент
                  </th>

                  <th className="w-37.5 bg-dark-panel px-3">
                    Дата осн.
                  </th>

                  <th className="w-37.5 bg-dark-panel px-3">
                    Баллы осн.
                  </th>

                  <th className="w-52 bg-dark-panel px-3">
                    Доп. тест
                  </th>

                  <th className="w-52 bg-dark-panel px-3">
                    Итог
                  </th>

                  <th className="w-10 bg-dark-panel px-2" />

                </tr>

              </thead>

              <tbody className="divide-y divide-dark-hover">

                {filteredResults.map((result) => (

                  <tr
                    key={result.id}
                    className="h-12.5 transition-colors hover:bg-dark-panel"
                  >

                    {/* Чекбокс */}
                    <td className="px-3">

                      <input
                        type="checkbox"
                        aria-label={`Выбрать ${result.student}`}
                        className="h-4 w-4 cursor-pointer accent-accent"
                      />

                    </td>

                    {/* Студент */}
                    <td className="px-3">

                      <button
                        type="button"
                        onClick={() =>
                          navigate(`/results/${result.id}`)
                        }
                        className="text-left text-sm font-semibold text-text-main transition-colors hover:text-accent"
                      >
                        {result.student}
                      </button>

                    </td>

                    {/* Дата */}
                    <td className="whitespace-nowrap px-3 text-sm text-text-main">
                      {result.date}
                    </td>

                    {/* Баллы основного теста */}
                    <td className="px-3">

                      <span
                        className={`text-sm font-medium ${
                          result.mainScore >= result.passingScore
                            ? 'text-text-main'
                            : 'text-[#F85149]'
                        }`}
                      >
                        {result.mainScore} / {result.passingScore}
                      </span>

                    </td>

                    {/* Дополнительный тест */}
                    <td className="px-3">

                      {result.additionalStatus === 'none' ? (

                        <span className="text-sm text-text-muted">
                          —
                        </span>

                      ) : (

                        <StatusBadge
                          type={
                            result.additionalStatus === 'passed'
                              ? 'passed'
                              : result.additionalStatus === 'waiting'
                                ? 'waiting'
                                : 'failed'
                          }
                          label={result.additionalLabel}
                        />

                      )}

                    </td>

                    {/* Итог */}
                    <td className="px-3">

                      <StatusBadge
                        type={
                          result.totalStatus === 'passed' ||
                          result.totalStatus === 'passedAdditional'
                            ? 'passed'
                            : result.totalStatus === 'waiting'
                              ? 'waiting'
                              : 'failed'
                        }
                        label={result.totalLabel}
                      />

                    </td>

                    {/* Переход к подробной проверке */}
                    <td className="px-2 text-center">

                      <button
                        type="button"
                        aria-label={`Подробнее: ${result.student}`}
                        onClick={() =>
                          navigate(`/results/${result.id}`)
                        }
                        className="text-text-muted transition-colors hover:text-accent"
                      >
                        <ChevronRight className="h-4 w-4" />
                      </button>

                    </td>

                  </tr>

                ))}

              </tbody>

            </table>

          )}

        </div>

      </div>

    </div>
  );
};
