
import { getAccessToken } from './client';

const API_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8000';

export interface MyAssignmentItem {
  assignment_id: number;
  testing_id: number | null;
  testing_name: string | null;
  testing_description: string | null;
  testing_status: string | null;
  start_date: string | null;
  end_date: string | null;
  testing_test_id: number | null;
  test_id: number | null;
  test_title: string | null;
  test_description: string | null;
  test_instruction: string | null;
  source: string;
  status: string;
  created_at: string | null;
  active_attempt_id: string | null;
}

export interface TestingAttemptResponse {
  id: string;
  testing_id: number;
  testing_name: string;
  status: string;
  current_testing_test_id: number | null;
  current_test_id: number | null;
  current_test_title: string | null;
  started_at: string | null;
  finished_at: string | null;
}

function getAuthHeaders(): HeadersInit {
  const token = getAccessToken();

  if (!token) {
    throw new Error('Необходимо авторизоваться.');
  }

  return {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };
}

async function handleResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    let message = 'Не удалось выполнить запрос.';

    try {
      const error = await response.json();
      message = error.detail || message;
    } catch {
      // Ответ сервера не содержит JSON
    }

    if (response.status === 401) {
      throw new Error('Сессия истекла. Войдите в аккаунт повторно.');
    }

    throw new Error(message);
  }

  return response.json() as Promise<T>;
}

// Получение назначенных студенту тестирований
export async function getMyAssignments(): Promise<MyAssignmentItem[]> {
  const response = await fetch(`${API_URL}/my/testing-assignments`, {
    method: 'GET',
    headers: getAuthHeaders(),
  });

  return handleResponse<MyAssignmentItem[]>(response);
}

// Получение состояния уже начатой попытки
export async function getTestingAttempt(
  attemptId: string,
): Promise<TestingAttemptResponse> {
  const response = await fetch(
    `${API_URL}/testing-attempts/${attemptId}`,
    {
      method: 'GET',
      headers: getAuthHeaders(),
    },
  );

  return handleResponse<TestingAttemptResponse>(response);
}

// Начало нового тестирования
export async function startTestingAttempt(
  testingId: number,
): Promise<TestingAttemptResponse> {
  const response = await fetch(
    `${API_URL}/testings/${testingId}/attempts`,
    {
      method: 'POST',
      headers: getAuthHeaders(),
    },
  );

  return handleResponse<TestingAttemptResponse>(response);
}
