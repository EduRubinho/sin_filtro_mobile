import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../hooks/useAuth';
import { cancelActivity, getMyPlans, leaveActivity } from '../../services/activities';
import { ApiError } from '../../services/api';
import type { UserPlan, UserPlans, UserPlanStatus } from '../../types/activity';
import { AppHeader, Chip, ChipRow, pressedChip } from '../ui/AppHeader';
import { ChatIcon, PlansIcon } from '../ui/Icons';
import { colors, shadow } from '../ui/theme';
import { ActivityImage } from './ActivityImage';
import { ReviewSheet, type ReviewTarget } from '../reviews/ReviewSheet';

const emptyPlans: UserPlans = { organized: [], participating: [] };
type Scope = 'organized' | 'participating';
type Filter = 'published' | 'completed' | 'cancelled';

export function PlansScreen() {
  const { session, expireSession } = useAuth();
  const token = session?.token ?? '';
  const [plans, setPlans] = useState<UserPlans>(emptyPlans);
  const [scope, setScope] = useState<Scope>('organized');
  const [filter, setFilter] = useState<Filter>('published');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [actingId, setActingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [clock, setClock] = useState(() => Date.now());
  const [reviewTarget, setReviewTarget] = useState<ReviewTarget | null>(null);

  const load = useCallback(async (refresh = false) => {
    if (refresh) setRefreshing(true);
    setError(null);
    try { setPlans(await getMyPlans(token)); }
    catch (caught) {
      if (caught instanceof ApiError && caught.code === 'UNAUTHORIZED') expireSession();
      setError(caught instanceof Error ? caught.message : 'No se pudieron cargar tus planes.');
    } finally { setLoading(false); setRefreshing(false); }
  }, [expireSession, token]);

  useFocusEffect(useCallback(() => { setClock(Date.now()); void load(); }, [load]));

  const source = scope === 'organized' ? plans.organized : plans.participating;
  const visible = useMemo(() => source.filter(plan => plan.status === filter), [filter, source]);
  const toReview = plans.participating.filter(plan => plan.review.canReview && !plan.review.mine).length;
  const showingFinished = scope === 'participating' && filter === 'completed';

  async function perform(plan: UserPlan, action: 'leave' | 'cancel') {
    if (actingId) return;
    setActingId(plan.id); setError(null);
    try {
      if (action === 'leave') await leaveActivity(token, plan.id);
      else await cancelActivity(token, plan.id);
      await load(true);
    } catch (caught) {
      if (caught instanceof ApiError && caught.code === 'UNAUTHORIZED') expireSession();
      setError(caught instanceof Error ? caught.message : 'No se pudo completar la operación.');
    } finally { setActingId(null); }
  }

  function confirm(plan: UserPlan, action: 'leave' | 'cancel') {
    const leaving = action === 'leave';
    Alert.alert(leaving ? 'Retirarte de la actividad' : 'Cancelar actividad', leaving
      ? 'Tu plaza volverá a quedar disponible.'
      : 'Los participantes podrán ver que la actividad fue cancelada, pero ya no podrán unirse.', [
      { text: 'Volver', style: 'cancel' },
      { text: leaving ? 'Retirarme' : 'Cancelar actividad', style: 'destructive', onPress: () => { void perform(plan, action); } },
    ]);
  }

  const subtitle = `${plans.organized.length} organizas · ${plans.participating.length} participas`;

  return <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
    <AppHeader icon={<PlansIcon color={colors.coral} filled size={22} />} title="Mis planes" subtitle={loading ? 'Cargando tus planes…' : subtitle}
      onRefresh={() => { void load(true); }} refreshing={refreshing} />
    <View style={styles.body}>
      <ChipRow>
        <Chip label="Organizo" count={plans.organized.length} active={scope === 'organized'} onPress={() => setScope('organized')} />
        <Chip label="Participo" count={plans.participating.length} active={scope === 'participating'} onPress={() => setScope('participating')} />
      </ChipRow>
      <ChipRow>
        <Chip role="radio" label="Próximas" active={filter === 'published'} onPress={() => setFilter('published')} />
        <Chip role="radio" label="Finalizadas" active={filter === 'completed'} onPress={() => setFilter('completed')} />
        <Chip role="radio" label="Canceladas" active={filter === 'cancelled'} onPress={() => setFilter('cancelled')} />
      </ChipRow>

      {toReview > 0 && !showingFinished && <Pressable accessibilityRole="button" onPress={() => { setScope('participating'); setFilter('completed'); }}
        style={({ pressed }) => [styles.reviewBanner, pressed && pressedChip]}>
        <View style={styles.reviewBannerIcon}><Text style={styles.reviewBannerStar}>★</Text></View>
        <View style={{ flex: 1 }}>
          <Text style={styles.reviewBannerText}>{toReview === 1 ? 'Tienes 1 actividad por valorar' : `Tienes ${toReview} actividades por valorar`}</Text>
          <Text style={styles.reviewBannerSub}>Cuéntale al organizador qué tal estuvo</Text>
        </View>
        <View style={styles.seeAll}><Text style={styles.seeAllText}>Ver</Text></View>
      </Pressable>}
      {error && <View style={styles.errorBox}><Text accessibilityRole="alert" style={styles.error}>{error}</Text></View>}
      <FlatList data={loading ? [] : visible} keyExtractor={plan => `${plan.relation}-${plan.id}`}
        contentContainerStyle={[styles.list, !visible.length && styles.emptyList]} refreshing={refreshing} onRefresh={() => { void load(true); }}
        ListHeaderComponent={!loading && visible.length ? <Text style={styles.sectionTitle}>{sectionTitle(filter, visible.length)}</Text> : undefined}
        ListEmptyComponent={loading ? <View style={styles.center}><ActivityIndicator color={colors.coral} /><Text style={styles.emptyText}>Cargando tus planes…</Text></View>
          : <View style={styles.emptyCard}>
            <View style={styles.emptyIcon}><PlansIcon color={colors.coral} size={28} /></View>
            <Text style={styles.emptyTitle}>No hay actividades aquí</Text>
            <Text style={styles.emptyText}>{emptyMessage(scope, filter)}</Text>
            {filter === 'published' && scope === 'organized' && <Pressable accessibilityRole="button" onPress={() => router.push('/publish')} style={({ pressed }) => [styles.primary, pressed && pressedChip]}><Text style={styles.primaryText}>＋  Crear actividad</Text></Pressable>}
          </View>}
        renderItem={({ item }) => <PlanCard plan={item} now={clock} busy={actingId === item.id} onOpen={() => router.push(`/activity/${item.id}`)}
          onChat={() => router.push(`/activity/${item.id}/chat`)} onEdit={() => router.push(`/activity/${item.id}/edit`)} onLeave={() => confirm(item, 'leave')} onCancel={() => confirm(item, 'cancel')}
          onReview={() => setReviewTarget({ activityId: item.id, title: item.title, initial: item.review.mine })} />}
      />
    </View>
    <ReviewSheet target={reviewTarget} onClose={() => setReviewTarget(null)} onSaved={(activityId, review) => setPlans(current => ({
      ...current, participating: current.participating.map(plan => plan.id === activityId ? { ...plan, review: { ...plan.review, mine: review } } : plan),
    }))} />
  </SafeAreaView>;
}

function PlanCard({ plan, now, busy, onOpen, onChat, onEdit, onLeave, onCancel, onReview }: { plan: UserPlan; now: number; busy: boolean; onOpen: () => void; onChat: () => void; onEdit: () => void; onLeave: () => void; onCancel: () => void; onReview: () => void }) {
  const published = plan.status === 'published';
  const live = published && Date.parse(plan.startsAt) <= now;
  const status = published ? live ? 'En curso' : 'Próxima' : plan.status === 'completed' ? 'Finalizada' : 'Cancelada';
  const organizer = plan.relation === 'organizer';
  const people = `${plan.participantCount}${plan.capacity === null ? '' : `/${plan.capacity}`}`;
  return <View style={[styles.card, busy && styles.disabled]}>
    <Pressable accessibilityRole="button" accessibilityLabel={`Ver ${plan.title}`} disabled={busy} onPress={onOpen} style={({ pressed }) => [styles.cardMain, pressed && styles.cardPressed]}>
      <View style={styles.imageWrap}>
        <ActivityImage path={plan.thumbUrl} style={styles.image} />
        <View style={[styles.statusTag, live && styles.statusLive, plan.status === 'cancelled' && styles.statusCancelled, plan.status === 'completed' && styles.statusDone]}>
          {live && <View style={styles.liveDot} />}
          <Text style={[styles.statusText, (live || plan.status !== 'published') && styles.statusTextLight]}>{status}</Text>
        </View>
      </View>
      <View style={styles.cardBody}>
        <Text style={styles.relation}>{organizer ? 'Organizas' : 'Participas'}</Text>
        <Text numberOfLines={2} style={styles.cardTitle}>{plan.title}</Text>
        <Text numberOfLines={1} style={styles.meta}>{formatDate(plan.startsAt)}</Text>
        <Text numberOfLines={1} style={styles.place}>{plan.locationName}</Text>
        <View style={styles.cardFooter}>
          <View style={styles.peopleBox}><Text style={styles.peopleCount}>{people}</Text><Text style={styles.peopleLabel}>participantes</Text></View>
          {plan.chatAvailable && <RoundButton label={plan.unreadCount ? `Chat, ${plan.unreadCount} sin leer` : plan.chatReadOnly ? 'Ver chat' : 'Abrir chat'} disabled={busy} onPress={onChat} badge={plan.unreadCount}>
            <ChatIcon color={colors.coral} background={colors.softCoral} />
          </RoundButton>}
          <View style={styles.roundStrong}><Text style={styles.roundArrow}>→</Text></View>
        </View>
      </View>
    </Pressable>
    {(plan.review.canReview || published) && <View style={styles.actions}>
      {plan.review.canReview && <Pressable accessibilityRole="button" disabled={busy} onPress={onReview}
        style={({ pressed }) => [styles.actionPill, !plan.review.mine && styles.actionPillStrong, pressed && pressedChip]}>
        <Text style={[styles.actionText, !plan.review.mine && styles.actionTextStrong]}>{plan.review.mine ? `★ ${plan.review.mine.rating}/5 · Editar valoración` : '★ Valorar al organizador'}</Text>
      </Pressable>}
      {published && organizer && <Pressable accessibilityRole="button" disabled={busy} onPress={onEdit} style={({ pressed }) => [styles.actionPill, pressed && pressedChip]}>
        <Text style={styles.actionText}>✎ Editar</Text>
      </Pressable>}
      {published && <Pressable accessibilityRole="button" disabled={busy} onPress={organizer ? onCancel : onLeave} style={({ pressed }) => [styles.actionPill, styles.dangerPill, pressed && pressedChip]}>
        <Text style={[styles.actionText, styles.dangerText]}>{busy ? 'Procesando…' : organizer ? 'Cancelar' : 'Retirarme'}</Text>
      </Pressable>}
    </View>}
  </View>;
}

function RoundButton({ label, disabled, onPress, badge = 0, children }: { label: string; disabled: boolean; onPress: () => void; badge?: number; children: ReactNode }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} hitSlop={4} onPress={event => { event.stopPropagation(); onPress(); }}
    style={({ pressed }) => [styles.round, pressed && pressedChip]}>
    {children}
    {badge > 0 && <View style={styles.badge}><Text style={styles.badgeText}>{badge > 99 ? '99+' : badge}</Text></View>}
  </Pressable>;
}

function formatDate(value: string) {
  return new Date(value).toLocaleString('es-PE', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
}

function sectionTitle(status: UserPlanStatus, count: number) {
  const noun = count === 1 ? 'actividad' : 'actividades';
  if (status === 'published') return `${count} ${noun} ${count === 1 ? 'próxima' : 'próximas'}`;
  if (status === 'completed') return `${count} ${noun} ${count === 1 ? 'finalizada' : 'finalizadas'}`;
  return `${count} ${noun} ${count === 1 ? 'cancelada' : 'canceladas'}`;
}

function emptyMessage(scope: Scope, status: UserPlanStatus) {
  if (status === 'published') return scope === 'organized' ? 'Crea una actividad y aparecerá en esta sección.' : 'Cuando te unas a una actividad aparecerá aquí.';
  if (status === 'completed') return 'Tus actividades finalizadas aparecerán aquí.';
  return 'No tienes actividades canceladas en esta sección.';
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  body: { flex: 1, backgroundColor: '#FFFDFB', borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingTop: 6,
    shadowColor: '#17352D', shadowOpacity: 0.08, shadowRadius: 14, shadowOffset: { width: 0, height: -4 }, elevation: 6 },
  list: { paddingHorizontal: 18, paddingTop: 4, paddingBottom: 28 }, emptyList: { flexGrow: 1 },
  sectionTitle: { color: colors.text, fontSize: 19, fontWeight: '800', letterSpacing: -0.3, marginBottom: 12, marginLeft: 2 },
  errorBox: { marginHorizontal: 18, marginBottom: 8, borderRadius: 14, padding: 11, backgroundColor: '#FFF2EF' }, error: { color: colors.danger, textAlign: 'center', fontSize: 13 },
  center: { flex: 1, minHeight: 240, alignItems: 'center', justifyContent: 'center', gap: 10 },
  emptyCard: { marginTop: 8, alignItems: 'center', padding: 24, borderRadius: 24, backgroundColor: colors.surface, ...shadow },
  emptyIcon: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.softCoral, alignItems: 'center', justifyContent: 'center' },
  emptyTitle: { color: colors.text, fontSize: 19, fontWeight: '900', marginTop: 14 }, emptyText: { color: colors.muted, fontSize: 14, lineHeight: 20, textAlign: 'center', marginTop: 6 },
  primary: { minHeight: 48, borderRadius: 24, backgroundColor: colors.coral, paddingHorizontal: 22, alignItems: 'center', justifyContent: 'center', marginTop: 18, ...shadow, shadowColor: colors.coral, shadowOpacity: 0.35 }, primaryText: { color: '#FFFFFF', fontWeight: '900', fontSize: 15 },

  reviewBanner: { flexDirection: 'row', alignItems: 'center', gap: 12, marginHorizontal: 18, marginBottom: 12, padding: 12, borderRadius: 20, backgroundColor: '#FFF8F5', borderWidth: 1.5, borderColor: colors.coral },
  reviewBannerIcon: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.softCoral, alignItems: 'center', justifyContent: 'center' },
  reviewBannerStar: { color: colors.coral, fontSize: 21, fontWeight: '900' },
  reviewBannerText: { color: colors.text, fontWeight: '900', fontSize: 15 }, reviewBannerSub: { color: colors.muted, fontSize: 12, marginTop: 1 },
  seeAll: { minHeight: 36, paddingHorizontal: 16, borderRadius: 18, justifyContent: 'center', backgroundColor: colors.coral }, seeAllText: { color: '#FFFFFF', fontWeight: '900' },

  card: { backgroundColor: colors.surface, borderRadius: 22, marginBottom: 14, ...shadow },
  cardMain: { flexDirection: 'row', height: 172 }, cardPressed: { opacity: 0.9 },
  imageWrap: { width: '40%', borderTopLeftRadius: 22, borderBottomLeftRadius: 22, overflow: 'hidden', backgroundColor: colors.softGreen },
  image: { position: 'absolute', width: '100%', height: '100%' },
  statusTag: { position: 'absolute', top: 8, left: 8, flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 10, backgroundColor: '#FFFFFFEE' },
  statusLive: { backgroundColor: colors.coral }, statusDone: { backgroundColor: '#3A2A33E6' }, statusCancelled: { backgroundColor: '#A63A32E6' },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#FFFFFF' },
  statusText: { color: colors.ink, fontSize: 11, fontWeight: '900' }, statusTextLight: { color: '#FFFFFF' },
  cardBody: { flex: 1, padding: 12, paddingLeft: 13 },
  relation: { color: colors.coral, fontSize: 11, fontWeight: '900', letterSpacing: 0.6, textTransform: 'uppercase' },
  cardTitle: { color: colors.text, fontSize: 17, lineHeight: 21, fontWeight: '900', marginTop: 3 },
  meta: { color: colors.text, fontSize: 13, fontWeight: '600', marginTop: 4, textTransform: 'capitalize' },
  place: { color: colors.muted, fontSize: 13, marginTop: 2 },
  cardFooter: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 'auto', paddingTop: 8 },
  peopleBox: { flex: 1 }, peopleCount: { color: colors.ink, fontSize: 16, fontWeight: '900' }, peopleLabel: { color: colors.muted, fontSize: 11 },
  round: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.softCoral, alignItems: 'center', justifyContent: 'center' },
  roundStrong: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.coral, alignItems: 'center', justifyContent: 'center' },
  roundArrow: { color: '#FFFFFF', fontSize: 19, fontWeight: '900', marginTop: -2 },
  badge: { position: 'absolute', top: -4, right: -4, minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 5, backgroundColor: colors.danger, borderWidth: 2, borderColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  badgeText: { color: '#FFFFFF', fontSize: 10, fontWeight: '900' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, padding: 10, borderTopWidth: 1, borderTopColor: '#F1ECE6' },
  actionPill: { flexGrow: 1, minHeight: 40, paddingHorizontal: 14, borderRadius: 20, backgroundColor: '#F6F2EC', alignItems: 'center', justifyContent: 'center' },
  actionPillStrong: { backgroundColor: colors.coral }, actionText: { color: colors.ink, fontSize: 13, fontWeight: '800' }, actionTextStrong: { color: '#FFFFFF', fontWeight: '900' },
  dangerPill: { backgroundColor: '#FFF2EF' }, dangerText: { color: colors.danger },
  disabled: { opacity: 0.55 },
});
