import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';

import { questionTypes, type QuestionBankEntry } from '../data/questionBank';

interface FilterOption {
  label: string;
  value: string;
}

const bankFilterClass =
  'flex h-9 cursor-pointer items-center justify-between gap-3 rounded-md border border-dark-border bg-dark-panel px-3 text-xs text-text-main outline-none focus:border-accent';

const FilterDropdown = ({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: FilterOption[];
  onChange: (value: string) => void;
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !dropdownRef.current?.contains(event.target)
      ) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false);
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const selectedLabel =
    options.find((option) => option.value === value)?.label ?? value;

  return (
    <div ref={dropdownRef} className="relative">
      <button
        type="button"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((open) => !open)}
        className={`${bankFilterClass} min-w-32`}
      >
        <span>{selectedLabel}</span>
        <ChevronDown size={13} className="shrink-0 text-text-muted" />
      </button>

      {isOpen && (
        <div
          role="listbox"
          aria-label={label}
          className="absolute left-0 top-full z-30 mt-1 min-w-full overflow-hidden rounded-md border border-dark-border bg-dark-panel py-1 shadow-xl"
        >
          {options.map((option) => {
            const selected = option.value === value;

            return (
              <button
                key={option.value}
                type="button"
                role="option"
                aria-selected={selected}
                onClick={() => {
                  onChange(option.value);
                  setIsOpen(false);
                }}
                className={`flex w-full items-center gap-2 whitespace-nowrap px-2.5 py-1.5 text-left text-xs ${
                  selected
                    ? 'bg-[#1F6FEB] text-white'
                    : 'text-text-main hover:bg-dark-hover'
                }`}
              >
                <span className="flex h-3.5 w-3.5 shrink-0 items-center justify-center">
                  {selected && <Check size={12} />}
                </span>
                {option.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const QuestionBank = ({
  entries,
  onClose,
  onNewQuestion,
  onAddToTest,
  onArchive,
  onDelete,
}: {
  entries: QuestionBankEntry[];
  onClose: () => void;
  onNewQuestion: () => void;
  onAddToTest: (ids: string[]) => void;
  onArchive: (ids: string[], archived: boolean) => void;
  onDelete: (ids: string[]) => void;
}) => {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('Все типы');
  const [topicFilter, setTopicFilter] = useState('Все темы');
  const [usageFilter, setUsageFilter] = useState('Любое использование');
  const [statusFilter, setStatusFilter] = useState('Все статусы');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [page, setPage] = useState(1);
  const pageSize = 6;

  const filteredEntries = useMemo(() => {
    const value = search.trim().toLowerCase();

    return entries.filter((entry) => {
      const matchesSearch =
        entry.question.text.toLowerCase().includes(value) ||
        entry.question.title.toLowerCase().includes(value);
      const matchesType =
        typeFilter === 'Все типы' ||
        questionTypes.find((type) => type.value === entry.question.type)
          ?.label === typeFilter;
      const matchesTopic =
        topicFilter === 'Все темы' || entry.topic === topicFilter;
      const matchesUsage =
        usageFilter === 'Любое использование' ||
        (usageFilter === 'Используется' && entry.usedIn > 0) ||
        (usageFilter === 'Не используется' && entry.usedIn === 0);
      const matchesStatus =
        statusFilter === 'Все статусы' ||
        (statusFilter === 'Активен' && !entry.archived) ||
        (statusFilter === 'Архив' && entry.archived);

      return (
        matchesSearch &&
        matchesType &&
        matchesTopic &&
        matchesUsage &&
        matchesStatus
      );
    });
  }, [entries, search, typeFilter, topicFilter, usageFilter, statusFilter]);

  const pageCount = Math.max(1, Math.ceil(filteredEntries.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const pageEntries = filteredEntries.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  );
  const selectedEntries = entries.filter((entry) =>
    selectedIds.includes(entry.id),
  );
  const selectedAreArchived =
    selectedEntries.length > 0 &&
    selectedEntries.every((entry) => entry.archived);

  const toggleSelected = (id: string) => {
    setSelectedIds((previous) =>
      previous.includes(id)
        ? previous.filter((selectedId) => selectedId !== id)
        : [...previous, id],
    );
  };

  const togglePageSelection = () => {
    const pageIds = pageEntries.map((entry) => entry.id);
    const allSelected = pageIds.every((id) => selectedIds.includes(id));

    setSelectedIds((previous) =>
      allSelected
        ? previous.filter((id) => !pageIds.includes(id))
        : [...new Set([...previous, ...pageIds])],
    );
  };

  const handleArchive = () => {
    onArchive(selectedIds, !selectedAreArchived);
    setSelectedIds([]);
  };

  const handleDelete = () => {
    onDelete(selectedIds);
    setSelectedIds([]);
  };

  const handleAddToTest = () => {
    onAddToTest(selectedIds);
    setSelectedIds([]);
  };

  const formatDate = (value: string) =>
    new Date(value).toLocaleDateString('ru-RU');

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden">
      <div className="shrink-0 border-b border-dark-border px-5 pb-4 pt-5 md:px-7">
        <div className="mb-3">
          <button
            type="button"
            onClick={onClose}
            className="mb-2 flex items-center gap-1 text-[11px] text-text-muted hover:text-text-main"
          >
            <ChevronLeft size={13} />
            К тесту
          </button>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-sm font-semibold text-text-main">
                Банк вопросов
              </h1>
              <p className="mt-1 text-[10px] text-text-muted">
                Переиспользуемые вопросы для тестов.
              </p>
            </div>

            {entries.length > 0 && (
              <button
                type="button"
                onClick={onNewQuestion}
                className="flex h-8 items-center gap-1.5 rounded-md bg-accent px-3 text-[11px] font-semibold text-dark-bg transition-colors hover:bg-[#388BFD]"
              >
                <Plus size={13} />
                Новый вопрос
              </button>
            )}
          </div>
        </div>
      </div>

      {entries.length === 0 ? (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center px-5 text-center">
          <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg border border-dark-border bg-dark-panel text-lg text-text-muted">
            ?
          </div>
          <h2 className="text-xs font-semibold text-text-main">
            В банке пока нет вопросов
          </h2>
          <p className="mt-2 max-w-72 text-[10px] leading-4 text-text-muted">
            Создайте вопрос в редакторе теста и сохраните его в банк, чтобы
            добавлять в любые тесты и переиспользовать.
          </p>
          <button
            type="button"
            onClick={onNewQuestion}
            className="mt-3 flex h-8 items-center gap-1.5 rounded-md bg-accent px-3 text-[11px] font-semibold text-dark-bg transition-colors hover:bg-[#388BFD]"
          >
            <Plus size={13} />
            Новый вопрос
          </button>
        </div>
      ) : (
        <div className="min-h-0 flex-1 overflow-auto px-5 py-4 md:px-7">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <div className="relative min-w-48 flex-1 sm:max-w-90">
              <Search
                size={13}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted"
              />
              <input
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
                placeholder="Поиск по тексту вопроса..."
                className="h-9 w-full rounded-md border border-dark-border bg-input-bg pl-8 pr-3 text-xs text-text-main outline-none placeholder:text-[#6E7681] focus:border-accent"
              />
            </div>

            <FilterDropdown
              label="Тип вопроса"
              value={typeFilter}
              onChange={(value) => {
                setTypeFilter(value);
                setPage(1);
              }}
              options={[
                { label: 'Все типы', value: 'Все типы' },
                ...questionTypes.map((type) => ({
                  label: type.label,
                  value: type.label,
                })),
              ]}
            />

            <FilterDropdown
              label="Тема"
              value={topicFilter}
              onChange={(value) => {
                setTopicFilter(value);
                setPage(1);
              }}
              options={[
                { label: 'Все темы', value: 'Все темы' },
                ...[...new Set(entries.map((entry) => entry.topic))].map(
                  (topic) => ({ label: topic, value: topic }),
                ),
              ]}
            />

            <FilterDropdown
              label="Использование"
              value={usageFilter}
              onChange={(value) => {
                setUsageFilter(value);
                setPage(1);
              }}
              options={[
                { label: 'Любое использование', value: 'Любое использование' },
                { label: 'Используется', value: 'Используется' },
                { label: 'Не используется', value: 'Не используется' },
              ]}
            />

            <FilterDropdown
              label="Статус"
              value={statusFilter}
              onChange={(value) => {
                setStatusFilter(value);
                setPage(1);
              }}
              options={[
                { label: 'Все статусы', value: 'Все статусы' },
                { label: 'Активен', value: 'Активен' },
                { label: 'Архив', value: 'Архив' },
              ]}
            />
          </div>

          {selectedIds.length > 0 && (
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-md border border-dark-border bg-dark-panel px-3 py-2">
              <span className="text-[10px] text-text-main">
                Выбрано {selectedIds.length} вопросов
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleAddToTest}
                  disabled={selectedEntries.some((entry) => entry.archived)}
                  className="flex h-7 items-center gap-1 rounded bg-accent px-2.5 text-[10px] font-semibold text-dark-bg hover:bg-[#388BFD] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Plus size={12} />
                  Добавить в тест
                </button>
                <button
                  type="button"
                  onClick={handleArchive}
                  className="flex h-7 items-center gap-1 rounded border border-dark-border px-2 text-[10px] text-text-main hover:bg-dark-hover"
                >
                  <Archive size={11} />
                  {selectedAreArchived ? 'Восстановить' : 'В архив'}
                </button>
                <button
                  type="button"
                  onClick={handleDelete}
                  className="flex h-7 items-center gap-1 rounded border border-dark-border px-2 text-[10px] text-[#F85149] hover:bg-dark-hover"
                >
                  <Trash2 size={11} />
                  Удалить
                </button>
              </div>
            </div>
          )}

          <div className="overflow-x-auto rounded-lg border border-dark-border">
            <div className="min-w-[760px]">
              <div className="grid grid-cols-[32px_minmax(250px,1fr)_130px_70px_115px_90px] items-center gap-2 border-b border-dark-border bg-dark-panel px-3 py-2.5">
                <input
                  type="checkbox"
                  aria-label="Выбрать вопросы на странице"
                  checked={
                    pageEntries.length > 0 &&
                    pageEntries.every((entry) => selectedIds.includes(entry.id))
                  }
                  onChange={togglePageSelection}
                  className="h-3.5 w-3.5 accent-[#58A6FF]"
                />
                <span className="text-[9px] font-semibold uppercase tracking-wide text-text-muted">
                  Текст вопроса
                </span>
                <span className="text-[9px] font-semibold uppercase tracking-wide text-text-muted">
                  Тип
                </span>
                <span className="text-[9px] font-semibold uppercase tracking-wide text-text-muted">
                  Баллы
                </span>
                <span className="text-[9px] font-semibold uppercase tracking-wide text-text-muted">
                  Используется в
                </span>
                <span className="text-[9px] font-semibold uppercase tracking-wide text-text-muted">
                  Изменён
                </span>
              </div>

              {pageEntries.map((entry) => (
                <div
                  key={entry.id}
                  className="grid min-h-12 grid-cols-[32px_minmax(250px,1fr)_130px_70px_115px_90px] items-center gap-2 border-b border-dark-border px-3 py-2 last:border-b-0 hover:bg-dark-hover"
                >
                  <input
                    type="checkbox"
                    aria-label={`Выбрать вопрос ${entry.question.title}`}
                    checked={selectedIds.includes(entry.id)}
                    onChange={() => toggleSelected(entry.id)}
                    className="h-3.5 w-3.5 accent-[#58A6FF]"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-[10px] font-medium text-text-main">
                      {entry.question.text || entry.question.title}
                    </p>
                    <p className="mt-0.5 truncate text-[9px] text-text-muted">
                      {entry.topic}
                      {entry.archived && (
                        <span className="ml-1.5 rounded bg-[#302710] px-1.5 py-0.5 text-[#D29922]">
                          архив
                        </span>
                      )}
                    </p>
                  </div>
                  <span className="text-[9px] text-text-main">
                    {questionTypes.find(
                      (type) => type.value === entry.question.type,
                    )?.label ?? entry.question.type}
                  </span>
                  <span className="text-[9px] text-text-main">
                    {entry.question.points}
                  </span>
                  <span className="text-[9px] text-text-muted">
                    {entry.usedIn === 0
                      ? 'Не используется'
                      : `${entry.usedIn} ${entry.usedIn === 1 ? 'тест' : 'теста'}`}
                  </span>
                  <span className="text-[9px] text-text-muted">
                    {formatDate(entry.updatedAt)}
                  </span>
                </div>
              ))}

              {pageEntries.length === 0 && (
                <p className="p-6 text-center text-xs text-text-muted">
                  Вопросы не найдены
                </p>
              )}
            </div>
          </div>

          <div className="mt-3 flex items-center justify-between text-[9px] text-text-muted">
            <span>
              Показано {pageEntries.length} из {filteredEntries.length}
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Предыдущая страница"
                onClick={() => setPage(Math.max(1, currentPage - 1))}
                disabled={currentPage === 1}
                className="flex h-7 w-7 items-center justify-center rounded border border-dark-border disabled:opacity-40"
              >
                <ChevronLeft size={13} />
              </button>
              <span className="px-2">
                {currentPage} / {pageCount}
              </span>
              <button
                type="button"
                aria-label="Следующая страница"
                onClick={() => setPage(Math.min(pageCount, currentPage + 1))}
                disabled={currentPage === pageCount}
                className="flex h-7 w-7 items-center justify-center rounded border border-dark-border disabled:opacity-40"
              >
                <ChevronRight size={13} />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
