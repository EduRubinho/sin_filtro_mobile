import { useState, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { EventRecord, EventStatus } from '../../types/event';
import { createEvent, editEvent } from '../../services/admin';
import { eventChanges, eventDraft, eventPayload } from '../../utils/eventForm';
import { useAdminTask } from '../../hooks/useAdminTask';
import { Pill } from '../ui/AppHeader';
import { Choice, Field, Notice, Sheet, labels, s } from '../ui/FormControls';
import { colors, shadow } from '../ui/theme';
import { OrganizerPicker } from './OrganizerPicker';
import { LocationPicker } from '../ui/LocationPicker';
import { DateTimeField } from '../ui/DateTimeField';

export function EventForm({ token, event, organizerLabel, onClose, onSaved }: { token: string; event?: EventRecord; organizerLabel?: string; onClose: () => void; onSaved: () => void }) {
  const [now] = useState(() => Date.now());
  const [draft, setDraft] = useState(() => eventDraft(event));
  const [organizerName, setOrganizerName] = useState('');
  const { busy, error, run } = useAdminTask();
  const change = (key: keyof typeof draft, value: string) => setDraft(current => ({ ...current, [key]: value }));
  const closed = event?.status === 'cancelled' || event?.status === 'completed';
  const frozen = !!event && (closed || Date.parse(event.startsAt) <= now);
  const statuses: EventStatus[] = closed ? [event.status] : event?.status === 'published'
    ? ['published', 'cancelled', ...(Date.parse(event.startsAt) <= now ? ['completed' as const] : [])]
    : event ? ['draft', 'published', 'cancelled'] : ['draft', 'published'];
  const startDate = Number.isFinite(Date.parse(draft.startsAt)) ? new Date(draft.startsAt) : undefined;
  const save = () => run(async () => {
    const input = eventPayload(draft);
    if (event) {
      const changes = eventChanges(input, event);
      if (!Object.keys(changes).length) { onClose(); return; }
      await editEvent(token, event.id, changes);
    } else await createEvent(token, input);
    onSaved();
  });
  return <Sheet title={event ? 'Editar actividad' : 'Crear actividad'} busy={busy} onClose={onClose}>
    <Notice text="La actividad pertenece al organizador. La cuenta administrativa solo gestiona los datos." />
    <Section title="Organizador">
      {event ? <View style={styles.locked}><Text style={styles.lockedText}>{organizerLabel ?? `Usuario #${event.organizerId}`}</Text><Text style={s.note}>No se puede cambiar después de crearla.</Text></View> : <>
        {draft.organizerId ? <View style={styles.locked}><Text style={styles.lockedText}>{organizerName} · #{draft.organizerId}</Text></View> : <Notice text="Elige la cuenta que organiza la actividad." />}
        <OrganizerPicker token={token} selected={draft.organizerId} disabled={busy} onSelect={user => { change('organizerId', user.id); setOrganizerName(user.profile.displayName || user.email); }} />
      </>}
    </Section>
    <Section title="Detalles">
      <Field label="Título" value={draft.title} onChangeText={value => change('title', value)} maxLength={140} editable={!busy} />
      <Field label="Descripción" value={draft.description} onChangeText={value => change('description', value)} maxLength={4000} multiline editable={!busy} />
      <Text style={s.label}>Privacidad del álbum</Text>
      <View style={s.row}>{(['private', 'public'] as const).map(value => <Choice key={value} label={value === 'private' ? 'Privado' : 'Público'} selected={draft.albumVisibility === value} disabled={busy || (!!event && event.status !== 'draft')} onPress={() => change('albumVisibility', value)} />)}</View>
      <Notice text="Queda fija al publicar. Público: cualquiera puede ver las fotos. Privado: solo asistentes validados." />
    </Section>
    <Section title="Lugar">
      {frozen && <Notice text="El lugar y el horario están bloqueados porque la actividad ya comenzó o está cerrada." />}
      <Field label="Nombre del lugar" value={draft.locationName} onChangeText={value => change('locationName', value)} maxLength={160} editable={!busy && !frozen} />
      <LocationPicker disabled={busy || frozen}
        value={draft.latitude && draft.longitude ? { latitude: Number(draft.latitude), longitude: Number(draft.longitude) } : null}
        onChange={location => setDraft(current => ({ ...current, latitude: String(location.latitude), longitude: String(location.longitude) }))} />
    </Section>
    <Section title="Fecha y hora" hint="Zona America/Lima">
      <DateTimeField label="Inicio" value={draft.startsAt} minimumDate={new Date(now)} disabled={busy || frozen} onChange={value => setDraft(current => {
        const currentEnd = Date.parse(current.endsAt);
        const suggestedEnd = new Date(Date.parse(value) + 2 * 60 * 60 * 1000).toISOString();
        return { ...current, startsAt: value, endsAt: !Number.isFinite(currentEnd) || currentEnd <= Date.parse(value) ? suggestedEnd : current.endsAt };
      })} />
      <DateTimeField label="Fin" value={draft.endsAt} minimumDate={startDate} disabled={busy || frozen} onChange={value => change('endsAt', value)} />
    </Section>
    <Section title="Precio y cupo" hint="El cupo es para participantes; el organizador no ocupa plaza.">
      <View style={styles.half}>
        <View style={{ flex: 1 }}><Field label="Precio (S/)" placeholder="0 = gratis" value={draft.price} onChangeText={value => change('price', value)} keyboardType="decimal-pad" editable={!busy} /></View>
        <View style={{ flex: 1 }}><Field label="Cupo" placeholder="Sin límite" value={draft.capacity} onChangeText={value => change('capacity', value)} keyboardType="number-pad" editable={!busy} /></View>
      </View>
    </Section>
    <Section title="Estado">
      <View style={s.row}>{statuses.map(status => <Choice key={status} label={labels[status]} selected={draft.status === status} disabled={busy} onPress={() => change('status', status)} />)}</View>
      {(draft.status === 'cancelled' || draft.status === 'completed') && !closed && <Notice text="Al guardar este estado, la actividad quedará cerrada y no podrá reabrirse." />}
    </Section>
    {error && <Notice error text={error} />}
    <Pill title={busy ? 'Guardando…' : event ? 'Guardar cambios' : 'Crear actividad'} busy={busy}
      disabled={!draft.organizerId || !draft.latitude || !draft.longitude || !draft.startsAt || !draft.endsAt} onPress={() => { void save(); }} />
  </Sheet>;
}

function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return <View style={styles.section}>
    <Text style={styles.sectionTitle}>{title}</Text>
    {hint && <Text style={styles.hint}>{hint}</Text>}
    {children}
  </View>;
}

const styles = StyleSheet.create({
  section: { padding: 16, marginBottom: 14, borderRadius: 22, backgroundColor: colors.surface, gap: 6, ...shadow, shadowOpacity: 0.08, shadowRadius: 12 },
  sectionTitle: { color: colors.coral, fontSize: 11, fontWeight: '900', letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 4 },
  hint: { color: colors.muted, fontSize: 13, marginTop: -4, marginBottom: 6 },
  locked: { padding: 12, borderRadius: 16, backgroundColor: '#FFF8F5', borderWidth: 1.5, borderColor: '#F6DDD4' },
  lockedText: { color: colors.ink, fontWeight: '800' },
  half: { flexDirection: 'row', gap: 10 },
});
