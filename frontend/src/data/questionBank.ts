export type QuestionType =
  | 'single'
  | 'multiple'
  | 'text'
  | 'matching'
  | 'sequence';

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
