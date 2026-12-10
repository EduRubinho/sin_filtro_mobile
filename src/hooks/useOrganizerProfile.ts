import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { useAuth } from './useAuth';
import { ApiError } from '../services/api';
import { getOrganizerReviews, getPublicProfile, type PublicProfile } from '../services/profiles';
import type { ReviewPage } from '../types/activity';

/** Perfil visible y reseñas recibidas como organizador; se recarga al volver a la pantalla. */
export function useOrganizerProfile(userId: string) {
  const { session, expireSession } = useAuth();
  const token = session?.token ?? '';
  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [reviews, setReviews] = useState<ReviewPage | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');

  const failed = useCallback((caught: unknown, fallback: string) => {
    if (caught instanceof ApiError && caught.code === 'UNAUTHORIZED') expireSession();
    setError(caught instanceof Error ? caught.message : fallback);
  }, [expireSession]);

  const load = useCallback(async (isActive: () => boolean = () => true) => {
    setError('');
    try {
      const [result, page] = await Promise.all([getPublicProfile(token, userId), getOrganizerReviews(token, userId)]);
      if (isActive()) { setProfile(result); setReviews(page); }
    } catch (caught) { if (isActive()) failed(caught, 'No se pudo cargar el perfil.'); }
  }, [token, userId, failed]);

  useFocusEffect(useCallback(() => { let active = true; void load(() => active); return () => { active = false; }; }, [load]));

  const loadMore = useCallback(async () => {
    if (!reviews || loadingMore) return;
    setLoadingMore(true);
    try {
      const page = await getOrganizerReviews(token, userId, reviews.reviews.length);
      setReviews(current => current && { ...page, reviews: [...current.reviews, ...page.reviews.filter(review =>
        !current.reviews.some(known => known.activityId === review.activityId && known.reviewer.id === review.reviewer.id))] });
    } catch (caught) { failed(caught, 'No se pudieron cargar más reseñas.'); } finally { setLoadingMore(false); }
  }, [failed, loadingMore, reviews, token, userId]);

  return { profile, reviews, error, loadingMore, reload: load, loadMore };
}
