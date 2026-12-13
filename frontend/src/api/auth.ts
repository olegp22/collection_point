import { apiRequest, saveAccessToken } from './client';

interface LoginResponse {
  access_token: string;
  token_type: string;
}

interface RegistrationData {
  name: string;
  surname: string;
  patronymic: string;
  email: string;
  password: string;
  employee_code: string | null;
}

interface RegistrationResponse {
  access_token: string;
  token_type: string;
}

export const login = async (
  email: string,
  password: string,
  remember: boolean,
) => {
  const response = await apiRequest<LoginResponse>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });

  saveAccessToken(response.access_token, remember);
};

export const register = async (data: RegistrationData) => {
  const response = await apiRequest<RegistrationResponse>('/users/register', {
    method: 'POST',
    body: JSON.stringify(data),
  });

  saveAccessToken(response.access_token, false);
};
