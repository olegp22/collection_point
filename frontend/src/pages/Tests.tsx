import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronDown } from 'lucide-react';

import { mockTestsLibraryData } from '../data/testsLibrary';
import { EmptyState } from '../components/EmptyState';

type UsageFilter = 'all' | 'used' | 'unused';

const UsedInBadge = ({ count }: { count: number | null }) => {
  const used = (count ?? 0) > 0;
  const word = count === 1 ? 'кампания' : (count ?? 0) <= 4 ? 'кампании' : 'кампаний';

  return (
    <div
      className={`flex w-full max-w-55 items-center gap-2 rounded-md px-2.5 py-1 text-sm font-medium ${
        used ? 'bg-[#172331] text-accent' : 'bg-dark-hover text-text-muted'
      }`}
    >
      <div className={`h-2 w-2 shrink-0 rounded-full ${used ? 'bg-accent' : 'bg-text-muted'}`} />
      {used ? `${count} ${word}` : 'не используется'}
    </div>
  );
};

const HEADERS = ['Название', 'Вопр.', 'Используется в', 'Изменён'] as const;

export const Tests = () => {
  const navigate = useNavigate();

  const [search, setSearch] = useState('');
  const [usageFilter, setUsageFilter] = useState<UsageFilter>('all');

  const filteredTests = useMemo(() => {
    const value = search.toLowerCase().trim();

    return mockTestsLibraryData.filter((test) => {
      const matchesSearch =
        test.title.toLowerCase().includes(value) ||
        test.subtitle.toLowerCase().includes(value);

      const matchesUsage =
        usageFilter === 'all' ||
        (usageFilter === 'used' && (test.usedIn ?? 0) > 0) ||
        (usageFilter === 'unused' && (test.usedIn ?? 0) === 0);

      return matchesSearch && matchesUsage;
    });
  }, [search, usageFilter]);

  const resetFilters = () => {
    setSearch('');
    setUsageFilter('all');
  };

  return (
    <div className="flex h-full min-h-0 flex-col p-3 md:p-5 lg:p-6">
      <div className="mx-auto flex w-full max-w-400 min-h-0 flex-1 flex-col">

        {/*заголовок*/}
        <div className="mb-3 flex shrink-0 flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold text-text-main">Библиотека тестов</h1>
            <p className="mt-1 text-sm text-text-muted">Переиспользуемые наборы вопросов</p>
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
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Поиск названия..."
            className="h-10 w-full rounded-lg border border-dark-border bg-input-bg px-3.5 text-sm text-text-main placeholder:text-[#6E7681] outline-none focus:border-accent sm:w-89.25"
          />

          <div className="relative">
            <select
              value={usageFilter}
              onChange={(e) => setUsageFilter(e.target.value as UsageFilter)}
              className="h-10 w-44.5 cursor-pointer appearance-none rounded-lg border border-dark-border bg-input-bg pl-3 pr-10 text-sm text-text-main outline-none focus:border-accent"
            >
              <option value="all">Используется в</option>
              <option value="used">Используется</option>
              <option value="unused">Не используется</option>
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
          </div>
        </div>

        {/*таблица и пустые состояния*/}
        <div className="min-h-0 w-full flex-1 overflow-auto">
          {mockTestsLibraryData.length === 0 ? (
            <EmptyState
              icon="📚"
              title="Библиотека пуста"
              description="Импортируйте вопросы из CSV/XLSX или создайте тест с нуля. Тесты переиспользуются в кампаниях."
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
              hint="Поддерживаем CSV, XLSX, JSON"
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
              hint="Измените параметры поиска"
            />
          ) : (
            <table className="w-full min-w-187.5 table-fixed border-collapse text-left">
              <colgroup>
                <col className="w-[53%]" />
                <col className="w-[9%]" />
                <col className="w-[18%]" />
                <col className="w-[20%]" />
              </colgroup>

              <thead className="sticky top-0 z-10 bg-dark-panel">
                <tr className="h-10 border-b border-dark-border text-xs uppercase tracking-wider text-text-muted">
                  {HEADERS.map((header, i) => (
                    <th
                      key={header}
                      className={`bg-dark-panel ${i === 0 ? 'px-4' : 'px-3'} py-2 font-semibold`}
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
                        <span className="text-sm text-text-muted">{test.subtitle}</span>
                      </div>
                    </td>
                    <td className="px-3 text-sm text-text-main">{test.questionsCount}</td>
                    <td className="px-3">
                      <UsedInBadge count={test.usedIn} />
                    </td>
                    <td className="whitespace-nowrap px-3 text-sm text-text-muted">
                      {test.modifiedDate}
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