import { useEffect, useState } from 'react';

import { NumberStepper } from '../NumberStepper';
import type { QuestionParameter } from '../../data/questionBank';

type ParameterDraft = {
  id?: string;
  name: string;
  valueType: QuestionParameter['valueType'];
  minimum: string;
  maximum: string;
  step?: number;
  allowedValues: string;
};

const fieldClass =
  'h-9 w-full rounded-md border border-dark-border bg-input-bg px-2.5 text-xs text-text-main outline-none focus:border-accent';

const createParameterId = () =>
  `parameter-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

export const ParameterDialog = ({
  initialParameter,
  existingParameters,
  onCancel,
  onSave,
}: {
  initialParameter?: QuestionParameter;
  existingParameters: QuestionParameter[];
  onCancel: () => void;
  onSave: (parameter: QuestionParameter) => void;
}) => {
  const [draft, setDraft] = useState<ParameterDraft>(() =>
    initialParameter
      ? {
          id: initialParameter.id,
          name: initialParameter.name,
          valueType: initialParameter.valueType,
          minimum: String(initialParameter.minimum),
          maximum: String(initialParameter.maximum),
          step: initialParameter.step,
          allowedValues: initialParameter.allowedValues?.join(', ') ?? '',
        }
      : {
          name: '',
          valueType: 'integer',
          minimum: '1',
          maximum: '10',
          allowedValues: '',
        },
  );
  const [validationError, setValidationError] = useState('');

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCancel();
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onCancel]);

  const saveParameter = () => {
    const name = draft.name.trim();
    const minimum = Number(draft.minimum);
    const maximum = Number(draft.maximum);
    if (!/^[A-Za-z][A-Za-z0-9_]*$/.test(name)) {
      setValidationError(
        'Имя должно начинаться с латинской буквы и содержать только латинские буквы, цифры и _.',
      );
      return;
    }
    if (
      existingParameters.some(
        (parameter) =>
          parameter.id !== draft.id &&
          parameter.name.toLowerCase() === name.toLowerCase(),
      )
    ) {
      setValidationError('Параметр с таким именем уже существует.');
      return;
    }
    if (
      !Number.isFinite(minimum) ||
      !Number.isFinite(maximum) ||
      !draft.minimum.trim() ||
      !draft.maximum.trim() ||
      minimum > maximum
    ) {
      setValidationError(
        'Укажите корректные границы: минимум не должен превышать максимум.',
      );
      return;
    }
    if (
      draft.valueType === 'integer' &&
      (!Number.isInteger(minimum) || !Number.isInteger(maximum))
    ) {
      setValidationError('Для целого числа границы должны быть целыми.');
      return;
    }

    const allowedValuesInput = draft.allowedValues.trim();
    const parameter: QuestionParameter = {
      id: draft.id ?? createParameterId(),
      name,
      valueType: draft.valueType,
      minimum,
      maximum,
    };
    if (draft.step !== undefined) {
      if (
        !Number.isFinite(draft.step) ||
        draft.step <= 0 ||
        (draft.valueType === 'integer' && !Number.isInteger(draft.step))
      ) {
        setValidationError(
          'Шаг должен быть положительным числом и соответствовать выбранному типу.',
        );
        return;
      }
      parameter.step = draft.step;
    }
    if (allowedValuesInput) {
      if (draft.step !== undefined) {
        setValidationError(
          'Укажите шаг или допустимые значения, но не оба варианта одновременно.',
        );
        return;
      }
      const parts = allowedValuesInput
        .split(',')
        .map((value) => value.trim());
      const values = parts.map(Number);
      if (
        parts.some((part) => !part) ||
        values.some((value) => !Number.isFinite(value))
      ) {
        setValidationError('Укажите список числовых значений через запятую.');
        return;
      }
      if (
        values.some(
          (value) =>
            value < minimum ||
            value > maximum ||
            (draft.valueType === 'integer' && !Number.isInteger(value)),
        )
      ) {
        setValidationError(
          'Допустимые значения должны попадать в диапазон и соответствовать выбранному типу.',
        );
        return;
      }
      parameter.allowedValues = [...new Set(values)];
    }

    onSave(parameter);
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onCancel();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="parameter-dialog-title"
        className="w-full max-w-[405px] rounded-lg border border-dark-border bg-dark-panel shadow-2xl"
      >
        <header className="flex items-center justify-between border-b border-dark-border px-4 py-3.5">
          <div>
            <h2
              id="parameter-dialog-title"
              className="text-xs font-semibold text-text-main"
            >
              {initialParameter ? 'Редактировать параметр' : 'Новый параметр'}
            </h2>
            <p className="mt-1 text-[9px] text-text-muted">
              переменная для подстановки в текст и формулу
            </p>
          </div>
          <button
            type="button"
            aria-label="Закрыть"
            onClick={onCancel}
            className="flex h-6 w-6 items-center justify-center rounded border border-dark-border text-text-muted hover:text-text-main"
          >
            ×
          </button>
        </header>

        <div className="space-y-3 px-4 py-4">
          <div className="grid grid-cols-2 gap-3">
            <label className="text-[10px] text-text-muted">
              Имя (латиница)
              <input
                autoFocus
                value={draft.name}
                onChange={(event) =>
                  setDraft({ ...draft, name: event.target.value })
                }
                placeholder="x"
                className={`${fieldClass} mt-1`}
              />
            </label>
            <label className="text-[10px] text-text-muted">
              Тип
              <select
                value={draft.valueType}
                onChange={(event) =>
                  setDraft({
                    ...draft,
                    valueType: event.target.value as QuestionParameter['valueType'],
                  })
                }
                className={`${fieldClass} mt-1`}
              >
                <option value="integer">Целое число</option>
                <option value="decimal">Дробное число</option>
              </select>
            </label>
            <label className="text-[10px] text-text-muted">
              Минимум
              <NumberStepper
                value={draft.minimum.trim() ? Number(draft.minimum) : Number.NaN}
                min={-Number.MAX_VALUE}
                step={draft.valueType === 'integer' ? 1 : 0.01}
                onChange={(minimum) =>
                  setDraft({
                    ...draft,
                    minimum: Number.isFinite(minimum) ? String(minimum) : '',
                  })
                }
                className="mt-1 h-9 w-full"
              />
            </label>
            <label className="text-[10px] text-text-muted">
              Максимум
              <NumberStepper
                value={draft.maximum.trim() ? Number(draft.maximum) : Number.NaN}
                min={-Number.MAX_VALUE}
                step={draft.valueType === 'integer' ? 1 : 0.01}
                onChange={(maximum) =>
                  setDraft({
                    ...draft,
                    maximum: Number.isFinite(maximum) ? String(maximum) : '',
                  })
                }
                className="mt-1 h-9 w-full"
              />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="text-[10px] text-text-muted">
              Шаг
              <NumberStepper
                value={draft.step ?? Number.NaN}
                min={draft.valueType === 'integer' ? 1 : 0.000001}
                step={draft.valueType === 'integer' ? 1 : 0.01}
                onChange={(step) =>
                  setDraft({
                    ...draft,
                    step: Number.isFinite(step) ? step : undefined,
                    ...(Number.isFinite(step) && { allowedValues: '' }),
                  })
                }
                className="mt-1 h-9 w-full"
              />
            </label>
            <label className="text-[10px] text-text-muted">
              Допустимые значения
              <input
                value={draft.allowedValues}
                onChange={(event) =>
                  setDraft({
                    ...draft,
                    allowedValues: event.target.value,
                    ...(event.target.value.trim() && { step: undefined }),
                  })
                }
                placeholder="1, 3, 5"
                className={`${fieldClass} mt-1`}
              />
            </label>
          </div>
          <p className="text-[9px] text-text-muted">
            Оставьте шаг и список пустыми для любых значений в диапазоне.
          </p>
          {validationError && (
            <p role="alert" className="text-[10px] text-[#F85149]">
              {validationError}
            </p>
          )}
        </div>

        <footer className="flex justify-end gap-2 border-t border-dark-border px-4 py-3">
          <button
            type="button"
            onClick={onCancel}
            className="h-7 rounded border border-dark-border px-3 text-[10px] text-text-main hover:bg-dark-hover"
          >
            Отмена
          </button>
          <button
            type="button"
            onClick={saveParameter}
            className="h-7 rounded bg-accent px-3 text-[10px] font-semibold text-dark-bg hover:bg-[#388BFD]"
          >
            {initialParameter ? 'Сохранить' : 'Добавить параметр'}
          </button>
        </footer>
      </section>
    </div>
  );
};
