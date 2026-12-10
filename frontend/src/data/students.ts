
export interface Student {
  id: number;
  name: string;
  email: string;
  campaign: string;
  mainScore: number;
  mainMaxScore: number;
  mainStatus: 'passed' | 'failed';
  additionalStatus: 'none' | 'assigned' | 'passed' | 'failed';
  additionalScore?: number;
  totalStatus: 'passed' | 'waiting' | 'failed';
}

export const mockStudentsData: Student[] = [
  {
    id: 1,
    name: 'Петров Алексей',
    email: 'petrov@mail.ru',
    campaign: 'Набор аналитиков',
    mainScore: 85,
    mainMaxScore: 100,
    mainStatus: 'passed',
    additionalStatus: 'none',
    totalStatus: 'passed',
  },
  {
    id: 2,
    name: 'Иванова Мария',
    email: 'ivanova@mail.ru',
    campaign: 'Набор аналитиков',
    mainScore: 55,
    mainMaxScore: 100,
    mainStatus: 'failed',
    additionalStatus: 'assigned',
    totalStatus: 'waiting',
  },
  {
    id: 3,
    name: 'Сидоров Кирилл',
    email: 'sidorov@mail.ru',
    campaign: 'Набор аналитиков',
    mainScore: 92,
    mainMaxScore: 100,
    mainStatus: 'passed',
    additionalStatus: 'none',
    totalStatus: 'passed',
  },
  {
    id: 4,
    name: 'Козлов Дмитрий',
    email: 'kozlov@mail.ru',
    campaign: 'Набор аналитиков',
    mainScore: 62,
    mainMaxScore: 100,
    mainStatus: 'failed',
    additionalStatus: 'passed',
    additionalScore: 78,
    totalStatus: 'passed',
  },
  {
    id: 5,
    name: 'Морозова Лидия',
    email: 'morozova@mail.ru',
    campaign: 'Набор аналитиков',
    mainScore: 48,
    mainMaxScore: 100,
    mainStatus: 'failed',
    additionalStatus: 'failed',
    additionalScore: 55,
    totalStatus: 'failed',
  },
  {
    id: 6,
    name: 'Орлов Игорь',
    email: 'orlov@mail.ru',
    campaign: 'QA-инженеры',
    mainScore: 88,
    mainMaxScore: 100,
    mainStatus: 'passed',
    additionalStatus: 'none',
    totalStatus: 'passed',
  },
];
