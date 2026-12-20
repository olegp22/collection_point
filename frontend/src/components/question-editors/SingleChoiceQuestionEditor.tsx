import { ChoiceOptionsEditor } from './ChoiceOptionsEditor';
import type { ChoiceEditorOption } from './QuestionEditorTypes';

export const SingleChoiceQuestionEditor = ({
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
    multiple={false}
    onChange={onChange}
    onAdd={onAdd}
    onRemove={onRemove}
  />
);
