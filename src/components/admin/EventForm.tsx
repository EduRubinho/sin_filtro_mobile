import { useState } from 'react';
import { Text, View } from 'react-native';
import type { EventRecord, EventStatus } from '../../types/event';
import { createEvent, editEvent } from '../../services/admin';
import { eventChanges, eventDraft, eventPayload } from '../../utils/eventForm';
import { useAdminTask } from '../../hooks/useAdminTask';
import { Button } from '../ui/Button';
import { Choice, Field, Notice, Sheet, labels, s } from '../ui/FormControls';
import { OrganizerPicker } from './OrganizerPicker';
import { LocationPicker } from '../ui/LocationPicker';
import { DateTimeField } from '../ui/DateTimeField';

export function EventForm({ token, event, onClose, onSaved }: { token: string; event?: EventRecord; onClose: () => void; onSaved: () => void }) {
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
  return <Sheet title={event ? 'Editar evento' : 'Crear evento'} busy={busy} onClose={onClose}>
    <Notice text="El evento pertenece al organizador seleccionado. La cuenta administrativa solo gestiona los datos." />
    {event ? <Notice text={`Organizador: usuario #${event.organizerId}. No se puede cambiar.`} /> : <>
      {draft.organizerId && <Notice text={`Seleccionado: ${organizerName} · #${draft.organizerId}`} />}
      <OrganizerPicker token={token} selected={draft.organizerId} disabled={busy} onSelect={user => { change('organizerId', user.id); setOrganizerName(user.profile.displayName || user.email); }} />
    </>}
    <Text style={s.label}>Privacidad del álbum</Text>
    <View style={s.row}>{(['private', 'public'] as const).map(value => <Choice key={value} label={value === 'private' ? 'Privado' : 'Público'} selected={draft.albumVisibility === value} disabled={busy || (!!event && event.status !== 'draft')} onPress={() => change('albumVisibility', value)} />)}</View>
    <Notice text="Queda fija al publicar. Público: cualquiera puede ver las fotos. Privado: solo asistentes validados. En ambos casos, subir fotos requiere asistencia validada y que la actividad termine." />
    <Field label="Título" value={draft.title} onChangeText={value => change('title', value)} maxLength={140} editable={!busy} />
    <Field label="Descripción" value={draft.description} onChangeText={value => change('description', value)} maxLength={4000} multiline editable={!busy} />
    <View style={{ height: 16 }} />
    {frozen && <Notice text="El lugar y el horario están bloqueados porque el evento ya comenzó o está cerrado." />}
    <Field label="Nombre del lugar" value={draft.locationName} onChangeText={value => change('locationName', value)} maxLength={160} editable={!busy && !frozen} />
    <LocationPicker disabled={busy || frozen}
      value={draft.latitude && draft.longitude ? { latitude: Number(draft.latitude), longitude: Number(draft.longitude) } : null}
      onChange={location => setDraft(current => ({ ...current, latitude: String(location.latitude), longitude: String(location.longitude) }))} />
    <Notice text="Selecciona el día y la hora usando los controles del dispositivo. Las horas se guardan con la zona America/Lima." />
    <DateTimeField label="Inicio" value={draft.startsAt} minimumDate={new Date(now)} disabled={busy || frozen} onChange={value => setDraft(current => {
      const currentEnd = Date.parse(current.endsAt);
      const suggestedEnd = new Date(Date.parse(value) + 2 * 60 * 60 * 1000).toISOString();
      return { ...current, startsAt: value, endsAt: !Number.isFinite(currentEnd) || currentEnd <= Date.parse(value) ? suggestedEnd : current.endsAt };
    })} />
    <DateTimeField label="Fin" value={draft.endsAt} minimumDate={startDate} disabled={busy || frozen} onChange={value => change('endsAt', value)} />
    <Field label="Precio en soles (S/) · 0 para gratis" value={draft.price} onChangeText={value => change('price', value)} keyboardType="decimal-pad" editable={!busy} />
    <Field label="Cupo · vacío para sin límite" value={draft.capacity} onChangeText={value => change('capacity', value)} keyboardType="number-pad" editable={!busy} />
    <Notice text="El cupo corresponde a participantes; el organizador no ocupa una plaza." />
    <Text style={s.label}>Estado</Text><View style={s.row}>{statuses.map(status => <Choice key={status} label={labels[status]} selected={draft.status === status} disabled={busy} onPress={() => change('status', status)} />)}</View>
    {(draft.status === 'cancelled' || draft.status === 'completed') && !closed && <Notice text="Al guardar este estado, el evento quedará cerrado y no podrá reabrirse." />}
    {error && <Notice error text={error} />}
    <Button title={busy ? 'Guardando…' : event ? 'Guardar cambios' : 'Crear evento'} disabled={busy || !draft.organizerId || !draft.latitude || !draft.longitude || !draft.startsAt || !draft.endsAt} onPress={save} />
  </Sheet>;
}
