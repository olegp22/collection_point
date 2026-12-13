
export type AnswerStatus =
  | 'correct'
  | 'partial'
  | 'incorrect'
  | 'waiting';

export interface AnswerMapItem {
  question: number;
  status: AnswerStatus;
}

export interface DetailedQuestion {
  id: number;
  type: string;
  points: number;
  earnedPoints: number;
  status: AnswerStatus;
  correctAnswer: string;
  studentAnswer: string;
  comment?: string;
}

export interface StudentDetailedResult {
  studentId: number;
  student: string;
  date: string;
  duration: string;
  score: string;
  result: string;
  answers: AnswerMapItem[];
  questions: DetailedQuestion[];
}

const answerMap: AnswerMapItem[] = [
  { question: 1, status: 'correct' },
  { question: 2, status: 'correct' },
  { question: 3, status: 'partial' },
  { question: 4, status: 'correct' },
  { question: 5, status: 'correct' },
  { question: 6, status: 'correct' },
  { question: 7, status: 'correct' },
  { question: 8, status: 'correct' },
  { question: 9, status: 'incorrect' },
  { question: 10, status: 'correct' },
  { question: 11, status: 'correct' },
  { question: 12, status: 'correct' },
  { question: 13, status: 'correct' },
  { question: 14, status: 'correct' },
  { question: 15, status: 'correct' },
  { question: 16, status: 'correct' },
  { question: 17, status: 'correct' },
  { question: 18, status: 'correct' },
  { question: 19, status: 'correct' },
  { question: 20, status: 'waiting' },
];

const questions: DetailedQuestion[] = [
  {
    id: 1,
    type: 'Один ответ',
    points: 6,
    earnedPoints: 5,
    status: 'correct',
    correctAnswer: 'Алгоритм поиска в отсортированном массиве',
    studentAnswer: 'Алгоритм поиска в отсортированном массиве',
  },
  {
    id: 3,
    type: 'Несколько ответов',
    points: 8,
    earnedPoints: 5,
    status: 'partial',
    correctAnswer: 'Быстрая, Слиянием, Пирамидальная',
    studentAnswer: 'Быстрая, Слиянием, Пузырёк',
    comment: '+1 +1 −1 = 5 б',
  },
  {
    id: 20,
    type: 'Ручной ввод',
    points: 10,
    earnedPoints: 0,
    status: 'waiting',
    correctAnswer: 'Алгоритм Дейкстры находит кратчайшие пути от источника.',
    studentAnswer:
      'Алгоритм находит кратчайшие пути от источника, используя приоритетную очередь...',
  },
];

export const mockStudentResultDetails: StudentDetailedResult[] = [
  {
    studentId: 1,
    student: 'Петров А.',
    date: '12.05.2025 14:32',
    duration: '24:10',
    score: '85/100',
    result: 'Прошёл',
    answers: answerMap,
    questions,
  },
  {
    studentId: 2,
    student: 'Иванова М.',
    date: '12.05.2025 15:10',
    duration: '28:35',
    score: '55/100',
    result: 'Ожидание',
    answers: answerMap,
    questions,
  },
  {
    studentId: 3,
    student: 'Сидоров К.',
    date: '12.05.2025 16:44',
    duration: '21:50',
    score: '92/100',
    result: 'Прошёл',
    answers: answerMap,
    questions,
  },
  {
    studentId: 4,
    student: 'Козлов Д.',
    date: '12.05.2025 17:02',
    duration: '26:15',
    score: '62/100',
    result: 'Прошёл доп.',
    answers: answerMap,
    questions,
  },
  {
    studentId: 5,
    student: 'Морозова Л.',
    date: '12.05.2025 18:30',
    duration: '30:20',
    score: '48/100',
    result: 'Не прошёл',
    answers: answerMap,
    questions,
  },
];
