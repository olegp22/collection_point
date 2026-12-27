import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  Plus,
  ChevronDown,
  MoreVertical,
} from 'lucide-react';

import { EmptyState } from '../components/EmptyState';
import { ApiError } from '../api/client';
import {
  deleteTest,
  getTest,
  getTests,
  type TestSummary,
} from '../api/tests';

type UsageFilter = 'all' | 'used' | 'unused';

export const Tests = () => {
  const navigate = useNavigate();

  const [tests, setTests] = useState<TestSummary[]>([]);
  //количество вопросов и дата изменения приходят только в деталях теста
  const [questionsCount, setQuestionsCount] = useState<Record<number, number>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [deletingTestId, setDeletingTestId] = useState<number | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [usageFilter, setUsageFilter] = useState<UsageFilter>('all');
  const [statusFilter, setStatusFilter] = useState('Все статусы');
  const [openMenuId, setOpenMenuId] = useState<number | null>(null);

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

    setIsLoading(true);
    getTests({ search: debouncedSearch, signal: controller.signal })
      .then((items) => {
        if (!isMounted) return;
        setTests(items);
        setError('');

        //догружаем количество вопросов, чтобы список выглядел как в дизайне
        items.forEach((item) => {
          getTest(item.id)
            .then((details) => {
              if (isMounted) {
                setQuestionsCount((prev) => ({
                  ...prev,
                  [item.id]: details.question_in_test.length,
                }));
              }
            })
            .catch(() => undefined);
        });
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
  }, [reloadKey, debouncedSearch]);

  const filteredTests = useMemo(() => {
    const value = search.trim().toLowerCase();

    return tests.filter((test) => {
      const subtitle = [test.specialty, test.description].filter(Boolean).join(' · ');

      const matchesSearch =
        !value ||
        test.title.toLowerCase().includes(value) ||
        subtitle.toLowerCase().includes(value);

      const usedIn = 0;
      const matchesUsage =
        usageFilter === 'all' ||
        (usageFilter === 'used' && usedIn > 0) ||
        (usageFilter === 'unused' && usedIn === 0);

      //у теста в API пока нет статуса — все считаются черновиками
      const status = 'Черновик';
      const matchesStatus =
        statusFilter === 'Все статусы' || status === statusFilter;

      return matchesSearch && matchesUsage && matchesStatus;
    });
  }, [tests, search, usageFilter, statusFilter]);

  const handleOpenTest = (id: number) => {
    navigate(`/tests/${id}`);
  };

  const handleDeleteTest = async (test: TestSummary) => {
    setOpenMenuId(null);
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

  const refreshTests = () => {
    setError('');
    setReloadKey((key) => key + 1);
  };

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden bg-dark-bg text-text-main">

      {/* Заголовок */}

      <div className="shrink-0 px-5 pb-4 pt-5 md:px-7">
        <div className="mb-3 flex items-center gap-2 text-sm">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="text-text-muted hover:text-text-main"
          >
            testcore
          </button>

          <span className="text-[#484F58]">›</span>

          <span className="text-text-main">Тесты</span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold text-text-main">
              Библиотека тестов
            </h1>

            <p className="mt-1 text-xs text-text-muted">
              Создание и редактирование тестов для кампаний
            </p>
          </div>

          <button
            type="button"
            onClick={() => navigate('/tests/new')}
            className="flex h-9 items-center gap-2 rounded-md bg-accent px-3.5 text-xs font-semibold text-dark-bg transition-colors hover:bg-[#388BFD]"
          >
            <Plus size={15} />
            Новый тест
          </button>
        </div>
      </div>

      {/* Фильтры */}

      <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-dark-border px-5 pb-4 md:px-7">

        <div className="relative min-w-48 flex-1 sm:max-w-90">
          <Search
            size={14}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted"
          />

          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Поиск теста..."
            className="h-9 w-full rounded-md border border-dark-border bg-input-bg pl-9 pr-3 text-xs text-text-main outline-none placeholder:text-[#6E7681] focus:border-accent"
          />
        </div>

        <div className="relative">
          <select
            value={usageFilter}
            onChange={(e) =>
              setUsageFilter(e.target.value as UsageFilter)
            }
            className="h-9 cursor-pointer appearance-none rounded-md border border-dark-border bg-dark-panel pl-3 pr-8 text-xs text-text-main outline-none focus:border-accent"
          >
            <option value="all">Использование</option>
            <option value="used">Используется</option>
            <option value="unused">Не используется</option>
          </select>

          <ChevronDown
            size={13}
            className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-text-muted"
          />
        </div>

        <div className="relative">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-9 cursor-pointer appearance-none rounded-md border border-dark-border bg-dark-panel pl-3 pr-8 text-xs text-text-main outline-none focus:border-accent"
          >
            <option>Все статусы</option>
            <option>Опубликован</option>
            <option>Черновик</option>
            <option>Архив</option>
          </select>

          <ChevronDown
            size={13}
            className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-text-muted"
          />
        </div>

        <button
          type="button"
          onClick={refreshTests}
          title="Обновить список"
          className="flex h-9 items-center rounded-md border border-dark-border bg-dark-panel px-3 text-xs text-text-muted hover:bg-dark-hover hover:text-text-main"
        >
          Обновить
        </button>
      </div>

      {actionError && (
        <p role="alert" className="mx-5 mt-3 rounded-md border border-[#5A2929] bg-[#3D2020] px-3 py-2 text-xs text-[#F85149] md:mx-7">
          {actionError}
        </p>
      )}

      {/* Список тестов */}

      <div className="min-h-0 flex-1 overflow-auto px-5 py-4 md:px-7">

        <div className="mb-3 flex items-center justify-between">
          <span className="text-xs text-text-muted">
            Показано {filteredTests.length} из {tests.length}
          </span>
        </div>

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
                onClick={refreshTests}
                className="rounded-lg border border-dark-border px-4 py-2 text-sm text-text-main transition-colors hover:bg-dark-hover"
              >
                Повторить
              </button>
            }
          />
        ) : tests.length === 0 ? (
          <EmptyState
            icon="📚"
            title="Библиотека пуста"
            description="Создайте первый тест, чтобы он появился в библиотеке."
            actions={
              <button
                type="button"
                onClick={() => navigate('/tests/new')}
                className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-dark-bg transition-colors hover:bg-[#388BFD]"
              >
                + Создать
              </button>
            }
          />
        ) : (
          <div className="overflow-visible rounded-lg border border-dark-border">

            {/* Заголовок таблицы */}

            <div className="grid grid-cols-[minmax(200px,1fr)_100px_130px_120px_40px] items-center gap-3 border-b border-dark-border bg-dark-panel px-4 py-3 max-md:grid-cols-[minmax(160px,1fr)_75px_40px]">

              <span className="text-[11px] font-medium text-text-muted">
                Название
              </span>

              <span className="text-[11px] font-medium text-text-muted max-md:hidden">
                Вопросов
              </span>

              <span className="text-[11px] font-medium text-text-muted max-md:hidden">
                Используется в
              </span>

              <span className="text-[11px] font-medium text-text-muted max-md:hidden">
                Изменён
              </span>

              <span />
            </div>

            {/* Строки */}

            {filteredTests.map((test) => {
              //статус теста из API пока не приходит
              const status: string = 'Черновик';
              const subtitle =
                [test.specialty, test.description].filter(Boolean).join(' · ') ||
                'Специальность не задана';
              const count = questionsCount[test.id];

              return (
                <div
                  key={test.id}
                  className="group grid grid-cols-[minmax(200px,1fr)_100px_130px_120px_40px] items-center gap-3 border-b border-dark-border px-4 py-3 transition-colors last:border-b-0 hover:bg-dark-hover max-md:grid-cols-[minmax(160px,1fr)_75px_40px]"
                >

                  {/* Название */}

                  <button
                    type="button"
                    onClick={() => handleOpenTest(test.id)}
                    className="flex min-w-0 items-center gap-3 text-left"
                  >
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-dark-border bg-dark-panel text-lg">
                      📄
                    </div>

                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-text-main transition-colors group-hover:text-accent">
                        {test.title}
                      </p>

                      <p className="mt-1 truncate text-[10px] text-text-muted">
                        {subtitle}
                      </p>

                      <span
                        className={`mt-1 inline-flex rounded px-1.5 py-0.5 text-[9px] ${
                          status === 'Опубликован'
                            ? 'bg-[#102A43] text-accent'
                            : status === 'Архив'
                              ? 'bg-dark-hover text-[#D29922]'
                              : 'bg-dark-hover text-text-muted'
                        }`}
                      >
                        {status}
                      </span>
                    </div>
                  </button>

                  {/* Количество вопросов */}

                  <span className="text-xs text-text-main max-md:hidden">
                    {count ?? '—'}
                  </span>

                  {/* Использование */}

                  <span className="text-xs text-text-muted max-md:hidden">
                    Не используется
                  </span>

                  {/* Дата */}

                  <span className="text-xs text-text-muted max-md:hidden">
                    —
                  </span>

                  {/* Меню */}

                  <div className="relative flex justify-end">
                    <button
                      type="button"
                      onClick={() =>
                        setOpenMenuId(
                          openMenuId === test.id ? null : test.id,
                        )
                      }
                      title="Действия"
                      className="flex h-8 w-8 items-center justify-center rounded-md text-text-muted hover:bg-dark-panel hover:text-text-main"
                    >
                      <MoreVertical size={16} />
                    </button>

                    {openMenuId === test.id && (
                      <div className="absolute right-0 top-9 z-20 min-w-40 rounded-md border border-dark-border bg-dark-panel p-1 shadow-xl">
                        <button
                          type="button"
                          onClick={() => handleOpenTest(test.id)}
                          className="w-full rounded px-3 py-2 text-left text-xs text-text-main hover:bg-dark-hover"
                        >
                          Редактировать
                        </button>

                        <button
                          type="button"
                          disabled={deletingTestId === test.id}
                          onClick={() => void handleDeleteTest(test)}
                          className="w-full rounded px-3 py-2 text-left text-xs text-[#F85149] hover:bg-dark-hover disabled:opacity-50"
                        >
                          {deletingTestId === test.id ? 'Удаляем…' : 'Удалить'}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            {/* Пустое состояние */}

            {filteredTests.length === 0 && (
              <div className="flex min-h-52 flex-col items-center justify-center gap-2 p-6 text-center">
                <Search size={25} className="text-text-muted" />

                <p className="text-sm font-medium text-text-main">
                  Тесты не найдены
                </p>

                <p className="text-xs text-text-muted">
                  Попробуйте изменить поисковый запрос или фильтры.
                </p>

                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setUsageFilter('all');
                    setStatusFilter('Все статусы');
                  }}
                  className="mt-2 text-xs text-accent hover:underline"
                >
                  Сбросить фильтры
                </button>
              </div>
            )}
          </div>
        )}

        <div className="mt-4 rounded-md border border-dark-border bg-dark-panel px-4 py-3">
          <p className="text-[11px] leading-5 text-text-muted">
            Тесты редактируются отдельно от кампаний. Изменения в
            существующем тесте сохраняются в библиотеке и не создают
            новую запись.
          </p>
        </div>
      </div>
    </div>
  );
};
