import { useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../hooks/useAuth';
import { useAdminTask } from '../../hooks/useAdminTask';
import * as api from '../../services/admin';
import type { AdminUser } from '../../types/admin';
import type { EventRecord } from '../../types/event';
import { AppHeader, Chip, ChipRow, Pill, SheetBody, pressedChip } from '../ui/AppHeader';
import { Avatar } from '../ui/Avatar';
import { Notice, Sheet, formatDate, labels } from '../ui/FormControls';
import { ProfileIcon } from '../ui/Icons';
import { UserForm } from './UserForm';
import { EventForm } from './EventForm';
import { formatPrice } from '../../utils/format';
import { colors, shadow } from '../ui/theme';

type Item = AdminUser | EventRecord;
type Panel = { kind: 'createUser' } | { kind: 'createEvent' } | { kind: 'detail'; item: Item; organizer?: AdminUser | null } |
  { kind: 'editUser'; user: AdminUser } | { kind: 'editEvent'; event: EventRecord; organizer?: AdminUser | null } | null;
const isUser = (item: Item): item is AdminUser => 'email' in item;
const PAGE = 20;

/** Estado visible como en la app: una publicada puede estar próxima, en curso o ya terminada. */
export function activityPhase(event: EventRecord, now = Date.now()) {
  if (event.status !== 'published') return { label: labels[event.status], tone: event.status === 'cancelled' ? 'danger' : event.status === 'completed' ? 'dark' : 'soft' } as const;
  if (Date.parse(event.endsAt) <= now) return { label: 'Finalizada', tone: 'dark' } as const;
  if (Date.parse(event.startsAt) <= now) return { label: 'En curso', tone: 'live' } as const;
  return { label: 'Próxima', tone: 'soft' } as const;
}
const organizerName = (user: AdminUser | null | undefined, id: string) => user ? `${user.profile.displayName || 'Sin nombre'} · ${user.email}` : `Usuario #${id}`;

export function AdminScreen() {
  const { session, logout, busy: authBusy, error: authError } = useAuth();
  const token = session?.token ?? '';
  const [section, setSection] = useState<'users' | 'events'>('users');
  const [items, setItems] = useState<Item[]>([]);
  const [page, setPage] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [panel, setPanel] = useState<Panel>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const { busy, error, fail, clearError, run } = useAdminTask();
  useEffect(() => {
    let active = true;
    const request = section === 'users' ? api.listUsers(token, page * PAGE) : api.listEvents(token, page * PAGE);
    void request.then(values => { if (active) setItems(values); }).catch(error => {
      if (active) { setLoadFailed(true); fail(error); }
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [section, page, attempt, token, fail]);
  const reload = () => { clearError(); setLoadFailed(false); setLoading(true); setAttempt(value => value + 1); };
  const changeSection = (value: typeof section) => {
    if (value === section) return;
    setSection(value); setPage(0); setNotice(null); reload();
  };
  const saved = () => { setPanel(null); setNotice('Cambios guardados.'); setPage(0); reload(); };
  const open = (item: Item) => run(async () => {
    if (isUser(item)) { setPanel({ kind: 'detail', item: await api.getUser(token, item.id) }); return; }
    const fresh = await api.getEvent(token, item.id);
    // El organizador se muestra con nombre y correo; si no se puede leer, queda su ID.
    const organizer = await api.getUser(token, fresh.organizerId).catch(() => null);
    setPanel({ kind: 'detail', item: fresh, organizer });
  });
  const remove = (item: Item) => {
    Alert.alert(isUser(item) ? 'Eliminar usuario' : 'Eliminar actividad', isUser(item)
      ? `¿Eliminar la cuenta ${item.email}? Es permanente. Si tiene relaciones con actividades, el backend impedirá eliminarla.`
      : `¿Eliminar «${item.title}»? Dejará de aparecer en la app y en este listado; sus relaciones se conservarán.`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Eliminar', style: 'destructive', onPress: () => { void run(async () => {
        if (isUser(item)) await api.deleteUser(token, item.id); else await api.deleteEvent(token, item.id);
        setPanel(null); setNotice(isUser(item) ? 'Usuario eliminado.' : 'Actividad eliminada.'); setPage(0); reload();
      }); } },
    ]);
  };
  const blocked = busy || authBusy;
  const create = () => { clearError(); setPanel({ kind: section === 'users' ? 'createUser' : 'createEvent' }); };
  const noun = section === 'users' ? 'usuario' : 'actividad';
  const count = loading || loadFailed ? '' : items.length === PAGE ? `${PAGE}+ en esta página` : `${items.length} ${items.length === 1 ? noun : section === 'users' ? 'usuarios' : 'actividades'}`;

  return <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
    <AppHeader icon={<ProfileIcon color={colors.coral} filled size={22} />} title="Panel administrativo" subtitle={session?.user.email ?? ''}
      onRefresh={() => { if (!blocked) reload(); }} refreshing={loading}
      action={{ label: section === 'users' ? 'Crear usuario' : 'Crear actividad', disabled: blocked, onPress: create }}
      trailing={<Pressable accessibilityRole="button" accessibilityLabel="Cerrar sesión" disabled={blocked} onPress={() => { void logout(); }}
        style={({ pressed }) => [styles.logout, blocked && { opacity: 0.5 }, pressed && pressedChip]}><Text style={styles.logoutText}>Salir</Text></Pressable>} />
    <ChipRow>
      <Chip label="Usuarios" active={section === 'users'} onPress={() => { if (!blocked) changeSection('users'); }} />
      <Chip label="Actividades" active={section === 'events'} onPress={() => { if (!blocked) changeSection('events'); }} />
    </ChipRow>
    <SheetBody>
      <FlatList data={loading || loadFailed ? [] : items} keyExtractor={item => `${section}-${item.id}`} contentContainerStyle={styles.list}
        refreshing={false} onRefresh={() => { if (!blocked) reload(); }}
        ListHeaderComponent={<View style={styles.listHeader}>
          <View style={styles.titleRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.sectionTitle}>{section === 'users' ? 'Cuentas de usuarios' : 'Actividades publicadas'}</Text>
              <Text style={styles.sectionHelp}>{section === 'users' ? 'Los administradores no se muestran aquí.' : 'Horas en la zona de cada actividad.'}</Text>
            </View>
            {!!count && <View style={styles.countPill}><Text style={styles.countText}>{count}</Text></View>}
          </View>
          {notice && <View style={styles.success}><Text style={styles.successText}>✓  {notice}</Text></View>}
          {authError && <Notice error text={authError} />}
          {!panel && error && <Notice error text={error} />}
          {busy && <ActivityIndicator color={colors.coral} accessibilityLabel="Procesando" />}
        </View>}
        ListEmptyComponent={loading ? <ActivityIndicator style={{ marginTop: 24 }} color={colors.coral} accessibilityLabel="Cargando registros" /> : loadFailed
          ? <Pill title="Reintentar carga" variant="outline" onPress={reload} disabled={blocked} />
          : <View style={styles.empty}>
            <View style={styles.emptyIcon}><Text style={styles.emptyIconText}>{section === 'users' ? '☺' : '✦'}</Text></View>
            <Text style={styles.emptyTitle}>Sin {section === 'users' ? 'usuarios' : 'actividades'} en esta página</Text>
            <Pill title={section === 'users' ? '＋ Crear usuario' : '＋ Crear actividad'} disabled={blocked} onPress={create} />
          </View>}
        renderItem={({ item }) => isUser(item)
          ? <UserCard user={item} disabled={blocked} onPress={() => { void open(item); }} />
          : <ActivityCard event={item} disabled={blocked} onPress={() => { void open(item); }} />}
        ListFooterComponent={!loading && !loadFailed && (page > 0 || items.length === PAGE) ? <View style={styles.pager}>
          <Pill title="‹ Anterior" variant="outline" grow disabled={blocked || page === 0} onPress={() => { setPage(value => value - 1); reload(); }} />
          <Text style={styles.pageText}>Pág. {page + 1}</Text>
          <Pill title="Siguiente ›" variant="outline" grow disabled={blocked || items.length < PAGE} onPress={() => { setPage(value => value + 1); reload(); }} />
        </View> : undefined} />
    </SheetBody>
    {(panel?.kind === 'createUser' || panel?.kind === 'editUser') && <UserForm token={token} user={panel.kind === 'editUser' ? panel.user : undefined} onClose={() => setPanel(null)} onSaved={saved} />}
    {(panel?.kind === 'createEvent' || panel?.kind === 'editEvent') && <EventForm token={token} event={panel.kind === 'editEvent' ? panel.event : undefined}
      organizerLabel={panel.kind === 'editEvent' ? organizerName(panel.organizer, panel.event.organizerId) : undefined} onClose={() => setPanel(null)} onSaved={saved} />}
    {panel?.kind === 'detail' && <Sheet title={isUser(panel.item) ? 'Detalle de usuario' : 'Detalle de actividad'} busy={busy} onClose={() => { clearError(); setPanel(null); }}>
      <ItemDetails item={panel.item} organizer={panel.organizer} />
      {error && <Notice error text={error} />}
      <View style={styles.actions}>
        <Pill title="✎ Editar" grow disabled={busy} onPress={() => { clearError(); setPanel(isUser(panel.item) ? { kind: 'editUser', user: panel.item } : { kind: 'editEvent', event: panel.item, organizer: panel.organizer }); }} />
        <Pill title={busy ? 'Procesando…' : 'Eliminar'} variant="danger" grow disabled={busy} onPress={() => remove(panel.item)} />
      </View>
    </Sheet>}
  </SafeAreaView>;
}

function UserCard({ user, disabled, onPress }: { user: AdminUser; disabled: boolean; onPress: () => void }) {
  const name = user.profile.displayName || 'Perfil pendiente';
  return <Pressable accessibilityRole="button" accessibilityLabel={`Ver ${user.email}`} disabled={disabled} onPress={onPress} style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}>
    <Avatar name={user.profile.displayName || user.email} url={user.profile.avatarUrl} size={52} />
    <View style={styles.cardBody}>
      <View style={styles.tagRow}>
        <Tag label={`#${user.id}`} tone="soft" />
        <Tag label={labels[user.status]} tone={user.status === 'active' ? 'live' : 'danger'} />
        {!user.profile.completed && <Tag label="Sin perfil" tone="dark" />}
      </View>
      <Text numberOfLines={1} style={styles.cardTitle}>{name}</Text>
      <Text numberOfLines={1} style={styles.cardMeta}>{user.email}</Text>
    </View>
    <Arrow />
  </Pressable>;
}

function ActivityCard({ event, disabled, onPress }: { event: EventRecord; disabled: boolean; onPress: () => void }) {
  const phase = activityPhase(event);
  return <Pressable accessibilityRole="button" accessibilityLabel={`Ver ${event.title}`} disabled={disabled} onPress={onPress} style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}>
    <View style={styles.cardBody}>
      <View style={styles.tagRow}>
        <Tag label={`#${event.id}`} tone="soft" />
        <Tag label={phase.label} tone={phase.tone} />
        <Tag label={event.albumVisibility === 'public' ? 'Álbum público' : 'Álbum privado'} tone="soft" />
      </View>
      <Text numberOfLines={1} style={styles.cardTitle}>{event.title}</Text>
      <Text numberOfLines={1} style={styles.cardMeta}>⌖ {event.locationName}</Text>
      <Text numberOfLines={1} style={styles.cardMeta}>◷ {formatDate(event.startsAt, event.timeZone)}</Text>
      <Text numberOfLines={1} style={styles.cardSmall}>{formatPrice(event.price)} · {event.capacity === null ? 'Sin límite de cupo' : `Cupo ${event.capacity}`} · Organiza #{event.organizerId}</Text>
    </View>
    <Arrow />
  </Pressable>;
}

function Tag({ label, tone }: { label: string; tone: 'soft' | 'live' | 'dark' | 'danger' }) {
  return <View style={[styles.tag, styles[`tag_${tone}`]]}>{tone === 'live' && <View style={styles.liveDot} />}<Text style={[styles.tagText, styles[`tagText_${tone}`]]}>{label}</Text></View>;
}
function Arrow() { return <View style={styles.arrow}><Text style={styles.arrowText}>→</Text></View>; }

function ItemDetails({ item, organizer }: { item: Item; organizer?: AdminUser | null }) {
  if (isUser(item)) {
    return <>
      <View style={styles.hero}>
        <View style={styles.heroCover} />
        <View style={styles.heroRing}><Avatar name={item.profile.displayName || item.email} url={item.profile.avatarUrl} size={86} style={styles.heroAvatar} /></View>
        <Text style={styles.heroTitle}>{item.profile.displayName || 'Perfil pendiente'}</Text>
        <Text selectable style={styles.cardMeta}>{item.email}</Text>
        <View style={styles.tagRow}><Tag label={`ID #${item.id}`} tone="soft" /><Tag label={labels[item.status]} tone={item.status === 'active' ? 'live' : 'danger'} /></View>
      </View>
      <InfoCard rows={[
        ['Nombre', item.profile.displayName || 'Sin completar'],
        ['Biografía', item.profile.bio || 'Sin biografía'],
        ['Foto de perfil', item.profile.avatarUrl ? 'Sí' : 'No'],
        ['Perfil', item.profile.completed ? 'Completo' : 'Pendiente de personalización'],
        ['Registro', formatDate(item.createdAt)],
      ]} />
    </>;
  }
  const phase = activityPhase(item);
  return <>
    <View style={[styles.hero, { alignItems: 'flex-start' }]}>
      <View style={styles.tagRow}><Tag label={`ID #${item.id}`} tone="soft" /><Tag label={phase.label} tone={phase.tone} />
        {phase.label !== labels[item.status] && <Tag label={`Estado: ${labels[item.status]}`} tone="soft" />}</View>
      <Text style={[styles.heroTitle, { textAlign: 'left' }]}>{item.title}</Text>
      <Text style={styles.cardMeta}>{item.description || 'Sin descripción'}</Text>
    </View>
    <InfoCard title="Organizador" rows={[['Cuenta', organizerName(organizer, item.organizerId)]]} />
    <InfoCard title="Lugar y horario" rows={[
      ['Lugar', item.locationName], ['Coordenadas', `${item.latitude.toFixed(6)}, ${item.longitude.toFixed(6)}`],
      ['Inicio', formatDate(item.startsAt, item.timeZone)], ['Fin', formatDate(item.endsAt, item.timeZone)], ['Zona horaria', item.timeZone],
    ]} />
    <InfoCard title="Condiciones" rows={[
      ['Precio', formatPrice(item.price)], ['Cupo', item.capacity === null ? 'Sin límite' : `${item.capacity} participantes`],
      ['Álbum', item.albumVisibility === 'public' ? 'Público' : 'Privado'],
    ]} />
    <InfoCard title="Registro" rows={[
      ['Creación', formatDate(item.createdAt, item.timeZone)], ['Última edición', formatDate(item.updatedAt, item.timeZone)],
      ...(item.completedAt ? [['Finalizada', formatDate(item.completedAt, item.timeZone)] as [string, string]] : []),
    ]} />
  </>;
}

function InfoCard({ title, rows }: { title?: string; rows: [string, ReactNode][] }) {
  return <View style={styles.info}>
    {title && <Text style={styles.infoTitle}>{title}</Text>}
    {rows.map(([label, value], index) => <View key={label} style={[styles.infoRow, index > 0 && styles.infoDivider]}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text selectable style={styles.infoValue}>{value}</Text>
    </View>)}
  </View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  logout: { minHeight: 40, paddingHorizontal: 16, borderRadius: 20, justifyContent: 'center', backgroundColor: '#FFF2EF' },
  logoutText: { color: colors.danger, fontWeight: '900' },
  list: { padding: 16, paddingBottom: 40, flexGrow: 1 },
  listHeader: { gap: 10, marginBottom: 12 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  sectionTitle: { color: colors.ink, fontSize: 19, fontWeight: '900', letterSpacing: -0.3 },
  sectionHelp: { color: colors.muted, fontSize: 13, marginTop: 2 },
  countPill: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12, backgroundColor: colors.softCoral },
  countText: { color: colors.coral, fontSize: 12, fontWeight: '900' },
  success: { padding: 12, borderRadius: 14, backgroundColor: colors.softGreen }, successText: { color: colors.ink, fontWeight: '800' },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, marginBottom: 12, borderRadius: 22, backgroundColor: colors.surface, ...shadow, shadowOpacity: 0.08, shadowRadius: 12 },
  cardPressed: { transform: [{ scale: 0.98 }] },
  cardBody: { flex: 1, gap: 3 },
  tagRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 3 },
  cardTitle: { color: colors.text, fontSize: 17, fontWeight: '900' },
  cardMeta: { color: colors.muted, fontSize: 14 }, cardSmall: { color: colors.ink, fontSize: 12, fontWeight: '700', marginTop: 2 },
  tag: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10 },
  tag_soft: { backgroundColor: colors.softCoral }, tag_live: { backgroundColor: colors.coral }, tag_dark: { backgroundColor: '#3A2A33E6' }, tag_danger: { backgroundColor: '#FFE1DB' },
  tagText: { fontSize: 11, fontWeight: '900' },
  tagText_soft: { color: colors.coral }, tagText_live: { color: '#FFFFFF' }, tagText_dark: { color: '#FFFFFF' }, tagText_danger: { color: colors.danger },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#FFFFFF' },
  arrow: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.coral, alignItems: 'center', justifyContent: 'center' },
  arrowText: { color: '#FFFFFF', fontSize: 17, fontWeight: '900', marginTop: -2 },
  empty: { alignItems: 'center', gap: 12, padding: 24, borderRadius: 22, backgroundColor: colors.surface, ...shadow, shadowOpacity: 0.08 },
  emptyIcon: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.softCoral, alignItems: 'center', justifyContent: 'center' },
  emptyIconText: { color: colors.coral, fontSize: 24, fontWeight: '900' },
  emptyTitle: { color: colors.text, fontSize: 16, fontWeight: '800', textAlign: 'center' },
  pager: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4 }, pageText: { color: colors.muted, fontWeight: '800' },
  actions: { flexDirection: 'row', gap: 10, marginTop: 6 },
  hero: { alignItems: 'center', gap: 6, padding: 16, marginBottom: 12, borderRadius: 24, backgroundColor: colors.surface, overflow: 'hidden', ...shadow, shadowOpacity: 0.08, shadowRadius: 12 },
  heroCover: { position: 'absolute', top: 0, left: 0, right: 0, height: 58, backgroundColor: colors.softCoral },
  heroRing: { width: 94, height: 94, borderRadius: 47, padding: 4, backgroundColor: colors.coral, marginTop: 4 },
  heroAvatar: { borderWidth: 3, borderColor: colors.surface },
  heroTitle: { color: colors.text, fontSize: 22, fontWeight: '900', textAlign: 'center', letterSpacing: -0.4 },
  info: { padding: 16, marginBottom: 12, borderRadius: 22, backgroundColor: colors.surface, ...shadow, shadowOpacity: 0.08, shadowRadius: 12 },
  infoTitle: { color: colors.coral, fontSize: 11, fontWeight: '900', letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 4 },
  infoRow: { paddingVertical: 10, gap: 2 }, infoDivider: { borderTopWidth: 1, borderTopColor: '#F0ECE5' },
  infoLabel: { color: colors.muted, fontSize: 12, fontWeight: '700' },
  infoValue: { color: colors.text, fontSize: 15, fontWeight: '700', lineHeight: 21 },
});
