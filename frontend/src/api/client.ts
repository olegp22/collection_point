const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8000';
const TOKEN_KEY = 'access_token';

export class ApiError extends Error {
  public readonly status: number;

  constructor(
    message: string,
    status: number,
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export const getAccessToken = () =>
  sessionStorage.getItem(TOKEN_KEY) ?? localStorage.getItem(TOKEN_KEY);

export const saveAccessToken = (token: string, remember: boolean) => {
  const activeStorage = remember ? localStorage : sessionStorage;
  const inactiveStorage = remember ? sessionStorage : localStorage;

  inactiveStorage.removeItem(TOKEN_KEY);
  activeStorage.setItem(TOKEN_KEY, token);
};

const getErrorMessage = async (response: Response) => {
  const responseText = await response.text();
  if (!responseText) {
    return response.statusText || `Ошибка запроса (${response.status})`;
  }

  try {
    const body: unknown = JSON.parse(responseText);
    if (typeof body === 'object' && body !== null && 'detail' in body) {
      const { detail } = body;
      if (typeof detail === 'string') return detail;
      if (Array.isArray(detail)) {
        const messages = detail
          .map((item) =>
            typeof item === 'object' && item !== null && 'msg' in item
              ? item.msg
              : null,
          )
          .filter((message): message is string => typeof message === 'string');
        if (messages.length > 0) return messages.join('; ');
      }
    }
  } catch {
    return responseText;
  }

  return response.statusText || `Ошибка запроса (${response.status})`;
};

export const apiRequest = async <T>(
  path: string,
  options: RequestInit = {},
): Promise<T> => {
  const headers = new Headers(options.headers);
  const token = getAccessToken();

  if (options.body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    throw new ApiError(await getErrorMessage(response), response.status);
  }

  return response.json() as Promise<T>;
};
