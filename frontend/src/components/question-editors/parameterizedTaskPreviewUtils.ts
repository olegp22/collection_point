import type { QuestionParameter } from '../../data/questionBank';

export const createParameterValues = (parameters: QuestionParameter[]) =>
  Object.fromEntries(
    parameters.map((parameter) => {
      const allowedValues = parameter.allowedValues?.filter(
        (value) =>
          value >= parameter.minimum &&
          value <= parameter.maximum &&
          (parameter.valueType !== 'integer' || Number.isInteger(value)),
      );

      if (allowedValues?.length) {
        return [
          parameter.name,
          allowedValues[Math.floor(Math.random() * allowedValues.length)],
        ];
      }

      const step =
        parameter.step ??
        (parameter.valueType === 'integer' ? 1 : undefined);
      if (step) {
        const steps = Math.floor(
          (parameter.maximum - parameter.minimum) / step,
        );
        const value =
          parameter.minimum + Math.floor(Math.random() * (steps + 1)) * step;
        return [
          parameter.name,
          parameter.valueType === 'integer'
            ? Math.round(value)
            : Number(value.toFixed(6)),
        ];
      }

      return [
        parameter.name,
        Number(
          (
            parameter.minimum +
            Math.random() * (parameter.maximum - parameter.minimum)
          ).toFixed(4),
        ),
      ];
    }),
  ) as Record<string, number>;

export const renderParameterizedText = (
  text: string,
  values: Record<string, number>,
) => {
  const valuesByName = new Map(
    Object.entries(values).map(([name, value]) => [name.toLowerCase(), value]),
  );

  return text.replace(/\{([A-Za-z][A-Za-z0-9_]*)\}/g, (token, name: string) => {
    const value = valuesByName.get(name.toLowerCase());
    return value === undefined ? token : String(value);
  });
};
