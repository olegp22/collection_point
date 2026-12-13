import { useEffect, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, ArrowRight } from 'lucide-react';

import { EmptyState } from '../components/EmptyState';
import { ApiError } from '../api/client';
import { getMyProfile, type UserProfile } from '../api/users';
import { getTests, type TestSummary } from '../api/tests';
import {
  getTestings,
  type TestingStatus,
  type TestingSummary,
} from '../api/testings';

const Card = ({ title, children }: { title?: string; children: ReactNode }) => (
  <div className="rounded-lg border border-dark-border bg-dark-panel p-3.5">
    {title && (
      <h2 className="mb-2.5 text-[11px] font-semibold uppercase tracking-wider text-text-muted">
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
  variant?: 'success' | 'default';
}) => {
  const colors = {
    success: 'bg-[#12271F] text-[#3FB950]',
    default: 'bg-dark-hover text-text-muted',
  };

  return (
    <span className={`shrink-0 rounded px-2 py-1 text-[10px] font-medium ${colors[variant]}`}>
      ● {children}
    </span>
  );
};

const ArrowBtn = ({ onClick, label }: { onClick: () => void; label: string }) => (
  <button
    type="button"
    aria-label={label}
    onClick={onClick}
    className="flex h-7 w-7 items-center justify-center rounded-md border border-dark-border text-text-muted transition-colors hover:border-accent hover:text-accent"
  >
    <ArrowRight className="h-3.5 w-3.5" />
  </button>
);

const testingStatusLabels: Record<TestingStatus, string> = {
  published: 'Опубликовано',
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

export const About = () => {
  const navigate = useNavigate();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [testings, setTestings] = useState<TestingSummary[]>([]);
  const [tests, setTests] = useState<TestSummary[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let isMounted = true;

    Promise.all([getMyProfile(), getTestings(), getTests()])
      .then(([user, testingItems, testItems]) => {
        if (!isMounted) return;
        setProfile(user);
        setTestings(testingItems);
        setTests(testItems);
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

  const publishedCount = testings.filter((testing) => testing.status === 'published').length;
  const draftCount = testings.filter((testing) => testing.status === 'draft').length;
  const stats = [
    { id: 'testings', title: 'Всего тестирований', value: testings.length, color: 'text-text-main' },
    { id: 'published', title: 'Опубликовано', value: publishedCount, color: 'text-[#3FB950]' },
    { id: 'drafts', title: 'Черновики', value: draftCount, color: 'text-text-main' },
    { id: 'tests', title: 'Тестов в библиотеке', value: tests.length, color: 'text-[#BC8CFF]' },
  ];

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

  return (
    <div className="h-full min-h-0 overflow-y-auto p-4 md:p-6">
      <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold text-text-main">
              Добро пожаловать, {profile?.name}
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

        <section className="grid grid-cols-2 gap-2.5 xl:grid-cols-4">
          {stats.map((stat) => (
            <div
              key={stat.id}
              className="flex min-h-23 flex-col justify-between rounded-lg border border-dark-border bg-dark-panel p-3"
            >
              <h2 className="text-[10px] font-medium uppercase tracking-wider text-text-muted">
                {stat.title}
              </h2>
              <p className={`text-xl font-semibold ${stat.color}`}>{stat.value}</p>
            </div>
          ))}
        </section>

        <section className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          <Card title="Тестирования">
            {testings.length === 0 ? (
              <EmptyState
                icon="📋"
                title="Пока нет тестирований"
                description="Создайте первое тестирование, чтобы оно появилось здесь."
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
                {testings.slice(0, 4).map((testing) => (
                  <div key={testing.id} className="flex min-h-16 items-center justify-between gap-3 py-2">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-text-main">{testing.name}</p>
                      <p className="mt-1 truncate text-[11px] text-text-muted">
                        {testing.description || 'Описание не задано'}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <Badge variant={testing.status === 'published' ? 'success' : 'default'}>
                        {testingStatusLabels[testing.status]}
                      </Badge>
                      <ArrowBtn
                        label={`Открыть ${testing.name}`}
                        onClick={() => navigate(`/testing/${testing.id}`)}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card title="Библиотека тестов">
            {tests.length === 0 ? (
              <EmptyState
                icon="📚"
                title="Библиотека пуста"
                description="Создайте первый тест, чтобы он появился здесь."
                actions={
                  <button
                    type="button"
                    onClick={() => navigate('/tests/new')}
                    className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-dark-bg transition-colors hover:bg-[#388BFD]"
                  >
                    + Новый тест
                  </button>
                }
              />
            ) : (
              <div className="divide-y divide-dark-hover">
                {tests.slice(0, 4).map((test) => (
                  <div key={test.id} className="flex min-h-16 items-center justify-between gap-3 py-2">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-text-main">{test.title}</p>
                      <p className="mt-1 truncate text-[11px] text-text-muted">
                        {test.specialty || test.description || 'Описание не задано'}
                      </p>
                    </div>
                    <ArrowBtn
                      label={`Открыть ${test.title}`}
                      onClick={() => navigate(`/tests/${test.id}`)}
                    />
                  </div>
                ))}
              </div>
            )}
          </Card>
        </section>
      </div>
    </div>
  );
};
