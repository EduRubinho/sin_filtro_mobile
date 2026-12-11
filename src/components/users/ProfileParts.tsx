import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { ReviewPage } from '../../types/activity';
import { Pill } from '../ui/AppHeader';
import { StarRating } from '../ui/StarRating';
import { colors, shadow } from '../ui/theme';
import { Avatar } from '../ui/Avatar';
import { UserIdentity } from './UserIdentity';

/** Tarjeta de cabecera del perfil: igual para el propio y para el de otras personas. */
export function ProfileHeader({ name, avatarUrl, summary, stats, children }: { name: string; avatarUrl?: string | null; summary: ReviewPage['summary'] | undefined; stats?: { value: string; label: string }[]; children?: ReactNode }) {
  return <View style={styles.headerCard}>
    <View style={styles.cover} />
    <View style={styles.avatarRing}><Avatar name={name} url={avatarUrl} size={94} style={styles.avatar} /></View>
    <Text accessibilityRole="header" style={styles.name}>{name}</Text>
    {summary && <View style={styles.rating} accessibilityLabel={summary.count ? `Valoración promedio ${summary.average} de 5, ${summary.count} valoraciones` : 'Sin valoraciones'}>
      <StarRating value={Math.round(summary.average ?? 0)} size={20} />
      <Text style={styles.ratingText}>{summary.count ? `${summary.average!.toFixed(1)} · ${summary.count} ${summary.count === 1 ? 'valoración' : 'valoraciones'}` : 'Sin valoraciones todavía'}</Text>
    </View>}
    {stats && <View style={styles.stats}>{stats.map((stat, index) => <View key={stat.label} style={[styles.stat, index > 0 && styles.statDivider]}>
      <Text style={styles.statValue}>{stat.value}</Text><Text style={styles.statLabel}>{stat.label}</Text>
    </View>)}</View>}
    {children}
  </View>;
}

export function ProfileBio({ bio, emptyText }: { bio: string; emptyText: string }) {
  return <View style={styles.card}>
    <Text style={styles.cardLabel}>Acerca de mí</Text>
    <Text style={[styles.bio, !bio && styles.muted]}>{bio || emptyText}</Text>
  </View>;
}

/** Reseñas recibidas como organizador, con paginación. */
export function ReviewList({ page, emptyText, loadingMore, onMore }: { page: ReviewPage | null; emptyText: string; loadingMore: boolean; onMore: () => void }) {
  if (!page) return null;
  return <View style={styles.list}>
    {!page.reviews.length && <View style={styles.emptyCard}><Text style={styles.emptyStar}>★</Text><Text style={styles.empty}>{emptyText}</Text></View>}
    {page.reviews.map(review => <View key={`${review.activityId}-${review.reviewer.id}`} style={styles.review}>
      <View style={styles.reviewTop}><StarRating value={review.rating} size={16} /><Text style={styles.date}>{new Date(review.createdAt).toLocaleDateString('es-PE')}</Text></View>
      <Text style={styles.reviewActivity} numberOfLines={1}>{review.activityTitle}</Text>
      {review.comment && <Text style={styles.comment}>“{review.comment}”</Text>}
      <View style={styles.reviewer}><UserIdentity userId={review.reviewer.id} name={review.reviewer.displayName} avatarUrl={review.reviewer.avatarUrl} size={32} /></View>
    </View>)}
    {page.hasMore && <Pill title={loadingMore ? 'Cargando…' : 'Ver más reseñas'} variant="outline" busy={loadingMore} onPress={onMore} />}
  </View>;
}

const styles = StyleSheet.create({
  headerCard: { alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingBottom: 18, borderRadius: 26, backgroundColor: colors.surface, overflow: 'hidden', ...shadow },
  cover: { position: 'absolute', top: 0, left: 0, right: 0, height: 64, backgroundColor: colors.softCoral },
  avatarRing: { marginTop: 18, width: 100, height: 100, borderRadius: 50, padding: 3, backgroundColor: colors.coral },
  avatar: { borderWidth: 3, borderColor: colors.surface },
  name: { color: colors.text, fontWeight: '900', fontSize: 26, letterSpacing: -0.5, textAlign: 'center' },
  rating: { alignItems: 'center', gap: 2 }, ratingText: { color: colors.muted, fontWeight: '700', fontSize: 13 },
  stats: { flexDirection: 'row', alignSelf: 'stretch', marginTop: 6, paddingVertical: 10, borderRadius: 18, backgroundColor: '#FFF8F5' },
  stat: { flex: 1, alignItems: 'center' }, statDivider: { borderLeftWidth: 1, borderLeftColor: '#F3E3DB' },
  statValue: { color: colors.text, fontSize: 19, fontWeight: '900' }, statLabel: { color: colors.muted, fontSize: 12, marginTop: 1 },
  card: { padding: 16, borderRadius: 22, backgroundColor: colors.surface, gap: 6, ...shadow },
  cardLabel: { color: colors.coral, fontSize: 11, fontWeight: '900', letterSpacing: 0.6, textTransform: 'uppercase' },
  bio: { color: colors.text, fontSize: 15, lineHeight: 22 }, muted: { color: colors.muted },
  list: { gap: 12 },
  emptyCard: { alignItems: 'center', padding: 22, borderRadius: 22, backgroundColor: colors.surface, gap: 6, ...shadow },
  emptyStar: { color: colors.coral, fontSize: 28 }, empty: { color: colors.muted, lineHeight: 21, textAlign: 'center' },
  review: { padding: 16, borderRadius: 22, backgroundColor: colors.surface, gap: 6, ...shadow },
  reviewTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, date: { color: colors.muted, fontSize: 12 },
  reviewActivity: { color: colors.text, fontWeight: '900', fontSize: 16 },
  comment: { color: colors.text, fontSize: 15, lineHeight: 21, fontStyle: 'italic' },
  reviewer: { marginTop: 4, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#F1ECE6' },
});
