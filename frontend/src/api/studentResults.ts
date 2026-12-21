
import { getAccessToken } from './client';

const API_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8000';

export interface ResultUser {
  id: string;
  name: string;
  surname: string;
  patronymic: string | null;
}

export interface TestResultSummary {
  attempt_id: string;
  testing_test_id: number | null;
  test_id: number;
  test_title: string;
  attempt_number: number;
  status: 'in_progress' | 'completed';
  total_score: number | null;
  max_score: number;
  percent: number | null;
  passed: boolean | null;
  started_at: string | null;
  completed_at: string | null;
}

export interface ResultStep {
  id: number;
  test_id: number;
  test_title: string;
  order_index: number;
}

export interface StudentTestingResult {
  attempt_id: string;
  testing_id: number;
  testing_name: string;
  user: ResultUser;
  status: string;
  current_step: ResultStep | null;
  last_attempted_step: ResultStep | null;
  completed_steps: number;
  started_at: string | null;
  finished_at: string | null;
  test_results: TestResultSummary[];
}

export const getStudentResult = async (
  attemptId: string,
): Promise<StudentTestingResult> => {
  const token = getAccessToken();

  if (!token) {
    throw new Error('Необходимо авторизоваться');
  }

  const response = await fetch(
    `${API_URL}/my/results/testing-attempts/${attemptId}`,
    {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    },
  );

  if (!response.ok) {
    const error = await response.json().catch(() => null);

    if (response.status === 401) {
      throw new Error('Сессия истекла. Войдите в аккаунт повторно.');
    }

    if (response.status === 404) {
      throw new Error('Результат тестирования не найден.');
    }

    throw new Error(
      error?.detail || 'Не удалось загрузить результат тестирования.',
    );
  }

  return response.json();
};
