import { request, ApiError } from './api.ts';
import { isReview } from './activities.ts';
import type { ReviewPage } from '../types/activity.ts';
export interface PublicProfile { id: string; displayName: string; bio: string; avatarUrl?: string | null }
export async function getPublicProfile(token: string, id: string): Promise<PublicProfile> {
  if (!/^[1-9]\d*$/.test(id)) throw new ApiError('INVALID_INPUT', 'Usuario inválido.');
  const data = await request(`/profiles/${id}`, { token }) as { profile?: PublicProfile } | null;
  const p = data?.profile;
  if (!p || p.id !== id || typeof p.displayName !== 'string' || typeof p.bio !== 'string') throw new ApiError('SERVER', 'Perfil inválido.');
  return p;
}

/** Reseñas recibidas como organizador, con promedio (incluye 0 estrellas) y cantidad. */
export async function getOrganizerReviews(token: string, id: string, offset = 0): Promise<ReviewPage> {
  if (!/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(offset) || offset < 0) throw new ApiError('INVALID_INPUT', 'Usuario inválido.');
  const data = await request(`/profiles/${id}/reviews?offset=${offset}`, { token }) as Partial<ReviewPage> | null;
  const summary = data?.summary;
  if (!data || !summary || !(summary.average === null || (typeof summary.average === 'number' && summary.average >= 0 && summary.average <= 5)) ||
    !Number.isInteger(summary.count) || summary.count < 0 || !Array.isArray(data.reviews) || !data.reviews.every(isReview) || typeof data.hasMore !== 'boolean') {
    throw new ApiError('SERVER', 'Reseñas inválidas.');
  }
  return data as ReviewPage;
}
