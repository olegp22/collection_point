export type QuestionType =
  | 'single'
  | 'multiple'
  | 'text'
  | 'matching'
  | 'sequence'
  | 'parameterized';

export interface QuestionParameter {
  id: string;
  name: string;
  valueType: 'integer' | 'decimal';
  minimum: number;
  maximum: number;
  step?: number;
  allowedValues?: number[];
}

export interface ParameterizedTask {
  parameters: QuestionParameter[];
  answerFormula: string;
  tolerance: number;
}

export const createDefaultParameterizedTask = (): ParameterizedTask => ({
  parameters: [],
  answerFormula: '',
  tolerance: 0,
});

const parseParameterizedFormula = (
  formula: string,
  resolveParameter: (name: string) => number | undefined,
): number | undefined => {
  const source = formula.trim();
  if (!source) return undefined;
  const tokens: string[] = [];
  const tokenPattern =
    /\s*(\{[A-Za-z][A-Za-z0-9_]*\}|(?:\d+(?:\.\d*)?|\.\d+)|[()+\-*/%])\s*/gy;
  let position = 0;
  while (position < source.length) {
    tokenPattern.lastIndex = position;
    const match = tokenPattern.exec(source);
    if (!match) return undefined;

    tokens.push(match[1]);
    position = tokenPattern.lastIndex;
  }

  let tokenIndex = 0;
  const parsePrimary = (): number | undefined => {
    const token = tokens[tokenIndex];
    if (!token) return undefined;
    if (token === '(') {
      tokenIndex += 1;
      const value = parseExpression();
      if (value === undefined || tokens[tokenIndex] !== ')') return undefined;
      tokenIndex += 1;
      return value;
    }
    if (/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(token)) {
      tokenIndex += 1;
      return Number(token);
    }
    const parameterMatch = /^\{([A-Za-z][A-Za-z0-9_]*)\}$/.exec(token);
    if (parameterMatch) {
      tokenIndex += 1;
      return resolveParameter(parameterMatch[1]);
    }
    return undefined;
  };
  const parseUnary = (): number | undefined => {
    if (tokens[tokenIndex] === '+' || tokens[tokenIndex] === '-') {
      const operator = tokens[tokenIndex++];
      const value = parseUnary();
      if (value === undefined) return undefined;
      return operator === '-' ? -value : value;
    }
    return parsePrimary();
  };
  const parseTerm = (): number | undefined => {
    let value = parseUnary();
    if (value === undefined) return undefined;
    while (
      tokens[tokenIndex] === '*' ||
      tokens[tokenIndex] === '/' ||
      tokens[tokenIndex] === '%'
    ) {
      const operator = tokens[tokenIndex++];
      const right = parseUnary();
      if (right === undefined) return undefined;
      if (operator === '*') value *= right;
      if (operator === '/') value /= right;
      if (operator === '%') value %= right;
    }
    return value;
  };
  function parseExpression(): number | undefined {
    let value = parseTerm();
    if (value === undefined) return undefined;
    while (tokens[tokenIndex] === '+' || tokens[tokenIndex] === '-') {
      const operator = tokens[tokenIndex++];
      const right = parseTerm();
      if (right === undefined) return undefined;
      value += operator === '+' ? right : -right;
    }
    return value;
  }

  if (tokens.length === 0) return undefined;
  const value = parseExpression();
  if (
    tokenIndex !== tokens.length ||
    value === undefined ||
    !Number.isFinite(value)
  ) {
    return undefined;
  }
  return value;
};

export const validateParameterizedFormula = (
  formula: string,
  parameters: QuestionParameter[],
) => {
  const existingNames = new Set(
    parameters.map((parameter) => parameter.name.toLowerCase()),
  );
  const referencedNames = formula.matchAll(/\{([A-Za-z][A-Za-z0-9_]*)\}/g);
  const missingParameters = [
    ...new Set(
      [...referencedNames]
        .map((match) => match[1])
        .filter((name) => !existingNames.has(name.toLowerCase())),
    ),
  ];
  const source = formula.trim();
  const hasInvalidSyntax =
    source.length > 0 &&
    parseParameterizedFormula(formula, () => 1) === undefined;

  return {
    missingParameters,
    hasInvalidSyntax,
  };
};

export interface Answer {
  id: number;
  text: string;
  correct: boolean;
}

export interface MatchingPair {
  id: number;
  left: string;
  right: string;
}

export interface SequenceItem {
  id: number;
  text: string;
}

export interface Question {
  id: number;
  title: string;
  type: QuestionType;
  text: string;
  answers: Answer[];
  pairs: MatchingPair[];
  sequenceItems: SequenceItem[];
  shuffle: boolean;
  points: number;
  required: boolean;
  parameterizedTask?: ParameterizedTask;
  bankSourceKey?: string;
}

export interface QuestionBankEntry {
  id: string;
  sourceKey?: string;
  question: Question;
  topic: string;
  usedIn: number;
  usedInTests?: {
    id: string;
    title: string;
    speciality?: string;
    questionCount?: number;
  }[];
  updatedAt: string;
  archived: boolean;
}

export const QUESTION_BANK_STORAGE_KEY = 'testcore_question_bank';

export const questionTypes: { value: QuestionType; label: string }[] = [
  { value: 'single', label: 'Один ответ' },
  { value: 'multiple', label: 'Несколько ответов' },
  { value: 'text', label: 'Текстовый ответ' },
  { value: 'matching', label: 'Соотнесение' },
  { value: 'sequence', label: 'Последовательность' },
  { value: 'parameterized', label: 'Параметризованная задача' },
];

export const getQuestionBank = (): QuestionBankEntry[] => {
  try {
    const saved = localStorage.getItem(QUESTION_BANK_STORAGE_KEY);

    if (saved) {
      const parsed: unknown = JSON.parse(saved);

      if (Array.isArray(parsed)) {
        return parsed.map((entry) => {
          if (typeof entry !== 'object' || entry === null) {
            return entry as QuestionBankEntry;
          }

          const legacyEntry = entry as {
            question?: { type?: unknown };
          };
          if (legacyEntry.question?.type !== 'number') {
            return entry as QuestionBankEntry;
          }

          const bankEntry = entry as QuestionBankEntry;
          return {
            ...bankEntry,
            question: { ...bankEntry.question, type: 'text' },
          };
        });
      }
    }
  } catch (error) {
    console.error('Ошибка загрузки банка вопросов:', error);
  }

  return [];
};

export const saveQuestionBank = (entries: QuestionBankEntry[]) => {
  localStorage.setItem(QUESTION_BANK_STORAGE_KEY, JSON.stringify(entries));
};
