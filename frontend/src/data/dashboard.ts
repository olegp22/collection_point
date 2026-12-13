
export interface DashboardAlert {
  id: number;
  type: 'warning' | 'danger';
  label: string;
  message: string;
  action: string;
  path: string;
}

export interface DashboardCampaign {
  id: number;
  title: string;
  description: string;
  status: 'active' | 'draft';
}

export interface RecentAttempt {
  id: number;
  student: string;
  campaign: string;
  time: string;
  score: number;
}

export const dashboardAlerts: DashboardAlert[] = [
  {
    id: 1,
    type: 'warning',
    label: '12 студентов',
    message: 'не прошли основной тест, доп. тест не назначен',
    action: 'Назначить',
    path: '/testing/1',
  },
  {
    id: 2,
    type: 'danger',
    label: '1 день',
    message: 'до закрытия кампании «QA-инженеры · отбор»',
    action: 'Открыть',
    path: '/testing/3',
  },
];

export const dashboardStats = [
  {
    id: 1,
    title: 'Активных кампаний',
    value: '4',
    description: 'из 12 всего',
    color: 'text-text-main',
  },
  {
    id: 2,
    title: 'Прошли за 7 дней',
    value: '128',
    description: '↑ 12% к прошлой неделе',
    color: 'text-text-main',
    descriptionColor: 'text-[#3FB950]',
  },
  {
    id: 3,
    title: 'Ср. балл',
    value: '76.4',
    description: 'из 100',
    color: 'text-text-main',
  },
  {
    id: 4,
    title: 'Доп. назначен',
    value: '64',
    description: '41 прошли повторно',
    color: 'text-[#BC8CFF]',
  },
];

export const dashboardCampaigns: DashboardCampaign[] = [
  {
    id: 1,
    title: 'Набор аналитиков',
    description: 'осталось 3 дня · 248 прошли',
    status: 'active',
  },
  {
    id: 3,
    title: 'QA-инженеры',
    description: 'остался 1 день · 87 прошли',
    status: 'active',
  },
  {
    id: 2,
    title: 'Стажёры-разработчики',
    description: 'черновик · не опубликован',
    status: 'draft',
  },
];

export const recentAttempts: RecentAttempt[] = [
  {
    id: 1,
    student: 'Петров А.',
    campaign: 'Набор аналитиков',
    time: '5 мин назад',
    score: 85,
  },
  {
    id: 2,
    student: 'Иванова М.',
    campaign: 'Набор аналитиков',
    time: '10 мин назад',
    score: 55,
  },
  {
    id: 3,
    student: 'Сидоров К.',
    campaign: 'Набор аналитиков',
    time: '12 мин назад',
    score: 92,
  },
];
