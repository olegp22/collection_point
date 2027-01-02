import { apiRequest } from './client';

// =====================================================
// ОТВЕТЫ BACKEND ДЛЯ ОРГАНИЗАТОРА (/results/...)
// =====================================================

export interface ResultUser {
  id: string;
  name: string;
  surname: string;
  patronymic: string | null;
  email: string;
}

export interface ResultStep {
  id: number;
  test_id: number;
  test_title: string;
  order_index: number;
  is_entry: boolean;
}

export interface TestingResultSummary {
  attempt_id: string;
  testing_id: number;
  testing_name: string;
  user: ResultUser;
  status: 'in_progress' | 'completed';
  current_step: ResultStep | null;
  last_attempted_step: ResultStep | null;
  completed_steps: number;
  started_at: string | null;
  finished_at: string | null;
  total_score: number | string;
  max_score: number | string;
  test_results: TestResultSummary[];
}

export interface TestResultSummary {
  attempt_id: string;
  testing_test_id: number | null;
  test_id: number;
  test_title: string;
  attempt_number: number;
  status: 'in_progress' | 'completed';
  total_score: number | string | null;
  max_score: number | string;
  passing_score: number | string | null;
  is_entry: boolean | null;
  order_index: number | null;
  percent: number | string | null;
  passed: boolean | null;
  started_at: string | null;
  completed_at: string | null;
}

export type TestingResultDetail = TestingResultSummary;

export interface AnswerItem {
  id: number | null;
  value: string | null;
}

export interface QuestionAnswerResult {
  question_id: number;
  text: string | null;
  type: string;
  correct_answers: string[];
  score: number | string | null;
  is_correct: boolean | null;
  max_score: number | string | null;
  grading_mode: string | null;
  penalty_per_error: number | string | null;
  grading_description: string;
  answer: {
    selected_options: AnswerItem[];
    text: string | null;
    ordering: { item: AnswerItem; position: number | null }[];
    matching: { left_item: AnswerItem; right_item: AnswerItem }[];
    generated_parameters: Record<string, number> | null;
    numeric_answer: number | string | null;
  } | null;
}

export interface TestAnswersDetail extends TestResultSummary {
  testing_attempt_id: string | null;
  testing_id: number;
  testing_name: string;
  user: ResultUser;
  questions: QuestionAnswerResult[];
}

// =====================================================
// ЗАПРОСЫ
// =====================================================

export const getTestingResults = (options: {
  testingName?: string;
  student?: string;
  studentId?: string;
  offset?: number;
  limit?: number;
  signal?: AbortSignal;
} = {}) => {
  const params = new URLSearchParams();

  if (options.testingName?.trim()) params.set('testing_name', options.testingName.trim());
  if (options.student?.trim()) params.set('student', options.student.trim());
  if (options.studentId) params.set('student_id', options.studentId);
  if (options.offset !== undefined) params.set('offset', String(options.offset));
  if (options.limit !== undefined) params.set('limit', String(options.limit));

  const query = params.toString();
  return apiRequest<TestingResultSummary[]>(
    `/results/testing-attempts${query ? `?${query}` : ''}`,
    { signal: options.signal },
  );
};

export const getTestingResultDetail = (attemptId: string) =>
  apiRequest<TestingResultDetail>(`/results/testing-attempts/${attemptId}`);

export const getTestAnswers = (testAttemptId: string) =>
  apiRequest<TestAnswersDetail>(`/results/test-attempts/${testAttemptId}/answers`);

// =====================================================
// ХЕЛПЕРЫ ДЛЯ ОТОБРАЖЕНИЯ
// =====================================================

export const formatResultDate = (value: string | null) => {
  if (!value) return '—';

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';

  return new Intl.DateTimeFormat('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
};

export const formatShortName = (user: ResultUser) => {
  const initial = user.name?.[0] ? `${user.name[0]}.` : '';
  const patronymic = user.patronymic?.[0] ? ` ${user.patronymic[0]}.` : '';

  return `${user.surname} ${initial}${patronymic}`.trim();
};

export const toNumber = (value: number | string | null | undefined) => {
  if (value === null || value === undefined || value === '') return null;

  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

// сводка по попытке: основной тест, дополнительные и итог
export const buildAttemptSummary = (detail: TestingResultDetail | undefined) => {
  const tests = detail?.test_results ?? [];
  const main = tests[0];

  if (!main) {
    return {
      hasTests: false,
      mainPercent: null as number | null,
      mainPassed: null as boolean | null,
      mainTitle: null as string | null,
      additional: null as TestResultSummary | null,
      allPassed: false,
      allCompleted: false,
    };
  }

  const additional = tests.length > 1 ? tests[tests.length - 1] : null;
  const completed = tests.filter((test) => test.status === 'completed');

  return {
    hasTests: true,
    mainPercent: toNumber(main.percent),
    mainPassed: main.passed,
    mainTitle: main.test_title,
    additional,
    allPassed:
      completed.length === tests.length &&
      tests.every((test) => test.passed === true),
    allCompleted: completed.length === tests.length,
  };
};
