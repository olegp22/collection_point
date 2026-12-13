import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';

import {
  ChevronLeft,
  ChevronRight,
  Download,
  Check,
  Clock,
} from 'lucide-react';

import {
  mockStudentResultDetails,
  type AnswerStatus,
} from '../data/resultDetails';

const answerStyles: Record<AnswerStatus, string> = {
  correct: 'border-[#245B3A] bg-[#10251B] text-[#3FB950]',
  partial: 'border-[#49356D] bg-[#20182F] text-[#BC8CFF]',
  incorrect: 'border-[#6B2929] bg-[#2D171B] text-[#F85149]',
  waiting: 'border-[#5A4520] bg-[#30291B] text-[#D29922]',
};

const statusLabels: Record<AnswerStatus, string> = {
  correct: 'Верно',
  partial: 'Частично',
  incorrect: 'Неверно',
  waiting: 'Ждёт проверки',
};

//выносим часто используемые классы
const navBtnClass = "flex h-8 items-center gap-1 rounded-md border border-dark-border bg-dark-panel px-2.5 text-xs text-text-main transition-colors hover:bg-dark-hover disabled:opacity-40";

const legendItems = ['● верно', '◐ частично', '○ неверно', '⌛ ждёт'];
const scoreOptions = [0, 5, 8, 10];

export const StudentResultDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const studentId = Number(id);

  const currentIndex = mockStudentResultDetails.findIndex(
    (item) => item.studentId === studentId
  );

  const currentResult = mockStudentResultDetails[currentIndex] ?? mockStudentResultDetails[0];
  const previousResult = currentIndex > 0 ? mockStudentResultDetails[currentIndex - 1] : null;
  const nextResult = currentIndex >= 0 && currentIndex < mockStudentResultDetails.length - 1 ? mockStudentResultDetails[currentIndex + 1] : null;

  const [scores, setScores] = useState<Record<number, number>>({ 20: 0 });
  const [comments, setComments] = useState<Record<number, string>>({});
  const [checkedQuestions, setCheckedQuestions] = useState<number[]>([]);
  const [selectedQuestion, setSelectedQuestion] = useState<number | null>(null);

  //оптимизация: считаем все статусы за один проход
  const counts = useMemo(() => {
    return currentResult.answers.reduce((acc, answer) => {
      acc[answer.status] = (acc[answer.status] || 0) + 1;
      return acc;
    }, {} as Record<AnswerStatus, number>);
  }, [currentResult.answers]);

  const navigateToStudent = (id: number) => navigate(`/results/${id}`);

  const updateScore = (questionId: number, score: number) => {
    setScores((previous) => ({ ...previous, [questionId]: score }));
  };

  const toggleChecked = (questionId: number) => {
    setCheckedQuestions((previous) =>
      previous.includes(questionId) ? previous.filter((id) => id !== questionId) : [...previous, questionId]
    );
  };

  const reviewedCount = checkedQuestions.length;

  const questions = useMemo(() => currentResult.questions, [currentResult.questions]);

  //данные для сводки (для оптимизации рендера)
  const summaryItems = [
    { label: 'Верно', value: `${counts.correct || 0}/20` },
    { label: 'Частично', value: counts.partial || 0 },
    { label: 'Неверно', value: counts.incorrect || 0 },
    { label: 'Ждут', value: counts.waiting || 0 },
  ];

  return (
    <div className="flex h-full min-h-0 flex-col p-3 md:p-5">
      <div className="mx-auto flex h-full w-full max-w-[1600px] min-h-0 flex-col">

        {/*заголовок*/}
        <div className="mb-4 flex shrink-0 flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-xl font-semibold text-text-main">{currentResult.student}</h1>
            <p className="mt-1 text-xs text-text-muted">
              {currentResult.date} · {currentResult.duration} · {currentResult.score} · ✓ {currentResult.result}
            </p>
          </div>

          {/*навигация и pdf (оптимизировано)*/}
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              disabled={!previousResult}
              onClick={() => previousResult && navigateToStudent(previousResult.studentId)}
              className={navBtnClass}
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              пред.
            </button>

            <button
              type="button"
              disabled={!nextResult}
              onClick={() => nextResult && navigateToStudent(nextResult.studentId)}
              className={navBtnClass}
            >
              след.
              <ChevronRight className="h-3.5 w-3.5" />
            </button>

            <button type="button" onClick={() => window.print()} className={navBtnClass.replace(' disabled:opacity-40', '')}>
              <Download className="h-3.5 w-3.5" />
              PDF
            </button>
          </div>
        </div>

        {/*основная область*/}
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 overflow-y-auto lg:grid-cols-[280px_minmax(0,1fr)] lg:overflow-hidden">

          {/*левая колонка*/}
          <aside className="flex flex-col gap-4">
            {/*карта ответов*/}
            <section>
              <h2 className="mb-2.5 text-[11px] font-semibold uppercase tracking-wider text-text-muted">Карта ответов</h2>

              <div className="grid grid-cols-5 gap-1.5">
                {currentResult.answers.map((answer) => (
                  <button
                    key={answer.question}
                    type="button"
                    onClick={() => {
                      setSelectedQuestion(answer.question);
                      document.getElementById(`question-${answer.question}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    }}
                    className={`flex h-9 items-center justify-center rounded-md border text-xs font-medium transition-all hover:brightness-125 ${answerStyles[answer.status]} ${
                      selectedQuestion === answer.question ? 'ring-2 ring-accent ring-offset-1 ring-offset-dark-bg' : ''
                    }`}
                  >
                    {answer.question}
                  </button>
                ))}
              </div>

              {/*легенда (через map)*/}
              <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-text-muted">
                {legendItems.map((item) => <span key={item}>{item}</span>)}
              </div>
            </section>

            {/*сводка (через map)*/}
            <section className="rounded-lg border border-dark-border bg-dark-panel p-3.5">
              <h2 className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-text-muted">Сводка</h2>
              
              <div className="flex flex-col gap-2 text-xs">
                {summaryItems.map((item) => (
                  <p key={item.label} className="text-text-main">
                    {item.label}: <span className="font-semibold">{item.value}</span>
                  </p>
                ))}

                {reviewedCount > 0 && (
                  <p className="mt-1 text-accent">Проверено вручную: {reviewedCount}</p>
                )}
              </div>
            </section>
          </aside>

          {/*правая колонка*/}
          <section className="flex min-h-0 flex-col gap-3 lg:overflow-y-auto lg:pr-1">
            {questions.map((question) => {
              const isWaiting = question.status === 'waiting';
              const currentScore = scores[question.id] ?? question.earnedPoints;
              const isChecked = checkedQuestions.includes(question.id);

              return (
                <article key={question.id} id={`question-${question.id}`} className="shrink-0 rounded-lg border border-dark-border bg-dark-panel p-3.5 md:p-4">
                  {/*заголовок вопроса*/}
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <h2 className="text-sm font-semibold text-text-main">Q{question.id} · {question.type}</h2>
                      <span className="text-[10px] text-text-muted">{question.points} б</span>
                    </div>

                    <span className={`rounded-md px-2 py-1 text-[10px] font-medium ${answerStyles[question.status]}`}>
                      {isWaiting ? `● ${statusLabels.waiting.toLowerCase()}` : `${currentScore}/${question.points}`}
                    </span>
                  </div>

                  {/*правильный ответ / ответ студента*/}
                  <p className="mb-2 text-xs text-text-muted">
                    {isWaiting ? 'Ответ студента:' : `Верно: ${question.correctAnswer}`}
                  </p>

                  <div className="rounded-md border border-[#49356D] bg-input-bg px-3 py-2.5 text-xs leading-5 text-text-main">
                    {question.studentAnswer}
                  </div>

                  {/*ручная проверка*/}
                  {isWaiting && (
                    <div className="mt-3 flex flex-col gap-3">
                      <div>
                        <p className="mb-2 text-xs text-text-muted">Оценка:</p>
                        <div className="flex flex-wrap gap-1.5">
                          {scoreOptions.map((score) => (
                            <button
                              key={score}
                              type="button"
                              onClick={() => updateScore(question.id, score)}
                              className={`flex h-7 min-w-7 items-center justify-center rounded-md border px-2 text-xs transition-colors ${
                                currentScore === score
                                  ? 'border-accent bg-[#172B42] text-accent'
                                  : 'border-dark-border text-text-main hover:border-accent'
                              }`}
                            >
                              {score}
                            </button>
                          ))}
                        </div>
                      </div>

                      <textarea
                        value={comments[question.id] ?? ''}
                        onChange={(event) => setComments((prev) => ({ ...prev, [question.id]: event.target.value }))}
                        placeholder="Комментарий..."
                        rows={3}
                        className="w-full resize-y rounded-md border border-dark-border bg-input-bg px-3 py-2.5 text-xs text-text-main outline-none placeholder:text-text-muted focus:border-accent"
                      />

                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() => toggleChecked(question.id)}
                          className={`flex h-8 items-center gap-1 rounded-md px-3 text-xs font-semibold transition-colors ${
                            isChecked
                              ? 'border border-[#245B3A] bg-[#10251B] text-[#3FB950]'
                              : 'bg-accent text-dark-bg hover:bg-[#388BFD]'
                          }`}
                        >
                          <Check className="h-3.5 w-3.5" />
                          {isChecked ? 'Проверено' : 'Проверить'}
                        </button>
                      </div>
                    </div>
                  )}

                  {/*комментарий к вопросу*/}
                  {question.comment && !isWaiting && (
                    <p className="mt-2 text-[10px] text-text-muted">{question.comment}</p>
                  )}
                </article>
              );
            })}

            {questions.length === 0 && (
              <div className="rounded-lg border border-dark-border bg-dark-panel p-8 text-center">
                <Clock className="mx-auto mb-2 h-6 w-6 text-text-muted" />
                <p className="text-sm text-text-muted">Ответы пока отсутствуют</p>
              </div>
            )}
          </section>

        </div>
      </div>
    </div>
  );
};