/**
 * Almacenamiento seguro en memoria + sessionStorage para el JWT Bearer.
 *
 * Justificación técnica:
 * El backend actual emite un JWT stateless en el cuerpo de /api/auth/login y /api/auth/register
 * sin cookie HttpOnly de refresh. Mantener el token en memoria y sincronizarlo con sessionStorage
 * permite recuperar la sesión al recargar la pestaña sin persistir credenciales indefinidamente
 * en disco (a diferencia de localStorage) ni almacenar contraseñas.
 */

const TOKEN_STORAGE_KEY = 'finanz_auth_token';
const LEGACY_TOKEN_KEY = 'finanz_token';

let inMemoryToken: string | null = null;

function isPlausibleJwt(token: string): boolean {
  const trimmed = token.trim();
  const parts = trimmed.split('.');
  return parts.length === 3 && parts.every((part) => part.length > 0);
}

export const authTokenStore = {
  getToken(): string | null {
    if (inMemoryToken) {
      return inMemoryToken;
    }
    try {
      const stored = sessionStorage.getItem(TOKEN_STORAGE_KEY);
      if (stored && isPlausibleJwt(stored)) {
        inMemoryToken = stored;
        return stored;
      }
      if (stored) {
        sessionStorage.removeItem(TOKEN_STORAGE_KEY);
      }
    } catch {
      // sessionStorage puede no estar disponible en entornos restringidos
    }
    return null;
  },

  setToken(token: string): void {
    const clean = token.trim();
    inMemoryToken = clean;
    try {
      sessionStorage.setItem(TOKEN_STORAGE_KEY, clean);
      localStorage.removeItem(LEGACY_TOKEN_KEY);
    } catch {
      // Ignorar errores de acceso a storage
    }
  },

  clearToken(): void {
    inMemoryToken = null;
    try {
      sessionStorage.removeItem(TOKEN_STORAGE_KEY);
      localStorage.removeItem(LEGACY_TOKEN_KEY);
    } catch {
      // Ignorar errores de acceso a storage
    }
  },

  hasToken(): boolean {
    return this.getToken() !== null;
  },
};
