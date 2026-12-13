import type { User } from '../types';
import { request } from './apiClient';

interface AuthResult {
  user: User;
  token: string;
}

export const authService = {
  async login(email: string, password: string) {
    return (await request<AuthResult>('/auth/login', { method: 'POST', body: { email, password }, auth: false })).data;
  },
  async register(name: string, email: string, password: string) {
    return (await request<AuthResult>('/auth/register', { method: 'POST', body: { name, email, password }, auth: false })).data;
  },
  async me() {
    return (await request<User>('/auth/me')).data;
  },
};
