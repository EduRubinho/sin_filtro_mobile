import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../hooks/useAuth';
import { useOrganizerProfile } from '../../hooks/useOrganizerProfile';
import { getPendingReviews } from '../../services/activities';
import { ApiError } from '../../services/api';
import type { PendingReview } from '../../types/activity';
import { ActivityImage } from '../activities/ActivityImage';
import { ReviewSheet, type ReviewTarget } from '../reviews/ReviewSheet';
import { AppHeader, Chip, ChipRow, Pill, SheetBody, pressedChip } from '../ui/AppHeader';
import { ProfileIcon } from '../ui/Icons';
import { colors, shadow } from '../ui/theme';
import { ProfileBio, ProfileHeader, ReviewList } from './ProfileParts';

type Tab = 'received' | 'pending';

/** Pestaña Perfil: se ve como el perfil público, con edición y valoraciones pendientes. */
export function MyProfileScreen() {
  const { session, expireSession, logout, busy } = useAuth();
  const userId = session?.user.id ?? '';
  const token = session?.token ?? '';
  const { profile, reviews, error, loadingMore, reload, loadMore } = useOrganizerProfile(userId);
  const [pending, setPending] = useState<PendingReview[] | null>(null);
  const [pendingError, setPendingError] = useState('');
  const [tab, setTab] = useState<Tab>('received');
  const [target, setTarget] = useState<ReviewTarget | null>(null);

  const loadPending = useCallback(async (isActive: () => boolean = () => true) => {
    setPendingError('');
    try { const items = await getPendingReviews(token); if (isActive()) setPending(items); }
    catch (caught) {
      if (caught instanceof ApiError && caught.code === 'UNAUTHORIZED') expireSession();
      if (isActive()) setPendingError(caught instanceof Error ? caught.message : 'No se pudieron cargar tus valoraciones pendientes.');
    }
  }, [expireSession, token]);
  useFocusEffect(useCallback(() => { let active = true; void loadPending(() => active); return () => { active = false; }; }, [loadPending]));

  const name = profile?.displayName ?? session?.user.profile.displayName ?? 'Usuario';
  const pendingCount = pending?.length ?? 0;
  const summary = reviews?.summary;
  const subtitle = summary?.count ? `★ ${summary.average!.toFixed(1)} · ${summary.count} ${summary.count === 1 ? 'valoración' : 'valoraciones'}` : 'Tu perfil público';

  return <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
    <AppHeader icon={<ProfileIcon color={colors.coral} filled size={22} />} title="Mi perfil" subtitle={subtitle} showProfile={false}
      onRefresh={() => { void reload(); void loadPending(); }} />
    <SheetBody><ScrollView contentContainerStyle={styles.content}>
      {error && !profile ? <><Text accessibilityRole="alert" style={styles.error}>{error}</Text><Pill title="Reintentar" onPress={() => { void reload(); }} /></>
        : !profile ? <ActivityIndicator color={colors.coral} style={styles.loading} /> : <>
          <ProfileHeader name={name} avatarUrl={session?.user.profile.avatarUrl} summary={summary} stats={[
            { value: summary?.count ? summary.average!.toFixed(1) : '–', label: 'Valoración' },
            { value: String(summary?.count ?? 0), label: 'Reseñas' },
            { value: pending ? String(pendingCount) : '–', label: 'Por valorar' },
          ]}>
            <View style={styles.headerActions}><Pill title="✎  Editar perfil" onPress={() => router.push('/edit-profile')} /></View>
          </ProfileHeader>
          <ProfileBio bio={profile.bio} emptyText="Agrega una descripción para que te conozcan." />

          <View style={styles.section}>
            <Text style={styles.heading}>Reseñas</Text>
            <View style={styles.chips}>
              <ChipRow>
                <Chip label="Recibidas" count={reviews ? reviews.summary.count : undefined} active={tab === 'received'} onPress={() => setTab('received')} />
                <Chip label="Por valorar" count={pendingCount || undefined} active={tab === 'pending'} onPress={() => setTab('pending')} />
              </ChipRow>
            </View>
            {tab === 'received'
              ? <ReviewList page={reviews} emptyText="Cuando alguien valore una actividad que organizaste, aparecerá aquí." loadingMore={loadingMore} onMore={() => { void loadMore(); }} />
              : <PendingList items={pending} error={pendingError} onRetry={() => { void loadPending(); }}
                onReview={item => setTarget({ activityId: item.activityId, title: item.title, organizerName: item.organizer.displayName, initial: null })} />}
          </View>
        </>}
      <Pill title={busy ? 'Cerrando sesión…' : 'Cerrar sesión'} variant="danger" busy={busy} onPress={logout} />
    </ScrollView></SheetBody>
    <ReviewSheet target={target} onClose={() => setTarget(null)} onSaved={activityId => {
      setPending(current => current?.filter(item => item.activityId !== activityId) ?? current);
    }} />
  </SafeAreaView>;
}

function PendingList({ items, error, onRetry, onReview }: { items: PendingReview[] | null; error: string; onRetry: () => void; onReview: (item: PendingReview) => void }) {
  if (error) return <><Text accessibilityRole="alert" style={styles.error}>{error}</Text><Pill title="Reintentar" variant="outline" onPress={onRetry} /></>;
  if (!items) return <ActivityIndicator color={colors.coral} />;
  if (!items.length) return <View style={styles.emptyCard}><Text style={styles.emptyStar}>★</Text><Text style={styles.empty}>No tienes valoraciones pendientes. Cuando asistas a una actividad y termine, podrás valorar a quien la organizó.</Text></View>;
  return <View style={styles.pendingList}>{items.map(item => <View key={item.activityId} style={styles.pending}>
    <Pressable accessibilityRole="button" accessibilityLabel={`Ver ${item.title}`} onPress={() => router.push(`/activity/${item.activityId}`)}
      style={({ pressed }) => [styles.pendingMain, pressed && { opacity: 0.85 }]}>
      <ActivityImage path={item.thumbUrl} style={styles.thumb} />
      <View style={styles.pendingInfo}>
        <Text numberOfLines={2} style={styles.pendingTitle}>{item.title}</Text>
        <Text numberOfLines={1} style={styles.pendingMeta}>Organizó {item.organizer.displayName}</Text>
        <Text style={styles.pendingMeta}>{new Date(item.endsAt).toLocaleDateString('es-PE', { day: 'numeric', month: 'short' })}</Text>
      </View>
    </Pressable>
    <Pressable accessibilityRole="button" accessibilityLabel={`Valorar a ${item.organizer.displayName}`} onPress={() => onReview(item)}
      style={({ pressed }) => [styles.rate, pressed && pressedChip]}>
      <Text style={styles.rateText}>★ Valorar</Text>
    </Pressable>
  </View>)}</View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface }, content: { paddingHorizontal: 18, paddingTop: 12, paddingBottom: 36, gap: 16 },
  loading: { marginVertical: 40 }, error: { color: colors.danger, lineHeight: 20, textAlign: 'center' },
  headerActions: { marginTop: 8 },
  section: { gap: 10 }, heading: { color: colors.text, fontSize: 19, fontWeight: '800', letterSpacing: -0.3, marginLeft: 2 },
  chips: { marginHorizontal: -18 },
  emptyCard: { alignItems: 'center', padding: 22, borderRadius: 22, backgroundColor: colors.surface, gap: 6, ...shadow },
  emptyStar: { color: colors.coral, fontSize: 28 }, empty: { color: colors.muted, lineHeight: 21, textAlign: 'center' },
  pendingList: { gap: 12 },
  pending: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderRadius: 22, backgroundColor: colors.surface, ...shadow },
  pendingMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  thumb: { width: 64, height: 64, borderRadius: 16, backgroundColor: colors.softGreen },
  pendingInfo: { flex: 1, gap: 2 }, pendingTitle: { color: colors.text, fontWeight: '900', fontSize: 15 }, pendingMeta: { color: colors.muted, fontSize: 12 },
  rate: { minHeight: 40, paddingHorizontal: 14, borderRadius: 20, backgroundColor: colors.coral, alignItems: 'center', justifyContent: 'center' },
  rateText: { color: '#FFFFFF', fontWeight: '900', fontSize: 13 },
});
