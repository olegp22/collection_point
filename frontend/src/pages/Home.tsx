import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import {
  Search,
  ChevronDown,
  Trash2,
} from 'lucide-react';

import { EmptyState } from '../components/EmptyState';
import { ApiError } from '../api/client';
import { deleteTesting, getTestings, type TestingStatus, type TestingSummary } from '../api/testings';

const StatusBadge = ({
  type,
  label,
}: {
  type: TestingStatus;
  label: string;
}) => {
  const styles: Record<TestingStatus, string> = {
    published: 'bg-[#12271F] text-[#3FB950]',
    draft: 'bg-dark-hover text-text-muted',
    archived: 'bg-dark-hover text-text-muted',
    deleted: 'bg-[#3D2020] text-[#F85149]',
  };

  return (
    <div className={`flex items-center gap-2 px-2.5 py-1 rounded-md text-xs font-medium min-w-31.25 ${styles[type]}`}>
      <span className="w-1.5 h-1.5 rounded-full bg-current" />
      {label}
    </div>
  );
};

//вынесенный компонент для фильтров (убирает дублирование)
const FilterSelect = ({ value, onChange, placeholder, options, className = '' }: any) => (
  <div className="relative">
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={`appearance-none h-9 bg-input-bg border border-dark-border rounded-lg pl-3 pr-8 text-sm text-text-main outline-none focus:border-accent cursor-pointer ${className}`}
    >
      <option value="">{placeholder}</option>
      {options.map((opt: any) => (
        <option key={opt.value} value={opt.value}>{opt.label}</option>
      ))}
    </select>
    <ChevronDown className="w-3.5 h-3.5 absolute right-2.5 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none" />
  </div>
);

const statusOptions = [
  { value: 'published', label: 'Опубликовано' },
  { value: 'draft', label: 'Черновик' },
  { value: 'archived', label: 'Архив' },
  { value: 'deleted', label: 'Удалено' },
];

const tableHeaders = [
  { label: '', className: 'w-11.25' },
  { label: 'Тестирование', className: '' },
  { label: 'Статус', className: 'w-37.5' },
  { label: '', className: 'w-11.25' },
];

export const Home = () => {
  const navigate = useNavigate();

  const [testings, setTestings] = useState<TestingSummary[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<TestingStatus | ''>('');
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [actionError, setActionError] = useState('');

  useEffect(() => {
    const timer = window.setTimeout(
      () => setDebouncedSearch(search.trim()),
      300,
    );
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    const controller = new AbortController();
    let isMounted = true;

    getTestings({
      search: debouncedSearch,
      statuses: statusFilter ? [statusFilter] : undefined,
      signal: controller.signal,
    })
      .then((items) => {
        if (isMounted) setTestings(items);
      })
      .catch((requestError: unknown) => {
        if (!isMounted || controller.signal.aborted) return;
        setError(
          requestError instanceof ApiError
            ? requestError.message
            : 'Не удалось загрузить тестирования. Проверьте соединение и попробуйте ещё раз.',
        );
      })
      .finally(() => {
        if (isMounted && !controller.signal.aborted) setIsLoading(false);
      });

    return () => {
      isMounted = false;
      controller.abort();
    };
  }, [reloadKey, debouncedSearch, statusFilter]);

  const filteredTests = testings;

  //сброс фильтров
  const resetFilters = () => {
    setIsLoading(true);
    setError('');
    setSearch('');
    setStatusFilter('');
  };

  const handleSearchChange = (value: string) => {
    setIsLoading(true);
    setError('');
    setSearch(value);
  };

  const handleStatusChange = (value: string) => {
    setIsLoading(true);
    setError('');
    setStatusFilter(value as TestingStatus | '');
  };

  const handleDelete = async (event: React.MouseEvent, test: TestingSummary) => {
    event.stopPropagation();
    if (
      test.status === 'deleted' ||
      !window.confirm(`Удалить тестирование «${test.name}»? Оно будет помечено как удалённое.`)
    ) {
      return;
    }

    setActionError('');
    setDeletingId(test.id);
    try {
      await deleteTesting(test.id);
      setReloadKey((key) => key + 1);
    } catch (requestError) {
      setActionError(
        requestError instanceof ApiError
          ? requestError.message
          : 'Не удалось удалить тестирование. Проверьте соединение и попробуйте ещё раз.',
      );
    } finally {
      setDeletingId(null);
    }
  };

  const statusLabels: Record<TestingStatus, string> = {
    draft: 'Черновик',
    published: 'Опубликовано',
    archived: 'Архив',
    deleted: 'Удалено',
  };
  const activeFilters = Number(search.trim() !== '') + Number(statusFilter !== '');

  return (
    <div className="h-full min-h-0 flex flex-col p-4 md:p-6">
      <div className="max-w-[1600px] w-full mx-auto flex-1 min-h-0 flex flex-col">

        {/*заголовок*/}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3 shrink-0">
          <div>
            <h1 className="text-2xl font-semibold text-text-main mb-1">Тестирования</h1>
            <p className="text-sm text-text-muted">Управление тестированиями и их публикацией</p>
          </div>

          <div className="flex items-center gap-2">
            <button type="button" className="border border-dark-border bg-dark-panel hover:bg-dark-hover text-text-main px-3 py-2 rounded-lg text-sm transition-colors">
              Отчёт
            </button>
            <button type="button" onClick={() => navigate('/testing/new')} className="bg-accent hover:bg-[#388BFD] text-dark-bg font-semibold px-3 py-2 rounded-lg text-sm transition-colors">
              + Новое тестирование
            </button>
          </div>
        </div>

        {actionError && (
          <p role="alert" className="mb-3 rounded-lg border border-[#F85149]/40 bg-[#3D2020] p-3 text-sm text-[#FF7B72]">
            {actionError}
          </p>
        )}

        {/*поиск и фильтры*/}
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3 shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            {/*поиск*/}
            <div className="relative w-full sm:w-75">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#6E7681]" />
              <input
                type="text"
                value={search}
                onChange={(event) => handleSearchChange(event.target.value)}
                placeholder="Поиск кампании..."
                className="w-full h-9 bg-input-bg border border-dark-border rounded-lg pl-9 pr-3 text-sm text-text-main placeholder:text-[#6E7681] outline-none focus:border-accent"
              />
            </div>

            {/*фильтры (используют FilterSelect)*/}
            <FilterSelect value={statusFilter} onChange={handleStatusChange} placeholder="Статус" options={statusOptions} className="w-27" />
          </div>

          <div className="text-xs text-text-muted whitespace-nowrap">
            Найдено {filteredTests.length}
          </div>
        </div>

        {/*таблица и пустые состояния*/}
        <div className="flex-1 min-h-0 w-full overflow-auto">
          {isLoading ? (
            <EmptyState icon="⏳" title="Загружаем тестирования" description="Получаем список с сервера." />
          ) : error ? (
            <EmptyState
              icon="⚠️"
              title="Не удалось загрузить тестирования"
              description={error}
              actions={
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setIsLoading(true);
                    setReloadKey((key) => key + 1);
                  }}
                  className="rounded-lg border border-dark-border px-4 py-2 text-sm text-text-main transition-colors hover:bg-dark-hover"
                >
                  Повторить
                </button>
              }
            />
          ) : testings.length === 0 && activeFilters === 0 ? (
            <EmptyState
              icon="📋"
              title="Пока нет тестирований"
              description="Создайте первое тестирование, чтобы оно появилось здесь."
              actions={<button type="button" onClick={() => navigate('/testing/new')} className="rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-dark-bg transition-colors hover:bg-[#388BFD]">+ Новое тестирование</button>}
            />
          ) : filteredTests.length === 0 ? (
            <EmptyState
              icon="🔎"
              title="Ничего не найдено"
              description="По заданным фильтрам нет результатов. Попробуйте изменить условия поиска."
              actions={<button type="button" onClick={resetFilters} className="rounded-lg border border-dark-border px-4 py-2 text-sm text-text-main transition-colors hover:bg-dark-hover">Сбросить фильтры</button>}
              hint={`Активных фильтров: ${activeFilters}`}
            />
          ) : (
            /*таблица кампаний*/
            <table className="w-full min-w-237.5 text-left border-collapse">
              <thead className="sticky top-0 z-10 bg-dark-panel">
                <tr className="border-b border-dark-border text-xs text-text-muted uppercase tracking-wider">
                  {tableHeaders.map((header, idx) => (
                    <th key={idx} className={`py-2.5 px-3 bg-dark-panel ${header.label ? 'font-semibold' : ''} ${header.className}`}>
                      {header.label}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody className="divide-y divide-dark-hover">
                {filteredTests.map((test) => (
                  <tr
                    key={test.id}
                    onClick={() => navigate(`/testing/${test.id}`)}
                    onKeyDown={(event) => { if (event.key === 'Enter') navigate(`/testing/${test.id}`); }}
                    tabIndex={0}
                    role="button"
                    className="group hover:bg-dark-panel transition-colors cursor-pointer"
                  >
                    <td className="py-2.5 px-3">
                      <input type="checkbox" aria-label={`Выбрать ${test.name}`} onClick={(event) => event.stopPropagation()} className="w-4 h-4 accent-accent cursor-pointer" />
                    </td>

                    <td className="py-2.5 px-3">
                      <div className="flex flex-col gap-0.5">
                        <span className="text-sm font-semibold text-text-main">{test.name}</span>
                        {test.description && <span className="text-xs text-text-muted">{test.description}</span>}
                      </div>
                    </td>

                    <td className="py-2.5 px-3">
                      <StatusBadge type={test.status} label={statusLabels[test.status]} />
                    </td>

                    <td className="py-2.5 px-3 text-right">
                      <button
                        type="button"
                        aria-label={`Удалить ${test.name}`}
                        title={test.status === 'deleted' ? 'Уже удалено' : 'Удалить'}
                        disabled={test.status === 'deleted' || deletingId !== null}
                        onClick={(event) => void handleDelete(event, test)}
                        className="text-text-muted transition-colors hover:text-[#F85149] disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <Trash2 className="h-4 w-4" />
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