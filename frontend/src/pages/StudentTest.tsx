import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom';
import { Check, ChevronDown, ChevronUp, X } from 'lucide-react';

import {
  finishTestAttempt,
  getTestAttempt,
  saveTestAnswer,
  startTestAttempt,
  type FinishTestAttemptResponse,
  type PreviewQuestionItem,
  type QuestionAnswerInput,
  type TestAttemptState,
} from '../api/studentTest';

type AnswerStatus = 'answered' | 'partial' | 'empty';

interface StudentTestLocationState {
  assignmentId?: number;
  testingAttemptId?: string;
  attemptId?: string;
}

const formatTime = (seconds: number | null) => {
  if (seconds === null) return '∞';

  const safeSeconds = Math.max(0, seconds);
  const minutes = Math.floor(safeSeconds / 60);
  const remainingSeconds = safeSeconds % 60;

  return `${String(minutes).padStart(2, '0')}:${String(
    remainingSeconds,
  ).padStart(2, '0')}`;
};

const getErrorMessage = (error: unknown, fallback: string) =>
  error instanceof Error ? error.message : fallback;

const addAssignmentId = (path: string, assignmentId: number | null) =>
  assignmentId === null ? path : `${path}?assignmentId=${assignmentId}`;

const getQuestionText = (question: PreviewQuestionItem) => {
  if (question.type === 'parameterized_task') {
    return question.rendered_template ?? question.text ?? 'Задача';
  }

  return question.text ?? 'Вопрос без текста';
};

const getAnswerStatus = (
  question: PreviewQuestionItem,
  answer: QuestionAnswerInput | undefined,
): AnswerStatus => {
  switch (question.type) {
    case 'single_choice':
    case 'multiple_choice':
      return (answer?.selected_option_ids?.length ?? 0) > 0
        ? 'answered'
        : 'empty';
    case 'text_input':
      return answer?.text?.trim() ? 'answered' : 'empty';
    case 'matching': {
      const count = answer?.matching?.length ?? 0;
      const total = question.left_items.length;

      if (count === 0) return 'empty';
      return total > 0 && count >= total ? 'answered' : 'partial';
    }
    case 'ordering':
      return (answer?.ordering?.length ?? 0) > 0 ? 'answered' : 'empty';
    case 'parameterized_task':
      return answer?.numeric_answer !== null &&
        answer?.numeric_answer !== undefined
        ? 'answered'
        : 'empty';
  }
};

const getOrderedItems = (
  question: PreviewQuestionItem,
  answers: Record<number, QuestionAnswerInput>,
) => {
  const savedOrdering = answers[question.question_id]?.ordering;

  if (!savedOrdering?.length) return question.ordering_items;

  const itemsById = new Map(
    question.ordering_items.map((item) => [item.id, item]),
  );
  const orderedItems = [...savedOrdering]
    .sort((first, second) => first.position - second.position)
    .flatMap((item) => {
      const matchingItem = itemsById.get(item.item_id);
      return matchingItem ? [matchingItem] : [];
    });
  const includedIds = new Set(orderedItems.map((item) => item.id));

  return [
    ...orderedItems,
    ...question.ordering_items.filter((item) => !includedIds.has(item.id)),
  ];
};

const buildAnswerPayload = (
  question: PreviewQuestionItem,
  answers: Record<number, QuestionAnswerInput>,
): QuestionAnswerInput => {
  const answer = answers[question.question_id];

  switch (question.type) {
    case 'single_choice':
    case 'multiple_choice':
      return {
        question_id: question.question_id,
        selected_option_ids: answer?.selected_option_ids ?? [],
      };
    case 'text_input':
      return {
        question_id: question.question_id,
        text: answer?.text ?? '',
      };
    case 'matching':
      return {
        question_id: question.question_id,
        matching: answer?.matching ?? [],
      };
    case 'ordering':
      return {
        question_id: question.question_id,
        ordering: getOrderedItems(question, answers).map((item, index) => ({
          item_id: item.id,
          position: index + 1,
        })),
      };
    case 'parameterized_task':
      return {
        question_id: question.question_id,
        numeric_answer: answer?.numeric_answer ?? null,
        generated_parameters: question.generated_parameters,
      };
  }
};

const TestHeader = ({
  timer,
  progressPercent,
  counter,
}: {
  timer: string;
  progressPercent: number;
  counter: string;
}) => (
  <header className="relative z-20 flex h-17 shrink-0 items-center justify-between border-b border-dark-border bg-[#161B22] px-7">
    <div className="flex min-w-55 items-center gap-3">
      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent">
        <svg viewBox="0 0 24 24" className="h-5 w-5">
          <polygon
            points="12,2 20,7 20,17 12,22 4,17 4,7"
            fill="#0D1117"
          />
        </svg>
      </div>
      <span className="text-base font-semibold">testcore</span>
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
      <span className="text-xs tabular-nums text-text-muted">{counter}</span>
    </div>
  </header>
);

const TestFooter = () => (
  <footer className="flex h-18.75 shrink-0 items-center border-t border-dark-hover bg-dark-bg px-6 py-3">
    <div className="mx-auto flex w-full max-w-[1600px] items-center justify-between">
      <div className="flex shrink-0 items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent">
          <svg viewBox="0 0 24 24" className="h-6 w-6">
            <polygon
              points="12,2 20,7 20,17 12,22 4,17 4,7"
              fill="#0D1117"
            />
          </svg>
        </div>
        <span className="text-base font-semibold">testcore</span>
      </div>

      <div className="text-center text-xs leading-5 text-text-muted">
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

export const StudentTest = () => {
  const { testId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const locationState = location.state as StudentTestLocationState | null;
  const testingAttemptId =
    locationState?.testingAttemptId ?? searchParams.get('testingAttemptId');
  const existingAttemptId =
    locationState?.attemptId ?? searchParams.get('attemptId');
  const assignmentIdParam = searchParams.get('assignmentId');
  const assignmentId =
    locationState?.assignmentId ??
    (assignmentIdParam && Number.isInteger(Number(assignmentIdParam))
      ? Number(assignmentIdParam)
      : null);

  const [attempt, setAttempt] = useState<TestAttemptState | null>(null);
  const [questions, setQuestions] = useState<PreviewQuestionItem[]>([]);
  const [answers, setAnswers] = useState<
    Record<number, QuestionAnswerInput>
  >({});
  const [currentStep, setCurrentStep] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [isFinished, setIsFinished] = useState(false);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [secondsRemaining, setSecondsRemaining] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [completedResult, setCompletedResult] =
    useState<FinishTestAttemptResponse | null>(null);

  const finishingRef = useRef(false);

  useEffect(() => {
    let cancelled = false;

    const loadAttempt = async () => {
      setLoading(true);
      setError('');
      setAttempt(null);
      setQuestions([]);
      setAnswers({});
      setCurrentStep(0);
      setIsFinished(false);
      setSecondsRemaining(null);
      setIsConfirmOpen(false);
      setCompletedResult(null);
      finishingRef.current = false;

      try {
        const parsedTestId = Number(testId);
        if (!Number.isInteger(parsedTestId) || parsedTestId <= 0) {
          throw new Error('Некорректный идентификатор теста.');
        }

        let nextAttempt: TestAttemptState;

        if (existingAttemptId) {
          nextAttempt = await getTestAttempt(existingAttemptId);
        } else if (testingAttemptId) {
          nextAttempt = await startTestAttempt(parsedTestId, testingAttemptId);
        } else {
          throw new Error(
            'Не найдена попытка тестирования. Вернитесь к списку тестирований и начните тест заново.',
          );
        }

        if (cancelled) return;

        const sortedQuestions = [...nextAttempt.questions].sort(
          (first, second) =>
            first.order_questions - second.order_questions,
        );

        setAttempt(nextAttempt);
        setQuestions(sortedQuestions);
        setAnswers({});
        setCurrentStep(0);
        setIsFinished(nextAttempt.is_finished);
        setSecondsRemaining(
          nextAttempt.remaining_seconds ??
            (nextAttempt.time_limit_minutes > 0
              ? nextAttempt.time_limit_minutes * 60
              : null),
        );
      } catch (loadError) {
        if (!cancelled) {
          setError(
            getErrorMessage(
              loadError,
              'Не удалось загрузить вопросы теста.',
            ),
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void loadAttempt();

    return () => {
      cancelled = true;
    };
  }, [testId, existingAttemptId, testingAttemptId]);

  const totalQuestions = questions.length;
  const currentQuestion = questions[currentStep] ?? null;
  const currentNumber = currentQuestion ? currentStep + 1 : 0;
  const isLastStep =
    totalQuestions > 0 && currentStep === totalQuestions - 1;

  const answeredStatus = useMemo(() => {
    const status: Record<number, AnswerStatus> = {};

    questions.forEach((question) => {
      status[question.question_id] = getAnswerStatus(
        question,
        answers[question.question_id],
      );
    });

    return status;
  }, [answers, questions]);

  const answeredCount = Object.values(answeredStatus).filter(
    (status) => status === 'answered',
  ).length;
  const unansweredQuestions = questions.filter(
    (question) => answeredStatus[question.question_id] !== 'answered',
  );
  const progressPercent = totalQuestions
    ? Math.round((answeredCount / totalQuestions) * 100)
    : 0;

  const persistAnswers = useCallback(async (includeAll = false) => {
    if (!attempt) return;

    const payloads = includeAll
      ? questions.map((question) => buildAnswerPayload(question, answers))
      : Object.values(answers);

    for (const answer of payloads) {
      await saveTestAnswer(attempt.attempt_id, answer);
    }
  }, [answers, attempt, questions]);

  const finishTest = useCallback(async () => {
    if (!attempt || isFinished || finishingRef.current) return;

    finishingRef.current = true;
    setFinishing(true);
    setIsConfirmOpen(false);
    setError('');

    try {
      await persistAnswers(true);
      const result = await finishTestAttempt(attempt.attempt_id);

      setCompletedResult(result);
      setIsFinished(true);

      if (result.testing_attempt_id) {
        navigate(
          addAssignmentId(
            `/student/result/${result.testing_attempt_id}`,
            assignmentId,
          ),
          { replace: true },
        );
      }
    } catch (finishError) {
      setError(
        getErrorMessage(
          finishError,
          'Не удалось завершить тест. Попробуйте ещё раз.',
        ),
      );
    } finally {
      finishingRef.current = false;
      setFinishing(false);
    }
  }, [assignmentId, attempt, isFinished, navigate, persistAnswers]);

  useEffect(() => {
    if (isFinished || secondsRemaining === null || secondsRemaining <= 0) {
      return;
    }

    const timer = window.setTimeout(() => {
      setSecondsRemaining((previous) =>
        previous === null ? null : Math.max(0, previous - 1),
      );
    }, 1000);

    return () => window.clearTimeout(timer);
  }, [isFinished, secondsRemaining]);

  useEffect(() => {
    if (secondsRemaining !== 0 || isFinished || !attempt) return;

    const timer = window.setTimeout(() => {
      void finishTest();
    }, 0);

    return () => window.clearTimeout(timer);
  }, [attempt, finishTest, isFinished, secondsRemaining]);

  const updateAnswer = (
    question: PreviewQuestionItem,
    answer: QuestionAnswerInput,
  ) => {
    setAnswers((previous) => ({
      ...previous,
      [question.question_id]: answer,
    }));
  };

  const goToStep = async (stepIndex: number) => {
    if (
      saving ||
      finishing ||
      stepIndex < 0 ||
      stepIndex >= totalQuestions ||
      stepIndex === currentStep
    ) {
      return;
    }

    setSaving(true);
    setError('');

    try {
      await persistAnswers();
      setCurrentStep(stepIndex);
    } catch (saveError) {
      setError(
        getErrorMessage(saveError, 'Не удалось сохранить ответы.'),
      );
    } finally {
      setSaving(false);
    }
  };

  const handleNext = async () => {
    if (!currentQuestion) return;

    if (isLastStep) {
      setIsConfirmOpen(true);
      return;
    }

    await goToStep(currentStep + 1);
  };

  const handleChoice = (
    question: PreviewQuestionItem,
    optionId: number,
  ) => {
    if (isFinished || finishing) return;

    const current = answers[question.question_id]?.selected_option_ids ?? [];
    const selectedOptionIds =
      question.type === 'single_choice'
        ? [optionId]
        : current.includes(optionId)
          ? current.filter((item) => item !== optionId)
          : [...current, optionId];

    updateAnswer(question, {
      question_id: question.question_id,
      selected_option_ids: selectedOptionIds,
    });
  };

  const handleMatching = (
    question: PreviewQuestionItem,
    leftItemId: number,
    rightItemId: number | null,
  ) => {
    const current = (answers[question.question_id]?.matching ?? []).filter(
      (pair) => pair.left_item_id !== leftItemId,
    );
    const matching = rightItemId === null
      ? current
      : [
          ...current,
          { left_item_id: leftItemId, right_item_id: rightItemId },
        ];

    updateAnswer(question, {
      question_id: question.question_id,
      matching,
    });
  };

  const moveOrderingItem = (
    question: PreviewQuestionItem,
    index: number,
    direction: -1 | 1,
  ) => {
    if (isFinished || finishing) return;

    const items = getOrderedItems(question, answers);
    const nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= items.length) return;

    const itemIds = items.map((item) => item.id);
    [itemIds[index], itemIds[nextIndex]] = [
      itemIds[nextIndex],
      itemIds[index],
    ];

    updateAnswer(question, {
      question_id: question.question_id,
      ordering: itemIds.map((itemId, positionIndex) => ({
        item_id: itemId,
        position: positionIndex + 1,
      })),
    });
  };

  const renderChoices = (question: PreviewQuestionItem) => {
    const selectedIds =
      answers[question.question_id]?.selected_option_ids ?? [];
    const isMultiple = question.type === 'multiple_choice';

    return (
      <div className="space-y-2">
        {question.options.map((option) => {
          const isSelected = selectedIds.includes(option.id);

          return (
            <button
              key={option.id}
              type="button"
              disabled={isFinished || finishing || saving}
              onClick={() => handleChoice(question, option.id)}
              className={`flex min-h-12 w-full items-center gap-3 rounded-lg border px-4 py-3 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                isSelected
                  ? 'border-accent bg-[#162A42]'
                  : 'border-dark-border bg-dark-panel/60 hover:border-[#484F58]'
              }`}
            >
              {isMultiple ? (
                <span
                  className={`flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded border ${
                    isSelected
                      ? 'border-accent bg-accent text-dark-bg'
                      : 'border-[#6E7681]'
                  }`}
                >
                  {isSelected && <Check size={12} strokeWidth={3} />}
                </span>
              ) : (
                <span
                  className={`flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border ${
                    isSelected ? 'border-accent' : 'border-[#6E7681]'
                  }`}
                >
                  {isSelected && (
                    <span className="h-2.5 w-2.5 rounded-full bg-accent" />
                  )}
                </span>
              )}
              <span className="text-xs text-text-main">{option.value}</span>
            </button>
          );
        })}

        {isMultiple && (
          <p className="mt-3 text-[10px] uppercase tracking-wider text-text-muted">
            можно выбрать несколько вариантов
          </p>
        )}
      </div>
    );
  };

  const renderTextInput = (question: PreviewQuestionItem) => (
    <textarea
      rows={5}
      value={answers[question.question_id]?.text ?? ''}
      disabled={isFinished || finishing || saving}
      onChange={(event) =>
        updateAnswer(question, {
          question_id: question.question_id,
          text: event.target.value,
        })
      }
      placeholder="Введите ответ"
      className="w-full resize-y rounded-lg border border-dark-border bg-input-bg px-4 py-3 text-sm text-text-main outline-none placeholder:text-[#6E7681] focus:border-accent disabled:opacity-60"
    />
  );

  const renderMatching = (question: PreviewQuestionItem) => {
    const matching = answers[question.question_id]?.matching ?? [];

    return (
      <section className="rounded-xl border border-dark-border bg-dark-panel p-4">
        <h3 className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
          СООТНЕСЕНИЕ
        </h3>
        <div className="mt-4 space-y-2">
          {question.left_items.map((leftItem) => {
            const selectedRightItemId = matching.find(
              (pair) => pair.left_item_id === leftItem.id,
            )?.right_item_id;

            return (
              <div key={leftItem.id} className="flex items-center gap-2">
                <div className="flex h-9 min-w-0 flex-1 items-center rounded-md border border-dark-border bg-input-bg px-3 text-xs text-text-main">
                  {leftItem.value}
                </div>
                <span className="text-xs text-text-muted">⇄</span>
                <select
                  value={selectedRightItemId ?? ''}
                  disabled={isFinished || finishing || saving}
                  onChange={(event) =>
                    handleMatching(
                      question,
                      leftItem.id,
                      event.target.value
                        ? Number(event.target.value)
                        : null,
                    )
                  }
                  className="h-9 min-w-0 flex-1 rounded-md border border-dark-border bg-input-bg px-3 text-xs text-text-main outline-none focus:border-accent disabled:opacity-60"
                >
                  <option value="">Выберите</option>
                  {question.right_items.map((rightItem) => (
                    <option key={rightItem.id} value={rightItem.id}>
                      {rightItem.value}
                    </option>
                  ))}
                </select>
              </div>
            );
          })}
        </div>
      </section>
    );
  };

  const renderOrdering = (question: PreviewQuestionItem) => {
    const orderedItems = getOrderedItems(question, answers);

    return (
      <section className="rounded-xl border border-dark-border bg-dark-panel p-4">
        <h3 className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
          ПОСЛЕДОВАТЕЛЬНОСТЬ
        </h3>
        <div className="mt-4 space-y-2">
          {orderedItems.map((item, index) => (
            <div
              key={item.id}
              className="flex min-h-9 items-center gap-2 rounded-md border border-dark-border bg-input-bg px-3 py-2"
            >
              <span className="text-xs text-text-muted">≡</span>
              <span className="text-xs text-text-muted">{index + 1}.</span>
              <span className="min-w-0 flex-1 text-xs text-text-main">
                {item.value}
              </span>
              <button
                type="button"
                disabled={index === 0 || isFinished || finishing || saving}
                onClick={() => moveOrderingItem(question, index, -1)}
                className="text-text-muted hover:text-accent disabled:opacity-20"
                aria-label="Переместить вверх"
              >
                <ChevronUp size={15} />
              </button>
              <button
                type="button"
                disabled={
                  index === orderedItems.length - 1 ||
                  isFinished ||
                  finishing ||
                  saving
                }
                onClick={() => moveOrderingItem(question, index, 1)}
                className="text-text-muted hover:text-accent disabled:opacity-20"
                aria-label="Переместить вниз"
              >
                <ChevronDown size={15} />
              </button>
            </div>
          ))}
        </div>
      </section>
    );
  };

  const renderParameterizedTask = (question: PreviewQuestionItem) => {
    const numericAnswer = answers[question.question_id]?.numeric_answer;

    return (
      <div>
        <label
          htmlFor={`parameterized-answer-${question.question_id}`}
          className="mb-2 block text-xs text-text-muted"
        >
          Числовой ответ
        </label>
        <input
          id={`parameterized-answer-${question.question_id}`}
          type="number"
          step="any"
          value={numericAnswer ?? ''}
          disabled={isFinished || finishing || saving}
          onChange={(event) => {
            const rawValue = event.target.value;
            const parsedValue = rawValue === '' ? null : Number(rawValue);

            updateAnswer(question, {
              question_id: question.question_id,
              numeric_answer:
                parsedValue !== null && Number.isFinite(parsedValue)
                  ? parsedValue
                  : null,
              generated_parameters: question.generated_parameters,
            });
          }}
          placeholder="Введите число"
          className="h-10 w-full max-w-sm rounded-md border border-dark-border bg-input-bg px-3 text-sm text-text-main outline-none placeholder:text-[#6E7681] focus:border-accent disabled:opacity-60"
        />
      </div>
    );
  };

  const renderQuestion = (question: PreviewQuestionItem) => {
    switch (question.type) {
      case 'single_choice':
      case 'multiple_choice':
        return renderChoices(question);
      case 'text_input':
        return renderTextInput(question);
      case 'matching':
        return renderMatching(question);
      case 'ordering':
        return renderOrdering(question);
      case 'parameterized_task':
        return renderParameterizedTask(question);
    }
  };

  const getQuestionButtonClass = (
    question: PreviewQuestionItem,
    index: number,
  ) => {
    const isCurrent = index === currentStep;
    const status = answeredStatus[question.question_id];

    if (isCurrent) return 'border-accent bg-[#1C2D41] text-accent';
    if (status === 'answered') {
      return 'border-[#238636] bg-[#12271F] text-[#3FB950]';
    }
    if (status === 'partial') {
      return 'border-[#9E6A03] bg-[#3B321B]/50 text-[#D29922]';
    }
    return 'border-dark-border bg-input-bg text-text-muted hover:border-[#484F58]';
  };

  const questionNumber = (questionId: number) =>
    questions.findIndex((question) => question.question_id === questionId) + 1;

  const studentStartPath = addAssignmentId('/student', assignmentId);
  const resultPath = attempt?.testing_attempt_id
    ? addAssignmentId(
        `/student/result/${attempt.testing_attempt_id}`,
        assignmentId,
      )
    : studentStartPath;

  return (
    <div
      data-test-id={testId}
      className="flex h-screen w-full flex-col overflow-hidden bg-dark-bg text-text-main"
    >
      <TestHeader
        timer={formatTime(secondsRemaining)}
        progressPercent={progressPercent}
        counter={totalQuestions ? `${currentNumber} / ${totalQuestions}` : '— / —'}
      />

      <div className="flex min-w-0 flex-1 overflow-hidden">
        <main className="min-w-0 flex-1 overflow-y-auto p-6 md:p-8">
          {loading ? (
            <div className="flex h-full items-center justify-center text-sm text-text-muted">
              Загрузка вопросов...
            </div>
          ) : error && !attempt ? (
            <section className="mx-auto w-full max-w-150 rounded-xl border border-dark-border bg-dark-panel px-7 py-8 text-center">
              <p role="alert" className="text-sm text-text-muted">
                {error}
              </p>
              <button
                type="button"
                onClick={() => navigate(studentStartPath)}
                className="mt-5 rounded-md bg-accent px-6 py-2 text-sm font-semibold text-dark-bg hover:bg-[#388BFD]"
              >
                Вернуться
              </button>
            </section>
          ) : isFinished ? (
            <section className="mx-auto w-full max-w-100 rounded-xl border border-dark-border bg-dark-panel px-7 py-8 text-center">
              <h1 className="text-xl font-semibold text-text-main">
                Тест завершён
              </h1>
              <p className="mt-2 text-sm text-text-muted">
                {attempt?.test_title}
              </p>
              {completedResult && (
                <p className="mt-4 text-sm text-text-main">
                  Баллы: {completedResult.total_score} / {completedResult.max_score}
                </p>
              )}
              <button
                type="button"
                onClick={() => navigate(resultPath)}
                className="mt-5 rounded-md bg-accent px-6 py-2 text-sm font-semibold text-dark-bg hover:bg-[#388BFD]"
              >
                Перейти к результату
              </button>
            </section>
          ) : totalQuestions === 0 ? (
            <section className="mx-auto w-full max-w-150 rounded-xl border border-dark-border bg-dark-panel px-7 py-8 text-center">
              <h1 className="text-xl font-semibold text-text-main">
                Вопросы не найдены
              </h1>
              <p className="mt-2 text-sm text-text-muted">
                В этом тесте пока нет созданных вопросов.
              </p>
              <button
                type="button"
                onClick={() => navigate(studentStartPath)}
                className="mt-5 rounded-md bg-accent px-6 py-2 text-sm font-semibold text-dark-bg hover:bg-[#388BFD]"
              >
                Вернуться
              </button>
            </section>
          ) : currentQuestion ? (
            <div className="mx-auto max-w-[860px]">
              {error && (
                <p
                  role="alert"
                  className="mb-4 rounded-lg border border-[#5A2929] bg-[#3D2020] p-3 text-xs text-[#F85149]"
                >
                  {error}
                </p>
              )}

              <div className="flex items-center gap-1 text-xs text-text-muted">
                <span>Вопрос {currentNumber}</span>
                <span>·</span>
                <span>{Number(currentQuestion.max_score)} б</span>
              </div>

              <h1 className="mt-2 mb-5 text-base font-semibold text-text-main">
                {getQuestionText(currentQuestion)}
              </h1>

              {renderQuestion(currentQuestion)}

              <div className="mt-8 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => void goToStep(currentStep - 1)}
                  disabled={currentStep === 0 || saving || finishing}
                  className="h-8.5 rounded-md border border-dark-border bg-dark-panel px-3.5 text-xs text-text-main transition-colors hover:bg-dark-hover disabled:cursor-not-allowed disabled:opacity-40"
                >
                  ← Назад
                </button>
                <button
                  type="button"
                  onClick={() => void handleNext()}
                  disabled={saving || finishing}
                  className="h-8.5 rounded-md bg-accent px-4 text-xs font-semibold text-dark-bg transition-colors hover:bg-[#388BFD] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {saving
                    ? 'Сохранение...'
                    : isLastStep
                      ? 'Завершить'
                      : 'Далее →'}
                </button>
              </div>
            </div>
          ) : null}
        </main>

        {attempt && totalQuestions > 0 && !isFinished && (
          <aside className="w-64 shrink-0 overflow-y-auto border-l border-dark-border bg-dark-panel p-4">
            <h2 className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-text-muted">
              КАРТА ВОПРОСОВ
            </h2>
            <div className="grid grid-cols-5 gap-2">
              {questions.map((question, index) => (
                <button
                  key={question.question_id}
                  type="button"
                  disabled={saving || finishing}
                  onClick={() => void goToStep(index)}
                  className={`flex h-8 items-center justify-center rounded-md border text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${getQuestionButtonClass(question, index)}`}
                  aria-label={`Перейти к вопросу ${index + 1}`}
                >
                  {index + 1}
                </button>
              ))}
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] text-text-muted">
              <span><span className="text-[#3FB950]">✓</span> отвечен</span>
              <span><span className="text-accent">●</span> текущий</span>
              <span><span className="text-text-muted">○</span> пусто</span>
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
        )}
      </div>

      <TestFooter />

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
            className="w-full max-w-[420px] overflow-hidden rounded-xl border border-dark-border bg-dark-panel shadow-2xl"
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
                      <span key={question.question_id}>
                        {questionNumber(question.question_id)}
                      </span>
                    ))}
                  </div>
                </>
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
                  disabled={finishing}
                  className="h-8 rounded-md border border-dark-border bg-dark-panel px-3.5 text-xs text-text-main transition-colors hover:bg-dark-hover disabled:opacity-50"
                >
                  Вернуться
                </button>
                <button
                  type="button"
                  onClick={() => void finishTest()}
                  disabled={finishing || saving}
                  className="h-8 rounded-md bg-accent px-4 text-xs font-semibold text-dark-bg transition-colors hover:bg-[#388BFD] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {finishing ? 'Завершение...' : 'Завершить'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
