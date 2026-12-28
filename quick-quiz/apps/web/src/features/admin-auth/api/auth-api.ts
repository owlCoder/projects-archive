import { api } from '../../../shared/api/client.js';
import type { Admin } from '../../../shared/api/types.js';
export const getCurrentAdmin = () => api<Admin>('/api/v1/auth/me');
export const loginAdmin = (email: string, password: string) => api<Admin>('/api/v1/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) });
export const logoutAdmin = () => api<void>('/api/v1/auth/logout', { method: 'POST' });
