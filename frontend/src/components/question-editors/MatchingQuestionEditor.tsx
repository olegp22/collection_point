import { X } from 'lucide-react';

import { QuestionEditorSectionHeader } from './QuestionEditorSectionHeader';
import type { MatchingEditorPair } from './QuestionEditorTypes';

const inputClass =
  'h-[34px] w-full rounded-md border border-dark-border bg-input-bg px-3 text-sm text-text-main outline-none focus:border-accent';

export const MatchingQuestionEditor = ({
  pairs,
  shuffle,
  onChange,
  onAdd,
  onRemove,
  onShuffleChange,
}: {
  pairs: MatchingEditorPair[];
  shuffle: boolean;
  onChange: (pairs: MatchingEditorPair[]) => void;
  onAdd: () => void;
  onRemove: (id: string) => void;
  onShuffleChange: (shuffle: boolean) => void;
}) => {
  const updatePair = (id: string, updates: Partial<MatchingEditorPair>) =>
    onChange(
      pairs.map((pair) => (pair.id === id ? { ...pair, ...updates } : pair)),
    );

  return (
    <section>
      <QuestionEditorSectionHeader
        title="Пары"
        buttonLabel="пара"
        onAdd={onAdd}
      />

      <div className="space-y-1.5">
        {pairs.map((pair) => (
          <div key={pair.id} className="flex items-center gap-2">
            <input
              type="text"
              value={pair.left}
              onChange={(event) =>
                updatePair(pair.id, { left: event.target.value })
              }
              placeholder="Элемент"
              className={`${inputClass} min-w-0 flex-1`}
            />
            <span className="shrink-0 text-text-muted">⇄</span>
            <input
              type="text"
              value={pair.right}
              onChange={(event) =>
                updatePair(pair.id, { right: event.target.value })
              }
              placeholder="Соответствие"
              className={`${inputClass} min-w-0 flex-1`}
            />
            <button
              type="button"
              onClick={() => onRemove(pair.id)}
              disabled={pairs.length <= 2}
              title="Удалить пару"
              aria-label="Удалить пару"
              className="shrink-0 text-text-muted transition-colors hover:text-red-400 disabled:opacity-30"
            >
              <X size={15} />
            </button>
          </div>
        ))}
      </div>

      <label className="mt-4 flex cursor-pointer items-center gap-2 text-xs text-text-muted">
        <input
          type="checkbox"
          checked={shuffle}
          onChange={(event) => onShuffleChange(event.target.checked)}
          className="h-3.5 w-3.5 accent-[#58A6FF]"
        />
        перемешать правую колонку
      </label>
    </section>
  );
};
