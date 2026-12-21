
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

export const mockStudentsData: Student[] = [];
