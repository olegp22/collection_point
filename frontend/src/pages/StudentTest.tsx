import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Check,
  ChevronDown,
  ChevronUp,
  X,
} from 'lucide-react';

import type { StudentResultData } from './StudentResult';

// =====================================================
// ТИПЫ
// =====================================================

type QuestionType = 'single' | 'multiple' | 'matching' | 'sequence';

interface Option {
  id: string;
  text: string;
}

interface Pair {
  id: string;
  left: string;
  right: string;
}

interface SeqItem {
  id: string;
  text: string;
}

interface Question {
  id: number;
  number: number;
  type: QuestionType;
  text: string;
  points: number;
  isRequired: boolean;
  options?: Option[];
  pairs?: Pair[];
  sequenceItems?: SeqItem[];
}

type Answers = Record<number, string | string[]>;
type MatchingAnswers = Record<number, Record<string, string>>;
type SequenceAnswers = Record<number, string[]>;

interface TestStep {
  id: string;
  questions: number[];
}

// =====================================================
// ЛОКАЛЬНЫЕ ДАННЫЕ (20 вопросов)
// =====================================================

const createOptions = (questionId: number, texts: string[]): Option[] =>
  texts.map((text, index) => ({
    id: `${questionId}-${index + 1}`,
    text,
  }));

const questions: Question[] = [
  {
    id: 1,
    number: 1,
    type: 'single',
    text: 'Что такое алгоритм?',
    points: 5,
    isRequired: true,
    options: createOptions(1, [
      'Последовательность действий для решения задачи',
      'Язык программирования',
      'Набор случайных команд',
    ]),
  },
  {
    id: 2,
    number: 2,
    type: 'single',
    text: 'Какова основная характеристика алгоритма?',
    points: 5,
    isRequired: false,
    options: createOptions(2, [
      'Определённость',
      'Цвет интерфейса',
      'Количество файлов',
    ]),
  },
  {
    id: 3,
    number: 3,
    type: 'single',
    text: 'Что такое бинарный поиск?',
    points: 5,
    isRequired: true,
    options: createOptions(3, [
      'Алгоритм поиска в отсортированном массиве',
      'Алгоритм сортировки',
      'Структура данных',
    ]),
  },
  {
    id: 4,
    number: 4,
    type: 'multiple',
    text: 'Выберите сортировки O(n log n)',
    points: 8,
    isRequired: false,
    options: createOptions(4, [
      'Быстрая сортировка',
      'Слиянием',
      'Пузырьком',
      'Пирамидальная',
    ]),
  },
  {
    id: 5,
    number: 5,
    type: 'single',
    text: 'Какая структура данных работает по принципу LIFO?',
    points: 5,
    isRequired: true,
    options: createOptions(5, ['Стек', 'Очередь', 'Массив']),
  },
  {
    id: 6,
    number: 6,
    type: 'single',
    text: 'Какова сложность линейного поиска?',
    points: 5,
    isRequired: false,
    options: createOptions(6, ['O(1)', 'O(log n)', 'O(n)']),
  },
  {
    id: 7,
    number: 7,
    type: 'single',
    text: 'Какой алгоритм использует рекурсию?',
    points: 5,
    isRequired: false,
    options: createOptions(7, [
      'Быстрая сортировка',
      'Линейный поиск',
      'Последовательный перебор',
    ]),
  },
  {
    id: 8,
    number: 8,
    type: 'matching',
    text: 'Сопоставьте элементы',
    points: 6,
    isRequired: false,
    pairs: [
      { id: 'p1', left: 'Стек', right: 'LIFO' },
      { id: 'p2', left: 'Очередь', right: 'FIFO' },
      { id: 'p3', left: 'Дерево', right: 'Иерархия' },
    ],
  },
  {
    id: 9,
    number: 9,
    type: 'sequence',
    text: 'Расставьте по порядку',
    points: 6,
    isRequired: false,
    sequenceItems: [
      { id: 's1', text: 'Выбор опорного' },
      { id: 's2', text: 'Разбиение' },
      { id: 's3', text: 'Рекурсия' },
    ],
  },
  {
    id: 10,
    number: 10,
    type: 'single',
    text: 'Что такое массив?',
    points: 5,
    isRequired: false,
    options: createOptions(10, [
      'Структура данных для хранения элементов',
      'Алгоритм поиска',
      'Тип цикла',
    ]),
  },
  {
    id: 11,
    number: 11,
    type: 'multiple',
    text: 'Какие структуры данных являются линейными?',
    points: 8,
    isRequired: false,
    options: createOptions(11, [
      'Массив',
      'Связный список',
      'Дерево',
      'Очередь',
    ]),
  },
  {
    id: 12,
    number: 12,
    type: 'single',
    text: 'Что такое рекурсия?',
    points: 5,
    isRequired: false,
    options: createOptions(12, [
      'Вызов функции самой себя',
      'Сортировка массива',
      'Создание переменной',
    ]),
  },
  {
    id: 13,
    number: 13,
    type: 'single',
    text: 'Какая структура работает по принципу FIFO?',
    points: 5,
    isRequired: false,
    options: createOptions(13, ['Очередь', 'Стек', 'Дерево']),
  },
  {
    id: 14,
    number: 14,
    type: 'multiple',
    text: 'Выберите основные операции со стеком',
    points: 8,
    isRequired: false,
    options: createOptions(14, ['Push', 'Pop', 'Sort', 'Peek']),
  },
  {
    id: 15,
    number: 15,
    type: 'single',
    text: 'Что такое сложность алгоритма?',
    points: 5,
    isRequired: false,
    options: createOptions(15, [
      'Оценка ресурсов алгоритма',
      'Количество строк кода',
      'Название программы',
    ]),
  },
  {
    id: 16,
    number: 16,
    type: 'single',
    text: 'Что означает O(1)?',
    points: 5,
    isRequired: false,
    options: createOptions(16, [
      'Константная сложность',
      'Линейная сложность',
      'Квадратичная сложность',
    ]),
  },
  {
    id: 17,
    number: 17,
    type: 'multiple',
    text: 'Какие алгоритмы используют разделяй и властвуй?',
    points: 8,
    isRequired: false,
    options: createOptions(17, [
      'Быстрая сортировка',
      'Сортировка слиянием',
      'Линейный поиск',
      'Бинарный поиск',
    ]),
  },
  {
    id: 18,
    number: 18,
    type: 'single',
    text: 'Что такое узел дерева?',
    points: 5,
    isRequired: false,
    options: createOptions(18, [
      'Элемент структуры дерева',
      'Элемент массива',
      'Команда цикла',
    ]),
  },
  {
    id: 19,
    number: 19,
    type: 'single',
    text: 'Какой обход дерева посещает сначала корень?',
    points: 5,
    isRequired: false,
    options: createOptions(19, [
      'Прямой обход',
      'Обратный обход',
      'Симметричный обход',
    ]),
  },
  {
    id: 20,
    number: 20,
    type: 'multiple',
    text: 'Какие из перечисленных алгоритмов относятся к сортировкам?',
    points: 8,
    isRequired: false,
    options: createOptions(20, [
      'Быстрая сортировка',
      'Сортировка пузырьком',
      'Бинарный поиск',
      'Сортировка слиянием',
    ]),
  },
];

// =====================================================
// НАСТРОЙКИ ТЕСТА
// =====================================================

const TOTAL_QUESTIONS = 20;
const TIME_LIMIT_MIN = 30;
const INITIAL_TIME = TIME_LIMIT_MIN * 60;
const PASSING_SCORE = 70;

const ADDITIONAL_TEST = {
  id: 2,
  title: 'SQL для аналитика',
  deadline: 'до 20.05.2025 · 3 дня',
};

// =====================================================
// ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ
// =====================================================

const formatTime = (seconds: number) => {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;

  return `${String(minutes).padStart(2, '0')}:${String(
    remainingSeconds,
  ).padStart(2, '0')}`;
};

const getInitialSteps = (): TestStep[] => {
  const result: TestStep[] = [];

  for (let i = 0; i < questions.length; i++) {
    const question = questions[i];

    if (
      question.type === 'matching' &&
      questions[i + 1]?.type === 'sequence'
    ) {
      result.push({
        id: 'paired-8-9',
        questions: [question.id, questions[i + 1].id],
      });

      i++;
    } else {
      result.push({
        id: String(question.id),
        questions: [question.id],
      });
    }
  }

  return result;
};

const steps = getInitialSteps();

// =====================================================
// ЛОКАЛЬНАЯ ШАПКА
// =====================================================

const TestHeader = ({
  timer,
  progressPercent,
  counter,
}: {
  timer: string;
  progressPercent: number;
  counter: string;
}) => (
  <header className="h-17 shrink-0 flex items-center justify-between px-7 border-b border-dark-border bg-[#161B22] relative z-20">

    <div className="flex items-center gap-3 min-w-55">
      <div className="w-8 h-8 rounded-lg bg-accent flex items-center justify-center">
        <svg viewBox="0 0 24 24" className="w-5 h-5">
          <polygon
            points="12,2 20,7 20,17 12,22 4,17 4,7"
            fill="#0D1117"
          />
        </svg>
      </div>

      <span className="font-semibold text-base">
        testcore
      </span>
    </div>

    <div className="flex items-center gap-4">
      <span className="text-sm font-semibold tabular-nums text-text-main">
        {timer}
      </span>

      <div className="h-1.5 w-12 overflow-hidden rounded-full bg-dark-border">
        <div
          className="h-full rounded-full bg-accent transition-all duration-200"
          style={{
            width: `${Math.min(100, Math.max(0, progressPercent))}%`,
          }}
        />
      </div>

      <span className="text-xs tabular-nums text-text-muted">
        {counter}
      </span>
    </div>

  </header>
);

// =====================================================
// ЛОКАЛЬНЫЙ ФУТЕР
// =====================================================

const TestFooter = () => (
  <footer className="h-18.75 shrink-0 border-t border-dark-hover bg-dark-bg px-6 py-3 flex items-center">

    <div className="flex items-center justify-between w-full max-w-[1600px] mx-auto">

      <div className="flex items-center gap-3 shrink-0">
        <div className="w-9 h-9 rounded-lg bg-accent flex items-center justify-center">
          <svg viewBox="0 0 24 24" className="w-6 h-6">
            <polygon
              points="12,2 20,7 20,17 12,22 4,17 4,7"
              fill="#0D1117"
            />
          </svg>
        </div>

        <span className="text-base font-semibold">
          testcore
        </span>
      </div>

      <div className="text-center text-xs text-text-muted leading-5">
        <p>
          Тимлид: Радыно Екатерина; Аналитик: Гашкова Полина;
          Дизайнер: Канонерова Анастасия;
        </p>

        <p>
          Frontend-разработчик: Дарыбаева Розалина;
          Backend-разработчик: Протопопов Олег.
        </p>

        <p className="text-[#6E7681]">
          ©Testcore 2026
        </p>
      </div>

      <div className="w-9 shrink-0" />

    </div>

  </footer>
);

// =====================================================
// СТРАНИЦА
// =====================================================

export const StudentTest = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const [currentStep, setCurrentStep] = useState(0);
  const [answers, setAnswers] = useState<Answers>({});
  const [matchingAnswers, setMatchingAnswers] = useState<MatchingAnswers>({});
  const [sequenceAnswers, setSequenceAnswers] = useState<SequenceAnswers>(
    () => ({
      9:
        questions
          .find((q) => q.id === 9)
          ?.sequenceItems?.map((item) => item.id) ?? [],
    }),
  );
  const [sequenceTouched, setSequenceTouched] = useState(false);
  const [secondsRemaining, setSecondsRemaining] = useState(INITIAL_TIME);
  const [isFinished, setIsFinished] = useState(false);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);

  const activeStep = steps[currentStep];

  const currentQuestion = questions.find(
    (question) => question.id === activeStep?.questions[0],
  )!;

  const isPairedStep = activeStep.questions.length === 2;
  const currentNumber = currentQuestion.number;

  const answeredStatus = useMemo(() => {
    const status: Record<number, 'answered' | 'partial' | 'empty'> = {};

    questions.forEach((question) => {
      if (question.type === 'single') {
        status[question.id] = answers[question.id] ? 'answered' : 'empty';
      } else if (question.type === 'multiple') {
        const selected = answers[question.id] as string[] | undefined;
        status[question.id] =
          selected && selected.length > 0 ? 'answered' : 'empty';
      } else if (question.type === 'matching') {
        const selected = matchingAnswers[question.id] ?? {};
        const count = Object.values(selected).filter(Boolean).length;
        const total = question.pairs?.length ?? 0;

        status[question.id] =
          count === total && total > 0
            ? 'answered'
            : count > 0
              ? 'partial'
              : 'empty';
      } else {
        status[question.id] = sequenceTouched ? 'answered' : 'empty';
      }
    });

    return status;
  }, [answers, matchingAnswers, sequenceTouched]);

  const answeredCount = Object.values(answeredStatus).filter(
    (status) => status === 'answered',
  ).length;

  const unansweredQuestions = questions.filter(
    (q) => answeredStatus[q.id] === 'empty',
  );
  const requiredUnanswered = unansweredQuestions.filter((q) => q.isRequired);

  const progressPercent = Math.round((answeredCount / TOTAL_QUESTIONS) * 100);
  const isLastStep = currentStep === steps.length - 1;

  // Таймер
  useEffect(() => {
    if (isFinished) return;

    const timer = window.setInterval(() => {
      setSecondsRemaining((previous) => Math.max(0, previous - 1));
    }, 1000);

    return () => window.clearInterval(timer);
  }, [isFinished]);

  // Формирование результата для страницы StudentResult
  const buildResult = (): StudentResultData => {
    const percent = Math.round((answeredCount / TOTAL_QUESTIONS) * 100);
    const score = percent;
    const passed = score >= PASSING_SCORE;

    // Доп. тест назначается, если не прошёл, но не осталось пропущенных обязательных
    const hasAdditional = !passed && requiredUnanswered.length === 0;

    return {
      testTitle: 'Основы алгоритмов',
      score,
      maxScore: 100,
      passingScore: PASSING_SCORE,
      percent,
      additionalTest: hasAdditional ? ADDITIONAL_TEST : null,
    };
  };

  const finishTest = () => {
    setIsFinished(true);
    navigate('/student/result/1', {
      replace: true,
      state: { result: buildResult() },
    });
  };

  // Автозавершение при истечении времени
  useEffect(() => {
    if (secondsRemaining === 0 && !isFinished) {
      finishTest();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [secondsRemaining, isFinished]);

  const openConfirm = () => setIsConfirmOpen(true);
  const closeConfirm = () => setIsConfirmOpen(false);

  const handleConfirmFinish = () => {
    setIsConfirmOpen(false);
    finishTest();
  };

  // SINGLE / MULTIPLE
  const handleOptionSelect = (
    questionId: number,
    optionId: string,
    type: 'single' | 'multiple',
  ) => {
    if (type === 'single') {
      setAnswers((previous) => ({
        ...previous,
        [questionId]: optionId,
      }));
      return;
    }

    setAnswers((previous) => {
      const current = (previous[questionId] as string[]) ?? [];
      const updated = current.includes(optionId)
        ? current.filter((item) => item !== optionId)
        : [...current, optionId];

      return { ...previous, [questionId]: updated };
    });
  };

  // MATCHING
  const handleMatchingChange = (
    questionId: number,
    pairId: string,
    value: string,
  ) => {
    setMatchingAnswers((previous) => ({
      ...previous,
      [questionId]: {
        ...previous[questionId],
        [pairId]: value,
      },
    }));
  };

  // SEQUENCE
  const moveSequenceItem = (
    questionId: number,
    index: number,
    direction: -1 | 1,
  ) => {
    const question = questions.find((item) => item.id === questionId);
    if (!question?.sequenceItems) return;

    setSequenceAnswers((previous) => {
      const current = [...(previous[questionId] ?? [])];
      const nextIndex = index + direction;
      if (nextIndex < 0 || nextIndex >= current.length) return previous;

      [current[index], current[nextIndex]] = [
        current[nextIndex],
        current[index],
      ];

      return { ...previous, [questionId]: current };
    });

    setSequenceTouched(true);
  };

  // НАВИГАЦИЯ
  const handleNext = () => {
    if (isLastStep) {
      openConfirm();
      return;
    }
    setCurrentStep((previous) => Math.min(previous + 1, steps.length - 1));
  };

  const handleBack = () => {
    setCurrentStep((previous) => Math.max(previous - 1, 0));
  };

  const handleQuestionNavigation = (questionId: number) => {
    const stepIndex = steps.findIndex((step) =>
      step.questions.includes(questionId),
    );
    if (stepIndex !== -1) setCurrentStep(stepIndex);
  };

  // КЛАСС КНОПКИ КАРТЫ
  const getQuestionButtonClass = (question: Question) => {
    const isCurrent = activeStep.questions.includes(question.id);
    const status = answeredStatus[question.id];

    if (isCurrent) return 'border-accent bg-[#1C2D41] text-accent';
    if (status === 'answered')
      return 'border-[#238636] bg-[#12271F] text-[#3FB950]';
    if (status === 'partial')
      return 'border-[#9E6A03] bg-[#3B321B]/50 text-[#D29922]';
    return 'border-dark-border bg-input-bg text-text-muted hover:border-[#484F58]';
  };

  // ВАРИАНТЫ
  const renderOptions = (question: Question) => {
    const selected = answers[question.id];

    return (
      <div className="space-y-2">
        {question.options?.map((option) => {
          const isSelected =
            question.type === 'single'
              ? selected === option.id
              : ((selected as string[]) ?? []).includes(option.id);

          return (
            <button
              key={option.id}
              type="button"
              onClick={() =>
                handleOptionSelect(
                  question.id,
                  option.id,
                  question.type as 'single' | 'multiple',
                )
              }
              className={`flex min-h-12 w-full items-center gap-3 rounded-lg border px-4 py-3 text-left transition-colors ${
                isSelected
                  ? 'border-accent bg-[#162A42]'
                  : 'border-dark-border bg-dark-panel/60 hover:border-[#484F58]'
              }`}
            >
              {question.type === 'single' ? (
                <span
                  className={`flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border ${
                    isSelected ? 'border-accent' : 'border-[#6E7681]'
                  }`}
                >
                  {isSelected && (
                    <span className="h-2.5 w-2.5 rounded-full bg-accent" />
                  )}
                </span>
              ) : (
                <span
                  className={`flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded border ${
                    isSelected
                      ? 'border-accent bg-accent text-dark-bg'
                      : 'border-[#6E7681]'
                  }`}
                >
                  {isSelected && <Check size={12} strokeWidth={3} />}
                </span>
              )}

              <span className="text-xs text-text-main">{option.text}</span>
            </button>
          );
        })}

        {question.type === 'multiple' && (
          <p className="mt-3 text-[10px] uppercase tracking-wider text-text-muted">
            можно выбрать несколько вариантов
          </p>
        )}
      </div>
    );
  };

  // MATCHING
  const renderMatching = (question: Question) => (
    <section className="rounded-xl border border-dark-border bg-dark-panel p-4">
      <h3 className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
        СООТНЕСЕНИЕ
      </h3>

      <p className="mt-3 text-xs text-text-muted">
        Вопрос {question.number} • {question.points} б
      </p>

      <h2 className="mt-2 mb-4 text-sm font-semibold text-text-main">
        {question.text}
      </h2>

      <div className="space-y-2">
        {question.pairs?.map((pair) => (
          <div key={pair.id} className="flex items-center gap-2">
            <div className="flex h-9 min-w-0 flex-1 items-center rounded-md border border-dark-border bg-input-bg px-3 text-xs text-text-main">
              {pair.left}
            </div>

            <span className="text-xs text-text-muted">⇄</span>

            <select
              value={matchingAnswers[question.id]?.[pair.id] ?? ''}
              onChange={(event) =>
                handleMatchingChange(question.id, pair.id, event.target.value)
              }
              className="h-9 min-w-0 flex-1 rounded-md border border-dark-border bg-input-bg px-3 text-xs text-text-main outline-none focus:border-accent"
            >
              <option value="">Выберите</option>

              {(question.pairs ?? []).map((item, optionIndex) => (
                <option key={`${item.id}-${optionIndex}`} value={item.right}>
                  {item.right}
                </option>
              ))}
            </select>
          </div>
        ))}
      </div>
    </section>
  );

  // SEQUENCE
  const renderSequence = (question: Question) => {
    const items = question.sequenceItems ?? [];
    const orderedItems =
      sequenceAnswers[question.id] ?? items.map((item) => item.id);

    const getItem = (itemId: string) =>
      items.find((item) => item.id === itemId);

    return (
      <section className="rounded-xl border border-dark-border bg-dark-panel p-4">
        <h3 className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
          ПОСЛЕДОВАТЕЛЬНОСТЬ
        </h3>

        <p className="mt-3 text-xs text-text-muted">
          Вопрос {question.number} • {question.points} б
        </p>

        <h2 className="mt-2 mb-4 text-sm font-semibold text-text-main">
          {question.text}
        </h2>

        <div className="space-y-2">
          {orderedItems.map((itemId, index) => {
            const item = getItem(itemId);
            if (!item) return null;

            return (
              <div
                key={item.id}
                className="flex h-9 items-center gap-2 rounded-md border border-dark-border bg-input-bg px-3"
              >
                <span className="text-xs text-text-muted">≡</span>

                <span className="text-xs text-text-muted">{index + 1}.</span>

                <span className="min-w-0 flex-1 truncate text-xs text-text-main">
                  {item.text}
                </span>

                <button
                  type="button"
                  disabled={index === 0}
                  onClick={() => moveSequenceItem(question.id, index, -1)}
                  className="text-text-muted hover:text-accent disabled:opacity-20"
                  aria-label="Переместить вверх"
                >
                  <ChevronUp size={15} />
                </button>

                <button
                  type="button"
                  disabled={index === orderedItems.length - 1}
                  onClick={() => moveSequenceItem(question.id, index, 1)}
                  className="text-text-muted hover:text-accent disabled:opacity-20"
                  aria-label="Переместить вниз"
                >
                  <ChevronDown size={15} />
                </button>
              </div>
            );
          })}
        </div>
      </section>
    );
  };

  return (
    <div
      data-test-id={id}
      className="flex h-screen w-full flex-col overflow-hidden bg-dark-bg text-text-main"
    >

      <TestHeader
        timer={formatTime(secondsRemaining)}
        progressPercent={progressPercent}
        counter={`${currentNumber} / ${TOTAL_QUESTIONS}`}
      />

      <div className="flex min-h-0 flex-1 overflow-hidden">

        <main className="min-w-0 flex-1 overflow-y-auto p-6 md:p-8">
          <div
            className={`mx-auto ${
              isPairedStep ? 'max-w-[1160px]' : 'max-w-[860px]'
            }`}
          >
            {isPairedStep ? (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {activeStep.questions.map((questionId) => {
                  const question = questions.find(
                    (item) => item.id === questionId,
                  )!;

                  return question.type === 'matching'
                    ? renderMatching(question)
                    : renderSequence(question);
                })}
              </div>
            ) : (
              <>
                <div className="flex items-center gap-1 text-xs text-text-muted">
                  <span>Вопрос {currentQuestion.number}</span>

                  {currentQuestion.isRequired && (
                    <>
                      <span>·</span>
                      <span className="text-[#D29922]">★</span>
                      <span className="text-[#D29922]">обязательный</span>
                    </>
                  )}

                  <span>·</span>
                  <span>{currentQuestion.points} б</span>
                </div>

                <h1 className="mt-2 mb-5 text-base font-semibold text-text-main">
                  {currentQuestion.text}
                </h1>

                {renderOptions(currentQuestion)}
              </>
            )}

            <div className="mt-8 flex items-center justify-between">
              <button
                type="button"
                onClick={handleBack}
                disabled={currentStep === 0}
                className="h-8.5 rounded-md border border-dark-border bg-dark-panel px-3.5 text-xs text-text-main transition-colors hover:bg-dark-hover disabled:cursor-not-allowed disabled:opacity-40"
              >
                ← Назад
              </button>

              <button
                type="button"
                onClick={handleNext}
                className="h-8.5 rounded-md bg-accent px-4 text-xs font-semibold text-dark-bg transition-colors hover:bg-[#388BFD]"
              >
                {isLastStep ? 'Завершить' : 'Далее →'}
              </button>
            </div>
          </div>
        </main>

        <aside className="w-64 shrink-0 overflow-y-auto border-l border-dark-border bg-dark-panel p-4">
          <h2 className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-text-muted">
            КАРТА ВОПРОСОВ
          </h2>

          <div className="grid grid-cols-5 gap-2">
            {questions.map((question) => (
              <button
                key={question.id}
                type="button"
                onClick={() => handleQuestionNavigation(question.id)}
                className={`flex h-8 items-center justify-center rounded-md border text-xs font-medium transition-colors ${getQuestionButtonClass(question)}`}
                aria-label={`Перейти к вопросу ${question.number}`}
              >
                {question.number}
              </button>
            ))}
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] text-text-muted">
            <span>
              <span className="text-[#3FB950]">✓</span> отвечен
            </span>
            <span>
              <span className="text-accent">●</span> текущий
            </span>
            <span>
              <span className="text-text-muted">○</span> пусто
            </span>
          </div>

          <div className="my-4 border-t border-dark-border" />

          <p className="text-xs text-text-muted">
            Отвечено {answeredCount} из {TOTAL_QUESTIONS}
          </p>

          <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-dark-border">
            <div
              className="h-full rounded-full bg-accent transition-all duration-200"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </aside>

      </div>

      <TestFooter />

      {/* МОДАЛКА ПОДТВЕРЖДЕНИЯ */}
      {isConfirmOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeConfirm();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="finish-confirm-title"
            className="w-full max-w-[420px] overflow-hidden rounded-xl border border-dark-border bg-dark-panel shadow-2xl"
          >
            {/* Заголовок */}
            <div className="flex items-center justify-between border-b border-dark-border px-5 py-4">
              <h2
                id="finish-confirm-title"
                className="text-sm font-semibold text-text-main"
              >
                Завершить тестирование?
              </h2>

              <button
                type="button"
                onClick={closeConfirm}
                aria-label="Закрыть"
                className="flex h-7 w-7 items-center justify-center rounded-md border border-dark-border text-text-muted transition-colors hover:bg-dark-hover hover:text-text-main"
              >
                <X size={14} />
              </button>
            </div>

            {/* Тело */}
            <div className="px-5 py-4 text-xs text-text-muted">
              <p>
                Отвечено{' '}
                <span className="font-semibold text-text-main">
                  {answeredCount} из {TOTAL_QUESTIONS}
                </span>
              </p>

              {unansweredQuestions.length > 0 && (
                <>
                  <p className="mt-3">Без ответа:</p>
                  <div className="mt-1 flex flex-col leading-5">
                    {unansweredQuestions.map((q) => (
                      <span key={q.id}>{q.number}</span>
                    ))}
                  </div>
                </>
              )}

              {requiredUnanswered.length > 0 && (
                <div className="mt-3 rounded-lg border border-[#9E6A03]/60 bg-[#3B321B]/40 px-3 py-2 text-xs text-[#D29922]">
                  {requiredUnanswered.map((q) => (
                    <div key={q.id}>
                      {q.number} — обязательный, без ответа
                    </div>
                  ))}
                </div>
              )}

              <p className="mt-3 text-[11px] text-text-muted">
                После завершения изменить ответы нельзя.
              </p>
            </div>

            {/* Подвал модалки */}
            <div className="flex items-center justify-between border-t border-dark-border px-5 py-3.5">
              <span className="text-[11px] text-text-muted">
                время: {formatTime(secondsRemaining)}
              </span>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={closeConfirm}
                  className="h-8 rounded-md border border-dark-border bg-dark-panel px-3.5 text-xs text-text-main transition-colors hover:bg-dark-hover"
                >
                  Вернуться
                </button>

                <button
                  type="button"
                  onClick={handleConfirmFinish}
                  className="h-8 rounded-md bg-accent px-4 text-xs font-semibold text-dark-bg transition-colors hover:bg-[#388BFD]"
                >
                  Завершить
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};