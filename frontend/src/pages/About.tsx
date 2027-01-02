import { useEffect, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, ArrowRight } from 'lucide-react';

import { EmptyState } from '../components/EmptyState';
import { ApiError } from '../api/client';
import { getMyProfile, type UserProfile } from '../api/users';
import { getTests, type TestSummary } from '../api/tests';
import { getDaysUntilAccessDate } from '../dateUtils';
import {
  formatResultDate,
  formatShortName,
  getTestingResults,
  toNumber,
  type TestingResultSummary,
} from '../api/results';
import {
  getTestings,
  type TestingStatus,
  type TestingSummary,
} from '../api/testings';

//локальные ui-компоненты

const Card = ({ title, children }: { title?: string; children: ReactNode }) => (
  <div className="rounded-lg border border-dark-border bg-dark-panel p-3.5">
    {title && (
      <h2 className="mb-2.5 text-xs font-semibold text-text-main">
        {title}
      </h2>
    )}

    {children}
  </div>
);

const Badge = ({
  children,
  variant = 'default',
}: {
  children: ReactNode;
  variant?: 'success' | 'danger' | 'warning' | 'default';
}) => {
  const colors = {
    success: 'bg-[#12271F] text-[#3FB950]',
    danger: 'bg-[#3D2020] text-[#F85149]',
    warning: 'bg-[#3B321B] text-[#D29922]',
    default: 'bg-dark-hover text-text-muted',
  };

  return (
    <span className={`shrink-0 rounded px-2 py-1 text-[10px] font-medium ${colors[variant]}`}>
      ● {children}
    </span>
  );
};

const ArrowBtn = ({ label, onClick }: { label: string; onClick: () => void }) => (
  <button
    type="button"
    aria-label={label}
    onClick={onClick}
    className="flex h-7 w-7 items-center justify-center rounded-md text-text-muted transition-colors hover:bg-dark-hover hover:text-text-main"
  >
    <ArrowRight className="h-3.5 w-3.5" />
  </button>
);

const testingStatusLabels: Record<TestingStatus, string> = {
  published: 'Активно',
  draft: 'Черновик',
  archived: 'В архиве',
  deleted: 'Удалено',
};

const today = new Intl.DateTimeFormat('ru-RU', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
}).format(new Date());

const daysLeftLabel = (daysLeft: number) => {
  if (daysLeft === 0) return 'Сегодня';
  return `${daysLeft} ${daysLeft === 1 ? 'день' : 'дня'}`;
};

//основной компонент

export const About = () => {
  const navigate = useNavigate();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [testings, setTestings] = useState<TestingSummary[]>([]);
  const [tests, setTests] = useState<TestSummary[]>([]);
  const [recentAttempts, setRecentAttempts] = useState<TestingResultSummary[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let isMounted = true;

    Promise.all([
      getMyProfile(),
      getTestings(),
      getTests(),
      getTestingResults({ limit: 3 }),
    ])
      .then(([user, testingItems, testItems, resultItems]) => {
        if (!isMounted) return;
        setProfile(user);
        setTestings(testingItems);
        setTests(testItems);
        setRecentAttempts(resultItems);
      })
      .catch((requestError: unknown) => {
        if (!isMounted) return;
        setError(
          requestError instanceof ApiError
            ? requestError.message
            : 'Не удалось загрузить обзор. Проверьте соединение и попробуйте ещё раз.',
        );
      })
      .finally(() => {
        if (isMounted) setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [reloadKey]);

  if (isLoading) {
    return <EmptyState icon="⏳" title="Загружаем обзор" description="Получаем данные с сервера." />;
  }

  if (error) {
    return (
      <EmptyState
        icon="⚠️"
        title="Не удалось загрузить обзор"
        description={error}
        actions={
          <button
            type="button"
            onClick={() => {
              setError('');
              setIsLoading(true);
              setReloadKey((key) => key + 1);
            }}
            className="rounded-lg border border-dark-border px-4 py-2 text-sm text-text-main transition-colors hover:bg-dark-hover"
          >
            Повторить
          </button>
        }
      />
    );
  }

  const publishedTestings = testings.filter((testing) => testing.status === 'published');
  const draftCount = testings.filter((testing) => testing.status === 'draft').length;
  const closingSoonCampaigns = publishedTestings.flatMap((testing) => {
    const daysLeft = getDaysUntilAccessDate(testing.end_date);
    return daysLeft !== null && daysLeft >= 0 && daysLeft <= 3
      ? [{ testing, daysLeft }]
      : [];
  }).sort((first, second) => first.daysLeft - second.daysLeft);

  const stats = [
    {
      id: 'active',
      title: 'Активных кампаний',
      value: String(publishedTestings.length),
      description: `из ${testings.length} всего`,
      color: 'text-text-main',
    },
    {
      id: 'published',
      title: 'Опубликовано',
      value: String(publishedTestings.length),
      description: 'доступны студентам',
      color: 'text-[#3FB950]',
    },
    {
      id: 'tests',
      title: 'Тестов в библиотеке',
      value: String(tests.length),
      description: 'готовы к запуску',
      color: 'text-[#BC8CFF]',
    },
    {
      id: 'drafts',
      title: 'Черновики',
      value: String(draftCount),
      description: 'не опубликованы',
      color: 'text-text-main',
    },
  ];

  const campaigns = publishedTestings.length > 0 ? publishedTestings : testings;

  return (
    <div className="h-full min-h-0 overflow-y-auto p-4 md:p-6">
      <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-3">

        {/*заголовок*/}
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold text-text-main">
              Добро пожаловать, {profile?.name ?? 'организатор'}
            </h1>
            <p className="mt-1 text-xs capitalize text-text-muted">
              {today}
            </p>
          </div>

          <button
            type="button"
            onClick={() => navigate('/testing/new')}
            className="flex h-9 items-center gap-1.5 rounded-lg bg-accent px-3 text-xs font-semibold text-dark-bg transition-colors hover:bg-[#388BFD]"
          >
            <Plus className="h-4 w-4" />
            Новое тестирование
          </button>
        </div>

        {/*требует внимания*/}
        {closingSoonCampaigns.length > 0 && (
          <section className="rounded-lg border border-[#5A4520] bg-dark-panel p-3.5">
            <h2 className="mb-2.5 text-[11px] font-semibold uppercase tracking-wider text-[#D29922]">
              Требует внимания
            </h2>

            <div className="flex flex-col gap-2.5">
              {closingSoonCampaigns.map(({ testing, daysLeft }) => (
                <div key={testing.id} className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex min-w-0 flex-wrap items-center gap-2">
                    <Badge variant={daysLeft <= 1 ? 'danger' : 'warning'}>
                      {daysLeftLabel(daysLeft)}
                    </Badge>
                    <span className="text-xs text-text-main">
                      до закрытия кампании «{testing.name}»
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => navigate(`/testing/${testing.id}`)}
                    className="flex shrink-0 items-center gap-1 text-xs text-accent hover:text-[#79C0FF]"
                  >
                    Открыть
                    <ArrowRight className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {/*статистика*/}
        <section className="grid grid-cols-2 gap-2.5 xl:grid-cols-4">
          {stats.map((stat) => (
            <div
              key={stat.id}
              className="flex min-h-23 flex-col justify-between rounded-lg border border-dark-border bg-dark-panel p-3"
            >
              <h2 className="text-[10px] font-medium uppercase tracking-wider text-text-muted">
                {stat.title}
              </h2>
              <p className={`text-xl font-semibold ${stat.color}`}>
                {stat.value}
              </p>
              <p className="text-[11px] text-text-muted">
                {stat.description}
              </p>
            </div>
          ))}
        </section>

        {/*нижние блоки*/}
        <section className="grid grid-cols-1 gap-3 lg:grid-cols-[2.1fr_1fr]">

          {/*активные кампании*/}
          <Card title="Активные кампании">
            {campaigns.length === 0 ? (
              <EmptyState
                icon="📋"
                title="Пока нет тестирований"
                description="Создайте первую кампанию, чтобы она появилась здесь."
                actions={
                  <button
                    type="button"
                    onClick={() => navigate('/testing/new')}
                    className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-dark-bg transition-colors hover:bg-[#388BFD]"
                  >
                    + Новое тестирование
                  </button>
                }
              />
            ) : (
              <div className="divide-y divide-dark-hover">
                {campaigns.slice(0, 4).map((campaign) => (
                  <div key={campaign.id} className="flex min-h-16.25 items-center justify-between gap-3 py-2">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-text-main">
                        {campaign.name}
                      </p>
                      <p className="mt-1 text-[11px] text-text-muted">
                        {campaign.description || 'Описание не задано'}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <Badge variant={campaign.status === 'published' ? 'success' : 'default'}>
                        {testingStatusLabels[campaign.status]}
                      </Badge>
                      <ArrowBtn
                        label={`Открыть ${campaign.name}`}
                        onClick={() => navigate(`/testing/${campaign.id}`)}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/*последние прохождения*/}
          <Card title="Последние прохождения">
            {recentAttempts.length === 0 ? (
              <EmptyState
                icon="👥"
                title="Пока никто не проходил"
                description="Как только студенты начнут проходить тест, здесь появятся результаты и статистика."
                hint="Поделитесь ссылкой со студентами"
              />
            ) : (
              <div className="divide-y divide-dark-hover">
                {recentAttempts.map((attempt) => {
                  const latestTestResults = [...attempt.test_results].reverse();
                  const scoredTest =
                    latestTestResults.find(
                      (test) => test.is_entry === true && test.percent !== null,
                    ) ??
                    latestTestResults.find((test) => test.percent !== null);
                  const score = toNumber(scoredTest?.percent);

                  return (
                    <div key={attempt.attempt_id} className="flex min-h-16.25 flex-col justify-center gap-1.5 py-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-text-main">
                          {formatShortName(attempt.user)}
                        </span>
                        <Badge variant={score === null ? 'warning' : score >= 70 ? 'success' : 'danger'}>
                          {score === null
                            ? attempt.status === 'in_progress' ? 'В процессе' : '—'
                            : `${Math.round(score)}%`}
                        </Badge>
                      </div>
                      <p className="text-[11px] text-text-muted">
                        {attempt.testing_name} · {formatResultDate(attempt.finished_at ?? attempt.started_at)}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

        </section>
      </div>
    </div>
  );
};
