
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
    value: '0',
    description: 'нет данных',
    color: 'text-text-main',
  },
  {
    id: 2,
    title: 'Не прошли',
    value: '0',
    description: 'нет данных',
    color: 'text-[#F85149]',
  },
  {
    id: 3,
    title: 'Доп. назначен',
    value: '0',
    description: 'нет данных',
    color: 'text-[#BC8CFF]',
  },
  {
    id: 4,
    title: 'Доп. пройден',
    value: '0',
    description: 'нет данных',
    color: 'text-[#3FB950]',
  },
  {
    id: 5,
    title: 'Итог прошли',
    value: '0',
    description: 'нет данных',
    color: 'text-text-main',
  },
];

export const mockResultsData: StudentResult[] = [];
