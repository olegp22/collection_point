import { apiRequest } from './client';

export interface UserProfile {
  id: string;
  email: string;
  name: string;
  surname: string;
  patronymic: string;
}

export type UserProfileUpdate = Omit<UserProfile, 'id'>;

export const getMyProfile = () => apiRequest<UserProfile>('/users/me');

export const updateMyProfile = (profile: UserProfileUpdate) =>
  apiRequest<UserProfile>('/users/me', {
    method: 'PUT',
    body: JSON.stringify(profile),
  });
