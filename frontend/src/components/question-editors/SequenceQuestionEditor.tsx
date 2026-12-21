import { useState } from 'react';
import { X } from 'lucide-react';

import { QuestionEditorSectionHeader } from './QuestionEditorSectionHeader';
import type { SequenceEditorItem } from './QuestionEditorTypes';

export const SequenceQuestionEditor = ({
  items,
  onChange,
  onAdd,
  onRemove,
}: {
  items: SequenceEditorItem[];
  onChange: (items: SequenceEditorItem[]) => void;
  onAdd: () => void;
  onRemove: (id: string) => void;
}) => {
  const [draggedItemId, setDraggedItemId] = useState<string | null>(null);

  const updateItem = (id: string, text: string) =>
    onChange(
      items.map((item) => (item.id === id ? { ...item, text } : item)),
    );

  const reorderItems = (targetId: string) => {
    if (!draggedItemId || draggedItemId === targetId) return;

    const sourceIndex = items.findIndex((item) => item.id === draggedItemId);
    const targetIndex = items.findIndex((item) => item.id === targetId);
    if (sourceIndex < 0 || targetIndex < 0) return;

    const reordered = [...items];
    const [draggedItem] = reordered.splice(sourceIndex, 1);
    reordered.splice(targetIndex, 0, draggedItem);
    onChange(reordered);
    setDraggedItemId(null);
  };

  return (
    <section>
      <QuestionEditorSectionHeader
        title="Элементы"
        buttonLabel="элемент"
        onAdd={onAdd}
      />

      <div className="space-y-1.5">
        {items.map((item, index) => (
          <div
            key={item.id}
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              reorderItems(item.id);
            }}
            className="flex min-h-[38px] items-center gap-2 rounded-md border border-dark-border bg-input-bg px-2"
          >
            <button
              type="button"
              draggable
              aria-label={`Переместить элемент ${index + 1}`}
              onDragStart={(event) => {
                event.dataTransfer.effectAllowed = 'move';
                event.dataTransfer.setData('text/plain', item.id);
                setDraggedItemId(item.id);
              }}
              onDragEnd={() => setDraggedItemId(null)}
              className="shrink-0 cursor-grab text-xs text-text-muted active:cursor-grabbing"
            >
              ≡
            </button>
            <span className="w-4 shrink-0 text-center text-[10px] text-text-muted">
              {index + 1}.
            </span>
            <input
              type="text"
              value={item.text}
              onChange={(event) => updateItem(item.id, event.target.value)}
              placeholder={`Элемент ${index + 1}`}
              className="h-8 min-w-0 flex-1 bg-transparent px-1 text-sm text-text-main outline-none placeholder:text-[#6E7681]"
            />
            <button
              type="button"
              onClick={() => onRemove(item.id)}
              disabled={items.length <= 2}
              title="Удалить элемент"
              aria-label={`Удалить элемент ${index + 1}`}
              className="ml-1 shrink-0 text-text-muted hover:text-[#F85149] disabled:opacity-30"
            >
              <X size={15} />
            </button>
          </div>
        ))}
      </div>
    </section>
  );
};
