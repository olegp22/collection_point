import { useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';

import { mockStudentsData } from '../data/students';
import { mockStudentAttempts } from '../data/studentDetails';

const getInitials = (name: string) => {
  return name.split(' ').map((part) => part[0]).slice(0, 2).join('').toUpperCase();
};

//хелпер для стилей статусов, чтобы убрать горы тернарников
const statusStyles = {
  passed: 'bg-[#12271F] text-[#3FB950]',
  waiting: 'bg-[#3B321B] text-[#D29922]',
  failed: 'bg-[#3D2020] text-[#F85149]',
  none: 'bg-dark-hover text-text-muted',
};

const statusText = {
  passed: 'прошёл',
  waiting: 'ожидает',
  failed: 'не прошёл',
  none: 'не назначен',
};

const AttemptCard = ({ attempt, onOpen }: { attempt: (typeof mockStudentAttempts)[number]; onOpen: () => void; }) => {
  const passed = attempt.status === 'passed';

  //выносим метрики в массив, чтобы не дублировать jsx
  const metrics = [
    { label: 'Баллы', value: `${attempt.score} / ${attempt.maxScore}` },
    { label: 'Время', value: attempt.time },
    { label: 'Верно', value: `${attempt.correct} / ${attempt.totalQuestions}` },
  ];

  return (
    <section className={`rounded-lg border bg-dark-panel p-4 ${passed ? 'border-[#284A36]' : 'border-dark-border'}`}>
      
      {/*заголовок теста*/}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-semibold text-text-main">{attempt.testTitle}</h3>
            <span className={`rounded-md px-2 py-1 text-[11px] font-medium ${passed ? statusStyles.passed : statusStyles.failed}`}>
              ● {passed ? 'пройден' : 'не пройден'}
            </span>
          </div>
          <p className="mt-1 text-xs text-text-muted">{attempt.type} · {attempt.date}</p>
        </div>

        <button
          type="button"
          onClick={onOpen}
          className="flex shrink-0 items-center gap-1 rounded-md border border-dark-border px-3 py-1.5 text-xs text-text-main transition-colors hover:border-accent hover:text-accent"
        >
          Открыть
          <ArrowRight className="h-3 w-3" />
        </button>
      </div>

      {/*показатели (сгенерированы через map)*/}
      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
        {metrics.map((metric) => (
          <div key={metric.label} className="rounded-md border border-dark-border bg-input-bg p-2.5">
            <p className="text-xs text-text-muted">{metric.label}</p>
            <p className="mt-0.5 text-sm font-semibold text-text-main">{metric.value}</p>
          </div>
        ))}
      </div>
    </section>
  );
};

export const StudentDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const student = mockStudentsData.find((item) => item.id === Number(id));

  const attempts = useMemo(
    () => mockStudentAttempts.filter((attempt) => attempt.studentId === Number(id)),
    [id]
  );

  if (!student) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3">
        <p className="text-text-muted">Студент не найден</p>
        <button type="button" onClick={() => navigate('/students')} className="text-sm text-accent hover:underline">
          Вернуться к студентам
        </button>
      </div>
    );
  }

  //удалены неиспользуемые переменные passedcount и mainattempt
  const additionalAttempt = attempts.find((attempt) => attempt.type === 'Доп. тест');

  //вычисление средних значений
  const averageScore = attempts.length > 0 
    ? (attempts.reduce((sum, attempt) => sum + attempt.score, 0) / attempts.length).toFixed(1) 
    : '—';

  const averageTime = attempts.length > 0
    ? attempts.reduce((sum, attempt) => {
        const [minutes, seconds] = attempt.time.split(':').map(Number);
        return sum + minutes * 60 + seconds;
      }, 0) / attempts.length
    : 0;

  const formattedTime = attempts.length > 0
    ? `${Math.floor(averageTime / 60)}:${String(Math.round(averageTime % 60)).padStart(2, '0')}`
    : '—';

  const firstDate = attempts.length ? attempts[0].date.split(' ')[0] : '—';
  const lastDate = attempts.length ? attempts[attempts.length - 1].date.split(' ')[0] : '—';

  const totalPassed = student.totalStatus === 'passed';
  const totalStatusKey = totalPassed ? 'passed' : student.totalStatus === 'waiting' ? 'waiting' : 'failed';

  //массив для статистики в сайдбаре
  const sidebarStats = [
    { label: 'Попыток:', value: attempts.length },
    { label: 'Ср. балл:', value: averageScore },
    { label: 'Ср. время:', value: formattedTime },
    { label: 'Первый:', value: firstDate },
    { label: 'Последний:', value: lastDate },
  ];

  //логика для блока итог
  const getAdditionalStatusLabel = () => {
    if (student.additionalStatus === 'passed') return `да (${additionalAttempt?.score ?? student.additionalScore} б)`;
    if (student.additionalStatus === 'failed') return 'нет';
    if (student.additionalStatus === 'assigned') return 'ожидает';
    return 'не назначен';
  };

  const getAdditionalStatusColor = () => {
    if (student.additionalStatus === 'passed') return 'text-[#3FB950]';
    if (student.additionalStatus === 'failed') return 'text-[#F85149]';
    return 'text-[#D29922]';
  };

  return (
    <div className="h-full min-h-0 overflow-y-auto p-4 md:p-6">
      <div className="mx-auto flex w-full max-w-[1600px] flex-col">

        {/*хлебные крошки*/}
        <div className="mb-6 flex items-center gap-2 text-sm">
          <button type="button" onClick={() => navigate('/students')} className="text-text-muted transition-colors hover:text-accent">
            Студенты
          </button>
          <span className="text-text-muted">›</span>
          <span className="font-medium text-text-main">{student.name}</span>
        </div>

        {/*основная область*/}
        <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-[280px_minmax(0,1fr)]">

          {/*карточка студента*/}
          <aside className="rounded-lg border border-dark-border bg-dark-panel p-5">
            <div className="flex flex-col items-center text-center">
              <div className="mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-dark-hover text-2xl font-medium text-text-muted">
                {getInitials(student.name)}
              </div>
              <h1 className="text-lg font-semibold text-text-main">{student.name}</h1>
              <p className="mt-1 break-all text-sm text-text-muted">{student.email}</p>
              <span className={`mt-4 rounded-md px-3 py-1 text-xs font-medium ${statusStyles[totalStatusKey]}`}>
                ● {statusText[totalStatusKey]}
              </span>
            </div>

            <div className="my-5 border-t border-dark-border" />

            {/*статистика (сгенерирована через map)*/}
            <div className="flex flex-col gap-2.5">
              {sidebarStats.map((stat) => (
                <div key={stat.label} className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-text-muted">{stat.label}</span>
                  <span className="font-semibold text-text-main">{stat.value}</span>
                </div>
              ))}
            </div>
          </aside>

          {/*история попыток*/}
          <div className="flex min-w-0 flex-col gap-3">
            <h2 className="text-sm font-semibold text-text-main">История попыток</h2>

            {attempts.length > 0 ? (
              attempts.map((attempt) => (
                <AttemptCard key={attempt.id} attempt={attempt} onOpen={() => navigate(`/results/${student.id}`)} />
              ))
            ) : (
              <div className="rounded-lg border border-dark-border bg-dark-panel p-6 text-center text-sm text-text-muted">
                У студента пока нет попыток
              </div>
            )}

            {/*итог*/}
            <section className="rounded-lg border border-dark-border bg-dark-panel p-4">
              <h2 className="mb-4 text-xs font-semibold uppercase tracking-wider text-text-muted">Итог</h2>
              <div className="flex flex-col gap-2 text-sm">
                <p className="text-text-main">
                  Прошёл основной:{' '}
                  <span className={`font-semibold ${student.mainStatus === 'passed' ? 'text-[#3FB950]' : 'text-[#F85149]'}`}>
                    {student.mainStatus === 'passed' ? 'да' : 'нет'}
                  </span>
                </p>

                <p className="text-text-main">
                  Назначен доп. тест:{' '}
                  <span className="font-semibold text-text-main">
                    {student.additionalStatus === 'none' ? 'нет' : additionalAttempt?.testTitle ?? 'Дополнительный тест'}
                  </span>
                </p>

                <p className="text-text-main">
                  Прошёл доп.:{' '}
                  <span className={`font-semibold ${getAdditionalStatusColor()}`}>
                    {getAdditionalStatusLabel()}
                  </span>
                </p>

                <p className={`font-medium ${statusStyles[totalStatusKey].split(' ')[1]}`}>
                  Итоговый статус: {statusText[totalStatusKey]}
                </p>
              </div>
            </section>

          </div>
        </div>
      </div>
    </div>
  );
};