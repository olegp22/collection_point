import { Plus } from 'lucide-react';

export const QuestionEditorSectionHeader = ({
  title,
  buttonLabel,
  onAdd,
}: {
  title: string;
  buttonLabel: string;
  onAdd: () => void;
}) => (
  <div className="mb-2 flex items-center justify-between">
    <label className="mb-1.5 block text-[11px] text-text-muted">{title}</label>
    <button
      type="button"
      onClick={onAdd}
      className="flex h-7 items-center gap-1 rounded-md border border-dark-border bg-dark-panel px-2 text-xs text-text-main hover:bg-dark-hover"
    >
      <Plus size={13} />
      {buttonLabel}
    </button>
  </div>
);
