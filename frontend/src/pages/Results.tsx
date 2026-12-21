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

import { resultStats, mockResultsData } from '../data/results';
import { EmptyState } from '../components/EmptyState';

type StatusFilter = 'all' | 'passed' | 'waiting' | 'failed';
type AdditionalFilter = 'all' | 'none' | 'waiting' | 'passed' | 'failed';

const statusStyles = {
  passed: 'bg-[#12271F] text-[#3FB950]',
  waiting: 'bg-[#3B321B] text-[#D29922]',
  failed: 'bg-[#3D2020] text-[#F85149]',
};

//хелпер для маппинга сложных статусов итога в базовые
const totalStatusToType: Record<string, 'passed' | 'waiting' | 'failed'> = {
  passed: 'passed',
  passedAdditional: 'passed',
  waiting: 'waiting',
  failed: 'failed',
};

const StatusBadge = ({ type, label }: { type: 'passed' | 'waiting' | 'failed'; label: string }) => (
  <div className={`flex min-w-40 items-center gap-2 rounded-md px-2.5 py-1 text-xs font-medium ${statusStyles[type]}`}>
    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-current" />
    {label}
  </div>
);

//вынесенный компонент фильтра (убирает дублирование select + chevrondown)
const FilterSelect = ({ value, onChange, placeholder, options, className = '' }: any) => (
  <div className="relative">
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={`h-9 appearance-none rounded-lg border border-dark-border bg-input-bg pl-3 pr-7 text-sm text-text-main outline-none focus:border-accent cursor-pointer ${className}`}
    >
      <option value="all">{placeholder}</option>
      {options.map((opt: any) => (
        <option key={opt.value} value={opt.value}>{opt.label}</option>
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
  { value: 'waiting', label: 'Назначен' },
  { value: 'passed', label: 'Пройден' },
  { value: 'failed', label: 'Не пройден' },
];

const tableHeaders = [
  { label: 'Студент', className: '' },
  { label: 'Дата осн.', className: 'w-37.5' },
  { label: 'Баллы осн.', className: 'w-37.5' },
  { label: 'Доп. тест', className: 'w-52' },
  { label: 'Итог', className: 'w-52' },
  { label: '', className: 'w-10' },
];

export const Results = () => {
  const navigate = useNavigate();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [additionalFilter, setAdditionalFilter] = useState<AdditionalFilter>('all');

  const filteredResults = useMemo(() => {
    return mockResultsData.filter((result) => {
      const searchValue = search.toLowerCase().trim();
      const matchesSearch = result.student.toLowerCase().includes(searchValue);
      
      const matchesStatus =
        statusFilter === 'all' ||
        (statusFilter === 'passed' && (result.totalStatus === 'passed' || result.totalStatus === 'passedAdditional')) ||
        (statusFilter === 'waiting' && result.totalStatus === 'waiting') ||
        (statusFilter === 'failed' && result.totalStatus === 'failed');

      const matchesAdditional = additionalFilter === 'all' || result.additionalStatus === additionalFilter;

      return matchesSearch && matchesStatus && matchesAdditional;
    });
  }, [search, statusFilter, additionalFilter]);

  const resetFilters = () => {
    setSearch('');
    setStatusFilter('all');
    setAdditionalFilter('all');
  };

  const exportCSV = () => {
    const headers = ['Студент', 'Дата основного теста', 'Баллы основного теста', 'Проходной балл', 'Дополнительный тест', 'Баллы дополнительного теста', 'Итог'];
    
    const rows = filteredResults.map((result) => [
      result.student,
      result.date,
      result.mainScore,
      result.passingScore,
      result.additionalLabel,
      result.additionalScore ?? '—',
      result.totalLabel,
    ]);

    const csvContent = [headers, ...rows]
      .map((row) => row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(';'))
      .join('\n');

    const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');

    link.href = url;
    link.download = 'testcore-results.csv';
    link.click();

    URL.revokeObjectURL(url);
  };

  const activeFilters = Number(search.trim() !== '') + Number(statusFilter !== 'all') + Number(additionalFilter !== 'all');

  //данные для кнопок экспорта, чтобы не дублировать jsx
  const exportActions = [
    { icon: Download, label: 'CSV', onClick: exportCSV },
    { icon: FileSpreadsheet, label: 'XLSX', onClick: exportCSV },
    { icon: FileText, label: 'Отчёт', onClick: () => window.print() },
  ];

  return (
    <div className="flex h-full min-h-0 flex-col p-3 md:p-5 lg:p-6">
      <div className="mx-auto flex min-h-0 w-full max-w-400 flex-1 flex-col">

        {/*заголовок*/}
        <div className="mb-4 flex shrink-0 flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold text-text-main">Результаты · Набор аналитиков</h1>
            <p className="mt-1 text-xs text-text-muted">Основной: Основы алгоритмов · Доп.: SQL для аналитика</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {exportActions.map((btn) => (
              <button
                key={btn.label}
                type="button"
                onClick={btn.onClick}
                className="flex h-8 items-center gap-1.5 rounded-lg border border-dark-border bg-dark-panel px-2.5 text-xs text-text-main transition-colors hover:bg-dark-hover"
              >
                <btn.icon className="h-3.5 w-3.5" />
                {btn.label}
              </button>
            ))}
          </div>
        </div>

        {/*статистика*/}
        <section className="mb-4 grid shrink-0 grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
          {resultStats.map((stat) => (
            <div key={stat.id} className="flex min-h-25 flex-col justify-between rounded-lg border border-dark-border bg-dark-panel p-3.5">
              <h2 className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">{stat.title}</h2>
              <p className={`text-2xl font-semibold ${stat.color}`}>{stat.value}</p>
              <p className="text-xs text-text-muted">{stat.description}</p>
            </div>
          ))}
        </section>

        {/*поиск и фильтры*/}
        <div className="mb-3 flex shrink-0 flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            
            {/*поиск студента*/}
            <div className="relative w-full sm:w-79.5">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Поиск студента..."
                className="h-9 w-full rounded-lg border border-dark-border bg-input-bg pl-9 pr-3 text-sm text-text-main outline-none placeholder:text-[#6E7681] focus:border-accent"
              />
            </div>

            <FilterSelect value={statusFilter} onChange={setStatusFilter} placeholder="Статус" options={statusOptions} className="w-24" />
            <FilterSelect value={additionalFilter} onChange={setAdditionalFilter} placeholder="Доп. тест" options={additionalOptions} className="w-28" />
          </div>

          <span className="whitespace-nowrap text-xs text-text-muted">
            Показано {filteredResults.length} из {mockResultsData.length}
          </span>
        </div>

        {/*таблица результатов*/}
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
                <button type="button" onClick={resetFilters} className="rounded-lg border border-dark-border bg-dark-panel px-3 py-2 text-sm text-text-main transition-colors hover:bg-dark-hover">
                  Сбросить фильтры
                </button>
              }
              hint={`Активных фильтров: ${activeFilters}`}
            />
          ) : (
            <table className="w-full min-w-225 border-collapse text-left">
              <thead className="sticky top-0 z-10 bg-dark-panel">
                <tr className="h-10 border-b border-dark-border text-xs font-semibold uppercase tracking-wider text-text-muted">
                  <th className="w-11 bg-dark-panel px-3"><span className="sr-only">Выбрать</span></th>
                  {tableHeaders.map((header, idx) => (
                    <th key={idx} className={`bg-dark-panel px-3 ${header.className}`}>
                      {header.label}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody className="divide-y divide-dark-hover">
                {filteredResults.map((result) => (
                  <tr key={result.id} className="h-12.5 transition-colors hover:bg-dark-panel">
                    
                    {/*чекбокс*/}
                    <td className="px-3">
                      <input type="checkbox" aria-label={`Выбрать ${result.student}`} className="h-4 w-4 cursor-pointer accent-accent" />
                    </td>

                    {/*студент*/}
                    <td className="px-3">
                      <button type="button" onClick={() => navigate(`/results/${result.id}`)} className="text-left text-sm font-semibold text-text-main transition-colors hover:text-accent">
                        {result.student}
                      </button>
                    </td>

                    {/*дата*/}
                    <td className="whitespace-nowrap px-3 text-sm text-text-main">{result.date}</td>

                    {/*баллы основного теста*/}
                    <td className="px-3">
                      <span className={`text-sm font-medium ${result.mainScore >= result.passingScore ? 'text-text-main' : 'text-[#F85149]'}`}>
                        {result.mainScore} / {result.passingScore}
                      </span>
                    </td>

                    {/*дополнительный тест*/}
                    <td className="px-3">
                      {result.additionalStatus === 'none' ? (
                        <span className="text-sm text-text-muted">—</span>
                      ) : (
                        <StatusBadge 
                          type={result.additionalStatus as 'passed' | 'waiting' | 'failed'} 
                          label={result.additionalLabel} 
                        />
                      )}
                    </td>

                    {/*итог (использует объект-маппинг вместо вложенных тернарников)*/}
                    <td className="px-3">
                      <StatusBadge 
                        type={totalStatusToType[result.totalStatus]} 
                        label={result.totalLabel} 
                      />
                    </td>

                    {/*переход к подробной проверке*/}
                    <td className="px-2 text-center">
                      <button type="button" aria-label={`Подробнее: ${result.student}`} onClick={() => navigate(`/results/${result.id}`)} className="text-text-muted transition-colors hover:text-accent">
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