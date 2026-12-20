
import type { ParameterizedTask } from './questionBank';

export interface TestOption {
  id: string;
  text: string;
  isCorrect: boolean;
}

export interface MatchPair {
  id: string;
  left: string;
  right: string;
}

export interface SequenceItem {
  id: string;
  text: string;
}

export interface TestQuestion {
  id: number;
  text: string;
  type:
    | 'single'
    | 'multiple'
    | 'text'
    | 'matching'
    | 'sequence'
    | 'parameterized';
  options: TestOption[];
  expectedAnswer?: string;
  parameterizedTask?: ParameterizedTask;
  points: number;
  isRequired: boolean;
  pairs?: MatchPair[];
  sequenceItems?: SequenceItem[];
  shuffleRight?: boolean;
  bankSourceKey?: string;
}

export interface TestLibraryItem {
  id: number;
  title: string;
  subtitle: string;
  icon: string;
  questionsCount: number;
  usedIn: number | null;
  modifiedDate: string;
  description?: string;
  speciality?: string;
  status?: string;
  instruction?: string;
  questions?: TestQuestion[];
}

export const mockTestsLibraryData: TestLibraryItem[] = [
  {
    id: 1,
    title: 'Основы алгоритмов',
    subtitle: 'Тест на базовые структуры данных',
    icon: '🧩',
    questionsCount: 5,
    usedIn: 2,
    modifiedDate: '15.05.2025',
    description:
      'Тест на базовые структуры данных: массивы, списки, деревья и алгоритмы сортировки.',
    speciality: 'Аналитик',
    status: 'Опубликован',
    instruction:
      '1. Внимательно читайте условия.\n2. На тест отводится 30 минут.\n3. Можно возвращаться к вопросам.\n4. Обязательные отмечены ★.',
    questions: [
      {
        id: 1,
        text: 'Бинарный поиск',
        type: 'single',
        points: 5,
        isRequired: true,
        options: [
          {
            id: 'o1',
            text: 'Работает только с отсортированным массивом',
            isCorrect: true,
          },
          { id: 'o2', text: 'Имеет сложность O(n)', isCorrect: false },
        ],
      },
      {
        id: 2,
        text: 'Выберите сортировки O(n log n)',
        type: 'multiple',
        points: 8,
        isRequired: false,
        options: [
          { id: 'o1', text: 'Быстрая сортировка', isCorrect: true },
          { id: 'o2', text: 'Слиянием', isCorrect: true },
          { id: 'o3', text: 'Пузырьком', isCorrect: false },
          { id: 'o4', text: 'Вставками', isCorrect: false },
        ],
      },
      {
        id: 3,
        text: 'Соотнесите структуру и порядок работы',
        type: 'matching',
        points: 6,
        isRequired: false,
        options: [],
        pairs: [
          { id: 'p1', left: 'Стек', right: 'LIFO' },
          { id: 'p2', left: 'Очередь', right: 'FIFO' },
          { id: 'p3', left: 'Дерево', right: 'Иерархия' },
        ],
        shuffleRight: true,
      },
      {
        id: 4,
        text: 'Расставьте этапы быстрой сортировки по порядку',
        type: 'sequence',
        points: 8,
        isRequired: false,
        options: [],
        sequenceItems: [
          { id: 's1', text: 'Выбор опорного элемента' },
          { id: 's2', text: 'Разбиение массива' },
          { id: 's3', text: 'Рекурсивная сортировка частей' },
        ],
      },
      {
        id: 5,
        text: 'Что такое алгоритм Дейкстры?',
        type: 'single',
        points: 6,
        isRequired: false,
        options: [
          {
            id: 'o1',
            text: 'Алгоритм поиска кратчайшего пути',
            isCorrect: true,
          },
          { id: 'o2', text: 'Структура данных', isCorrect: false },
        ],
      },
    ],
  },
  {
    id: 2,
    title: 'SQL для аналитика',
    subtitle: 'SELECT, JOIN, агрегаты',
    icon: '📊',
    questionsCount: 0,
    usedIn: 1,
    modifiedDate: '14.05.2025',
    description:
      'Проверка знаний основ SQL: написание запросов с использованием SELECT, JOIN и агрегатных функций.',
    speciality: 'Аналитик',
    status: 'Опубликован',
    instruction:
      '1. В тесте 10 вопросов.\n2. Время на прохождение — 20 минут.\n3. Можно использовать черновик.\n4. Запрещено пользоваться поисковиками.',
    questions: [],
  },
  {
    id: 3,
    title: 'Python: базовый',
    subtitle: 'Синтаксис, типы, функции',
    icon: '🐍',
    questionsCount: 0,
    usedIn: null,
    modifiedDate: '10.05.2025',
    description:
      'Базовый тест по языку Python: типы данных, циклы, функции и работа с коллекциями.',
    speciality: 'Программист',
    status: 'Черновик',
    instruction:
      '1. Внимательно читайте код перед ответом.\n2. На тест отводится 45 минут.\n3. Каждый вопрос оценивается в 1 балл.',
    questions: [],
  },
  {
    id: 4,
    title: 'Управление командой',
    subtitle: 'Менеджмент, коммуникация',
    icon: '👥',
    questionsCount: 0,
    usedIn: 1,
    modifiedDate: '05.05.2025',
    description:
      'Тест на знание основ менеджмента, методов коммуникации в команде и разрешения конфликтов.',
    speciality: 'Тимлид',
    status: 'Архив',
    instruction:
      '1. Тест состоит из 25 вопросов.\n2. Время не ограничено.\n3. Можно менять ответы до завершения теста.',
    questions: [],
  },
];

const STORAGE_KEY = 'testcore_tests';

export const getTestsLibraryData = (): TestLibraryItem[] => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);

    if (saved) {
      const parsed = JSON.parse(saved);

      if (Array.isArray(parsed)) {
        const tests = parsed.map((test: unknown) => {
          if (typeof test !== 'object' || test === null) return test;

          const record = test as Record<string, unknown>;
          const questions = Array.isArray(record.questions)
            ? record.questions.map((question: unknown) => {
                if (typeof question !== 'object' || question === null) {
                  return question;
                }

                const questionRecord = question as Record<string, unknown>;
                return questionRecord.type === 'number'
                  ? { ...questionRecord, type: 'text' }
                  : question;
              })
            : record.questions;

          return { ...record, questions };
        });

        return tests as TestLibraryItem[];
      }
    }
  } catch (error) {
    console.error('Ошибка загрузки библиотеки тестов:', error);
  }

  return mockTestsLibraryData;
};

export const saveTestsLibraryData = (tests: TestLibraryItem[]) => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(tests));
};

export const getTestById = (id: number): TestLibraryItem | undefined => {
  return getTestsLibraryData().find((test) => test.id === id);
};

export const saveTestLibraryItem = (
  updatedTest: TestLibraryItem,
): TestLibraryItem[] => {
  const tests = getTestsLibraryData();

  const updatedTests = tests.map((test) =>
    test.id === updatedTest.id ? updatedTest : test,
  );

  saveTestsLibraryData(updatedTests);

  return updatedTests;
};
