import { apiRequest } from './client';

export interface TestSummary {
  id: number;
  title: string;
  description: string | null;
  instruction: string | null;
  specialty: string | null;
}

export interface TestQuestionLink {
  question_id: number;
  is_required: boolean;
  mode: 'all_or_nothing' | 'partial_credit';
  max_score: number;
  penalty_per_error: number;
  order_questions: number;
}

export interface TestDetails extends TestSummary {
  question_in_test: TestQuestionLink[];
}

export interface TestCreatePayload {
  title: string;
  description: string;
  instruction: string;
  specialty: string;
  question_in_test: {
    question_id: number;
    is_required: boolean;
    mode: 'all_or_nothing' | 'partial_credit';
    max_score: number;
    penalty_per_error: number;
    order_questions: number;
  }[];
}

export interface TestQuestionAddPayload {
  question_id?: number;
  question?: QuestionCreatePayload;
  is_required: boolean;
  mode: 'all_or_nothing' | 'partial_credit';
  max_score: number;
  penalty_per_error: number;
}

export type QuestionCreatePayload =
  | {
      type: 'single_choice';
      text: string;
      options: { value: string; is_correct: boolean }[];
    }
  | {
      type: 'multiple_choice';
      text: string;
      options: { value: string; is_correct: boolean }[];
    }
  | {
      type: 'matching';
      text: string;
      left_items: { value: string }[];
      right_items: { value: string }[];
    }
  | {
      type: 'ordering';
      text: string;
      items: { value: string; correct_position: number }[];
    }
  | {
      type: 'text_input';
      text: string;
      correct_answers: string[];
    }
  | {
      type: 'parameterized_task';
      text: string;
      template: string;
      answer_formula: string;
      parameters: { name: string; min_value: number; max_value: number }[];
    };

export interface TestQuestionUpdatePayload {
  is_required?: boolean;
  mode?: 'all_or_nothing' | 'partial_credit';
  max_score?: number;
  penalty_per_error?: number;
  order_questions?: number;
}

export interface TestQuestionsOrderPayload {
  items: { question_id: number; order_questions: number }[];
}

export const getTests = (options: {
  search?: string;
  specialty?: string;
  signal?: AbortSignal;
} = {}) => {
  const params = new URLSearchParams();
  if (options.search?.trim()) params.set('search', options.search.trim());
  if (options.specialty?.trim()) params.set('specialty', options.specialty.trim());
  const query = params.toString();
  return apiRequest<TestSummary[]>(
    `/tests/get_all_tests${query ? `?${query}` : ''}`,
    { signal: options.signal },
  );
};

export const getTest = (testId: number) =>
  apiRequest<TestDetails>(`/tests/get_test/${testId}`);

export const createTest = (test: TestCreatePayload) =>
  apiRequest<TestSummary & { question_in_test: TestCreatePayload['question_in_test'] }>(
    '/tests/create_test',
    {
      method: 'POST',
      body: JSON.stringify(test),
    },
  );

export const addQuestionToTest = (
  testId: number,
  question: TestQuestionAddPayload,
) =>
  apiRequest<TestQuestionLink>(`/tests/${testId}/questions`, {
    method: 'POST',
    body: JSON.stringify(question),
  });

export const updateTestQuestion = (
  testId: number,
  questionId: number,
  update: TestQuestionUpdatePayload,
) =>
  apiRequest<TestQuestionLink>(`/tests/${testId}/questions/${questionId}`, {
    method: 'PATCH',
    body: JSON.stringify(update),
  });

export const reorderTestQuestions = (
  testId: number,
  order: TestQuestionsOrderPayload,
) =>
  apiRequest<TestQuestionLink[]>(`/tests/${testId}/questions/order`, {
    method: 'PUT',
    body: JSON.stringify(order),
  });

export const removeQuestionFromTest = (testId: number, questionId: number) =>
  apiRequest<{ detail: string }>(
    `/tests/${testId}/questions/${questionId}`,
    { method: 'DELETE' },
  );

export const deleteTest = (testId: number) =>
  apiRequest<{ detail: string }>(`/tests/delete_test/${testId}`, {
    method: 'DELETE',
  });
