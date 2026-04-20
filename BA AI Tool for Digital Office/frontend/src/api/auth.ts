import { api } from './client';

export interface AuthUser {
  id: string;
  email: string;
  role: string;
  name: string;
}

export const authApi = {
  login: (email: string, password: string) =>
    api.post<{ token: string; user: AuthUser }>('/auth/login', { email, password }).then(r => r.data),
  me: () => api.get<AuthUser>('/auth/me').then(r => r.data),
};
