import { useRef, useState } from 'react';
import { Plus, X } from 'lucide-react';

import {
  createDefaultParameterizedTask,
  validateParameterizedFormula,
} from '../../data/questionBank';
import type {
  ParameterizedTask,
  QuestionParameter,
} from '../../data/questionBank';
import { ParameterDialog } from './ParameterDialog';

const fieldClass =
  'h-9 w-full rounded-md border border-dark-border bg-input-bg px-2.5 text-xs text-text-main outline-none focus:border-accent';

export const ParameterizedTaskEditor = ({
  text,
  parameterizedTask,
  onTextChange,
  onChange,
}: {
  text: string;
  parameterizedTask?: ParameterizedTask;
  onTextChange: (text: string) => void;
  onChange: (parameterizedTask: ParameterizedTask) => void;
}) => {
  const task = parameterizedTask ?? createDefaultParameterizedTask();
  const validation = validateParameterizedFormula(
    task.answerFormula,
    task.parameters,
  );
  const hasFormulaError =
    validation.missingParameters.length > 0 || validation.hasInvalidSyntax;
  const [parameterDialog, setParameterDialog] = useState<{
    initialParameter?: QuestionParameter;
  } | null>(null);
  const templateRef = useRef<HTMLTextAreaElement>(null);

  const updateTask = (updates: Partial<ParameterizedTask>) =>
    onChange({ ...task, ...updates });

  const insertParameter = (name: string) => {
    const textarea = templateRef.current;
    if (!textarea) {
      onTextChange(`${text}{${name}}`);
      return;
    }

    const start = textarea.selectionStart ?? text.length;
    const end = textarea.selectionEnd ?? start;
    const token = `{${name}}`;
    onTextChange(`${text.slice(0, start)}${token}${text.slice(end)}`);
    requestAnimationFrame(() => {
      textarea.focus();
      textarea.setSelectionRange(start + token.length, start + token.length);
    });
  };

  const saveParameter = (parameter: QuestionParameter) => {
    const parameters = parameterDialog?.initialParameter
      ? task.parameters.map((item) =>
          item.id === parameter.id ? parameter : item,
        )
      : [...task.parameters, parameter];
    updateTask({ parameters });
    setParameterDialog(null);
  };

  const removeParameter = (id: string) =>
    updateTask({
      parameters: task.parameters.filter((parameter) => parameter.id !== id),
    });

  return (
    <section className="space-y-4">
      <div>
        <label className="mb-1.5 block text-[11px] text-text-muted">
          Текст-шаблон (используйте {'{имя}'} для подстановки)
        </label>
        <textarea
          ref={templateRef}
          value={text}
          onChange={(event) => onTextChange(event.target.value)}
          placeholder="Введите условие задачи и подставляйте параметры"
          rows={3}
          className="min-h-16 w-full resize-y rounded-md border border-dark-border bg-input-bg px-3 py-2 text-sm text-text-main outline-none focus:border-accent"
        />
      </div>

      <div>
        <div className="mb-2 flex items-center justify-between">
          <label className="text-[11px] text-text-muted">Параметры</label>
          <button
            type="button"
            onClick={() => setParameterDialog({})}
            className="flex h-7 items-center gap-1 rounded-md border border-dark-border bg-dark-panel px-2 text-[10px] text-text-main hover:bg-dark-hover"
          >
            <Plus size={12} />
            параметр
          </button>
        </div>

        <div className="space-y-1.5">
          {task.parameters.map((parameter) => (
            <div
              key={parameter.id}
              className="flex min-h-8 items-center gap-2 rounded-md border border-dark-border bg-input-bg px-2"
            >
              <button
                type="button"
                onClick={() => setParameterDialog({ initialParameter: parameter })}
                className="flex min-w-0 flex-1 items-center gap-3 py-1 text-left"
                aria-label={`Изменить параметр ${parameter.name}`}
              >
                <span className="shrink-0 rounded bg-[#102A43] px-1 text-[10px] font-medium text-accent">
                  {'{' + parameter.name + '}'}
                </span>
                <span className="truncate text-[10px] text-text-muted">
                  {parameter.valueType === 'integer' ? 'целое' : 'дробное'} · от{' '}
                  {parameter.minimum} до {parameter.maximum}
                </span>
              </button>
              <button
                type="button"
                onClick={() => removeParameter(parameter.id)}
                aria-label={`Удалить параметр ${parameter.name}`}
                className="shrink-0 text-text-muted hover:text-[#F85149]"
              >
                <X size={13} />
              </button>
              <button
                type="button"
                onClick={() => insertParameter(parameter.name)}
                className="shrink-0 text-[9px] text-accent hover:underline"
              >
                вставить
              </button>
            </div>
          ))}
          {task.parameters.length === 0 && (
            <p className="text-[10px] text-text-muted">
              Добавьте параметр, чтобы создавать разные варианты задачи.
            </p>
          )}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_112px]">
        <div>
          <label className="mb-1.5 block text-[11px] text-text-muted">
            Формула правильного ответа
          </label>
          <input
            value={task.answerFormula}
            onChange={(event) =>
              updateTask({ answerFormula: event.target.value })
            }
            placeholder="Например: {a} + {b} * {n}"
            aria-invalid={hasFormulaError}
            className={`${fieldClass} ${
              hasFormulaError
                ? 'border-[#F85149] focus:border-[#F85149]'
                : ''
            }`}
          />
        </div>
        <div>
          <label className="mb-1.5 block text-[11px] text-text-muted">
            Допуск
          </label>
          <input
            type="number"
            min={0}
            step="any"
            value={task.tolerance}
            onChange={(event) =>
              updateTask({
                tolerance: Math.max(0, Number(event.target.value) || 0),
              })
            }
            className={`${fieldClass} number-stepper-input`}
          />
        </div>
      </div>

      {parameterDialog && (
        <ParameterDialog
          initialParameter={parameterDialog.initialParameter}
          existingParameters={task.parameters}
          onCancel={() => setParameterDialog(null)}
          onSave={saveParameter}
        />
      )}
    </section>
  );
};
