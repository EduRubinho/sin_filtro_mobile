import { UserIdentity } from '../users/UserIdentity';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../hooks/useAuth';
import { cancelActivity, getActivity, joinActivity, leaveActivity } from '../../services/activities';
import { ApiError } from '../../services/api';
import type { ActivityDetail } from '../../types/event';
import { Pill, pressedChip } from '../ui/AppHeader';
import { colors, shadow } from '../ui/theme';
import { AttendancePanel } from './AttendancePanel';
import { ActivityImage } from './ActivityImage';
import { BackButton } from '../ui/BackButton';
import { ChatIcon } from '../ui/Icons';
import { ReviewForm } from '../reviews/ReviewForm';
import { formatPrice } from '../../utils/format';
const statusLabels = { draft: 'Borrador', published: 'Publicada', cancelled: 'Cancelada', completed: 'Finalizada' } as const;

export function ActivityDetailScreen({ activityId }: { activityId: string }) {
  const { session, expireSession } = useAuth();
  const token = session?.token ?? '';
  const [activity, setActivity] = useState<ActivityDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try { setActivity(await getActivity(token, activityId)); }
    catch (caught) {
      if (caught instanceof ApiError && caught.code === 'UNAUTHORIZED') expireSession();
      setError(caught instanceof Error ? caught.message : 'No se pudo cargar la actividad.');
    } finally { setLoading(false); }
  }, [activityId, expireSession, token]);

  useFocusEffect(useCallback(() => {
    void load(); setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [load]));

  async function mutate(action: () => Promise<ActivityDetail>) {
    if (busy) return;
    setBusy(true); setError(null);
    try { setActivity(await action()); }
    catch (caught) {
      if (caught instanceof ApiError && caught.code === 'UNAUTHORIZED') expireSession();
      setError(caught instanceof Error ? caught.message : 'No se pudo completar la operación.');
    } finally { setBusy(false); }
  }

  if (loading && !activity) return <SafeAreaView style={styles.center}><ActivityIndicator color={colors.coral} /><Text style={styles.loadingText}>Cargando actividad…</Text></SafeAreaView>;
  if (!activity) return <SafeAreaView style={styles.center}><BackButton style={styles.errorBack} /><Text style={styles.error}>{error || 'Actividad no disponible.'}</Text><Pill title="Reintentar" onPress={() => { void load(); }} /></SafeAreaView>;

  const open = activity.status === 'published' && Date.parse(activity.endsAt) > now;
  const full = activity.availableSpots === 0;
  const live = open && Date.parse(activity.startsAt) <= now;
  const statusText = activity.status === 'published' ? (!open ? 'Finalizada' : live ? 'En curso' : 'Próxima') : statusLabels[activity.status];
  // Ambas fechas usan la zona del evento, no la configuración del teléfono.
  const scheduleFormatter = new Intl.DateTimeFormat('es-PE', {
    timeZone: activity.timeZone, day: 'numeric', month: 'short', year: 'numeric',
    hour: 'numeric', minute: '2-digit', hour12: true,
  });
  const confirmLeave = () => Alert.alert('Retirarte', 'Tu plaza volverá a quedar disponible.', [
    { text: 'Volver', style: 'cancel' },
    { text: 'Retirarme', style: 'destructive', onPress: () => { void mutate(() => leaveActivity(token, activity.id)); } },
  ]);
  const confirmCancel = () => Alert.alert('Cancelar actividad', 'Los participantes seguirán viendo el detalle, pero nadie podrá unirse.', [
    { text: 'Volver', style: 'cancel' },
    { text: 'Cancelar actividad', style: 'destructive', onPress: () => { void mutate(() => cancelActivity(token, activity.id)); } },
  ]);

  return <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.hero}>
        <HeroImages paths={activity.images.map(image => image.url)} />
        <BackButton floating style={styles.back} />
        <View style={[styles.status, live && styles.statusLive, !open && styles.statusDone]}>
          {live && <View style={styles.liveDot} />}
          <Text style={[styles.statusText, (live || !open) && styles.statusTextLight]}>{statusText}</Text>
        </View>
      </View>

      <View style={styles.sheet}>
        <View style={styles.grabber} />
        <View style={styles.titleRow}>
          <View style={{ flex: 1, gap: 8 }}>
            <Text accessibilityRole="header" style={styles.title}>{activity.title}</Text>
            <View style={styles.tags}>
              <Text style={styles.tag}>{activity.albumVisibility === 'private' ? 'Álbum privado' : 'Álbum público'}</Text>
              {activity.viewer.isOrganizer ? <Text style={[styles.tag, styles.tagStrong]}>Organizas</Text> : activity.viewer.isJoined ? <Text style={[styles.tag, styles.tagStrong]}>Participas</Text> : null}
            </View>
          </View>
          {activity.chat.available && <Pressable
            accessibilityRole="button" accessibilityLabel={activity.chat.unreadCount ? `Abrir chat, ${activity.chat.unreadCount} mensajes sin leer` : 'Abrir chat de la actividad'}
            onPress={() => router.push(`/activity/${activity.id}/chat`)}
            style={({ pressed }) => [styles.chatButton, pressed && pressedChip]}>
            <ChatIcon color={colors.coral} background={colors.softCoral} />
            {activity.chat.unreadCount > 0 && <View style={styles.badge}><Text style={styles.badgeText}>{activity.chat.unreadCount > 99 ? '99+' : activity.chat.unreadCount}</Text></View>}
          </Pressable>}
        </View>
        <Text style={styles.description}>{activity.description || 'El organizador todavía no agregó una descripción.'}</Text>

        {activity.review.canReview && <View style={styles.reviewCard}>
          <Text style={styles.reviewTitle}>{activity.review.mine ? 'Tu valoración' : `¿Cómo estuvo? Valora a ${activity.organizer.displayName}`}</Text>
          <Text style={styles.secondary}>Asististe a esta actividad. Elige de 0 a 5 estrellas.</Text>
          <ReviewForm key={activity.id} activityId={activity.id} token={token} initial={activity.review.mine} onUnauthorized={expireSession}
            onSaved={review => setActivity(current => current ? { ...current, review: { ...current.review, mine: review } } : current)} />
        </View>}

        <View style={styles.card}>
          <View style={styles.fact}>
            <View style={styles.factIcon}><Text style={styles.factIconText}>◷</Text></View>
            <View style={styles.schedule}>
              <View style={{ flex: 1 }}><Text style={styles.secondary}>Inicio</Text><Text style={styles.scheduleValue}>{scheduleFormatter.format(new Date(activity.startsAt))}</Text></View>
              <View style={{ flex: 1 }}><Text style={styles.secondary}>Fin</Text><Text style={styles.scheduleValue}>{scheduleFormatter.format(new Date(activity.endsAt))}</Text></View>
            </View>
          </View>
          <View style={styles.factDivider} />
          <View style={styles.fact}>
            <View style={styles.factIcon}><Text style={styles.factIconText}>⌖</Text></View>
            <View style={{ flex: 1 }}><Text style={styles.secondary}>Lugar</Text><Text style={styles.factText}>{activity.locationName}</Text></View>
          </View>
          <View style={styles.factDivider} />
          <UserIdentity userId={activity.organizer.id} name={activity.organizer.displayName} avatarUrl={activity.organizer.avatarUrl} subtitle={<Text style={styles.secondary}>Organizador · Ver perfil y reseñas ›</Text>} />
        </View>

        <View style={styles.summaryRow}>
          <View style={styles.summary}><Text style={styles.summaryValue}>{formatPrice(activity.price)}</Text><Text style={styles.summaryLabel}>Precio</Text></View>
          <View style={styles.summary}><Text style={styles.summaryValue}>{activity.capacity === null ? 'Sin límite' : `${activity.participantCount}/${activity.capacity}`}</Text><Text style={styles.summaryLabel}>Participantes</Text></View>
        </View>

        <View style={styles.card}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Participantes</Text>
            <View style={styles.countBadge}><Text style={styles.countText}>{activity.participantCount}</Text></View>
            <Pressable accessibilityRole="button" accessibilityLabel="Ver todos los participantes" onPress={() => router.push(`/activity/${activity.id}/participants`)} style={({ pressed }) => [styles.seeAll, pressed && pressedChip]}><Text style={styles.seeAllText}>Ver todos</Text></Pressable>
          </View>
          <View style={styles.avatarRow}>
            {activity.participants.slice(0, 4).map(person => <UserIdentity key={person.id} userId={person.id} name={person.displayName} avatarUrl={person.avatarUrl} showName={false} />)}
            {activity.participantCount > 4 && <Pressable accessibilityRole="button" accessibilityLabel="Ver más participantes" onPress={() => router.push(`/activity/${activity.id}/participants`)} style={styles.personAvatar}><Text style={styles.personInitial}>+{activity.participantCount - 4}</Text></Pressable>}
            {!activity.participantCount && <Text style={styles.secondary}>Sé el primero en unirte.</Text>}
          </View>
        </View>

        {activity.album.canView && <Pill title="Ver álbum de recuerdos" variant="outline" onPress={() => router.push(`/album/${activity.id}`)} />}
        {(activity.viewer.isOrganizer || activity.viewer.isJoined) && <AttendancePanel key={activity.id} activityId={activity.id} />}
        {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
        {activity.viewer.isOrganizer ? <View style={styles.actions}>
          <View style={styles.ownerNotice}><Text style={styles.ownerText}>✦  Esta actividad fue publicada por ti</Text></View>
          {open && <View style={styles.actionRow}>
            <Pill title="✎ Editar" grow disabled={busy} onPress={() => router.push(`/activity/${activity.id}/edit`)} />
            <Pill title={busy ? 'Cancelando…' : 'Cancelar'} variant="danger" grow disabled={busy} onPress={confirmCancel} />
          </View>}
        </View> : <View style={styles.actions}>
          {activity.viewer.isJoined ? <Pill title={busy ? 'Procesando…' : 'Retirarme de la actividad'} variant="danger" disabled={busy} onPress={confirmLeave} />
            : <Pill title={busy ? 'Uniéndote…' : full ? 'Actividad sin cupos' : open ? 'Unirme a la actividad' : `Actividad ${statusLabels[activity.status].toLowerCase()}`}
              disabled={busy || full || !open} onPress={() => { void mutate(() => joinActivity(token, activity.id)); }} />}
        </View>}
      </View>
    </ScrollView>
  </SafeAreaView>;
}

/** Imagen principal y, si hay varias, galería deslizable. Sin imágenes usa la de respaldo. */
function HeroImages({ paths }: { paths: string[] }) {
  const { width } = useWindowDimensions();
  const [index, setIndex] = useState(0);
  if (paths.length <= 1) return <ActivityImage path={paths[0]} style={styles.heroImage} />;
  return <>
    <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false}
      onMomentumScrollEnd={event => setIndex(Math.round(event.nativeEvent.contentOffset.x / width))}>
      {paths.map(path => <ActivityImage key={path} path={path} style={[styles.heroImage, { width }]} />)}
    </ScrollView>
    <View pointerEvents="none" style={styles.dots}>{paths.map((path, dot) => <View key={path} style={[styles.dot, dot === index && styles.dotActive]} />)}</View>
  </>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#FFFDFB' }, center: { flex: 1, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 14 },
  content: { paddingBottom: 40 }, loadingText: { color: colors.muted }, error: { color: colors.danger, textAlign: 'center', marginVertical: 4, lineHeight: 20 },
  hero: { height: 260, backgroundColor: colors.softGreen }, heroImage: { width: '100%', height: '100%' },
  back: { position: 'absolute', top: 16, left: 18 }, errorBack: { position: 'absolute', top: 60, left: 20 },
  dots: { position: 'absolute', bottom: 40, alignSelf: 'center', flexDirection: 'row', gap: 6 }, dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#FFFFFF88' }, dotActive: { backgroundColor: '#FFFFFF', width: 18 },
  status: { position: 'absolute', top: 22, right: 18, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 13, paddingVertical: 8, borderRadius: 18, backgroundColor: '#FFFFFFEE', ...shadow },
  statusLive: { backgroundColor: colors.coral }, statusDone: { backgroundColor: '#3A2A33E6' },
  liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#FFFFFF' },
  statusText: { color: colors.ink, fontSize: 12, fontWeight: '900' }, statusTextLight: { color: '#FFFFFF' },
  sheet: { marginTop: -28, borderTopLeftRadius: 28, borderTopRightRadius: 28, backgroundColor: '#FFFDFB', paddingHorizontal: 18, paddingTop: 8, gap: 14 },
  grabber: { alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: '#D9D6CE' },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 14, marginTop: 4 },
  title: { color: colors.ink, fontSize: 28, lineHeight: 33, fontWeight: '900', letterSpacing: -0.6 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  tag: { color: colors.coral, backgroundColor: colors.softCoral, paddingHorizontal: 11, paddingVertical: 5, borderRadius: 12, overflow: 'hidden', fontSize: 12, fontWeight: '800' },
  tagStrong: { color: '#FFFFFF', backgroundColor: colors.coral },
  chatButton: { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.softCoral, alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', top: -3, right: -3, minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 5, backgroundColor: colors.coral, borderWidth: 2, borderColor: '#FFFDFB', alignItems: 'center', justifyContent: 'center' },
  badgeText: { color: '#FFFFFF', fontSize: 11, fontWeight: '900' },
  description: { color: colors.muted, fontSize: 15, lineHeight: 23 },
  reviewCard: { padding: 16, borderRadius: 20, backgroundColor: '#FFF8F5', borderWidth: 1.5, borderColor: colors.coral, gap: 6 },
  reviewTitle: { color: colors.ink, fontSize: 17, fontWeight: '900' },
  card: { backgroundColor: colors.surface, borderRadius: 22, padding: 16, gap: 12, ...shadow, shadowOpacity: 0.08, shadowRadius: 12 },
  fact: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  factIcon: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.softCoral, alignItems: 'center', justifyContent: 'center' },
  factIconText: { color: colors.coral, fontSize: 19, fontWeight: '900' },
  factDivider: { height: 1, backgroundColor: '#F0ECE5', marginLeft: 54 },
  schedule: { flex: 1, flexDirection: 'row', gap: 10 },
  scheduleValue: { color: colors.text, fontSize: 14, fontWeight: '800', lineHeight: 20 },
  factText: { color: colors.text, fontSize: 15, fontWeight: '800', lineHeight: 21 }, secondary: { color: colors.muted, fontSize: 13, lineHeight: 19 },
  summaryRow: { flexDirection: 'row', gap: 12 },
  summary: { flex: 1, backgroundColor: colors.surface, borderRadius: 20, padding: 16, alignItems: 'center', ...shadow, shadowOpacity: 0.08, shadowRadius: 12 },
  summaryValue: { color: colors.coral, fontSize: 20, fontWeight: '900' }, summaryLabel: { color: colors.muted, fontSize: 12, marginTop: 3, fontWeight: '700' },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sectionTitle: { color: colors.ink, fontSize: 17, fontWeight: '900' },
  countBadge: { minWidth: 24, height: 24, paddingHorizontal: 7, borderRadius: 12, backgroundColor: colors.softCoral, alignItems: 'center', justifyContent: 'center' },
  countText: { color: colors.coral, fontSize: 12, fontWeight: '900' },
  seeAll: { marginLeft: 'auto', minHeight: 34, paddingHorizontal: 14, borderRadius: 17, backgroundColor: colors.coral, justifyContent: 'center' },
  seeAllText: { color: '#FFFFFF', fontSize: 13, fontWeight: '900' },
  avatarRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  personAvatar: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.softCoral, alignItems: 'center', justifyContent: 'center' }, personInitial: { color: colors.coral, fontWeight: '900' },
  actions: { gap: 10 }, actionRow: { flexDirection: 'row', gap: 10 },
  ownerNotice: { paddingVertical: 12, paddingHorizontal: 14, borderRadius: 16, backgroundColor: colors.softGreen },
  ownerText: { color: colors.ink, fontWeight: '800', textAlign: 'center' },
});
