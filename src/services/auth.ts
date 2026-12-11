import type { Credentials, Session, User, ProfileInput } from '../types/auth.ts';
import { ApiError, getBaseUrl, request } from './api.ts';

function isObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object';
}

/** Las fotos de perfil siempre se sirven desde /avatars/<uuid>.jpg. */
export function isAvatarPath(value: unknown): value is string {
  return typeof value === 'string' && /^\/avatars\/[a-f0-9-]{36}\.jpg$/.test(value);
}

export function isUser(value: unknown): value is User {
  return isObject(value) && typeof value.id === 'string' && /^[1-9][0-9]*$/.test(value.id) &&
    typeof value.email === 'string' && (value.role === 'user' || value.role === 'admin') &&
    isObject(value.profile) && (value.profile.displayName === null || typeof value.profile.displayName === 'string') &&
    typeof value.profile.bio === 'string' && typeof value.profile.completed === 'boolean' &&
    (value.profile.avatarUrl === undefined || value.profile.avatarUrl === null || isAvatarPath(value.profile.avatarUrl));
}

async function startSession({ email, password }: Credentials, registration = false): Promise<Session> {
  const normalizedEmail = email.trim().toLowerCase();
  if (
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) ||
    normalizedEmail.length > 254 ||
    password.length < 8 ||
    password.length > 64
  ) {
    throw new ApiError('INVALID_INPUT', 'Ingresa un correo válido y una contraseña de entre 8 y 64 caracteres.');
  }

  // La contraseña se envía tal cual: los espacios pueden formar parte de ella.
  const data = await request(registration ? '/auth/register' : '/auth/login', {
    method: 'POST',
    body: { email: normalizedEmail, password },
  });

  if (
    !isObject(data) ||
    !isUser(data.user) ||
    typeof data.token !== 'string' ||
    !/^[A-Za-z0-9_-]{43}$/.test(data.token) ||
    typeof data.expiresAt !== 'string' ||
    !Number.isFinite(Date.parse(data.expiresAt)) ||
    Date.parse(data.expiresAt) <= Date.now()
  ) {
    throw new ApiError('SERVER', 'El servidor devolvió una sesión inválida.');
  }

  return { token: data.token, expiresAt: data.expiresAt, user: data.user };
}

export async function getCurrentUser(token: string): Promise<User> {
  const data = await request('/auth/me', { token });
  if (!isObject(data) || !isUser(data.user)) {
    throw new ApiError('SERVER', 'El servidor devolvió un usuario inválido.');
  }
  return data.user;
}

export async function logout(token: string): Promise<void> {
  await request('/auth/logout', { method: 'POST', token });
}

export function login(credentials: Credentials) { return startSession(credentials); }
export function register(credentials: Credentials) { return startSession(credentials, true); }

export async function updateProfile(token: string, profile: ProfileInput): Promise<User> {
  const data = await request('/auth/profile', { method: 'PATCH', token, body: profile });
  if (!isObject(data) || !isUser(data.user)) throw new ApiError('SERVER', 'El servidor devolvió un perfil inválido.');
  return data.user;
}


/** Sube un JPEG ya preparado como foto de perfil; reemplaza la anterior. */
export function uploadAvatar(token: string, uri: string): Promise<User> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', `${getBaseUrl()}/auth/profile/avatar`);
    xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    xhr.setRequestHeader('Content-Type', 'image/jpeg');
    xhr.timeout = 120_000;
    xhr.onerror = xhr.ontimeout = xhr.onabort = () => reject(new ApiError('NETWORK', 'No se completó la subida de la foto.'));
    xhr.onload = () => {
      try {
        const data = JSON.parse(xhr.responseText);
        if (xhr.status === 200 && isObject(data) && isUser(data.user)) resolve(data.user);
        else reject(new ApiError(xhr.status === 401 ? 'UNAUTHORIZED' : xhr.status === 404 ? 'SERVER' : xhr.status === 400 ? 'INVALID_INPUT' : 'SERVER',
          xhr.status === 404 ? 'El servidor todavía no admite fotos de perfil.' : data?.error?.message ?? 'No se pudo subir la foto.'));
      } catch { reject(new ApiError('SERVER', 'Respuesta inválida al subir la foto.')); }
    };
    xhr.send({ uri, type: 'image/jpeg', name: 'avatar.jpg' } as unknown as XMLHttpRequestBodyInit);
  });
}

export async function removeAvatar(token: string): Promise<User> {
  const data = await request('/auth/profile/avatar', { method: 'DELETE', token });
  if (!isObject(data) || !isUser(data.user)) throw new ApiError('SERVER', 'El servidor devolvió un perfil inválido.');
  return data.user;
}
