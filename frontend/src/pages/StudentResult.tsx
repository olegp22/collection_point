
import { useEffect, useState } from 'react';
import {
  useLocation,
  useNavigate,
  useSearchParams,
  useParams,
} from 'react-router-dom';
import { Check, X } from 'lucide-react';

import {
  getStudentResult,
  type StudentTestingResult,
} from '../api/studentResults';

export interface AdditionalTestInfo {
  id: number;
  title: string;
  deadline: string;
}

export interface StudentResultData {
  testTitle: string;
  score: number;
  maxScore: number;
  passingScore: number;
  percent: number;
  //приходит не из всех сценариев — иначе считаем по баллам
  passed?: boolean;
  additionalTest?: AdditionalTestInfo | null;
}

const MOCK_PASSED: StudentResultData = {
  testTitle: 'Основы алгоритмов',
  score: 85,
  maxScore: 100,
  passingScore: 70,
  percent: 85,
  passed: true,
  additionalTest: null,
};

const MOCK_ADDITIONAL: StudentResultData = {
  testTitle: 'Основы алгоритмов',
  score: 55,
  maxScore: 100,
  passingScore: 70,
  percent: 55,
  passed: false,
  additionalTest: {
    id: 2,
    title: 'SQL для аналитика',
    deadline: 'до 20.05.2025 · 3 дня',
  },
};

const MOCK_FAILED: StudentResultData = {
  testTitle: 'Основы алгоритмов',
  score: 55,
  maxScore: 100,
  passingScore: 70,
  percent: 55,
  passed: false,
  additionalTest: null,
};

// ---------- Локальная шапка ----------

const ResultHeader = () => (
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

    <div className="flex h-9 w-9 items-center justify-center rounded-full border border-dark-border bg-dark-hover text-xs text-text-muted">
      ИС
    </div>
  </header>
);

// ---------- Локальный футер ----------

const ResultFooter = () => (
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

// ---------- Вспомогательные блоки ----------

const StatusIcon = ({ passed }: { passed: boolean }) => (
  <div
    className={`flex h-10 w-10 items-center justify-center rounded-full ${
      passed
        ? 'bg-[#12271F] text-[#3FB950]'
        : 'bg-[#3D2020] text-[#F85149]'
    }`}
  >
    {passed ? (
      <Check size={20} strokeWidth={3} />
    ) : (
      <X size={20} strokeWidth={3} />
    )}
  </div>
);

const ScoreBox = ({
  label,
  value,
  danger = false,
}: {
  label: string;
  value: string;
  danger?: boolean;
}) => (
  <div className="rounded-lg border border-dark-border bg-input-bg px-3 py-3 text-center">
    <div className="text-[10px] uppercase tracking-wider text-text-muted">
      {label}
    </div>

    <div
      className={`mt-1 text-base font-semibold ${
        danger ? 'text-[#F85149]' : 'text-text-main'
      }`}
    >
      {value}
    </div>
  </div>
);

// ---------- Страница ----------

export const StudentResult = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { attemptId: routeAttemptId } = useParams();
  const [searchParams] = useSearchParams();
  const assignmentIdParam = searchParams.get('assignmentId');
  const assignmentId =
    assignmentIdParam && Number.isInteger(Number(assignmentIdParam))
      ? Number(assignmentIdParam)
      : null;
  const studentStartPath =
    assignmentId === null ? '/student' : `/student?assignmentId=${assignmentId}`;

  const [result, setResult] = useState<StudentTestingResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const state = location.state as
    | {
        attemptId?: string;
        result?: StudentResultData;
      }
    | null;

  const attemptId =
    routeAttemptId ||
    state?.attemptId ||
    searchParams.get('attemptId');

  const previewState = searchParams.get('state');

  const previewData =
    previewState === 'passed'
      ? MOCK_PASSED
      : previewState === 'additional'
        ? MOCK_ADDITIONAL
        : previewState === 'failed'
          ? MOCK_FAILED
          : null;

  const hasStateResult = Boolean(state?.result);

  useEffect(() => {
    //если результат передан со страницы теста, запрос к API не нужен
    if (!attemptId || previewData || hasStateResult) return;

    let cancelled = false;

    const loadResult = async () => {
      try {
        setLoading(true);
        setError(null);

        const response = await getStudentResult(attemptId);

        if (!cancelled) {
          setResult(response);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : 'Не удалось загрузить результат.',
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    loadResult();

    return () => {
      cancelled = true;
    };
  }, [attemptId, previewData, hasStateResult]);

  // Последняя завершённая попытка теста
  const completedResults =
    result?.test_results.filter(
      (item) => item.status === 'completed',
    ) ?? [];

  const lastResult = completedResults.at(-1);

  const data: StudentResultData | null = previewData
    ? previewData
    : state?.result
      ? state.result
      : lastResult
        ? {
            testTitle: lastResult.test_title,
            score: Number(lastResult.total_score ?? 0),
            maxScore: Number(lastResult.max_score),
            passingScore: 0,
            percent: Number(
              lastResult.percent ??
                (lastResult.max_score
                  ? (Number(lastResult.total_score ?? 0) /
                      Number(lastResult.max_score)) *
                    100
                  : 0),
            ),
            passed: Boolean(lastResult.passed),
            additionalTest: null,
          }
        : null;

  const isPassed = data
    ? (data.passed ?? data.score >= data.passingScore)
    : false;
  const hasAdditional = Boolean(data?.additionalTest);

  let title = 'Прошёл';

  if (!isPassed) {
    title = hasAdditional ? 'Не прошёл → доп.' : 'Не прошёл · без доп.';
  }

  return (
    <div className="flex h-screen w-full flex-col overflow-hidden bg-dark-bg text-text-main">
      <ResultHeader />

      <main className="flex min-h-0 flex-1 items-center justify-center overflow-y-auto p-6">

        {loading && (
          <section className="w-full max-w-100 rounded-xl border border-dark-border bg-dark-panel p-6 text-center">
            <p className="text-sm text-text-muted">
              Загружаем результат тестирования...
            </p>
          </section>
        )}

        {!loading && error && (
          <section className="w-full max-w-100 rounded-xl border border-dark-border bg-dark-panel p-6 text-center">
            <StatusIcon passed={false} />

            <h1 className="mt-3 text-base font-semibold">
              Не удалось загрузить результат
            </h1>

            <p className="mt-2 text-xs leading-5 text-text-muted">
              {error}
            </p>

            <button
              type="button"
              onClick={() => navigate(studentStartPath)}
              className="mt-4 h-8 w-full rounded-md bg-accent text-xs font-semibold text-dark-bg transition-colors hover:bg-[#388BFD]"
            >
              Вернуться
            </button>
          </section>
        )}

        {!loading && !error && !data && (
          <section className="w-full max-w-100 rounded-xl border border-dark-border bg-dark-panel p-6 text-center">
            <StatusIcon passed={false} />

            <h1 className="mt-3 text-base font-semibold">
              Результат пока недоступен
            </h1>

            <p className="mt-2 text-xs leading-5 text-text-muted">
              Попытка тестирования ещё не завершена или результат отсутствует.
            </p>
          </section>
        )}

        {!loading && !error && data && (
          <section className="flex w-full max-w-100 flex-col items-center rounded-xl border border-dark-border bg-dark-panel p-6 text-center">

            <StatusIcon passed={isPassed} />

            <h1 className="mt-3 text-base font-semibold text-text-main">
              {title}
            </h1>

            <p className="mt-1 text-xs text-text-muted">
              {data.testTitle}
            </p>

            <div className="mt-5 grid w-full grid-cols-2 gap-2.5">
              <ScoreBox
                label="Баллы"
                value={`${data.score}/${data.maxScore}`}
              />

              {isPassed ? (
                <ScoreBox
                  label="%"
                  value={`${Math.round(data.percent)}%`}
                />
              ) : (
                <ScoreBox
                  label="Порог"
                  value={
                    data.passingScore > 0
                      ? `✗${data.passingScore}`
                      : 'Не указан'
                  }
                  danger
                />
              )}
            </div>

            {!isPassed && hasAdditional && data.additionalTest && (
              <div className="mt-4 w-full rounded-lg border border-[#6E40C9]/50 bg-[#1C1731]/60 p-4 text-left">
                <p className="text-[10px] text-text-muted">
                  Следующий шаг
                </p>

                <p className="mt-1 text-sm font-semibold text-text-main">
                  {data.additionalTest.title}
                </p>

                <p className="mt-0.5 text-[10px] text-text-muted">
                  {data.additionalTest.deadline}
                </p>

                <button
                  type="button"
                  onClick={() =>
                    navigate(`/student/test/${data.additionalTest!.id}`)
                  }
                  className="mt-3 h-8 w-full rounded-md bg-accent text-xs font-semibold text-dark-bg transition-colors hover:bg-[#388BFD]"
                >
                  Пройти
                </button>
              </div>
            )}

            {isPassed && (
              <p className="mt-5 text-xs text-text-muted">
                без доп. теста
              </p>
            )}

            {!isPassed && !hasAdditional && (
              <p className="mt-5 text-xs leading-5 text-text-muted">
                Организатор не назначил доп. тест.
                <br />
                Обратитесь к организатору.
              </p>
            )}

          </section>
        )}
      </main>

      <ResultFooter />
    </div>
  );
};
