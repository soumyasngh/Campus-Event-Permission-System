import api from './api.js';
import { getRoleRoute } from '../utils/roleRoutes.js';

export const SESSION_STORAGE_KEY = 'campus-event-auth';

export const readStoredSession = (storage = globalThis.localStorage) => {
  try {
    const saved = storage.getItem(SESSION_STORAGE_KEY);
    if (!saved) return null;
    const parsed = JSON.parse(saved);
    if (!parsed?.token || typeof parsed.token !== 'string' || !parsed.user?.id || !getRoleRoute(parsed.user?.role)) {
      storage.removeItem(SESSION_STORAGE_KEY);
      return null;
    }
    return {
      token: parsed.token,
      user: {
        id: parsed.user.id,
        name: parsed.user.name,
        email: parsed.user.email,
        role: parsed.user.role,
      },
    };
  } catch {
    storage.removeItem(SESSION_STORAGE_KEY);
    return null;
  }
};

export const loginWithCredentials = async ({ email, password, client = api, storage = globalThis.localStorage }) => {
  const response = await client.post('/auth/login', { email, password });
  const { token, user } = response.data?.data ?? {};
  if (!response.data?.success || !token || !user?.id || !getRoleRoute(user?.role)) {
    throw new Error('The server returned an invalid login response.');
  }

  const safeSession = {
    token,
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
  };
  storage.setItem(SESSION_STORAGE_KEY, JSON.stringify(safeSession));
  return safeSession;
};

export const clearStoredSession = (storage = globalThis.localStorage) => {
  storage.removeItem(SESSION_STORAGE_KEY);
};
