import { useCallback, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../hooks/useAuth';
import { getOrganizerReviews, getPublicProfile, type PublicProfile } from '../../services/profiles';
import { ApiError } from '../../services/api';
import type { ReviewPage } from '../../types/activity';
import { Button } from '../ui/Button';
import { BackButton } from '../ui/BackButton';
import { StarRating } from '../ui/StarRating';
import { colors } from '../ui/theme';
import { UserIdentity } from './UserIdentity';

export function UserProfileScreen({ userId }: { userId: string }) {
  const { session, expireSession } = useAuth();
  const token = session?.token ?? '';
  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [reviews, setReviews] = useState<ReviewPage | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const failed = useCallback((e: unknown, fallback: string) => {
    if (e instanceof ApiError && e.code === 'UNAUTHORIZED') expireSession();
    setError(e instanceof Error ? e.message : fallback);
  }, [expireSession]);
  const load = useCallback(async (isActive: () => boolean) => {
    setError(''); setProfile(null); setReviews(null);
    try {
      const [result, page] = await Promise.all([getPublicProfile(token, userId), getOrganizerReviews(token, userId)]);
      if (isActive()) { setProfile(result); setReviews(page); }
    } catch (e) { if (isActive()) failed(e, 'No se pudo cargar el perfil.'); }
  }, [token, userId, failed]);
  useFocusEffect(useCallback(() => { let active = true; void load(() => active); return () => { active = false; }; }, [load]));

  async function more() {
    if (!reviews || loadingMore) return;
    setLoadingMore(true);
    try {
      const page = await getOrganizerReviews(token, userId, reviews.reviews.length);
      setReviews(current => current && { ...page, reviews: [...current.reviews, ...page.reviews.filter(r => !current.reviews.some(c => c.activityId === r.activityId && c.reviewer.id === r.reviewer.id))] });
    } catch (e) { failed(e, 'No se pudieron cargar más reseñas.'); } finally { setLoadingMore(false); }
  }

  const summary = reviews?.summary;
  return <SafeAreaView style={s.screen}><ScrollView contentContainerStyle={s.content}>
    <BackButton />
    {error ? <><Text accessibilityRole="alert" style={s.error}>{error}</Text><Button title="Reintentar" onPress={() => { void load(() => true); }} /></> : !profile ? <ActivityIndicator color={colors.ink} /> : <>
      <View style={s.avatar}><Text style={s.initial}>{profile.displayName.slice(0, 1).toUpperCase()}</Text></View>
      <Text accessibilityRole="header" style={s.title}>{profile.displayName}</Text>
      {summary && <View style={s.ratingRow} accessibilityLabel={summary.count ? `Valoración promedio ${summary.average} de 5, ${summary.count} valoraciones` : 'Sin valoraciones'}>
        <StarRating value={Math.round(summary.average ?? 0)} size={20} />
        <Text style={s.ratingText}>{summary.count ? `${summary.average!.toFixed(1)} · ${summary.count} ${summary.count === 1 ? 'valoración' : 'valoraciones'}` : 'Sin valoraciones todavía'}</Text>
      </View>}
      <Text style={s.heading}>Acerca de mí</Text><Text style={s.bio}>{profile.bio || 'Todavía no agregó una descripción.'}</Text>
      <Text style={s.heading}>Reseñas como organizador</Text>
      {reviews && !reviews.reviews.length && <Text style={s.bio}>Aún nadie ha valorado sus actividades.</Text>}
      {reviews?.reviews.map(review => <View key={`${review.activityId}-${review.reviewer.id}`} style={s.review}>
        <View style={s.reviewTop}><StarRating value={review.rating} size={16} /><Text style={s.date}>{new Date(review.createdAt).toLocaleDateString('es-PE')}</Text></View>
        <Text style={s.reviewActivity} numberOfLines={1}>{review.activityTitle}</Text>
        {review.comment && <Text style={s.bio}>{review.comment}</Text>}
        <UserIdentity userId={review.reviewer.id} name={review.reviewer.displayName} size={28} />
      </View>)}
      {reviews?.hasMore && <Button title={loadingMore ? 'Cargando…' : 'Ver más reseñas'} variant="secondary" disabled={loadingMore} onPress={() => { void more(); }} />}
      {session?.user.id === profile.id && <Button title="Editar mi perfil" onPress={() => router.navigate('/profile')} />}
    </>}
  </ScrollView></SafeAreaView>;
}
const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background }, content: { padding: 24, gap: 16 },
  avatar: { width: 88, height: 88, borderRadius: 44, backgroundColor: colors.softGreen, alignSelf: 'center', justifyContent: 'center', alignItems: 'center' }, initial: { color: colors.ink, fontWeight: '900', fontSize: 34 },
  title: { color: colors.ink, fontWeight: '900', fontSize: 28, textAlign: 'center' },
  ratingRow: { alignItems: 'center', gap: 2 }, ratingText: { color: colors.ink, fontWeight: '800' },
  heading: { color: colors.ink, fontWeight: '800', fontSize: 18, marginTop: 6 }, bio: { color: colors.muted, lineHeight: 23 },
  error: { color: colors.danger },
  review: { padding: 14, borderRadius: 16, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, gap: 6 },
  reviewTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, date: { color: colors.muted, fontSize: 12 },
  reviewActivity: { color: colors.text, fontWeight: '800' },
});
