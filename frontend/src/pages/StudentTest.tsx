
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { Check, ChevronDown, ChevronUp, X } from 'lucide-react';

import {
  finishTestAttempt,
  saveTestAnswer as saveQuestionAnswer,
  startTestAttempt,
  getTestAttempt,
  type PreviewQuestionItem,
  type TestAttemptState as TestAttemptStateResponse,
  type QuestionAnswerInput,
} from '../api/studentTest';

// =====================================================
// ТИПЫ И ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ
// =====================================================

type QuestionType = 'single' | 'multiple' | 'matching' | 'sequence' | 'text';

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
  leftItems?: Option[];
  rightItems?: Option[];
  generatedParameters?: Record<string, number> | null;
  originalType: PreviewQuestionItem['type'];
}

type Answers = Record<number, string | string[]>;
type MatchingAnswers = Record<number, Record<string, string>>;
type SequenceAnswers = Record<number, string[]>;

interface TestStep {
  id: string;
  questions: number[];
}

type AnswerStatus = 'answered' | 'partial' | 'empty';

const formatTime = (seconds: number) => {
  const safeSeconds = Math.max(0, seconds);
  const minutes = Math.floor(safeSeconds / 60);
  const remainingSeconds = safeSeconds % 60;

  return `${String(minutes).padStart(2, '0')}:${String(
    remainingSeconds,
  ).padStart(2, '0')}`;
};

const mapQuestion = (
  item: PreviewQuestionItem,
  index: number,
): Question => {
  let type: QuestionType;

  switch (item.type) {
    case 'single_choice':
      type = 'single';
      break;
    case 'multiple_choice':
      type = 'multiple';
      break;
    case 'matching':
      type = 'matching';
      break;
    case 'ordering':
      type = 'sequence';
      break;
    case 'text_input':
    case 'parameterized_task':
      type = 'text';
      break;
    default:
      type = 'text';
  }

  return {
    id: item.question_id,
    number: index + 1,
    type,
    text:
      item.rendered_template ||
      item.text ||
      'Выполните задание',
    points: Number(item.max_score) || 0,
    isRequired: item.is_required,
    originalType: item.type,
    options: item.options.map((option) => ({
      id: String(option.id),
      text: option.value,
    })),
    leftItems: item.left_items.map((option) => ({
      id: String(option.id),
      text: option.value,
    })),
    rightItems: item.right_items.map((option) => ({
      id: String(option.id),
      text: option.value,
    })),
    pairs: item.left_items.map((left) => ({
      id: String(left.id),
      left: left.value,
      right: '',
    })),
    sequenceItems: item.ordering_items.map((option) => ({
      id: String(option.id),
      text: option.value,
    })),
    generatedParameters: item.generated_parameters,
  };
};

const makeSteps = (questions: Question[]): TestStep[] => {
  const result: TestStep[] = [];

  for (let index = 0; index < questions.length; index++) {
    const question = questions[index];
    const nextQuestion = questions[index + 1];

    if (
      question.type === 'matching' &&
      nextQuestion?.type === 'sequence'
    ) {
      result.push({
        id: `paired-${question.id}-${nextQuestion.id}`,
        questions: [question.id, nextQuestion.id],
      });
      index++;
    } else {
      result.push({
        id: String(question.id),
        questions: [question.id],
      });
    }
  }

  return result;
};

// =====================================================
// ПРЕОБРАЗОВАНИЕ ОТВЕТОВ ДЛЯ BACKEND
// =====================================================

function createAnswerPayload(
  question: Question,
  answers: Answers,
  matchingAnswers: MatchingAnswers,
  sequenceAnswers: SequenceAnswers,
): QuestionAnswerInput {
  const payload: QuestionAnswerInput = {
    question_id: question.id,
    generated_parameters: question.generatedParameters ?? undefined,
  };

  if (question.type === 'single' || question.type === 'multiple') {
    const selected = answers[question.id];

    payload.selected_option_ids = Array.isArray(selected)
      ? selected.map(Number)
      : selected
        ? [Number(selected)]
        : [];
  }

  if (question.type === 'text') {
    const value = String(answers[question.id] ?? '').trim();

    if (question.originalType === 'parameterized_task') {
      const numericValue = Number(value.replace(',', '.'));

      if (value !== '' && Number.isFinite(numericValue)) {
        payload.numeric_answer = numericValue;
      } else {
        payload.text = value;
      }
    } else {
      payload.text = value;
    }
  }

  if (question.type === 'matching') {
    const selected = matchingAnswers[question.id] ?? {};

    payload.matching = Object.entries(selected)
      .filter(([, rightId]) => rightId !== '')
      .map(([leftId, rightId]) => ({
        left_item_id: Number(leftId),
        right_item_id: Number(rightId),
      }));
  }

  if (question.type === 'sequence') {
    const selected = sequenceAnswers[question.id] ?? [];

    payload.ordering = selected.map((itemId, index) => ({
      item_id: Number(itemId),
      position: index + 1,
    }));
  }

  return payload;
}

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
      <span className="font-semibold text-base">testcore</span>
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
        <span className="text-base font-semibold">testcore</span>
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
        <p className="text-[#6E7681]">©Testcore 2026</p>
      </div>

      <div className="w-9 shrink-0" />
    </div>
  </footer>
);

// =====================================================
// СТРАНИЦА ПРОХОЖДЕНИЯ ТЕСТА
// =====================================================

export const StudentTest = () => {
  const { testId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  const navigationState = location.state as {
    testingAttemptId?: string;
    testingId?: number;
    testingTestId?: number;
    testTitle?: string;
    attemptId?: string;
  } | null;

  const [attempt, setAttempt] =
    useState<TestAttemptStateResponse | null>(null);

  const [questions, setQuestions] = useState<Question[]>([]);
  const [steps, setSteps] = useState<TestStep[]>([]);
  const [currentStep, setCurrentStep] = useState(0);

  const [answers, setAnswers] = useState<Answers>({});
  const [matchingAnswers, setMatchingAnswers] =
    useState<MatchingAnswers>({});
  const [sequenceAnswers, setSequenceAnswers] =
    useState<SequenceAnswers>({});

  const [secondsRemaining, setSecondsRemaining] = useState(0);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isFinishing, setIsFinishing] = useState(false);
  const [error, setError] = useState('');

  const activeStep = steps[currentStep];

  const currentQuestion = questions.find(
    (question) => question.id === activeStep?.questions[0],
  );

  const isPairedStep = (activeStep?.questions.length ?? 0) === 2;
  const currentNumber = currentQuestion?.number ?? 0;
  const totalQuestions = questions.length;

  // =====================================================
  // ЗАГРУЗКА ИЛИ ВОССТАНОВЛЕНИЕ ПОПЫТКИ
  // =====================================================

  useEffect(() => {
    let cancelled = false;

    const loadAttempt = async () => {
      try {
        setIsLoading(true);
        setError('');

        const parsedTestId = Number(testId);
        const testingAttemptId = navigationState?.testingAttemptId;
        const existingAttemptId = navigationState?.attemptId;

        if (!Number.isInteger(parsedTestId) || parsedTestId <= 0) {
          throw new Error('Некорректный идентификатор теста.');
        }

        if (existingAttemptId) {
          const restored = await getTestAttempt(existingAttemptId);

          if (cancelled) return;

          setAttempt(restored);
          setQuestions(
            restored.questions.map((question, index) =>
              mapQuestion(question, index),
            ),
          );
          setSecondsRemaining(
            restored.remaining_seconds ??
              restored.time_limit_minutes * 60,
          );
          return;
        }

        if (!testingAttemptId) {
          throw new Error(
            'Не найден идентификатор тестирования. Вернитесь на страницу заданий и начните тест заново.',
          );
        }

        const started = await startTestAttempt(
          parsedTestId,
          testingAttemptId,
        );

        if (cancelled) return;

        setAttempt(started);
        setQuestions(
          started.questions.map((question, index) =>
            mapQuestion(question, index),
          ),
        );
        setSecondsRemaining(
          started.remaining_seconds ??
            started.time_limit_minutes * 60,
        );

        if (started.is_finished) {
          navigate(
            `/student/result/${started.testing_attempt_id ?? testingAttemptId}`,
            { replace: true },
          );
        }
      } catch (requestError) {
        if (!cancelled) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : 'Не удалось загрузить тест.',
          );
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    loadAttempt();

    return () => {
      cancelled = true;
    };
  }, [
    testId,
    navigationState?.testingAttemptId,
    navigationState?.attemptId,
    navigate,
  ]);

  // Формируем шаги после загрузки вопросов.
  useEffect(() => {
    setSteps(makeSteps(questions));
    setCurrentStep(0);
  }, [questions]);

  // =====================================================
  // ОТВЕЧЕННЫЕ ВОПРОСЫ
  // =====================================================

  const answeredStatus = useMemo(() => {
    const status: Record<number, AnswerStatus> = {};

    questions.forEach((question) => {
      if (question.type === 'single') {
        status[question.id] = answers[question.id]
          ? 'answered'
          : 'empty';
      } else if (question.type === 'multiple') {
        const selected = answers[question.id] as string[] | undefined;
        status[question.id] =
          selected && selected.length > 0 ? 'answered' : 'empty';
      } else if (question.type === 'text') {
        status[question.id] = String(
          answers[question.id] ?? '',
        ).trim()
          ? 'answered'
          : 'empty';
      } else if (question.type === 'matching') {
        const selected = matchingAnswers[question.id] ?? {};
        const count = Object.values(selected).filter(Boolean).length;
        const total = question.leftItems?.length ?? 0;

        status[question.id] =
          count === total && total > 0
            ? 'answered'
            : count > 0
              ? 'partial'
              : 'empty';
      } else {
        const selected = sequenceAnswers[question.id] ?? [];
        status[question.id] =
          selected.length > 0 ? 'answered' : 'empty';
      }
    });

    return status;
  }, [questions, answers, matchingAnswers, sequenceAnswers]);

  const answeredCount = Object.values(answeredStatus).filter(
    (status) => status === 'answered',
  ).length;

  const unansweredQuestions = questions.filter(
    (question) => answeredStatus[question.id] === 'empty',
  );

  const requiredUnanswered = unansweredQuestions.filter(
    (question) => question.isRequired,
  );

  const progressPercent =
    totalQuestions > 0
      ? Math.round((answeredCount / totalQuestions) * 100)
      : 0;

  const isLastStep = currentStep === steps.length - 1;

  // =====================================================
  // СОХРАНЕНИЕ ОТВЕТА
  // =====================================================

  const persistAnswer = useCallback(
    async (
      question: Question,
      nextAnswers: Answers,
      nextMatching: MatchingAnswers,
      nextSequence: SequenceAnswers,
    ) => {
      if (!attempt) return;

      try {
        setIsSaving(true);
        setError('');

        const payload = createAnswerPayload(
          question,
          nextAnswers,
          nextMatching,
          nextSequence,
        );

        await saveQuestionAnswer(attempt.attempt_id, payload);
      } catch (requestError) {
        setError(
          requestError instanceof Error
            ? `Не удалось сохранить ответ: ${requestError.message}`
            : 'Не удалось сохранить ответ.',
        );
      } finally {
        setIsSaving(false);
      }
    },
    [attempt],
  );

  // =====================================================
  // ВАРИАНТЫ ОТВЕТА
  // =====================================================

  const handleOptionSelect = (
    question: Question,
    optionId: string,
    type: 'single' | 'multiple',
  ) => {
    let updated: Answers;

    if (type === 'single') {
      updated = {
        ...answers,
        [question.id]: optionId,
      };
    } else {
      const current = (answers[question.id] as string[]) ?? [];
      const next = current.includes(optionId)
        ? current.filter((item) => item !== optionId)
        : [...current, optionId];

      updated = {
        ...answers,
        [question.id]: next,
      };
    }

    setAnswers(updated);
    void persistAnswer(
      question,
      updated,
      matchingAnswers,
      sequenceAnswers,
    );
  };

  // =====================================================
  // ТЕКСТОВЫЙ / ЧИСЛОВОЙ ОТВЕТ
  // =====================================================

  const handleTextChange = (question: Question, value: string) => {
    const updated = {
      ...answers,
      [question.id]: value,
    };

    setAnswers(updated);

    // Сохраняем введённый текст сразу. Если серверная валидация
    // не принимает пустую строку, пустое значение не отправляем.
    if (value.trim() !== '') {
      void persistAnswer(
        question,
        updated,
        matchingAnswers,
        sequenceAnswers,
      );
    }
  };

  // =====================================================
  // СОПОСТАВЛЕНИЕ
  // =====================================================

  const handleMatchingChange = (
    question: Question,
    leftId: string,
    rightId: string,
  ) => {
    const updated = {
      ...matchingAnswers,
      [question.id]: {
        ...matchingAnswers[question.id],
        [leftId]: rightId,
      },
    };

    setMatchingAnswers(updated);

    void persistAnswer(
      question,
      answers,
      updated,
      sequenceAnswers,
    );
  };

  // =====================================================
  // ПОСЛЕДОВАТЕЛЬНОСТЬ
  // =====================================================

  const moveSequenceItem = (
    question: Question,
    index: number,
    direction: -1 | 1,
  ) => {
    const current =
      sequenceAnswers[question.id] ??
      (question.sequenceItems ?? []).map((item) => item.id);

    const updatedOrder = [...current];
    const nextIndex = index + direction;

    if (nextIndex < 0 || nextIndex >= updatedOrder.length) return;

    [updatedOrder[index], updatedOrder[nextIndex]] = [
      updatedOrder[nextIndex],
      updatedOrder[index],
    ];

    const updated = {
      ...sequenceAnswers,
      [question.id]: updatedOrder,
    };

    setSequenceAnswers(updated);

    void persistAnswer(
      question,
      answers,
      matchingAnswers,
      updated,
    );
  };

  // =====================================================
  // ЗАВЕРШЕНИЕ ТЕСТА
  // =====================================================

  const finishTest = useCallback(async () => {
    if (!attempt || isFinishing) return;

    try {
      setIsFinishing(true);
      setError('');

      const result = await finishTestAttempt(attempt.attempt_id);

      const testingAttemptId =
        result.testing_attempt_id ??
        attempt.testing_attempt_id ??
        navigationState?.testingAttemptId;

      if (result.testing_finished && testingAttemptId) {
        navigate(`/student/result/${testingAttemptId}`, {
          replace: true,
          state: { finishResult: result },
        });
        return;
      }

      if (result.next_test_id && testingAttemptId) {
        navigate(`/student/test/${result.next_test_id}`, {
          replace: true,
          state: {
            testingAttemptId,
            testingId: result.testing_id,
            testingTestId: result.next_testing_test_id,
          },
        });
        return;
      }

      if (testingAttemptId) {
        navigate(`/student/result/${testingAttemptId}`, {
          replace: true,
          state: { finishResult: result },
        });
      } else {
        throw new Error(
          'Тест завершён, но сервер не вернул идентификатор тестирования.',
        );
      }
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Не удалось завершить тест.',
      );
      setIsFinishing(false);
    }
  }, [
    attempt,
    isFinishing,
    navigationState?.testingAttemptId,
    navigate,
  ]);

  // =====================================================
  // ТАЙМЕР
  // =====================================================

  useEffect(() => {
    if (isLoading || !attempt || attempt.is_finished || isFinishing) {
      return;
    }

    const timer = window.setInterval(() => {
      setSecondsRemaining((previous) => Math.max(0, previous - 1));
    }, 1000);

    return () => window.clearInterval(timer);
  }, [isLoading, attempt, isFinishing]);

  useEffect(() => {
    if (
      secondsRemaining === 0 &&
      attempt &&
      !attempt.is_finished &&
      !isFinishing &&
      !isLoading
    ) {
      void finishTest();
    }
  }, [
    secondsRemaining,
    attempt,
    isFinishing,
    isLoading,
    finishTest,
  ]);

  // =====================================================
  // НАВИГАЦИЯ
  // =====================================================

  const handleNext = () => {
    if (isLastStep) {
      setIsConfirmOpen(true);
      return;
    }

    setCurrentStep((previous) =>
      Math.min(previous + 1, steps.length - 1),
    );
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

  const getQuestionButtonClass = (question: Question) => {
    const isCurrent = activeStep?.questions.includes(question.id);
    const status = answeredStatus[question.id];

    if (isCurrent) return 'border-accent bg-[#1C2D41] text-accent';

    if (status === 'answered') {
      return 'border-[#238636] bg-[#12271F] text-[#3FB950]';
    }

    if (status === 'partial') {
      return 'border-[#9E6A03] bg-[#3B321B]/50 text-[#D29922]';
    }

    return 'border-dark-border bg-input-bg text-text-muted hover:border-[#484F58]';
  };

  // =====================================================
  // ОТОБРАЖЕНИЕ ВАРИАНТОВ
  // =====================================================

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
                  question,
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
                  className={`flex h-4.5[w-4.5rink-0 items-center justify-center rounded-full border ${
                    isSelected ? 'border-accent' : 'border-[#6E7681]'
                  }`}
                >
                  {isSelected && (
                    <span className="h-2.5 w-2.5 rounded-full bg-accent" />
                  )}
                </span>
              ) : (
                <span
                  className={`flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded border ${
                    isSelected
                      ? 'border-accent bg-accent text-dark-bg'
                      : 'border-[#6E7681]'
                  }`}
                >
                  {isSelected && <Check size={12} strokeWidth={3} />}
                </span>
              )}

              <span className="text-xs text-text-main">
                {option.text}
              </span>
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

  // =====================================================
  // СОПОСТАВЛЕНИЕ
  // =====================================================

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
        {question.leftItems?.map((leftItem) => (
          <div key={leftItem.id} className="flex items-center gap-2">
            <div className="flex h-9 min-w-0 flex-1 items-center rounded-md border border-dark-border bg-input-bg px-3 text-xs text-text-main">
              {leftItem.text}
            </div>

            <span className="text-xs text-text-muted">⇄</span>

            <select
              value={
                matchingAnswers[question.id]?.[leftItem.id] ?? ''
              }
              onChange={(event) =>
                handleMatchingChange(
                  question,
                  leftItem.id,
                  event.target.value,
                )
              }
              className="h-9 min-w-0 flex-1 rounded-md border border-dark-border bg-input-bg px-3 text-xs text-text-main outline-none focus:border-accent"
            >
              <option value="">Выберите</option>

              {question.rightItems?.map((rightItem) => (
                <option key={rightItem.id} value={rightItem.id}>
                  {rightItem.text}
                </option>
              ))}
            </select>
          </div>
        ))}
      </div>
    </section>
  );

  // =====================================================
  // ПОСЛЕДОВАТЕЛЬНОСТЬ
  // =====================================================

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
                <span className="text-xs text-text-muted">
                  {index + 1}.
                </span>
                <span className="min-w-0 flex-1 truncate text-xs text-text-main">
                  {item.text}
                </span>

                <button
                  type="button"
                  disabled={index === 0}
                  onClick={() =>
                    moveSequenceItem(question, index, -1)
                  }
                  className="text-text-muted hover:text-accent disabled:opacity-20"
                  aria-label="Переместить вверх"
                >
                  <ChevronUp size={15} />
                </button>

                <button
                  type="button"
                  disabled={index === orderedItems.length - 1}
                  onClick={() =>
                    moveSequenceItem(question, index, 1)
                  }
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

  // =====================================================
  // ТЕКСТОВЫЙ / ЧИСЛОВОЙ ВВОД
  // =====================================================

  const renderTextInput = (question: Question) => (
    <div className="space-y-3">
      {question.originalType === 'parameterized_task' && (
        <p className="text-xs text-text-muted">
          Введите числовой ответ.
        </p>
      )}

      <input
        type={
          question.originalType === 'parameterized_task'
            ? 'number'
            : 'text'
        }
        value={String(answers[question.id] ?? '')}
        onChange={(event) =>
          handleTextChange(question, event.target.value)
        }
        placeholder="Введите ответ..."
        className="h-11 w-full rounded-lg border border-dark-border bg-input-bg px-4 text-xs text-text-main outline-none transition-colors placeholder:text-text-muted focus:border-accent"
      />
    </div>
  );

  // =====================================================
  // ЗАГРУЗКА И ОШИБКИ
  // =====================================================

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center bg-dark-bg text-sm text-text-muted">
        Загружаем тест...
      </div>
    );
  }

  if (error && !attempt) {
    return (
      <div className="flex h-screen flex-col items-center justify-center gap-4 bg-dark-bg px-6 text-center">
        <p className="max-w-xl text-sm text-[#F85149]">{error}</p>
        <button
          type="button"
          onClick={() => navigate('/student')}
          className="h-9 rounded-md bg-accent px-4 text-xs font-semibold text-dark-bg"
        >
          Вернуться к заданиям
        </button>
      </div>
    );
  }

  if (!attempt || questions.length === 0 || !currentQuestion) {
    return (
      <div className="flex h-screen items-center justify-center bg-dark-bg text-sm text-text-muted">
        В тесте пока нет вопросов.
      </div>
    );
  }

  // =====================================================
  // ОСНОВНАЯ РАЗМЕТКА
  // =====================================================

  return (
    <div className="flex h-screen w-full flex-col overflow-hidden bg-dark-bg text-text-main">
      <TestHeader
        timer={formatTime(secondsRemaining)}
        progressPercent={progressPercent}
        counter={`${currentNumber} / ${totalQuestions}`}
      />

      <div className="flex min-h-0 flex-1 overflow-hidden">
        <main className="min-w-0 flex-1 overflow-y-auto p-6 md:p-8">
          <div
            className={`mx-auto ${
              isPairedStep ? 'max-w-290' : 'max-w-215'
            }`}
          >
            {error && (
              <div className="mb-4 rounded-lg border border-[#F85149]/50 bg-[#3D1717]/40 px-4 py-3 text-xs text-[#F85149]">
                {error}
              </div>
            )}

            {isPairedStep ? (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {activeStep.questions.map((questionId) => {
                  const question = questions.find(
                    (item) => item.id === questionId,
                  );

                  if (!question) return null;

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
                      <span className="text-[#D29922]">
                        обязательный
                      </span>
                    </>
                  )}

                  <span>·</span>
                  <span>{currentQuestion.points} б</span>
                </div>

                <h1 className="mt-2 mb-5 text-base font-semibold text-text-main">
                  {currentQuestion.text}
                </h1>

                {currentQuestion.type === 'single' ||
                currentQuestion.type === 'multiple'
                  ? renderOptions(currentQuestion)
                  : currentQuestion.type === 'matching'
                    ? renderMatching(currentQuestion)
                    : currentQuestion.type === 'sequence'
                      ? renderSequence(currentQuestion)
                      : renderTextInput(currentQuestion)}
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

              <div className="flex items-center gap-3">
                {isSaving && (
                  <span className="text-[10px] text-text-muted">
                    Сохранение...
                  </span>
                )}

                <button
                  type="button"
                  onClick={handleNext}
                  disabled={isFinishing}
                  className="h-8.5 rounded-md bg-accent px-4 text-xs font-semibold text-dark-bg transition-colors hover:bg-[#388BFD] disabled:opacity-50"
                >
                  {isLastStep ? 'Завершить' : 'Далее →'}
                </button>
              </div>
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
                onClick={() =>
                  handleQuestionNavigation(question.id)
                }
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
            Отвечено {answeredCount} из {totalQuestions}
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

      {/* МОДАЛЬНОЕ ОКНО ПОДТВЕРЖДЕНИЯ */}
      {isConfirmOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setIsConfirmOpen(false);
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="finish-confirm-title"
            className="w-full max-w-105 overflow-hidden rounded-xl border border-dark-border bg-dark-panel shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-dark-border px-5 py-4">
              <h2
                id="finish-confirm-title"
                className="text-sm font-semibold text-text-main"
              >
                Завершить тестирование?
              </h2>

              <button
                type="button"
                onClick={() => setIsConfirmOpen(false)}
                aria-label="Закрыть"
                className="flex h-7 w-7 items-center justify-center rounded-md border border-dark-border text-text-muted transition-colors hover:bg-dark-hover hover:text-text-main"
              >
                <X size={14} />
              </button>
            </div>

            <div className="px-5 py-4 text-xs text-text-muted">
              <p>
                Отвечено{' '}
                <span className="font-semibold text-text-main">
                  {answeredCount} из {totalQuestions}
                </span>
              </p>

              {unansweredQuestions.length > 0 && (
                <>
                  <p className="mt-3">Без ответа:</p>
                  <div className="mt-1 flex flex-col leading-5">
                    {unansweredQuestions.map((question) => (
                      <span key={question.id}>
                        {question.number}
                      </span>
                    ))}
                  </div>
                </>
              )}

              {requiredUnanswered.length > 0 && (
                <div className="mt-3 rounded-lg border border-[#9E6A03]/60 bg-[#3B321B]/40 px-3 py-2 text-xs text-[#D29922]">
                  {requiredUnanswered.map((question) => (
                    <div key={question.id}>
                      {question.number} — обязательный, без ответа
                    </div>
                  ))}
                </div>
              )}

              <p className="mt-3 text-[11px] text-text-muted">
                После завершения изменить ответы нельзя.
              </p>
            </div>

            <div className="flex items-center justify-between border-t border-dark-border px-5 py-3.5">
              <span className="text-[11px] text-text-muted">
                время: {formatTime(secondsRemaining)}
              </span>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsConfirmOpen(false)}
                  disabled={isFinishing}
                  className="h-8 rounded-md border border-dark-border bg-dark-panel px-3.5 text-xs text-text-main transition-colors hover:bg-dark-hover"
                >
                  Вернуться
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsConfirmOpen(false);
                    void finishTest();
                  }}
                  disabled={isFinishing}
                  className="h-8 rounded-md bg-accent px-4 text-xs font-semibold text-dark-bg transition-colors hover:bg-[#388BFD] disabled:opacity-50"
                >
                  {isFinishing ? 'Завершение...' : 'Завершить'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
