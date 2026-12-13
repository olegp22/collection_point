
export interface StudentResult {
  id: number;
  student: string;
  date: string;
  mainScore: number;
  passingScore: number;
  additionalStatus:
    | 'none'
    | 'waiting'
    | 'passed'
    | 'failed';
  additionalLabel: string;
  additionalScore?: number;
  totalStatus:
    | 'passed'
    | 'waiting'
    | 'passedAdditional'
    | 'failed';
  totalLabel: string;
}

export interface ResultStat {
  id: number;
  title: string;
  value: string;
  description: string;
  color: string;
}

export const resultStats: ResultStat[] = [
  {
    id: 1,
    title: 'Прошли основной',
    value: '248',
    description: '79.5%',
    color: 'text-text-main',
  },
  {
    id: 2,
    title: 'Не прошли',
    value: '64',
    description: '20.5%',
    color: 'text-[#F85149]',
  },
  {
    id: 3,
    title: 'Доп. назначен',
    value: '64',
    description: 'всем не прошедшим',
    color: 'text-[#BC8CFF]',
  },
  {
    id: 4,
    title: 'Доп. пройден',
    value: '41',
    description: '64%',
    color: 'text-[#3FB950]',
  },
  {
    id: 5,
    title: 'Итог прошли',
    value: '289',
    description: 'осн + доп',
    color: 'text-text-main',
  },
];

export const mockResultsData: StudentResult[] = [
  {
    id: 1,
    student: 'Петров А.',
    date: '12.05 14:32',
    mainScore: 85,
    passingScore: 70,
    additionalStatus: 'none',
    additionalLabel: '—',
    totalStatus: 'passed',
    totalLabel: 'Прошёл',
  },
  {
    id: 2,
    student: 'Иванова М.',
    date: '12.05 15:10',
    mainScore: 55,
    passingScore: 70,
    additionalStatus: 'waiting',
    additionalLabel: 'назначен · ждёт',
    totalStatus: 'waiting',
    totalLabel: 'ожидание',
  },
  {
    id: 3,
    student: 'Сидоров К.',
    date: '12.05 16:44',
    mainScore: 92,
    passingScore: 70,
    additionalStatus: 'none',
    additionalLabel: '—',
    totalStatus: 'passed',
    totalLabel: 'Прошёл',
  },
  {
    id: 4,
    student: 'Козлов Д.',
    date: '12.05 17:02',
    mainScore: 62,
    passingScore: 70,
    additionalStatus: 'passed',
    additionalLabel: 'пройден · 78',
    additionalScore: 78,
    totalStatus: 'passedAdditional',
    totalLabel: 'Прошёл (доп.)',
  },
  {
    id: 5,
    student: 'Морозова Л.',
    date: '12.05 18:30',
    mainScore: 48,
    passingScore: 70,
    additionalStatus: 'failed',
    additionalLabel: 'не пройден · 55',
    additionalScore: 55,
    totalStatus: 'failed',
    totalLabel: 'Не прошёл',
  },
];
