import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Check, X } from 'lucide-react';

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
  additionalTest?: AdditionalTestInfo | null;
}

// ---------- Мок-состояния (для прямого открытия и превью) ----------

const MOCK_PASSED: StudentResultData = {
  testTitle: 'Основы алгоритмов',
  score: 85,
  maxScore: 100,
  passingScore: 70,
  percent: 85,
  additionalTest: null,
};

const MOCK_ADDITIONAL: StudentResultData = {
  testTitle: 'Основы алгоритмов',
  score: 55,
  maxScore: 100,
  passingScore: 70,
  percent: 55,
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
  additionalTest: null,
};

// ---------- Локальная шапка ----------

const ResultHeader = () => (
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

    <div className="w-9 h-9 rounded-full border border-dark-border bg-dark-hover text-xs text-text-muted flex items-center justify-center">
      ИС
    </div>
  </header>
);

// ---------- Локальный футер ----------

const ResultFooter = () => (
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

// ---------- Вспомогательные блоки ----------

const StatusIcon = ({ passed }: { passed: boolean }) => (
  <div
    className={`flex h-10 w-10 items-center justify-center rounded-full ${
      passed ? 'bg-[#12271F] text-[#3FB950]' : 'bg-[#3D2020] text-[#F85149]'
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
  const [searchParams] = useSearchParams();

  // Данные: из state (передал StudentTest) → из ?state= для превью → мок по умолчанию
  const stateResult = (location.state as { result?: StudentResultData } | null)
    ?.result;

  const previewState = searchParams.get('state');

  const previewData =
    previewState === 'passed'
      ? MOCK_PASSED
      : previewState === 'additional'
        ? MOCK_ADDITIONAL
        : previewState === 'failed'
          ? MOCK_FAILED
          : null;

  const data: StudentResultData = stateResult ?? previewData ?? MOCK_PASSED;

  const isPassed = data.score >= data.passingScore;
  const hasAdditional = Boolean(data.additionalTest);

  let title = 'Прошёл';
  if (!isPassed) {
    title = hasAdditional ? 'Не прошёл → доп.' : 'Не прошёл · без доп.';
  }

  return (
    <div className="flex h-screen w-full flex-col overflow-hidden bg-dark-bg text-text-main">
      <ResultHeader />

      <main className="flex min-h-0 flex-1 items-center justify-center overflow-y-auto p-6">
        {/* ОДНА карточка по центру */}
        <section className="flex w-full max-w-[400px] flex-col items-center rounded-xl border border-dark-border bg-dark-panel p-6 text-center">

          <StatusIcon passed={isPassed} />

          <h1 className="mt-3 text-base font-semibold text-text-main">
            {title}
          </h1>

          <p className="mt-1 text-xs text-text-muted">
            {data.testTitle}
          </p>

          {/* Баллы + % / Порог */}
          <div className="mt-5 grid w-full grid-cols-2 gap-2.5">
            <ScoreBox label="Баллы" value={`${data.score}/${data.maxScore}`} />

            {isPassed ? (
              <ScoreBox label="%" value={`${data.percent}%`} />
            ) : (
              <ScoreBox
                label="Порог"
                value={`✗${data.passingScore}`}
                danger
              />
            )}
          </div>

          {/* Доп. блок для «Не прошёл → доп.» */}
          {!isPassed && hasAdditional && data.additionalTest && (
            <div className="mt-4 w-full rounded-lg border border-[#6E40C9]/50 bg-[#1C1731]/60 p-4 text-left">
              <p className="text-[10px] text-text-muted">Следующий шаг</p>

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

          {/* Подпись для «Прошёл» */}
          {isPassed && (
            <p className="mt-5 text-xs text-text-muted">
              без доп. теста
            </p>
          )}

          {/* Подпись для «Не прошёл · без доп.» */}
          {!isPassed && !hasAdditional && (
            <p className="mt-5 text-xs leading-5 text-text-muted">
              Организатор не назначил доп. тест.
              <br />
              Обратитесь к организатору.
            </p>
          )}

        </section>
      </main>

      <ResultFooter />
    </div>
  );
};