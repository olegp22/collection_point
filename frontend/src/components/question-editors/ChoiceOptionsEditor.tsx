import { useState } from 'react';
import { X } from 'lucide-react';

import { QuestionEditorSectionHeader } from './QuestionEditorSectionHeader';
import type { ChoiceEditorOption } from './QuestionEditorTypes';

export const ChoiceOptionsEditor = ({
  questionId,
  options,
  multiple,
  onChange,
  onAdd,
  onRemove,
}: {
  questionId: number;
  options: ChoiceEditorOption[];
  multiple: boolean;
  onChange: (options: ChoiceEditorOption[]) => void;
  onAdd: () => void;
  onRemove: (id: string) => void;
}) => {
  const [draggedOptionId, setDraggedOptionId] = useState<string | null>(null);

  const updateOption = (id: string, updates: Partial<ChoiceEditorOption>) =>
    onChange(
      options.map((option) => {
        if (option.id === id) {
          return { ...option, ...updates };
        }
        if (!multiple && updates.correct) {
          return { ...option, correct: false };
        }
        return option;
      }),
    );

  const reorderOptions = (targetId: string) => {
    if (!draggedOptionId || draggedOptionId === targetId) return;

    const sourceIndex = options.findIndex(
      (option) => option.id === draggedOptionId,
    );
    const targetIndex = options.findIndex((option) => option.id === targetId);
    if (sourceIndex < 0 || targetIndex < 0) return;

    const reordered = [...options];
    const [draggedOption] = reordered.splice(sourceIndex, 1);
    reordered.splice(targetIndex, 0, draggedOption);
    onChange(reordered);
    setDraggedOptionId(null);
  };

  return (
    <section>
      <QuestionEditorSectionHeader
        title="Варианты"
        buttonLabel="вариант"
        onAdd={onAdd}
      />

      <div className="space-y-1.5">
        {options.map((option, index) => (
          <div
            key={option.id}
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              reorderOptions(option.id);
            }}
            className="flex min-h-[38px] items-center gap-2 rounded-md border border-dark-border bg-input-bg px-2"
          >
            <button
              type="button"
              draggable
              aria-label={`Переместить вариант ${index + 1}`}
              onDragStart={(event) => {
                event.dataTransfer.effectAllowed = 'move';
                event.dataTransfer.setData('text/plain', option.id);
                setDraggedOptionId(option.id);
              }}
              onDragEnd={() => setDraggedOptionId(null)}
              className="cursor-grab text-xs text-text-muted active:cursor-grabbing"
            >
              ≡
            </button>

            <input
              type={multiple ? 'checkbox' : 'radio'}
              name={`correct-${questionId}`}
              checked={option.correct}
              onChange={() =>
                updateOption(
                  option.id,
                  multiple
                    ? { correct: !option.correct }
                    : { correct: true },
                )
              }
              className="h-3.5 w-3.5 shrink-0 accent-[#58A6FF]"
            />

            <input
              type="text"
              value={option.text}
              onChange={(event) =>
                updateOption(option.id, { text: event.target.value })
              }
              placeholder={`Вариант ${index + 1}`}
              className="h-8 min-w-0 flex-1 bg-transparent px-1 text-sm text-text-main outline-none placeholder:text-[#6E7681]"
            />

            <button
              type="button"
              onClick={() => onRemove(option.id)}
              disabled={options.length <= 2}
              aria-label={`Удалить вариант ${index + 1}`}
              className="text-text-muted transition-colors hover:text-red-400 disabled:opacity-30"
            >
              <X size={15} />
            </button>
          </div>
        ))}
      </div>
    </section>
  );
};
