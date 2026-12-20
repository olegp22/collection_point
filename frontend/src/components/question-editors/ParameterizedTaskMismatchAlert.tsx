import type { ParameterizedTask } from '../../data/questionBank';
import { validateParameterizedFormula } from '../../data/questionBank';

export const ParameterizedTaskMismatchAlert = ({
  parameterizedTask,
}: {
  parameterizedTask?: ParameterizedTask;
}) => {
  const validation = validateParameterizedFormula(
    parameterizedTask?.answerFormula ?? '',
    parameterizedTask?.parameters ?? [],
  );

  if (validation.missingParameters.length === 0 && !validation.hasInvalidSyntax) {
    return null;
  }

  return (
    <div
      role="alert"
      className="rounded-md border border-[#F85149] bg-[#2D1117] px-3 py-2 text-[10px] leading-4 text-[#F85149]"
    >
      {validation.missingParameters.length > 0
        ? 'Формула ссылается на несуществующий параметр. Добавьте параметр или исправьте формулу.'
        : 'Формула задана неверно. Используйте параметры, числа и арифметические знаки.'}
    </div>
  );
};
