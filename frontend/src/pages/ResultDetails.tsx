import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';

import { ApiError } from '../api/client';
import {
  formatResultDate,
  formatShortName,
  getTestAnswers,
  getTestingResultDetail,
  type QuestionAnswerResult,
  type TestAnswersDetail,
  type TestingResultDetail,
} from '../api/results';
import { EmptyState } from '../components/EmptyState';

type LoadedResult = {
  attemptId: string;
  result: TestingResultDetail;
};

type LoadedAnswers = {
  testAttemptId: string;
  answers: TestAnswersDetail;
};

type AnswerStatus = 'correct' | 'partial' | 'incorrect' | 'waiting';

const questionTypeLabels: Record<string, string> = {
  single_choice: 'Один ответ',
  multiple_choice: 'Несколько ответов',
  text_input: 'Текстовый ответ',
  matching: 'Соотнесение',
  ordering: 'Последовательность',
  parameterized_task: 'Параметризованная задача',
};

const statusStyles: Record<AnswerStatus, string> = {
  correct: 'border-[#238636] text-[#3FB950]',
  partial: 'border-[#8957E5] text-[#BC8CFF]',
  incorrect: 'border-[#F85149] text-[#F85149]',
  waiting: 'border-[#D29922] text-[#D29922]',
};

const answerBorderStyles: Record<AnswerStatus, string> = {
  correct: 'border-[#238636]/50',
  partial: 'border-[#8957E5]/50',
  incorrect: 'border-[#F85149]/50',
  waiting: 'border-[#D29922]/50',
};

const statusLabels: Record<AnswerStatus, string> = {
  correct: '● верно',
  partial: '◐ частично',
  incorrect: '○ неверно',
  waiting: '⌛ не проверено',
};

const buttonClass =
  'rounded-md border border-dark-border px-3 py-1.5 text-xs text-text-main transition-colors hover:bg-dark-hover disabled:opacity-40';

const requestErrorMessage = (error: unknown, fallback: string) =>
  error instanceof ApiError || error instanceof Error ? error.message : fallback;

const getQuestionStatus = (question: QuestionAnswerResult): AnswerStatus => {
  if (question.is_correct === true) return 'correct';
  if (question.is_correct === false) {
    return Number(question.score) > 0 ? 'partial' : 'incorrect';
  }
  return 'waiting';
};

const formatAnswer = (question: QuestionAnswerResult): string[] => {
  const answer = question.answer;
  if (!answer) return ['Ответ не сохранён'];

  const parts: string[] = [];
  if (answer.selected_options.length > 0) {
    parts.push(...answer.selected_options.map((option) => option.value ?? 'Вариант без текста'));
  }
  if (answer.text?.trim()) parts.push(answer.text);
  if (answer.ordering.length > 0) {
    parts.push(
      ...answer.ordering
        .slice()
        .sort((first, second) => (first.position ?? 0) - (second.position ?? 0))
        .map(({ item, position }) => `${position ?? '—'}. ${item.value ?? 'Элемент без текста'}`),
    );
  }
  if (answer.matching.length > 0) {
    parts.push(
      ...answer.matching.map(
        ({ left_item, right_item }) =>
          `${left_item.value ?? '—'} → ${right_item.value ?? '—'}`,
      ),
    );
  }
  if (answer.numeric_answer !== null) {
    parts.push(`Числовой ответ: ${answer.numeric_answer}`);
  }
  if (answer.generated_parameters && Object.keys(answer.generated_parameters).length > 0) {
    parts.push(
      `Параметры задания: ${Object.entries(answer.generated_parameters)
        .map(([name, value]) => `${name} = ${value}`)
        .join(', ')}`,
    );
  }

  return parts.length > 0 ? parts : ['Ответ не предоставлен'];
};

const formatScore = (score: number | string | null, maxScore: number | string | null) =>
  `${score ?? '—'} / ${maxScore ?? '—'}`;

export const ResultDetails = () => {
  const { id: attemptId } = useParams();
  const navigate = useNavigate();
  const [loadedResult, setLoadedResult] = useState<LoadedResult | null>(null);
  const [resultError, setResultError] = useState<{ attemptId: string; message: string } | null>(null);
  const [resultReloadKey, setResultReloadKey] = useState(0);
  const [selectedTestAttemptId, setSelectedTestAttemptId] = useState('');
  const [loadedAnswers, setLoadedAnswers] = useState<LoadedAnswers | null>(null);
  const [answersError, setAnswersError] = useState<{ testAttemptId: string; message: string } | null>(null);
  const [answersReloadKey, setAnswersReloadKey] = useState(0);
  const [selectedQuestionId, setSelectedQuestionId] = useState<number | null>(null);

  useEffect(() => {
    if (!attemptId) return;
    let isMounted = true;

    getTestingResultDetail(attemptId)
      .then((response) => {
        if (!isMounted) return;
        setLoadedResult({ attemptId, result: response });
        setSelectedTestAttemptId(response.test_results[0]?.attempt_id ?? '');
        setResultError(null);
      })
      .catch((error: unknown) => {
        if (!isMounted) return;
        setResultError({
          attemptId,
          message: requestErrorMessage(error, 'Не удалось загрузить результат тестирования.'),
        });
      });

    return () => {
      isMounted = false;
    };
  }, [attemptId, resultReloadKey]);

  const result = loadedResult && loadedResult.attemptId === attemptId
    ? loadedResult.result
    : null;
  const selectedTest = result?.test_results.find(
    (item) => item.attempt_id === selectedTestAttemptId,
  );
  const answers =
    loadedAnswers?.testAttemptId === selectedTestAttemptId
      ? loadedAnswers.answers
      : null;
  const currentResultError =
    resultError && resultError.attemptId === attemptId ? resultError.message : '';
  const currentAnswersError =
    answersError && answersError.testAttemptId === selectedTestAttemptId
      ? answersError.message
      : '';

  useEffect(() => {
    if (!selectedTestAttemptId) return;
    let isMounted = true;

    getTestAnswers(selectedTestAttemptId)
      .then((response) => {
        if (!isMounted) return;
        setLoadedAnswers({ testAttemptId: selectedTestAttemptId, answers: response });
        setAnswersError(null);
      })
      .catch((error: unknown) => {
        if (!isMounted) return;
        setAnswersError({
          testAttemptId: selectedTestAttemptId,
          message: requestErrorMessage(error, 'Не удалось загрузить ответы участника.'),
        });
      });

    return () => {
      isMounted = false;
    };
  }, [selectedTestAttemptId, answersReloadKey]);

  const questionCounts = useMemo(() => {
    const questions = answers?.questions ?? [];
    return questions.reduce(
      (counts, question) => {
        counts[getQuestionStatus(question)] += 1;
        return counts;
      },
      { correct: 0, partial: 0, incorrect: 0, waiting: 0 },
    );
  }, [answers]);

  if (!attemptId) {
    return (
      <EmptyState
        icon="⚠️"
        title="Не указан идентификатор попытки"
        description="Вернитесь к списку результатов и выберите попытку."
        actions={<button type="button" onClick={() => navigate('/results')} className={buttonClass}>К результатам</button>}
      />
    );
  }

  if (!result && !currentResultError) {
    return <EmptyState icon="⏳" title="Загружаем результат" description="Получаем данные попытки с сервера." />;
  }

  if (currentResultError) {
    return (
      <EmptyState
        icon="⚠️"
        title="Не удалось загрузить результат"
        description={currentResultError}
        actions={
          <button
            type="button"
            onClick={() => {
              setResultError(null);
              setResultReloadKey((key) => key + 1);
            }}
            className={buttonClass}
          >
            Повторить
          </button>
        }
      />
    );
  }

  if (!result) return null;

  const fullName = [
    result.user.surname,
    result.user.name,
    result.user.patronymic,
  ].filter(Boolean).join(' ');
  const overallStatus = result.status === 'completed' ? 'Прошёл' : 'В процессе';
  const selectedStatus = selectedTest?.passed === null || selectedTest?.passed === undefined
    ? 'Ожидает результата'
    : selectedTest.passed
      ? 'Прошёл'
      : 'Не прошёл';

  const selectQuestion = (questionId: number) => {
    setSelectedQuestionId(questionId);
    document.getElementById(`result-question-${questionId}`)?.scrollIntoView({
      behavior: 'smooth',
      block: 'center',
    });
  };

  return (
    <div className="h-full min-h-0 overflow-y-auto bg-dark-bg">
      <div className="mx-auto min-h-full w-full max-w-400 px-5 py-5">
        <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
          <div>
            <button
              type="button"
              onClick={() => navigate('/results')}
              className="mb-3 text-xs text-text-muted hover:text-text-main"
            >
              ← К списку результатов
            </button>
            <h1 className="text-xl font-semibold text-text-main">{fullName || formatShortName(result.user)}</h1>
            <p className="mt-1 text-xs text-text-muted">
              {result.testing_name}
              {selectedTest
                ? ` · ${formatResultDate(selectedTest.started_at)} · ${formatScore(selectedTest.total_score, selectedTest.max_score)} · ${selectedStatus}`
                : ` · ${formatResultDate(result.started_at)} · ${overallStatus}`}
            </p>
          </div>
          <button type="button" onClick={() => window.print()} className={buttonClass}>↓ PDF</button>
        </div>

        {result.test_results.length === 0 ? (
          <EmptyState
            icon="📝"
            title="Попыток тестов пока нет"
            description="Подробности появятся после начала прохождения тестов."
          />
        ) : (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-[240px_minmax(0,1fr)]">
            <aside className="min-w-0 space-y-4">
              <section className="rounded-lg border border-dark-border bg-dark-panel p-4">
                <label htmlFor="result-test-attempt" className="mb-2 block text-xs font-medium text-text-muted">
                  Тест и попытка
                </label>
                <select
                  id="result-test-attempt"
                  value={selectedTestAttemptId}
                  onChange={(event) => {
                    setSelectedTestAttemptId(event.target.value);
                    setSelectedQuestionId(null);
                  }}
                  className="h-9 w-full rounded-md border border-dark-border bg-input-bg px-2 text-xs text-text-main outline-none focus:border-accent"
                >
                  {result.test_results.map((test) => (
                    <option key={test.attempt_id} value={test.attempt_id}>
                      {test.test_title} · попытка {test.attempt_number}
                    </option>
                  ))}
                </select>
              </section>

              {selectedTest && (
                <section className="rounded-lg border border-dark-border bg-dark-panel p-4">
                  <h2 className="mb-3 text-xs font-semibold uppercase tracking-wide text-text-muted">Результат теста</h2>
                  <div className="space-y-2 text-xs text-text-main">
                    <p>Баллы: <b>{formatScore(selectedTest.total_score, selectedTest.max_score)}</b></p>
                    <p>Проходной балл: <b>{selectedTest.passing_score ?? '—'}</b></p>
                    <p>Статус: <b>{selectedStatus}</b></p>
                    <p>Начато: {formatResultDate(selectedTest.started_at)}</p>
                    <p>Завершено: {formatResultDate(selectedTest.completed_at)}</p>
                  </div>
                </section>
              )}

              {currentAnswersError ? (
                <EmptyState
                  icon="⚠️"
                  title="Не удалось загрузить ответы"
                  description={currentAnswersError}
                  actions={
                    <button
                      type="button"
                      onClick={() => {
                        setAnswersError(null);
                        setAnswersReloadKey((key) => key + 1);
                      }}
                      className={buttonClass}
                    >
                      Повторить
                    </button>
                  }
                />
              ) : !answers ? (
                <EmptyState icon="⏳" title="Загружаем ответы" description="Получаем ответы участника." />
              ) : answers.questions.length === 0 ? (
                <EmptyState icon="📝" title="Вопросов нет" description="В этой попытке нет сохранённых вопросов." />
              ) : (
                <>
                  <section className="rounded-lg border border-dark-border bg-dark-panel p-4">
                    <h2 className="mb-2 text-xs font-medium uppercase tracking-wide text-text-muted">Карта ответов</h2>
                    <div className="grid grid-cols-5 gap-1.5">
                      {answers.questions.map((question, index) => {
                        const status = getQuestionStatus(question);
                        return (
                          <button
                            key={question.question_id}
                            type="button"
                            aria-label={`Вопрос ${index + 1}: ${statusLabels[status]}`}
                            onClick={() => selectQuestion(question.question_id)}
                            className={`flex h-9 items-center justify-center rounded-md border text-xs transition-colors hover:bg-dark-hover ${statusStyles[status]} ${selectedQuestionId === question.question_id ? 'ring-1 ring-accent' : ''}`}
                          >
                            {index + 1}
                          </button>
                        );
                      })}
                    </div>
                    <div className="mt-3 flex flex-wrap gap-x-2 gap-y-1 text-[10px] text-text-muted">
                      <span>● верно</span>
                      <span>◐ частично</span>
                      <span>○ неверно</span>
                      <span>⌛ не проверено</span>
                    </div>
                  </section>

                  <section className="rounded-lg border border-dark-border bg-dark-panel p-4">
                    <h2 className="mb-3 text-xs font-medium uppercase tracking-wide text-text-muted">Сводка</h2>
                    <div className="space-y-2 text-xs text-text-main">
                      <p>Верно: <b>{questionCounts.correct}/{answers.questions.length}</b></p>
                      <p>Частично: <b>{questionCounts.partial}</b></p>
                      <p>Неверно: <b>{questionCounts.incorrect}</b></p>
                      <p>Не проверено: <b>{questionCounts.waiting}</b></p>
                    </div>
                  </section>
                </>
              )}
            </aside>

            <section className="min-w-0 space-y-3">
              {answers?.questions.map((question, index) => {
                const status = getQuestionStatus(question);
                const studentAnswers = formatAnswer(question);
                return (
                  <article
                    id={`result-question-${question.question_id}`}
                    key={question.question_id}
                    onClick={() => setSelectedQuestionId(question.question_id)}
                    className={`rounded-lg border bg-dark-panel p-4 transition-colors ${selectedQuestionId === question.question_id ? 'border-accent/60' : 'border-dark-border'}`}
                  >
                    <div className="mb-3 flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h2 className="text-sm font-semibold text-text-main">
                          Q{index + 1} · {question.text || 'Без текста'}
                          <span className="ml-1 text-xs font-normal text-text-muted">
                            {question.max_score ?? '—'} б
                          </span>
                        </h2>
                        <p className="mt-1 text-xs text-text-muted">
                          {questionTypeLabels[question.type] ?? question.type}
                        </p>
                      </div>
                      <span className={`shrink-0 rounded px-2 py-1 text-[10px] ${statusStyles[status]}`}>
                        {question.score === null
                          ? statusLabels[status]
                          : `${question.score} / ${question.max_score ?? '—'}`}
                      </span>
                    </div>

                    {question.correct_answers.length > 0 && (
                      <p className="mb-2 whitespace-pre-wrap text-xs text-text-muted">
                        Верно: {question.correct_answers.join('; ')}
                      </p>
                    )}

                    <div className={`rounded-md border bg-input-bg px-3 py-2.5 text-xs text-text-main ${answerBorderStyles[status]}`}>
                      <p className="mb-1 text-[10px] uppercase tracking-wide text-text-muted">Ваш ответ</p>
                      <ul className="space-y-1">
                        {studentAnswers.map((answer, answerIndex) => (
                          <li key={`${question.question_id}-${answerIndex}`} className="whitespace-pre-wrap break-words">
                            {answer}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </article>
                );
              })}
            </section>
          </div>
        )}
      </div>
    </div>
  );
};
