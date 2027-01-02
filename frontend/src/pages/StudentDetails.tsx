import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight } from 'lucide-react';

import { ApiError } from '../api/client';
import {
  formatResultDate,
  getTestingResults,
  type TestResultSummary,
  type TestingResultSummary,
} from '../api/results';
import { EmptyState } from '../components/EmptyState';

type StatusType = 'passed' | 'waiting' | 'failed';

const statusStyles: Record<StatusType, string> = {
  passed: 'bg-[#12271F] text-[#3FB950]',
  waiting: 'bg-[#3B321B] text-[#D29922]',
  failed: 'bg-[#3D2020] text-[#F85149]',
};

const StatusBadge = ({ status, label }: { status: StatusType; label: string }) => (
  <span className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[11px] font-medium ${statusStyles[status]}`}>
    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-current" />
    {label}
  </span>
);

const formatPoints = (points: number | string | null) =>
  points === null ? '—' : String(Number(Number(points).toFixed(2)));

const getDurationSeconds = (test: TestResultSummary) => {
  if (!test.started_at || !test.completed_at) return null;
  const duration = Math.round(
    (new Date(test.completed_at).getTime() - new Date(test.started_at).getTime()) / 1000,
  );
  return duration >= 0 ? duration : null;
};

const formatDuration = (seconds: number | null) => {
  if (seconds === null) return '—';
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(seconds % 60).padStart(2, '0')}`;
};

const getTestStatus = (test: TestResultSummary): { type: StatusType; label: string } => {
  if (test.status === 'in_progress') return { type: 'waiting', label: 'в процессе' };
  if (test.passed === null) return { type: 'waiting', label: 'завершён' };
  return test.passed
    ? { type: 'passed', label: 'пройден' }
    : { type: 'failed', label: 'не пройден' };
};

const getInitials = (name: string) =>
  name.split(/\s+/).filter(Boolean).map((part) => part[0]).slice(0, 2).join('').toUpperCase();

const buttonClass =
  'flex shrink-0 items-center gap-1 rounded-md border border-dark-border px-3 py-1.5 text-xs text-text-main transition-colors hover:border-accent hover:text-accent';

export const StudentDetails = () => {
  const { id: studentId } = useParams();
  const navigate = useNavigate();
  const [results, setResults] = useState<TestingResultSummary[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!studentId) return;
    const controller = new AbortController();

    const loadResults = async () => {
      setIsLoading(true);
      setError(null);

      try {
        const loadedResults: TestingResultSummary[] = [];
        const pageSize = 500;
        let offset = 0;

        while (true) {
          const page = await getTestingResults({
            studentId,
            offset,
            limit: pageSize,
            signal: controller.signal,
          });
          loadedResults.push(...page);
          if (page.length < pageSize) break;
          offset += pageSize;
        }

        if (!controller.signal.aborted) setResults(loadedResults);
      } catch (loadError) {
        if (controller.signal.aborted) return;
        setError(
          loadError instanceof ApiError
            ? loadError.message
            : 'Не удалось загрузить историю тестирований студента',
        );
      } finally {
        if (!controller.signal.aborted) setIsLoading(false);
      }
    };

    void loadResults();
    return () => controller.abort();
  }, [studentId, reloadKey]);

  if (!studentId) {
    return (
      <EmptyState
        icon="⚠️"
        title="Не указан студент"
        description="Вернитесь к списку студентов и выберите участника."
        actions={<button type="button" onClick={() => navigate('/students')} className={buttonClass}>К студентам</button>}
      />
    );
  }

  if (isLoading) {
    return <EmptyState icon="⏳" title="Загружаем карточку студента" description="Получаем историю тестирований." />;
  }

  if (error) {
    return (
      <EmptyState
        icon="⚠️"
        title="Не удалось загрузить карточку студента"
        description={error}
        actions={
          <button type="button" onClick={() => setReloadKey((key) => key + 1)} className={buttonClass}>
            Повторить
          </button>
        }
      />
    );
  }

  const student = results[0]?.user;
  if (!student) {
    return (
      <EmptyState
        icon="👤"
        title="Студент не найден"
        description="У этого студента пока нет начатых тестирований."
        actions={<button type="button" onClick={() => navigate('/students')} className={buttonClass}>К списку студентов</button>}
      />
    );
  }

  const fullName = [student.surname, student.name, student.patronymic]
    .filter(Boolean)
    .join(' ');

  return (
    <div className="h-full min-h-0 overflow-y-auto p-4 md:p-6">
      <div className="mx-auto flex w-full max-w-400 flex-col">
        <button
          type="button"
          onClick={() => navigate('/students')}
          className="mb-5 flex w-fit items-center gap-1 text-xs text-text-muted transition-colors hover:text-text-main"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          К списку студентов
        </button>

        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[280px_minmax(0,1fr)]">
          <aside className="rounded-lg border border-dark-border bg-dark-panel p-5">
            <div className="flex flex-col items-center text-center">
              <div className="mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-dark-hover text-2xl font-medium text-text-muted">
                {getInitials(fullName)}
              </div>
              <h1 className="text-lg font-semibold text-text-main">{fullName}</h1>
              <p className="mt-1 break-all text-sm text-text-muted">{student.email}</p>
            </div>
          </aside>

          <section className="flex min-w-0 flex-col gap-3">
            <h2 className="text-sm font-semibold text-text-main">История тестирований</h2>

            {results.map((testing) => {
              const currentStepIsUnstarted =
                testing.current_step !== null &&
                !testing.test_results.some(
                  (test) => test.testing_test_id === testing.current_step?.id,
                );

              return (
                <article key={testing.attempt_id} className="rounded-lg border border-dark-border bg-dark-panel p-4">
                  <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-text-main">{testing.testing_name}</h3>
                      <p className="mt-1 text-xs text-text-muted">
                        {formatResultDate(testing.started_at)}
                        {' · '}
                        {testing.status === 'completed' ? 'Завершено' : 'В процессе'}
                        {' · '}
                        Баллы: {formatPoints(testing.total_score)} / {formatPoints(testing.max_score)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate(`/results/${testing.attempt_id}`)}
                      className={buttonClass}
                    >
                      Открыть результаты
                      <ArrowRight className="h-3 w-3" />
                    </button>
                  </div>

                  <div className="flex flex-col gap-2">
                    {testing.test_results.map((test) => {
                      const status = getTestStatus(test);
                      const percent = test.percent === null
                        ? '—'
                        : `${formatPoints(test.percent)}%`;

                      return (
                        <div key={test.attempt_id} className="rounded-md border border-dark-border bg-input-bg p-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex min-w-0 flex-wrap items-center gap-2">
                              <h4 className="text-sm font-medium text-text-main">{test.test_title}</h4>
                              <StatusBadge status={status.type} label={status.label} />
                            </div>
                            <span className="text-xs text-text-muted">
                              {test.is_entry === false ? 'Дополнительный тест' : 'Основной тест'}
                              {' · '}
                              {formatResultDate(test.started_at)}
                            </span>
                          </div>

                          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
                            {[
                              { label: 'Баллы', value: `${formatPoints(test.total_score)} / ${formatPoints(test.max_score)}` },
                              { label: 'Время', value: formatDuration(getDurationSeconds(test)) },
                              { label: 'Результат', value: percent },
                            ].map((metric) => (
                              <div key={metric.label} className="rounded-md border border-dark-border bg-dark-bg p-2.5">
                                <p className="text-xs text-text-muted">{metric.label}</p>
                                <p className="mt-0.5 text-sm font-semibold text-text-main">{metric.value}</p>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })}

                    {currentStepIsUnstarted && testing.current_step && (
                      <div className="rounded-md border border-dark-border bg-input-bg p-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h4 className="text-sm font-medium text-text-main">{testing.current_step.test_title}</h4>
                          <StatusBadge status="waiting" label="Ожидает начала" />
                        </div>
                      </div>
                    )}

                    {testing.test_results.length === 0 && !currentStepIsUnstarted && (
                      <p className="text-xs text-text-muted">Попыток тестов пока нет.</p>
                    )}
                  </div>
                </article>
              );
            })}
          </section>
        </div>
      </div>
    </div>
  );
};
