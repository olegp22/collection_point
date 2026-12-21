import { useState, type FormEvent } from 'react';

import { ApiError } from '../api/client';
import { createQuestion, type QuestionDetails } from '../api/questions';
import type { QuestionCreatePayload } from '../api/tests';
import {
  createDefaultParameterizedTask,
  validateParameterizedFormula,
  type ParameterizedTask,
  type QuestionType,
} from '../data/questionBank';
import { MatchingQuestionEditor } from './question-editors/MatchingQuestionEditor';
import { MultipleChoiceQuestionEditor } from './question-editors/MultipleChoiceQuestionEditor';
import { ParameterizedTaskEditor } from './question-editors/ParameterizedTaskEditor';
import { ParameterizedTaskMismatchAlert } from './question-editors/ParameterizedTaskMismatchAlert';
import { ParameterizedTaskPreview } from './question-editors/ParameterizedTaskPreview';
import { SequenceQuestionEditor } from './question-editors/SequenceQuestionEditor';
import { SingleChoiceQuestionEditor } from './question-editors/SingleChoiceQuestionEditor';
import { TextAnswerQuestionEditor } from './question-editors/TextAnswerQuestionEditor';
import type {
  ChoiceEditorOption,
  MatchingEditorPair,
  SequenceEditorItem,
} from './question-editors/QuestionEditorTypes';

const questionTypes: { value: QuestionType; label: string }[] = [
  { value: 'single', label: 'Один ответ' },
  { value: 'multiple', label: 'Несколько ответов' },
  { value: 'text', label: 'Текстовый ответ' },
  { value: 'matching', label: 'Соотнесение' },
  { value: 'sequence', label: 'Последовательность' },
  { value: 'parameterized', label: 'Параметризованная задача' },
];

const inputClass =
  'h-9 w-full rounded-md border border-dark-border bg-input-bg px-2.5 text-xs text-text-main outline-none focus:border-accent';
const textareaClass =
  'w-full resize-y rounded-md border border-dark-border bg-input-bg px-2.5 py-2 text-xs text-text-main outline-none placeholder:text-[#6E7681] focus:border-accent';
const labelClass = 'mb-1.5 block text-xs text-text-muted';

let localIdCounter = 0;
const newId = () => `local-${++localIdCounter}`;

const newOption = (correct = false): ChoiceEditorOption => ({ id: newId(), text: '', correct });
const newPair = (): MatchingEditorPair => ({ id: newId(), left: '', right: '' });
const newSequenceItem = (): SequenceEditorItem => ({ id: newId(), text: '' });

const errorMessage = (error: unknown, fallback: string) =>
  error instanceof ApiError ? error.message : fallback;

// Собирает запрос для сервера. Возвращает строку с ошибкой, если данные не заполнены.
const buildPayload = (
  type: QuestionType,
  text: string,
  options: ChoiceEditorOption[],
  textAnswer: string,
  pairs: MatchingEditorPair[],
  sequence: SequenceEditorItem[],
  task: ParameterizedTask,
): QuestionCreatePayload | string => {
  const trimmed = text.trim();
  if (!trimmed) return 'Введите текст вопроса.';

  switch (type) {
    case 'single':
    case 'multiple': {
      const filled = options.filter((option) => option.text.trim());
      if (filled.length < 2) return 'Добавьте минимум два варианта ответа.';
      if (!filled.some((option) => option.correct)) return 'Отметьте хотя бы один правильный вариант.';
      return {
        type: type === 'single' ? 'single_choice' : 'multiple_choice',
        text: trimmed,
        options: filled.map((option) => ({ value: option.text.trim(), is_correct: option.correct })),
      };
    }
    case 'text': {
      // Несколько правильных ответов разделяются точкой с запятой
      const answers = textAnswer.split(';').map((answer) => answer.trim()).filter(Boolean);
      if (answers.length === 0) return 'Укажите правильный ответ.';
      return { type: 'text_input', text: trimmed, correct_answers: answers };
    }
    case 'matching': {
      const filled = pairs.filter((pair) => pair.left.trim() && pair.right.trim());
      if (filled.length < 1) return 'Добавьте хотя бы одну пару.';
      return {
        type: 'matching',
        text: trimmed,
        left_items: filled.map((pair) => ({ value: pair.left.trim() })),
        right_items: filled.map((pair) => ({ value: pair.right.trim() })),
      };
    }
    case 'sequence': {
      const filled = sequence.filter((item) => item.text.trim());
      if (filled.length < 2) return 'Добавьте минимум два элемента.';
      return {
        type: 'ordering',
        text: trimmed,
        items: filled.map((item, index) => ({ value: item.text.trim(), correct_position: index + 1 })),
      };
    }
    case 'parameterized': {
      const validation = validateParameterizedFormula(task.answerFormula, task.parameters);
      if (!task.answerFormula.trim()) return 'Введите формулу ответа.';
      if (validation.hasInvalidSyntax) return 'В формуле ошибка синтаксиса.';
      if (validation.missingParameters.length > 0) {
        return `В формуле используются неизвестные параметры: ${validation.missingParameters.join(', ')}.`;
      }
      return {
        type: 'parameterized_task',
        text: trimmed,
        template: trimmed,
        answer_formula: task.answerFormula.trim(),
        // На сервер уходят только имя, минимум и максимум
        parameters: task.parameters.map((parameter) => ({
          name: parameter.name.trim(),
          min_value: parameter.minimum,
          max_value: parameter.maximum,
        })),
      };
    }
  }
};

export const QuestionCreateForm = ({
  onCreated,
  onCancel,
}: {
  onCreated: (question: QuestionDetails) => void;
  onCancel: () => void;
}) => {
  const [type, setType] = useState<QuestionType>('single');
  const [text, setText] = useState('');
  const [options, setOptions] = useState<ChoiceEditorOption[]>(() => [newOption(true), newOption()]);
  const [textAnswer, setTextAnswer] = useState('');
  const [pairs, setPairs] = useState<MatchingEditorPair[]>(() => [newPair()]);
  const [shuffle, setShuffle] = useState(false);
  const [sequence, setSequence] = useState<SequenceEditorItem[]>(() => [newSequenceItem(), newSequenceItem()]);
  const [task, setTask] = useState<ParameterizedTask>(createDefaultParameterizedTask);
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const payload = buildPayload(type, text, options, textAnswer, pairs, sequence, task);
    if (typeof payload === 'string') {
      setFormError(payload);
      return;
    }

    setFormError('');
    setIsSaving(true);
    try {
      const created = await createQuestion(payload);
      onCreated(created);
    } catch (requestError) {
      setFormError(
        errorMessage(requestError, 'Не удалось создать вопрос. Проверьте данные и попробуйте ещё раз.'),
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4 rounded-lg border border-dark-border bg-dark-panel p-5">
      {formError && (
        <p role="alert" className="rounded-lg border border-[#F85149]/40 bg-[#3D2020] p-3 text-sm text-[#FF7B72]">
          {formError}
        </p>
      )}

      <div>
        <label className={labelClass}>Тип</label>
        <select
          value={type}
          onChange={(event) => {
            setType(event.target.value as QuestionType);
            setFormError('');
          }}
          className={`${inputClass} cursor-pointer`}
        >
          {questionTypes.map((item) => (
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          ))}
        </select>
      </div>

      {type === 'parameterized' ? (
        <>
          <ParameterizedTaskMismatchAlert parameterizedTask={task} />
          <ParameterizedTaskEditor
            text={text}
            parameterizedTask={task}
            onTextChange={setText}
            onChange={setTask}
          />
          <ParameterizedTaskPreview text={text} parameterizedTask={task} />
        </>
      ) : (
        <div>
          <label className={labelClass}>Текст вопроса</label>
          <textarea
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder="Введите текст вопроса"
            rows={3}
            className={textareaClass}
          />
        </div>
      )}

      {type === 'single' && (
        <SingleChoiceQuestionEditor
          questionId={0}
          options={options}
          onChange={setOptions}
          onAdd={() => setOptions((current) => [...current, newOption()])}
          onRemove={(id) => setOptions((current) => current.filter((option) => option.id !== id))}
        />
      )}

      {type === 'multiple' && (
        <MultipleChoiceQuestionEditor
          questionId={0}
          options={options}
          onChange={setOptions}
          onAdd={() => setOptions((current) => [...current, newOption()])}
          onRemove={(id) => setOptions((current) => current.filter((option) => option.id !== id))}
        />
      )}

      {type === 'text' && (
        <div>
          <label className={labelClass}>Правильный ответ (несколько — через «;»)</label>
          <TextAnswerQuestionEditor value={textAnswer} onChange={setTextAnswer} />
        </div>
      )}

      {type === 'matching' && (
        <MatchingQuestionEditor
          pairs={pairs}
          shuffle={shuffle}
          onChange={setPairs}
          onAdd={() => setPairs((current) => [...current, newPair()])}
          onRemove={(id) => setPairs((current) => current.filter((pair) => pair.id !== id))}
          onShuffleChange={setShuffle}
        />
      )}

      {type === 'sequence' && (
        <SequenceQuestionEditor
          items={sequence}
          onChange={setSequence}
          onAdd={() => setSequence((current) => [...current, newSequenceItem()])}
          onRemove={(id) => setSequence((current) => current.filter((item) => item.id !== id))}
        />
      )}

      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg border border-dark-border px-4 py-2 text-sm hover:bg-dark-hover"
        >
          Отмена
        </button>
        <button
          type="submit"
          disabled={isSaving}
          className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-dark-bg hover:bg-[#388BFD] disabled:opacity-50"
        >
          {isSaving ? 'Создаём...' : 'Создать вопрос'}
        </button>
      </div>
    </form>
  );
};
