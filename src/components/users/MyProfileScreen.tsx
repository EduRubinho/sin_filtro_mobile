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
import { BrandMark } from '../ui/BrandMark';
import { Button } from '../ui/Button';
import { colors } from '../ui/theme';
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

  return <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
    <ScrollView contentContainerStyle={styles.content}>
      <BrandMark compact />
      {error && !profile ? <><Text accessibilityRole="alert" style={styles.error}>{error}</Text><Button title="Reintentar" onPress={() => { void reload(); }} /></>
        : !profile ? <ActivityIndicator color={colors.ink} style={styles.loading} /> : <>
          <ProfileHeader name={name} summary={reviews?.summary}>
            <Pressable accessibilityRole="button" onPress={() => router.push('/edit-profile')} style={({ pressed }) => [styles.edit, pressed && styles.pressed]}>
              <Text style={styles.editText}>Editar perfil</Text>
            </Pressable>
          </ProfileHeader>
          <ProfileBio bio={profile.bio} emptyText="Agrega una descripción para que te conozcan." />

          <View style={styles.section}>
            <Text style={styles.heading}>Reseñas</Text>
            <View style={styles.tabs}>
              <TabButton title={`Recibidas${reviews ? ` (${reviews.summary.count})` : ''}`} active={tab === 'received'} onPress={() => setTab('received')} />
              <TabButton title="Por valorar" count={pendingCount} active={tab === 'pending'} onPress={() => setTab('pending')} />
            </View>
            {tab === 'received'
              ? <ReviewList page={reviews} emptyText="Cuando alguien valore una actividad que organizaste, aparecerá aquí." loadingMore={loadingMore} onMore={() => { void loadMore(); }} />
              : <PendingList items={pending} error={pendingError} onRetry={() => { void loadPending(); }}
                onReview={item => setTarget({ activityId: item.activityId, title: item.title, organizerName: item.organizer.displayName, initial: null })} />}
          </View>
        </>}
      <Button title={busy ? 'Cerrando sesión…' : 'Cerrar sesión'} variant="secondary" disabled={busy} onPress={logout} />
    </ScrollView>
    <ReviewSheet target={target} onClose={() => setTarget(null)} onSaved={activityId => {
      setPending(current => current?.filter(item => item.activityId !== activityId) ?? current);
    }} />
  </SafeAreaView>;
}

function TabButton({ title, count = 0, active, onPress }: { title: string; count?: number; active: boolean; onPress: () => void }) {
  return <Pressable accessibilityRole="tab" accessibilityState={{ selected: active }} accessibilityLabel={count ? `${title}, ${count} pendientes` : title}
    onPress={onPress} style={[styles.tab, active && styles.tabActive]}>
    <Text style={[styles.tabText, active && styles.tabTextActive]}>{title}</Text>
    {count > 0 && <View style={styles.count}><Text style={styles.countText}>{count > 99 ? '99+' : count}</Text></View>}
  </Pressable>;
}

function PendingList({ items, error, onRetry, onReview }: { items: PendingReview[] | null; error: string; onRetry: () => void; onReview: (item: PendingReview) => void }) {
  if (error) return <><Text accessibilityRole="alert" style={styles.error}>{error}</Text><Button title="Reintentar" variant="secondary" onPress={onRetry} /></>;
  if (!items) return <ActivityIndicator color={colors.ink} />;
  if (!items.length) return <Text style={styles.empty}>No tienes valoraciones pendientes. Cuando asistas a una actividad y termine, podrás valorar a quien la organizó.</Text>;
  return <View style={styles.pendingList}>{items.map(item => <View key={item.activityId} style={styles.pending}>
    <Pressable accessibilityRole="button" accessibilityLabel={`Ver ${item.title}`} onPress={() => router.push(`/activity/${item.activityId}`)} style={styles.pendingMain}>
      <ActivityImage path={item.thumbUrl} style={styles.thumb} />
      <View style={styles.pendingInfo}>
        <Text numberOfLines={2} style={styles.pendingTitle}>{item.title}</Text>
        <Text numberOfLines={1} style={styles.pendingMeta}>Organizó {item.organizer.displayName}</Text>
        <Text style={styles.pendingMeta}>{new Date(item.endsAt).toLocaleDateString('es-PE', { day: 'numeric', month: 'short' })}</Text>
      </View>
    </Pressable>
    <Pressable accessibilityRole="button" accessibilityLabel={`Valorar a ${item.organizer.displayName}`} onPress={() => onReview(item)}
      style={({ pressed }) => [styles.rate, pressed && styles.pressed]}>
      <Text style={styles.rateText}>★ Valorar</Text>
    </Pressable>
  </View>)}</View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background }, content: { padding: 24, paddingBottom: 36, gap: 20 },
  loading: { marginVertical: 40 }, error: { color: colors.danger, lineHeight: 20 },
  edit: { marginTop: 6, minHeight: 40, paddingHorizontal: 20, borderRadius: 20, borderWidth: 1, borderColor: colors.ink, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  editText: { color: colors.ink, fontWeight: '800' }, pressed: { opacity: 0.7 },
  section: { gap: 12 }, heading: { color: colors.ink, fontWeight: '900', fontSize: 18 },
  tabs: { flexDirection: 'row', backgroundColor: '#EAE8E1', borderRadius: 16, padding: 4 },
  tab: { flex: 1, minHeight: 42, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', borderRadius: 13 },
  tabActive: { backgroundColor: colors.ink }, tabText: { color: colors.muted, fontWeight: '800', fontSize: 13 }, tabTextActive: { color: '#FFFFFF' },
  count: { minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 5, backgroundColor: colors.coral, alignItems: 'center', justifyContent: 'center' },
  countText: { color: '#FFFFFF', fontSize: 11, fontWeight: '900' },
  empty: { color: colors.muted, lineHeight: 22, textAlign: 'center', paddingVertical: 18 },
  pendingList: { gap: 12 },
  pending: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderRadius: 18, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  pendingMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  thumb: { width: 56, height: 56, borderRadius: 12, backgroundColor: colors.softGreen },
  pendingInfo: { flex: 1, gap: 2 }, pendingTitle: { color: colors.text, fontWeight: '900', fontSize: 15 }, pendingMeta: { color: colors.muted, fontSize: 12 },
  rate: { minHeight: 40, paddingHorizontal: 12, borderRadius: 12, backgroundColor: colors.coral, alignItems: 'center', justifyContent: 'center' },
  rateText: { color: '#FFFFFF', fontWeight: '900', fontSize: 13 },
});
