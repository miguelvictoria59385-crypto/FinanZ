import axios from 'axios';

/**
 * Cliente HTTP preparado para la futura integración con el backend Spring Boot.
 * En Fase 02 la aplicación opera con datos mock centralizados en src/mocks/financeMock.ts.
 */
export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api/v1',
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 10000,
});

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('finanz_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

