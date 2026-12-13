import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronDown, Trash2 } from 'lucide-react';

import { EmptyState } from '../components/EmptyState';
import { ApiError } from '../api/client';
import { deleteTest, getTests, type TestSummary } from '../api/tests';

const HEADERS = ['Название', 'Специальность', 'Описание', ''] as const;

export const Tests = () => {
  const navigate = useNavigate();

  const [tests, setTests] = useState<TestSummary[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [deletingTestId, setDeletingTestId] = useState<number | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [specialtyFilter, setSpecialtyFilter] = useState('');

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

    getTests({
      search: debouncedSearch,
      specialty: specialtyFilter,
      signal: controller.signal,
    })
      .then((items) => {
        if (isMounted) setTests(items);
      })
      .catch((requestError: unknown) => {
        if (!isMounted || controller.signal.aborted) return;
        setError(
          requestError instanceof ApiError
            ? requestError.message
            : 'Не удалось загрузить тесты. Проверьте соединение и попробуйте ещё раз.',
        );
      })
      .finally(() => {
        if (isMounted && !controller.signal.aborted) setIsLoading(false);
      });

    return () => {
      isMounted = false;
      controller.abort();
    };
  }, [reloadKey, debouncedSearch, specialtyFilter]);

  const specialties = useMemo(
    () => [...new Set(tests.map((test) => test.specialty).filter((value): value is string => Boolean(value)))],
    [tests],
  );

  const filteredTests = tests;

  const resetFilters = () => {
    setIsLoading(true);
    setError('');
    setSearch('');
    setSpecialtyFilter('');
  };

  const handleSearchChange = (value: string) => {
    setIsLoading(true);
    setError('');
    setSearch(value);
  };

  const handleSpecialtyChange = (value: string) => {
    setIsLoading(true);
    setError('');
    setSpecialtyFilter(value);
  };
  const activeFilters = Number(search.trim() !== '') + Number(specialtyFilter !== '');

  const handleDeleteTest = async (test: TestSummary) => {
    if (!window.confirm(`Удалить тест «${test.title}»?`)) return;

    setActionError('');
    setDeletingTestId(test.id);
    try {
      await deleteTest(test.id);
      setReloadKey((key) => key + 1);
    } catch (requestError) {
      setActionError(
        requestError instanceof ApiError
          ? requestError.message
          : 'Не удалось удалить тест. Проверьте соединение и попробуйте ещё раз.',
      );
    } finally {
      setDeletingTestId(null);
    }
  };

  return (
    <div className="flex h-full min-h-0 flex-col p-3 md:p-5 lg:p-6">
      <div className="mx-auto flex w-full max-w-400 min-h-0 flex-1 flex-col">

        {/*заголовок*/}
        <div className="mb-3 flex shrink-0 flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold text-text-main">Библиотека тестов</h1>
            <p className="mt-1 text-sm text-text-muted">Тесты и их специальности из backend</p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/tests/new')}
            className="bg-accent hover:bg-[#388BFD] text-dark-bg font-semibold px-3 py-2 rounded-lg text-sm transition-colors"
          >
            + Новый тест
          </button>
        </div>

        {/*поиск и фильтры*/}
        <div className="mb-2 flex shrink-0 flex-wrap items-center gap-3">
          <input
            type="text"
            value={search}
            onChange={(e) => handleSearchChange(e.target.value)}
            placeholder="Поиск названия..."
            className="h-10 w-full rounded-lg border border-dark-border bg-input-bg px-3.5 text-sm text-text-main placeholder:text-[#6E7681] outline-none focus:border-accent sm:w-89.25"
          />

          <div className="relative">
            <select
              value={specialtyFilter}
              onChange={(e) => handleSpecialtyChange(e.target.value)}
              className="h-10 w-44.5 cursor-pointer appearance-none rounded-lg border border-dark-border bg-input-bg pl-3 pr-10 text-sm text-text-main outline-none focus:border-accent"
            >
              <option value="">Все специальности</option>
              {specialties.map((specialty) => (
                <option key={specialty} value={specialty}>{specialty}</option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
          </div>
        </div>

        {actionError && (
          <p role="alert" className="mb-3 rounded-md border border-[#5A2929] bg-[#3D2020] px-3 py-2 text-xs text-[#F85149]">
            {actionError}
          </p>
        )}

        {/*таблица и пустые состояния*/}
        <div className="min-h-0 w-full flex-1 overflow-auto">
          {isLoading ? (
            <EmptyState icon="⏳" title="Загружаем тесты" description="Получаем список с сервера." />
          ) : error ? (
            <EmptyState
              icon="⚠️"
              title="Не удалось загрузить тесты"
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
          ) : tests.length === 0 && activeFilters === 0 ? (
            <EmptyState
              icon="📚"
              title="Библиотека пуста"
              description="Создайте первый тест, чтобы он появился в библиотеке."
              actions={
                <>
                  <button
                    type="button"
                    className="rounded-lg border border-dark-border px-4 py-2 text-sm text-text-main transition-colors hover:bg-dark-hover"
                  >
                    Импорт
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('/tests/new')}
                    className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-dark-bg transition-colors hover:bg-[#388BFD]"
                  >
                    + Создать
                  </button>
                </>
              }
            />
          ) : filteredTests.length === 0 ? (
            <EmptyState
              icon="🔎"
              title="Ничего не найдено"
              description="По заданным фильтрам нет результатов. Попробуйте изменить условия поиска."
              actions={
                <button
                  type="button"
                  onClick={resetFilters}
                  className="rounded-lg border border-dark-border px-4 py-2 text-sm text-text-main transition-colors hover:bg-dark-hover"
                >
                  Сбросить фильтры
                </button>
              }
              hint={`Активных фильтров: ${activeFilters}`}
            />
          ) : (
            <table className="w-full min-w-150 table-fixed border-collapse text-left">
              <thead className="sticky top-0 z-10 bg-dark-panel">
                <tr className="h-10 border-b border-dark-border text-xs uppercase tracking-wider text-text-muted">
                  {HEADERS.map((header, i) => (
                    <th
                      key={header}
                      className={`bg-dark-panel ${i === 0 ? 'w-[45%] px-4' : 'px-3'} py-2 font-semibold`}
                    >
                      {header}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody>
                {filteredTests.map((test) => (
                  <tr
                    key={test.id}
                    className="h-15.5 border-b border-dark-border transition-colors hover:bg-dark-panel"
                  >
                    <td className="px-4 py-2">
                      <div className="flex flex-col gap-0.5">
                        <button
                          type="button"
                          onClick={() => navigate(`/tests/${test.id}`)}
                          className="w-fit text-left text-sm font-medium text-text-main hover:text-accent transition-colors"
                        >
                          {test.title}
                        </button>
                        <span className="text-sm text-text-muted">{test.instruction || 'Инструкция не задана'}</span>
                      </div>
                    </td>
                    <td className="px-3 text-sm text-text-main">{test.specialty || '—'}</td>
                    <td className="px-3 text-sm text-text-muted">
                      {test.description || 'Описание не задано'}
                    </td>
                    <td className="w-12 px-3 text-right">
                      <button
                        type="button"
                        aria-label={`Удалить тест ${test.title}`}
                        title="Удалить тест"
                        disabled={deletingTestId === test.id}
                        onClick={() => handleDeleteTest(test)}
                        className="rounded p-1.5 text-text-muted transition-colors hover:bg-dark-hover hover:text-[#F85149] disabled:opacity-50"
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