
export type StudentMainStatus = 'passed' | 'failed';

export type StudentAdditionalStatus =
  | 'none'
  | 'assigned'
  | 'passed'
  | 'failed';

export type StudentResultStatus =
  | 'passed'
  | 'waiting'
  | 'failed';

export type StudentTotalStatus =
  | 'passed'
  | 'waiting'
  | 'failed';

export interface Student {
  id: number;
  name: string;
  email: string;
  campaign: string;

  mainScore: number;
  mainStatus: StudentMainStatus;

  additionalStatus: StudentAdditionalStatus;
  additionalScore?: number;

  resultStatus: StudentResultStatus;
  totalStatus: StudentTotalStatus;
}

export const mockStudentsData: Student[] = [
  {
    id: 1,
    name: 'Петров Алексей',
    email: 'petrov@mail.ru',
    campaign: 'Набор аналитиков',
    mainScore: 85,
    mainStatus: 'passed',
    additionalStatus: 'none',
    resultStatus: 'passed',
    totalStatus: 'passed',
  },
  {
    id: 2,
    name: 'Иванова Мария',
    email: 'ivanova@mail.ru',
    campaign: 'Набор аналитиков',
    mainScore: 55,
    mainStatus: 'failed',
    additionalStatus: 'assigned',
    resultStatus: 'waiting',
    totalStatus: 'waiting',
  },
  {
    id: 3,
    name: 'Сидоров Кирилл',
    email: 'sidorov@mail.ru',
    campaign: 'Набор аналитиков',
    mainScore: 92,
    mainStatus: 'passed',
    additionalStatus: 'none',
    resultStatus: 'passed',
    totalStatus: 'passed',
  },
  {
    id: 4,
    name: 'Козлов Дмитрий',
    email: 'kozlov@mail.ru',
    campaign: 'Набор аналитиков',
    mainScore: 62,
    mainStatus: 'failed',
    additionalStatus: 'passed',
    additionalScore: 78,
    resultStatus: 'passed',
    totalStatus: 'passed',
  },
  {
    id: 5,
    name: 'Морозова Лидия',
    email: 'morozova@mail.ru',
    campaign: 'Набор аналитиков',
    mainScore: 48,
    mainStatus: 'failed',
    additionalStatus: 'failed',
    additionalScore: 55,
    resultStatus: 'failed',
    totalStatus: 'failed',
  },
  {
    id: 6,
    name: 'Орлов Игорь',
    email: 'orlov@mail.ru',
    campaign: 'QA-инженеры',
    mainScore: 88,
    mainStatus: 'passed',
    additionalStatus: 'none',
    resultStatus: 'passed',
    totalStatus: 'passed',
  },
];
