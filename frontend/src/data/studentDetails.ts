
export interface StudentAttempt {
  id: number;
  studentId: number;
  testTitle: string;
  type: 'Основной тест' | 'Доп. тест';
  campaign: string;
  date: string;
  score: number;
  maxScore: number;
  time: string;
  correct: number;
  totalQuestions: number;
  status: 'passed' | 'failed';
}

export const mockStudentAttempts: StudentAttempt[] = [
  {
    id: 1,
    studentId: 4,
    testTitle: 'Основы алгоритмов',
    type: 'Основной тест',
    campaign: 'Набор аналитиков',
    date: '12.05.2025 17:02',
    score: 62,
    maxScore: 70,
    time: '28:15',
    correct: 12,
    totalQuestions: 20,
    status: 'failed',
  },
  {
    id: 2,
    studentId: 4,
    testTitle: 'SQL для аналитика',
    type: 'Доп. тест',
    campaign: 'Набор аналитиков',
    date: '15.05.2025 10:14',
    score: 78,
    maxScore: 70,
    time: '17:24',
    correct: 8,
    totalQuestions: 10,
    status: 'passed',
  },
  {
    id: 3,
    studentId: 1,
    testTitle: 'Основы алгоритмов',
    type: 'Основной тест',
    campaign: 'Набор аналитиков',
    date: '12.05.2025 14:32',
    score: 85,
    maxScore: 70,
    time: '24:10',
    correct: 17,
    totalQuestions: 20,
    status: 'passed',
  },
  {
    id: 4,
    studentId: 1,
    testTitle: 'SQL для аналитика',
    type: 'Доп. тест',
    campaign: 'Набор аналитиков',
    date: '15.05.2025 12:10',
    score: 82,
    maxScore: 70,
    time: '18:20',
    correct: 9,
    totalQuestions: 10,
    status: 'passed',
  },
];
