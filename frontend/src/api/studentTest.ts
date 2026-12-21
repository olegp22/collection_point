
import { getAccessToken } from './client';

const API_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8000';

const getToken = (): string => {
  const token = getAccessToken();

  if (!token) {
    throw new Error('Не найден токен авторизации. Войдите в аккаунт заново.');
  }

  return token;
};

async function request<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${getToken()}`,
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });

  if (!response.ok) {
    let message = `Ошибка запроса: ${response.status}`;

    try {
      const error = await response.json();
      message = error.detail || message;
    } catch {
      // Ответ сервера не содержит JSON.
    }

    throw new Error(message);
  }

  return response.json() as Promise<T>;
}

// =====================================================
// ТИПЫ BACKEND
// =====================================================

export interface PreviewOptionItem {
  id: number;
  value: string;
}

export type BackendQuestionType =
  | 'single_choice'
  | 'multiple_choice'
  | 'text_input'
  | 'matching'
  | 'ordering'
  | 'parameterized_task';

export interface PreviewQuestionItem {
  question_id: number;
  text: string | null;
  type: BackendQuestionType;
  is_required: boolean;
  mode: 'all_or_nothing' | 'partial_credit';
  max_score: number;
  penalty_per_error: number;
  order_questions: number;
  options: PreviewOptionItem[];
  left_items: PreviewOptionItem[];
  right_items: PreviewOptionItem[];
  ordering_items: PreviewOptionItem[];
  rendered_template: string | null;
  generated_parameters: Record<string, number> | null;
}

export interface TestAttemptState {
  attempt_id: string;
  testing_attempt_id: string | null;
  testing_id: number;
  testing_test_id: number | null;
  test_id: number;
  test_title: string;
  description: string | null;
  instruction: string | null;
  attempt_number: number;
  attempts_limit: number;
  max_score: number;
  started_at: string | null;
  completed_at: string | null;
  time_limit_minutes: number;
  remaining_seconds: number | null;
  is_finished: boolean;
  questions: PreviewQuestionItem[];
}

export interface OrderingAnswerInput {
  item_id: number;
  position: number;
}

export interface MatchingAnswerInput {
  left_item_id: number;
  right_item_id: number;
}

export interface QuestionAnswerInput {
  question_id: number;
  selected_option_ids?: number[] | null;
  text?: string | null;
  ordering?: OrderingAnswerInput[] | null;
  matching?: MatchingAnswerInput[] | null;
  numeric_answer?: number | null;
  generated_parameters?: Record<string, number> | null;
}

export interface SaveAnswerResponse {
  attempt_id: string;
  question_id: number;
  saved: boolean;
}

export interface QuestionResultItem {
  question_id: number;
  score: number;
  max_score: number;
  is_correct: boolean;
}

export interface FinishTestAttemptResponse {
  attempt_id: string;
  testing_attempt_id: string | null;
  testing_id: number;
  test_id: number;
  total_score: number;
  max_score: number;
  percent: number;
  passing_score: number;
  passed: boolean;
  question_results: QuestionResultItem[];
  next_testing_test_id: number | null;
  next_test_id: number | null;
  can_retry: boolean;
  testing_finished: boolean;
}

// =====================================================
// ЗАПРОСЫ
// =====================================================

// Создать попытку или получить уже активную.
export const startTestAttempt = (
  testId: number,
  testingAttemptId: string,
): Promise<TestAttemptState> => {
  return request<TestAttemptState>(
    `/tests/${testId}/attempts`,
    {
      method: 'POST',
      body: JSON.stringify({
        testing_attempt_id: testingAttemptId,
      }),
    },
  );
};

// Получить состояние существующей попытки.
export const getTestAttempt = (
  attemptId: string,
): Promise<TestAttemptState> => {
  return request<TestAttemptState>(
    `/test-attempts/${attemptId}`,
  );
};

// Сохранить ответ на вопрос.
export const saveTestAnswer = (
  attemptId: string,
  answer: QuestionAnswerInput,
): Promise<SaveAnswerResponse> => {
  return request<SaveAnswerResponse>(
    `/test-attempts/${attemptId}/answers`,
    {
      method: 'POST',
      body: JSON.stringify(answer),
    },
  );
};

// Завершить попытку.
export const finishTestAttempt = (
  attemptId: string,
): Promise<FinishTestAttemptResponse> => {
  return request<FinishTestAttemptResponse>(
    `/test-attempts/${attemptId}/finish`,
    {
      method: 'POST',
    },
  );
};
