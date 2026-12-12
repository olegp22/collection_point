import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';

type AnswerStatus = 'correct' | 'partial' | 'incorrect' | 'waiting';

interface Question {
  id: number;
  title: string;
  type: string;
  points: number;
  maxPoints: number;
  status: AnswerStatus;
  correctAnswer?: string;
  studentAnswer: string;
}

const students = [
  { id: '1', name: 'Петров А.', date: '12.05.2025 14:32', duration: '24:10', score: '85/100', result: 'Прошёл' },
  { id: '2', name: 'Иванова М.', date: '12.05.2025 15:10', duration: '28:35', score: '55/100', result: 'Не прошёл' },
  { id: '3', name: 'Сидоров К.', date: '12.05.2025 16:44', duration: '19:42', score: '92/100', result: 'Прошёл' },
];

const initialQuestions: Question[] = [
  { id: 1, title: 'Один ответ', type: '5 б', points: 5, maxPoints: 5, status: 'correct', correctAnswer: 'Алгоритм поиска в отсортированном массиве', studentAnswer: 'Алгоритм поиска в отсортированном массиве' },
  { id: 3, title: 'Несколько ответов', type: '8 б', points: 5, maxPoints: 8, status: 'partial', correctAnswer: 'Быстрая, Слиянием, Пирамидальная', studentAnswer: 'Быстрая, Слиянием, Пузырёк' },
  { id: 20, title: 'Ручной ввод', type: '10 б', points: 0, maxPoints: 10, status: 'waiting', studentAnswer: 'Алгоритм находит кратчайшие пути от источника, используя приоритетную очередь...' },
];

const answerMap: AnswerStatus[] = [
  'correct', 'correct', 'partial', 'correct', 'correct',
  'correct', 'correct', 'correct', 'incorrect', 'correct',
  'correct', 'correct', 'correct', 'correct', 'correct',
  'correct', 'correct', 'correct', 'correct', 'partial',
];

const statusStyles: Record<AnswerStatus, string> = {
  correct: 'border-[#238636] text-[#3FB950]',
  partial: 'border-[#8957E5] text-[#BC8CFF]',
  incorrect: 'border-[#F85149] text-[#F85149]',
  waiting: 'border-[#D29922] text-[#D29922]',
};

const statusLabels: Record<AnswerStatus, string> = {
  correct: '● верно',
  partial: '● частично',
  incorrect: '● неверно',
  waiting: '● ждёт проверки',
};

//выносим повторяющиеся классы и объекты
const topBtnClass = "rounded-md border border-dark-border px-3 py-1.5 text-xs text-text-main hover:bg-dark-hover transition-colors disabled:opacity-30";

const answerBorderStyles: Record<AnswerStatus, string> = {
  correct: 'border-[#238636]/50',
  partial: 'border-[#8957E5]/50',
  incorrect: 'border-[#F85149]/50',
  waiting: 'border-[#8957E5]/50',
};

export const ResultDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const [questions, setQuestions] = useState(initialQuestions);
  const [selectedQuestion, setSelectedQuestion] = useState(20);
  const [selectedScore, setSelectedScore] = useState(0);
  const [comment, setComment] = useState('');

  const studentIndex = Math.max(0, students.findIndex((student) => student.id === id));
  const student = students[studentIndex];

  //оптимизация: считаем все статусы за один проход
  const statusCounts = answerMap.reduce((acc, status) => {
    acc[status] = (acc[status] || 0) + 1;
    return acc;
  }, {} as Record<AnswerStatus, number>);

  const waitingCount = questions.filter((q) => q.status === 'waiting').length;

  const updateQuestion = (questionId: number) => {
    setSelectedQuestion(questionId);
    const question = questions.find((item) => item.id === questionId);
    if (question) setSelectedScore(question.points);
    setComment('');
  };

  const markAsChecked = () => {
    setQuestions((previous) =>
      previous.map((question) =>
        question.id === selectedQuestion
          ? { ...question, points: selectedScore, status: 'correct' as AnswerStatus }
          : question
      )
    );
  };

  const changeStudent = (direction: number) => {
    const nextIndex = studentIndex + direction;
    if (nextIndex >= 0 && nextIndex < students.length) {
      navigate(`/results/${students[nextIndex].id}`);
    }
  };

  return (
    <div className="h-full min-h-0 overflow-y-auto bg-dark-bg">
      <div className="min-h-full px-5 py-5">

        {/*верхняя панель*/}
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <h1 className="text-xl font-semibold text-text-main">{student.name}</h1>
            <p className="mt-1 text-xs text-text-muted">
              {student.date} · {student.duration} · {student.score} ·
              <span className="ml-1 text-[#3FB950]">✓ {student.result}</span>
            </p>
          </div>

          <div className="flex shrink-0 gap-2">
            <button onClick={() => changeStudent(-1)} disabled={studentIndex === 0} className={topBtnClass}>← пред.</button>
            <button onClick={() => changeStudent(1)} disabled={studentIndex === students.length - 1} className={topBtnClass}>след. →</button>
            <button onClick={() => window.print()} className={topBtnClass.replace(' disabled:opacity-30', '')}>↓ PDF</button>
          </div>
        </div>

        {/*основная область*/}
        <div className="grid grid-cols-[minmax(230px,23%)_1fr] gap-5">

          {/*левая колонка*/}
          <aside className="min-w-0">
            <h2 className="mb-2 text-xs font-medium uppercase tracking-wide text-text-muted">Карта ответов</h2>

            <div className="grid grid-cols-5 gap-1.5">
              {answerMap.map((status, index) => (
                <button
                  key={index}
                  onClick={() => {
                    const question = questions.find((item) => item.id === index + 1);
                    if (question) updateQuestion(question.id);
                  }}
                  className={`flex h-10 items-center justify-center rounded-md border text-xs transition-colors hover:bg-dark-hover ${statusStyles[status]} ${selectedQuestion === index + 1 ? 'ring-1 ring-accent' : ''}`}
                >
                  {index + 1}
                </button>
              ))}
            </div>

            {/*легенда*/}
            <div className="mt-3 flex flex-wrap gap-x-2 gap-y-1 text-[10px] text-text-muted">
              <span>● верно</span>
              <span>◐ частично</span>
              <span>○ неверно</span>
              <span>⌛ ждёт</span>
            </div>

            {/*сводка*/}
            <div className="mt-4 rounded-lg border border-dark-border bg-dark-panel p-4">
              <h3 className="mb-3 text-xs font-medium uppercase tracking-wide text-text-muted">Сводка</h3>
              <div className="space-y-2 text-xs text-text-main">
                <p>Верно: <b>{statusCounts.correct || 0}/20</b></p>
                <p>Частично: <b>{statusCounts.partial || 0}</b></p>
                <p>Неверно: <b>{statusCounts.incorrect || 0}</b></p>
                <p>Ждут: <b>{waitingCount}</b></p>
              </div>
            </div>
          </aside>

          {/*правая колонка*/}
          <section className="min-w-0 space-y-3">
            {questions.map((question) => (
              <div
                key={question.id}
                onClick={() => updateQuestion(question.id)}
                className={`rounded-lg border bg-dark-panel p-4 transition-colors ${selectedQuestion === question.id ? 'border-accent/60' : 'border-dark-border'}`}
              >
                {/*заголовок вопроса*/}
                <div className="mb-3 flex items-center justify-between gap-3">
                  <h3 className="text-sm font-semibold text-text-main">
                    Q{question.id} · {question.title}
                    <span className="ml-1 text-xs font-normal text-text-muted">{question.type}</span>
                  </h3>
                  <span className={`shrink-0 rounded px-2 py-1 text-[10px] bg-dark-hover ${statusStyles[question.status]}`}>
                    {question.status === 'waiting' ? statusLabels.waiting : `${question.points}/${question.maxPoints}`}
                  </span>
                </div>

                {/*ответы*/}
                {question.correctAnswer && (
                  <p className="mb-2 text-xs text-text-muted">Верно: {question.correctAnswer}</p>
                )}

                {question.status === 'waiting' && (
                  <p className="mb-2 text-xs text-text-muted">Ответ студента:</p>
                )}

                {/*оптимизированный блок ответа (без вложенных тернарников)*/}
                <div className={`rounded-md border bg-input-bg px-3 py-2.5 text-xs text-text-main ${answerBorderStyles[question.status]}`}>
                  Ваш: {question.studentAnswer}
                </div>

                {/*ручная проверка*/}
                {question.status === 'waiting' && (
                  <div className="mt-3">
                    <p className="mb-2 text-xs text-text-muted">Оценка:</p>
                    <div className="mb-3 flex gap-2">
                      {[0, 5, 8, 10].map((score) => (
                        <button
                          key={score}
                          onClick={(event) => { event.stopPropagation(); setSelectedScore(score); }}
                          className={`rounded-md border px-3 py-1 text-xs transition-colors ${selectedScore === score ? 'border-accent bg-dark-hover text-accent' : 'border-dark-border text-text-main hover:bg-dark-hover'}`}
                        >
                          {score}
                        </button>
                      ))}
                    </div>

                    <textarea
                      value={comment}
                      onChange={(event) => setComment(event.target.value)}
                      onClick={(event) => event.stopPropagation()}
                      placeholder="Комментарий..."
                      rows={2}
                      className="w-full resize-none rounded-md border border-dark-border bg-input-bg p-3 text-xs text-text-main outline-none placeholder:text-text-muted focus:border-accent"
                    />

                    <div className="mt-2 flex justify-end">
                      <button
                        onClick={(event) => { event.stopPropagation(); markAsChecked(); }}
                        className="rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-dark-bg hover:brightness-110"
                      >
                        ✓ Проверено
                      </button>
                    </div>
                  </div>
                )}

                {question.id === 3 && (
                  <p className="mt-2 text-[10px] text-text-muted">+1 +1 −1 = 5 б</p>
                )}
              </div>
            ))}
          </section>
        </div>
      </div>
    </div>
  );
};