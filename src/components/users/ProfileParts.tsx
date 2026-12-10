import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { ReviewPage } from '../../types/activity';
import { Button } from '../ui/Button';
import { StarRating } from '../ui/StarRating';
import { colors } from '../ui/theme';
import { UserIdentity } from './UserIdentity';

/** Cabecera común del perfil: igual para el propio y para el de otras personas. */
export function ProfileHeader({ name, summary, children }: { name: string; summary: ReviewPage['summary'] | undefined; children?: ReactNode }) {
  return <View style={styles.header}>
    <View style={styles.avatar}><Text style={styles.initial}>{name.trim().slice(0, 1).toLocaleUpperCase() || 'S'}</Text></View>
    <Text accessibilityRole="header" style={styles.name}>{name}</Text>
    {summary && <View style={styles.rating} accessibilityLabel={summary.count ? `Valoración promedio ${summary.average} de 5, ${summary.count} valoraciones` : 'Sin valoraciones'}>
      <StarRating value={Math.round(summary.average ?? 0)} size={20} />
      <Text style={styles.ratingText}>{summary.count ? `${summary.average!.toFixed(1)} · ${summary.count} ${summary.count === 1 ? 'valoración' : 'valoraciones'}` : 'Sin valoraciones todavía'}</Text>
    </View>}
    {children}
  </View>;
}

export function ProfileBio({ bio, emptyText }: { bio: string; emptyText: string }) {
  return <View style={styles.section}>
    <Text style={styles.heading}>Acerca de mí</Text>
    <Text style={styles.muted}>{bio || emptyText}</Text>
  </View>;
}

/** Reseñas recibidas como organizador, con paginación. */
export function ReviewList({ page, emptyText, loadingMore, onMore }: { page: ReviewPage | null; emptyText: string; loadingMore: boolean; onMore: () => void }) {
  if (!page) return null;
  return <View style={styles.list}>
    {!page.reviews.length && <Text style={styles.empty}>{emptyText}</Text>}
    {page.reviews.map(review => <View key={`${review.activityId}-${review.reviewer.id}`} style={styles.review}>
      <View style={styles.reviewTop}><StarRating value={review.rating} size={16} /><Text style={styles.date}>{new Date(review.createdAt).toLocaleDateString('es-PE')}</Text></View>
      <Text style={styles.reviewActivity} numberOfLines={1}>{review.activityTitle}</Text>
      {review.comment && <Text style={styles.muted}>{review.comment}</Text>}
      <UserIdentity userId={review.reviewer.id} name={review.reviewer.displayName} size={28} />
    </View>)}
    {page.hasMore && <Button title={loadingMore ? 'Cargando…' : 'Ver más reseñas'} variant="secondary" disabled={loadingMore} onPress={onMore} />}
  </View>;
}

const styles = StyleSheet.create({
  header: { alignItems: 'center', gap: 8 },
  avatar: { width: 88, height: 88, borderRadius: 44, backgroundColor: colors.softGreen, justifyContent: 'center', alignItems: 'center' },
  initial: { color: colors.ink, fontWeight: '900', fontSize: 34 },
  name: { color: colors.ink, fontWeight: '900', fontSize: 28, textAlign: 'center' },
  rating: { alignItems: 'center', gap: 2 }, ratingText: { color: colors.ink, fontWeight: '800' },
  section: { gap: 6 }, heading: { color: colors.ink, fontWeight: '900', fontSize: 18 }, muted: { color: colors.muted, lineHeight: 23 },
  list: { gap: 12 }, empty: { color: colors.muted, lineHeight: 22, textAlign: 'center', paddingVertical: 18 },
  review: { padding: 14, borderRadius: 16, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, gap: 6 },
  reviewTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, date: { color: colors.muted, fontSize: 12 },
  reviewActivity: { color: colors.text, fontWeight: '800' },
});
