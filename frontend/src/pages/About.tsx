
import { useNavigate } from 'react-router-dom';

import { Plus, ArrowRight } from 'lucide-react';

import {
  dashboardAlerts,
  dashboardStats,
  dashboardCampaigns,
  recentAttempts,
} from '../data/dashboard';

import { EmptyState } from '../components/EmptyState';

export const About = () => {
  const navigate = useNavigate();

  return (
    <div className="h-full min-h-0 overflow-y-auto p-4 md:p-6">
      <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-3">

        {/* Заголовок */}
        <div className="flex items-center justify-between gap-3">

          <div>
            <h1 className="text-xl font-semibold text-text-main">
              Доброе утро, Иван
            </h1>

            <p className="mt-1 text-xs text-text-muted">
              Понедельник, 17 ноября 2025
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

        {/* Требует внимания */}
        {dashboardAlerts.length > 0 && (
          <section className="rounded-lg border border-[#5A4520] bg-dark-panel p-3.5">

            <h2 className="mb-2.5 text-[11px] font-semibold uppercase tracking-wider text-[#D29922]">
              Требует внимания
            </h2>

            <div className="flex flex-col gap-2.5">

              {dashboardAlerts.map((alert) => (

                <div
                  key={alert.id}
                  className="flex flex-wrap items-center justify-between gap-2"
                >

                  <div className="flex min-w-0 flex-wrap items-center gap-2">

                    <span
                      className={`shrink-0 rounded px-2 py-1 text-[11px] font-medium ${
                        alert.type === 'warning'
                          ? 'bg-[#3B321B] text-[#D29922]'
                          : 'bg-[#3D2020] text-[#F85149]'
                      }`}
                    >
                      ● {alert.label}
                    </span>

                    <span className="text-xs text-text-main">
                      {alert.message}
                    </span>

                  </div>

                  <button
                    type="button"
                    onClick={() => navigate(alert.path)}
                    className="flex shrink-0 items-center gap-1 text-xs text-accent hover:text-[#79C0FF]"
                  >
                    {alert.action}
                    <ArrowRight className="h-3 w-3" />
                  </button>

                </div>

              ))}

            </div>
          </section>
        )}

        {/* Статистика */}
        <section className="grid grid-cols-2 gap-2.5 xl:grid-cols-4">

          {dashboardStats.map((stat) => (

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

              <p className={`text-[11px] ${stat.descriptionColor ?? 'text-text-muted'}`}>
                {stat.description}
              </p>

            </div>

          ))}

        </section>

        {/* Нижние блоки */}
        <section className="grid grid-cols-1 gap-3 lg:grid-cols-[2.1fr_1fr]">

          {/* Активные кампании */}
          <div className="rounded-lg border border-dark-border bg-dark-panel p-3.5">

            <h2 className="mb-2.5 text-[11px] font-semibold uppercase tracking-wider text-text-muted">
              Активные кампании
            </h2>

            {dashboardCampaigns.length === 0 ? (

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

                {dashboardCampaigns.map((campaign) => (

                  <div
                    key={campaign.id}
                    className="flex min-h-16.25 items-center justify-between gap-3 py-2"
                  >

                    <div className="min-w-0">

                      <p className="text-xs font-semibold text-text-main">
                        {campaign.title}
                      </p>

                      <p className="mt-1 text-[11px] text-text-muted">
                        {campaign.description}
                      </p>

                    </div>

                    <div className="flex shrink-0 items-center gap-2">

                      <span
                        className={`rounded px-2 py-1 text-[10px] font-medium ${
                          campaign.status === 'active'
                            ? 'bg-[#12271F] text-[#3FB950]'
                            : 'bg-dark-hover text-text-muted'
                        }`}
                      >
                        ● {campaign.status === 'active' ? 'Активно' : 'Черновик'}
                      </span>

                      <button
                        type="button"
                        aria-label={`Открыть ${campaign.title}`}
                        onClick={() => navigate(`/testing/${campaign.id}`)}
                        className="flex h-7 w-7 items-center justify-center rounded-md border border-dark-border text-text-muted transition-colors hover:border-accent hover:text-accent"
                      >
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>

                    </div>

                  </div>

                ))}

              </div>

            )}

          </div>

          {/* Последние прохождения */}
          <div className="rounded-lg border border-dark-border bg-dark-panel p-3.5">

            <h2 className="mb-2.5 text-[11px] font-semibold uppercase tracking-wider text-text-muted">
              Последние прохождения
            </h2>

            {recentAttempts.length === 0 ? (

              <EmptyState
                icon="👥"
                title="Пока никто не проходил"
                description="Как только студенты начнут проходить тест, здесь появятся результаты и статистика."
                actions={
                  <>
                    <button
                      type="button"
                      onClick={() => navigate('/testing')}
                      className="rounded-lg border border-dark-border px-4 py-2 text-sm text-text-main transition-colors hover:bg-dark-hover"
                    >
                      Ссылка кампании
                    </button>

                    <button
                      type="button"
                      onClick={() => navigate('/testing')}
                      className="rounded-lg border border-dark-border px-4 py-2 text-sm text-text-main transition-colors hover:bg-dark-hover"
                    >
                      QR
                    </button>
                  </>
                }
                hint="Поделитесь ссылкой со студентами"
              />

            ) : (

              <div className="divide-y divide-dark-hover">

                {recentAttempts.map((attempt) => (

                  <div
                    key={attempt.id}
                    className="flex min-h-16.25 flex-col justify-center gap-1.5 py-2"
                  >

                    <div className="flex items-center justify-between gap-2">

                      <span className="text-xs font-semibold text-text-main">
                        {attempt.student}
                      </span>

                      <span
                        className={`rounded px-2 py-1 text-[10px] font-medium ${
                          attempt.score >= 70
                            ? 'bg-[#12271F] text-[#3FB950]'
                            : 'bg-[#3D2020] text-[#F85149]'
                        }`}
                      >
                        ● {attempt.score}
                      </span>

                    </div>

                    <p className="text-[11px] text-text-muted">
                      {attempt.campaign} · {attempt.time}
                    </p>

                  </div>

                ))}

              </div>

            )}

          </div>

        </section>

      </div>
    </div>
  );
};
