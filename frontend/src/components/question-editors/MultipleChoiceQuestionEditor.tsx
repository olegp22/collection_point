import { ChoiceOptionsEditor } from './ChoiceOptionsEditor';
import type { ChoiceEditorOption } from './QuestionEditorTypes';

export const MultipleChoiceQuestionEditor = ({
  questionId,
  options,
  onChange,
  onAdd,
  onRemove,
}: {
  questionId: number;
  options: ChoiceEditorOption[];
  onChange: (options: ChoiceEditorOption[]) => void;
  onAdd: () => void;
  onRemove: (id: string) => void;
}) => (
  <ChoiceOptionsEditor
    questionId={questionId}
    options={options}
    multiple
    onChange={onChange}
    onAdd={onAdd}
    onRemove={onRemove}
  />
);
