import { UserIdentity } from '../users/UserIdentity';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../hooks/useAuth';
import { cancelActivity, getActivity, joinActivity, leaveActivity, reviewOrganizer } from '../../services/activities';
import { ApiError } from '../../services/api';
import type { ActivityDetail } from '../../types/event';
import { Button } from '../ui/Button';
import { colors } from '../ui/theme';
import { AttendancePanel } from './AttendancePanel';
import { ActivityImage } from './ActivityImage';
import { BackButton } from '../ui/BackButton';
import { ChatIcon } from '../ui/Icons';
import { StarRating } from '../ui/StarRating';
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

  if (loading && !activity) return <SafeAreaView style={styles.center}><ActivityIndicator color={colors.ink} /><Text style={styles.loadingText}>Cargando actividad…</Text></SafeAreaView>;
  if (!activity) return <SafeAreaView style={styles.center}><BackButton style={styles.errorBack} /><Text style={styles.error}>{error || 'Actividad no disponible.'}</Text><Button title="Reintentar" onPress={() => { void load(); }} /></SafeAreaView>;

  const open = activity.status === 'published' && Date.parse(activity.endsAt) > now;
  const full = activity.availableSpots === 0;
  // Ambas fechas usan la zona del evento, no la configuración del teléfono.
  const scheduleFormatter = new Intl.DateTimeFormat('es-PE', {
    timeZone: activity.timeZone, day: 'numeric', month: 'short', year: 'numeric',
    hour: 'numeric', minute: '2-digit', hour12: true,
  });

  return <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.hero}>
        <HeroImages paths={activity.images.map(image => image.url)} />
        <BackButton floating style={styles.back} />
        <View style={styles.status}><Text style={styles.statusText}>{activity.status === 'published' ? (!open ? 'Finalizada' : Date.parse(activity.startsAt) <= now ? 'En curso' : 'Próxima') : statusLabels[activity.status]}</Text></View>
      </View>

      <View style={styles.sheet}>
        <View style={styles.titleRow}>
          <Text accessibilityRole="header" style={styles.title}>{activity.title}</Text>
          {activity.chat.available && <Pressable
            accessibilityRole="button" accessibilityLabel={activity.chat.unreadCount ? `Abrir chat, ${activity.chat.unreadCount} mensajes sin leer` : 'Abrir chat de la actividad'}
            onPress={() => router.push(`/activity/${activity.id}/chat`)}
            style={({ pressed }) => [styles.chatButton, pressed && { opacity: 0.65 }]}>
            <ChatIcon color={colors.ink} background={colors.softGreen} />
            {activity.chat.unreadCount > 0 && <View style={styles.badge}><Text style={styles.badgeText}>{activity.chat.unreadCount > 99 ? '99+' : activity.chat.unreadCount}</Text></View>}
          </Pressable>}
        </View>
        <View style={styles.privacy}><Text style={styles.privacyLabel}>{activity.albumVisibility === 'private' ? 'Álbum privado' : 'Álbum público'}</Text></View>
        <Text style={styles.description}>{activity.description || 'El organizador todavía no agregó una descripción.'}</Text>
        <View style={styles.divider} />
        <View style={styles.fact}>
          <Text style={styles.factIcon}>◷</Text>
          <View style={styles.schedule}>
            <View>
              <Text style={styles.secondary}>Inicio</Text>
              <Text style={styles.scheduleValue}>{scheduleFormatter.format(new Date(activity.startsAt))}</Text>
            </View>
            <View>
              <Text style={styles.secondary}>Fin</Text>
              <Text style={styles.scheduleValue}>{scheduleFormatter.format(new Date(activity.endsAt))}</Text>
            </View>
          </View>
        </View>
        <View style={styles.fact}><Text style={styles.factIcon}>⌖</Text><View style={{ flex: 1 }}><Text style={styles.factText}>{activity.locationName}</Text></View></View>
        <UserIdentity userId={activity.organizer.id} name={activity.organizer.displayName} subtitle={<Text style={styles.secondary}>Organizador · Ver perfil y reseñas</Text>} style={styles.fact} />
        {activity.review.canReview && <ReviewPanel key={`${activity.id}-${activity.review.mine?.rating ?? 'none'}`} activityId={activity.id} token={token}
          initial={activity.review.mine} onSaved={review => setActivity(current => current ? { ...current, review: { ...current.review, mine: review } } : current)}
          onUnauthorized={expireSession} />}

        <View style={styles.summaryRow}>
          <View style={styles.summary}><Text style={styles.summaryValue}>{formatPrice(activity.price)}</Text><Text style={styles.summaryLabel}>Precio</Text></View>
          <View style={styles.summary}><Text style={styles.summaryValue}>{activity.capacity === null ? 'Sin límite' : `${activity.participantCount}/${activity.capacity}`}</Text><Text style={styles.summaryLabel}>Participantes</Text></View>
        </View>

        <View style={styles.participantsCard}>
          <View style={styles.sectionHeader}><Text style={styles.sectionTitle}>Participantes · {activity.participantCount}</Text><Pressable accessibilityRole="button" accessibilityLabel="Ver todos los participantes" onPress={() => router.push(`/activity/${activity.id}/participants`)} style={{ marginLeft: 'auto', minHeight: 44, justifyContent: 'center' }}><Text style={styles.seeAll}>Ver todos ›</Text></Pressable></View>
          <View style={styles.avatarRow}>
            {activity.participants.slice(0, 4).map(person => <UserIdentity key={person.id} userId={person.id} name={person.displayName} showName={false} />)}
            {activity.participantCount > 4 && <Pressable accessibilityRole="button" accessibilityLabel="Ver más participantes" onPress={() => router.push(`/activity/${activity.id}/participants`)} style={styles.personAvatar}><Text style={styles.personInitial}>+{activity.participantCount - 4}</Text></Pressable>}
            {!activity.participantCount && <Text style={styles.secondary}>Sé el primero en unirte.</Text>}
          </View>
        </View>

        {activity.album.canView && <Button title="Ver álbum de recuerdos" onPress={() => router.push(`/album/${activity.id}`)} />}
        {(activity.viewer.isOrganizer || activity.viewer.isJoined) && <AttendancePanel key={activity.id} activityId={activity.id} />}
        {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
        {activity.viewer.isOrganizer ? <View style={styles.actions}>
          <View style={styles.ownerNotice}><Text style={styles.ownerText}>Esta actividad fue publicada por ti.</Text></View>
          {open && <Button title="Editar actividad" disabled={busy} onPress={() => router.push(`/activity/${activity.id}/edit`)} />}
          {open && <Button title={busy ? 'Cancelando…' : 'Cancelar actividad'} disabled={busy} variant="secondary" onPress={() => Alert.alert('Cancelar actividad', 'Los participantes seguirán viendo el detalle, pero nadie podrá unirse.', [
            { text: 'Volver', style: 'cancel' },
            { text: 'Cancelar actividad', style: 'destructive', onPress: () => { void mutate(() => cancelActivity(token, activity.id)); } },
          ])} />}
        </View> : activity.viewer.isJoined ? <Button title={busy ? 'Procesando…' : 'Retirarme de la actividad'} disabled={busy} variant="secondary" onPress={() => Alert.alert('Retirarte', 'Tu plaza volverá a quedar disponible.', [
          { text: 'Volver', style: 'cancel' },
          { text: 'Retirarme', style: 'destructive', onPress: () => { void mutate(() => leaveActivity(token, activity.id)); } },
        ])} /> : <Button title={busy ? 'Uniéndote…' : full ? 'Actividad sin cupos' : open ? 'Unirme a la actividad' : `Actividad ${statusLabels[activity.status].toLowerCase()}`}
          disabled={busy || full || !open} onPress={() => { void mutate(() => joinActivity(token, activity.id)); }} />}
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

/** Valoración del organizador: solo se muestra a asistentes validados de una actividad finalizada. */
function ReviewPanel({ activityId, token, initial, onSaved, onUnauthorized }: {
  activityId: string; token: string; initial: { rating: number; comment: string | null } | null;
  onSaved: (review: { rating: number; comment: string | null }) => void; onUnauthorized: () => void;
}) {
  const [rating, setRating] = useState(initial?.rating ?? 0);
  const [comment, setComment] = useState(initial?.comment ?? '');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
  async function save() {
    if (busy) return;
    setBusy(true); setMessage(null);
    try {
      const saved = await reviewOrganizer(token, activityId, rating, comment);
      onSaved({ rating: saved.rating, comment: saved.comment });
      setMessage({ text: 'Gracias, tu valoración quedó guardada.', error: false });
    } catch (caught) {
      if (caught instanceof ApiError && caught.code === 'UNAUTHORIZED') onUnauthorized();
      setMessage({ text: caught instanceof Error ? caught.message : 'No se pudo guardar la valoración.', error: true });
    } finally { setBusy(false); }
  }
  return <View style={styles.reviewCard}>
    <Text style={styles.reviewTitle}>{initial ? 'Tu valoración del organizador' : 'Valora al organizador'}</Text>
    <Text style={styles.secondary}>Asististe a esta actividad. Elige de 0 a 5 estrellas.</Text>
    <View style={styles.reviewStars}><StarRating value={rating} onChange={setRating} size={28} disabled={busy} /><Text style={styles.reviewValue}>{rating}/5</Text></View>
    <TextInput value={comment} onChangeText={setComment} editable={!busy} maxLength={500} multiline placeholder="Comentario opcional" placeholderTextColor="#7A817D" style={styles.reviewInput} />
    {message && <Text accessibilityRole={message.error ? 'alert' : undefined} style={message.error ? styles.reviewError : styles.reviewOk}>{message.text}</Text>}
    <Button title={busy ? 'Guardando…' : initial ? 'Actualizar valoración' : 'Enviar valoración'} disabled={busy} onPress={() => { void save(); }} />
  </View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background }, center: { flex: 1, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 14 },
  content: { paddingBottom: 32 }, loadingText: { color: colors.muted }, error: { color: colors.danger, textAlign: 'center', marginVertical: 12, lineHeight: 20 },
  hero: { height: 220, backgroundColor: colors.softGreen }, heroImage: { width: '100%', height: '100%' },
  back: { position: 'absolute', top: 16, left: 18 }, errorBack: { position: 'absolute', top: 60, left: 20 },
  dots: { position: 'absolute', bottom: 34, alignSelf: 'center', flexDirection: 'row', gap: 6 }, dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#FFFFFF88' }, dotActive: { backgroundColor: '#FFFFFF', width: 18 },
  badge: { position: 'absolute', top: -3, right: -3, minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 5, backgroundColor: colors.coral, borderWidth: 2, borderColor: colors.background, alignItems: 'center', justifyContent: 'center' },
  badgeText: { color: '#FFFFFF', fontSize: 11, fontWeight: '900' },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: 18 },
  reviewCard: { padding: 16, borderRadius: 18, backgroundColor: colors.softCoral, borderWidth: 1, borderColor: '#F2D9D0', marginBottom: 14, gap: 6 },
  reviewTitle: { color: colors.ink, fontSize: 16, fontWeight: '900' }, reviewStars: { flexDirection: 'row', alignItems: 'center', gap: 8 }, reviewValue: { color: colors.ink, fontWeight: '900' },
  reviewInput: { minHeight: 64, borderRadius: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, padding: 12, color: colors.text, textAlignVertical: 'top' },
  reviewError: { color: colors.danger, lineHeight: 19 }, reviewOk: { color: colors.ink, fontWeight: '700' },
  status: { position: 'absolute', top: 22, right: 18, paddingHorizontal: 13, paddingVertical: 8, borderRadius: 18, backgroundColor: '#FFFFFFEC' },
  statusText: { color: colors.ink, fontSize: 12, fontWeight: '800' }, sheet: { marginTop: -24, borderTopLeftRadius: 28, borderTopRightRadius: 28, backgroundColor: colors.background, padding: 24 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 16, marginTop: 5, marginBottom: 12 },
  chatButton: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.softGreen, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, color: colors.ink, fontSize: 32, lineHeight: 38, fontWeight: '900' },
  schedule: { flex: 1, gap: 8 },
  scheduleValue: { color: colors.text, fontSize: 15, fontWeight: '700', lineHeight: 22 },
  fact: { flexDirection: 'row', gap: 12, alignItems: 'flex-start', marginBottom: 13 }, factIcon: { width: 22, color: colors.ink, fontSize: 19, fontWeight: '800', textAlign: 'center' }, factText: { flex: 1, color: colors.text, fontSize: 15, fontWeight: '700', lineHeight: 21 }, secondary: { color: colors.muted, fontSize: 13, lineHeight: 19 },
  summaryRow: { flexDirection: 'row', gap: 12, marginTop: 8 }, summary: { flex: 1, backgroundColor: colors.surface, borderRadius: 18, padding: 16, borderWidth: 1, borderColor: colors.border }, summaryValue: { color: colors.ink, fontSize: 18, fontWeight: '900' }, summaryLabel: { color: colors.muted, fontSize: 12, marginTop: 3 },
  privacy: { gap: 5, marginBottom: 12 }, privacyLabel: { alignSelf: 'flex-start', color: colors.ink, backgroundColor: colors.softGreen, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14, fontWeight: '700' },
  participantsCard: { marginTop: 22, padding: 14, borderRadius: 18, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  avatarRow: { flexDirection: 'row', gap: 8 }, seeAll: { color: colors.coral, fontWeight: '700', marginLeft: 'auto', marginBottom: 10 },
  section: { marginTop: 22 }, sectionHeader: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 9 }, sectionTitle: { color: colors.text, fontSize: 18, fontWeight: '900', marginBottom: 10 }, count: { color: colors.coral, fontWeight: '900', marginBottom: 10 }, description: { color: colors.muted, fontSize: 15, lineHeight: 23 },
  person: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.surface, borderRadius: 16, padding: 12, borderWidth: 1, borderColor: colors.border, marginBottom: 9 }, personAvatar: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.softCoral, alignItems: 'center', justifyContent: 'center' }, personInitial: { color: colors.coral, fontWeight: '900' }, personName: { color: colors.text, fontSize: 15, fontWeight: '800' },
  actions: { marginTop: 10 }, ownerNotice: { padding: 14, borderRadius: 15, backgroundColor: colors.softGreen, marginTop: 10 }, ownerText: { color: colors.ink, fontWeight: '700', textAlign: 'center' },
});
