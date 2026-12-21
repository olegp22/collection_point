import { useState } from 'react';
import { RotateCw } from 'lucide-react';

import type { ParameterizedTask } from '../../data/questionBank';
import { validateParameterizedFormula } from '../../data/questionBank';
import {
  createParameterValues,
  renderParameterizedText,
} from './parameterizedTaskPreviewUtils';

const fieldClass =
  'h-9 w-full rounded-md border border-dark-border bg-input-bg px-2.5 text-xs text-text-main outline-none focus:border-accent';

export const ParameterizedTaskPreview = ({
  text,
  parameterizedTask,
}: {
  text: string;
  parameterizedTask?: ParameterizedTask;
}) => {
  const parameters = parameterizedTask?.parameters ?? [];
  const validation = validateParameterizedFormula(
    parameterizedTask?.answerFormula ?? '',
    parameters,
  );
  const hasFormulaError =
    validation.missingParameters.length > 0 || validation.hasInvalidSyntax;
  const [values, setValues] = useState<Record<string, number>>(() =>
    createParameterValues(parameters),
  );
  const [answer, setAnswer] = useState<number | undefined>();

  if (hasFormulaError) {
    return (
      <p className="mb-3 text-xs font-semibold text-text-muted">
        Формула содержит ошибку — превью недоступно
      </p>
    );
  }

  return (
    <div>
      <h3 className="mb-3 text-xs font-semibold text-text-main">
        {renderParameterizedText(text || 'Текст вопроса', values)}
      </h3>
      <input
        type="number"
        step="any"
        value={answer ?? ''}
        onChange={(event) =>
          setAnswer(
            event.target.value === ''
              ? undefined
              : Number(event.target.value),
          )
        }
        placeholder="Введите число..."
        className={`${fieldClass} number-stepper-input`}
      />
      <div className="mt-1.5 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => {
            setValues(createParameterValues(parameters));
            setAnswer(undefined);
          }}
          className="flex h-7 items-center gap-1 rounded-md border border-dark-border px-2 text-[10px] text-text-main hover:bg-dark-hover"
        >
          <RotateCw size={11} />
          Перегенерировать
        </button>
        <span className="text-[9px] text-text-muted">
          значения:{' '}
          {parameters
            .map(
              (parameter) =>
                `${parameter.name}=${values[parameter.name] ?? '—'}`,
            )
            .join(', ') || 'добавьте параметры'}
        </span>
      </div>
    </div>
  );
};
