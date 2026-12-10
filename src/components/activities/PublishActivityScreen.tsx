import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Image, Keyboard, Pressable, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '../../hooks/useAuth';
import { deleteActivityImage, getActivity, makePrimaryActivityImage, publishActivity, updateActivity, uploadActivityImage } from '../../services/activities';
import { eventDraft, eventPayload, type EventDraft } from '../../utils/eventForm';
import { pickJpegImages, uploadKey } from '../../utils/pickImages';
import { ApiError } from '../../services/api';
import type { ActivityImage as SavedImage } from '../../types/activity';
import { Button } from '../ui/Button';
import { FormScreen } from '../ui/FormScreen';
import { LocationPicker } from '../ui/LocationPicker';
import { DateTimeField } from '../ui/DateTimeField';
import { Choice, Field, Notice, s } from '../ui/FormControls';
import { colors } from '../ui/theme';
import { ActivityImage } from './ActivityImage';

const MAX_IMAGES = 5;
interface PendingImage { key: string; uri: string; status: 'pending' | 'uploading' | 'failed' | 'done'; error?: string }

function initialDraft(userId: string): EventDraft {
  const start = new Date(Date.now() + 60 * 60 * 1000);
  const end = new Date(start.getTime() + 2 * 60 * 60 * 1000);
  return { ...eventDraft(), organizerId: userId, status: 'published', startsAt: start.toISOString(), endsAt: end.toISOString() };
}

export function PublishActivityScreen({ activityId }: { activityId?: string } = {}) {
  const { session, expireSession } = useAuth();
  const token = session?.token ?? '';
  const [openedAt] = useState(() => Date.now());
  const [draft, setDraft] = useState(() => initialDraft(session?.user.id ?? ''));
  const [saved, setSaved] = useState<SavedImage[]>([]);
  const [pending, setPending] = useState<PendingImage[]>([]);
  // Si la actividad se creó pero alguna imagen falló, reintentar solo sube las imágenes pendientes.
  const [createdId, setCreatedId] = useState<string | null>(null);
  const [loadingActivity, setLoadingActivity] = useState(!!activityId);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const locked = useRef(false);
  const startDate = Number.isFinite(Date.parse(draft.startsAt)) ? new Date(draft.startsAt) : undefined;
  const targetId = activityId ?? createdId;
  const remaining = MAX_IMAGES - saved.length - pending.filter(image => image.status !== 'done').length;

  useEffect(() => {
    if (!activityId) return;
    let active = true;
    void getActivity(token, activityId).then(activity => {
      if (!active) return;
      if (!activity.viewer.isOrganizer) throw new ApiError('FORBIDDEN', 'Solo el organizador puede editar esta actividad.');
      setDraft(eventDraft(activity)); setSaved(activity.images);
    }).catch(caught => {
      if (!active) return;
      if (caught instanceof ApiError && caught.code === 'UNAUTHORIZED') expireSession();
      setError(caught instanceof Error ? caught.message : 'No se pudo cargar la actividad.');
    }).finally(() => { if (active) setLoadingActivity(false); });
    return () => { active = false; };
  }, [activityId, expireSession, token]);

  const change = (key: keyof EventDraft, value: string) => setDraft(current => ({ ...current, [key]: value }));
  const fail = (caught: unknown, fallback: string) => {
    if (caught instanceof ApiError && caught.code === 'UNAUTHORIZED') expireSession();
    setError(caught instanceof Error ? caught.message : fallback);
  };
  async function guarded(action: () => Promise<void>, fallback: string) {
    if (locked.current) return;
    locked.current = true; setBusy(true); setError(null);
    try { await action(); } catch (caught) { fail(caught, fallback); } finally { locked.current = false; setBusy(false); }
  }

  const pick = (camera: boolean) => guarded(async () => {
    const uris = await pickJpegImages(camera, remaining);
    setPending(current => [...current, ...uris.map(uri => ({ key: uploadKey(), uri, status: 'pending' as const }))]);
  }, 'No se pudo preparar la imagen.');

  const removeSaved = (image: SavedImage) => Alert.alert('Quitar imagen', 'La imagen dejará de mostrarse en la actividad y el mapa.', [
    { text: 'Cancelar', style: 'cancel' },
    { text: 'Quitar', style: 'destructive', onPress: () => { void guarded(async () => {
      await deleteActivityImage(token, activityId!, image.id);
      setSaved(current => current.filter(item => item.id !== image.id));
    }, 'No se pudo quitar la imagen.'); } },
  ]);
  const primarySaved = (image: SavedImage) => guarded(async () => { setSaved(await makePrimaryActivityImage(token, activityId!, image.id)); }, 'No se pudo cambiar la imagen principal.');
  // Sin imágenes guardadas, la primera pendiente será la principal.
  const primaryPending = (key: string) => setPending(current => [...current.filter(image => image.key === key), ...current.filter(image => image.key !== key)]);

  async function uploadPending(id: string) {
    let failed = 0;
    for (const image of pending.filter(item => item.status !== 'done')) {
      setPending(current => current.map(item => item.key === image.key ? { ...item, status: 'uploading', error: undefined } : item));
      try {
        const uploaded = await uploadActivityImage(token, id, image.uri, image.key);
        setPending(current => current.map(item => item.key === image.key ? { ...item, status: 'done' } : item));
        setSaved(current => current.some(item => item.id === uploaded.id) ? current : [...current, uploaded]);
      } catch (caught) {
        failed++;
        setPending(current => current.map(item => item.key === image.key ? { ...item, status: 'failed', error: caught instanceof Error ? caught.message : 'Error de subida' } : item));
        if (caught instanceof ApiError && caught.code === 'UNAUTHORIZED') { expireSession(); break; }
      }
    }
    return failed;
  }

  function submit() {
    Keyboard.dismiss();
    void guarded(async () => {
      const { organizerId: _organizerId, status: _status, ...input } = eventPayload(draft);
      let id = targetId;
      if (activityId) await updateActivity(token, activityId, input);
      else if (!id) { id = await publishActivity(token, input); setCreatedId(id); }
      const failed = id ? await uploadPending(id) : 0;
      if (failed) throw new Error(`${activityId ? 'Los cambios se guardaron' : 'La actividad se publicó'}, pero ${failed === 1 ? 'una imagen no se subió' : `${failed} imágenes no se subieron`}. Toca «Reintentar imágenes».`);
      if (activityId) router.back(); else router.replace(`/activity/${id}`);
    }, 'No se pudo publicar la actividad.');
  }

  if (loadingActivity) return <FormScreen title="Editar actividad" subtitle="Cargando la información de tu actividad…"><ActivityIndicator color="#1E5547" /></FormScreen>;

  const frozen = !!activityId && Number.isFinite(Date.parse(draft.startsAt)) && Date.parse(draft.startsAt) <= openedAt;
  const showPending = pending.filter(image => image.status !== 'done');
  return <FormScreen title={activityId ? 'Editar actividad' : 'Publicar actividad'} subtitle={activityId ? 'Actualiza la información que verán los participantes.' : 'Completa la información y elige el punto de encuentro en el mapa.'}>
    <Text style={s.label}>Imágenes de la actividad</Text>
    <Notice text={`Hasta ${MAX_IMAGES}. La principal se verá en el detalle, las tarjetas y el marcador del mapa. Son públicas y distintas de las fotos del álbum.`} />
    <View style={styles.grid}>
      {saved.map((image, index) => <View key={image.id} style={styles.tile}>
        <ActivityImage path={image.thumbUrl} style={styles.thumb} />
        {index === 0 ? <Text style={styles.primary}>Principal</Text> : <Pressable accessibilityRole="button" disabled={busy} onPress={() => { void primarySaved(image); }} style={styles.tileAction}><Text style={styles.tileActionText}>Hacer principal</Text></Pressable>}
        {activityId && <Pressable accessibilityRole="button" accessibilityLabel="Quitar imagen" disabled={busy} onPress={() => removeSaved(image)} style={styles.remove}><Text style={styles.removeText}>×</Text></Pressable>}
      </View>)}
      {showPending.map((image, index) => <View key={image.key} style={styles.tile}>
        <Image source={{ uri: image.uri }} style={styles.thumb} />
        {image.status === 'uploading' ? <ActivityIndicator style={styles.tileStatus} color={colors.ink} />
          : !saved.length && index === 0 ? <Text style={styles.primary}>Principal</Text>
            : !saved.length ? <Pressable accessibilityRole="button" disabled={busy} onPress={() => primaryPending(image.key)} style={styles.tileAction}><Text style={styles.tileActionText}>Hacer principal</Text></Pressable>
              : <Text style={[styles.tileState, image.status === 'failed' && styles.failed]}>{image.status === 'failed' ? 'Falló' : 'Por subir'}</Text>}
        {image.status !== 'uploading' && <Pressable accessibilityRole="button" accessibilityLabel="Quitar de la selección" disabled={busy} onPress={() => setPending(current => current.filter(item => item.key !== image.key))} style={styles.remove}><Text style={styles.removeText}>×</Text></Pressable>}
      </View>)}
    </View>
    {remaining > 0 && <View style={s.row}>
      <Choice label="＋ Galería" disabled={busy} onPress={() => { void pick(false); }} />
      <Choice label="Cámara" disabled={busy} onPress={() => { void pick(true); }} />
    </View>}
    {!saved.length && !showPending.length && <Notice text="Sin imágenes se mostrará una imagen de respaldo." />}
    <View style={{ height: 14 }} />

    <Text style={s.label}>Privacidad del álbum</Text>
    <View style={s.row}>{(['private', 'public'] as const).map(value => <Choice key={value} label={value === 'private' ? 'Privado' : 'Público'} selected={draft.albumVisibility === value} disabled={busy || !!targetId} onPress={() => change('albumVisibility', value)} />)}</View>
    <Notice text="Queda fija al publicar. Público: cualquiera puede ver las fotos. Privado: solo asistentes validados. En ambos casos, subir fotos requiere asistencia validada y que la actividad termine." />
    <Field label="Título" value={draft.title} onChangeText={value => change('title', value)} maxLength={140} editable={!busy} />
    <Field label="Descripción" value={draft.description} onChangeText={value => change('description', value)} maxLength={4000} multiline editable={!busy} />
    {frozen && <Notice text="El lugar y el horario quedan bloqueados después del inicio." />}
    <Field label="Nombre del lugar" placeholder="Ej.: Parque Perú, cancha 2" value={draft.locationName} onChangeText={value => change('locationName', value)} maxLength={160} editable={!busy && !frozen} />
    <LocationPicker disabled={busy || frozen} value={draft.latitude && draft.longitude ? { latitude: Number(draft.latitude), longitude: Number(draft.longitude) } : null}
      onChange={location => setDraft(current => ({ ...current, latitude: String(location.latitude), longitude: String(location.longitude) }))} />
    <Notice text="Fecha y hora · zona America/Lima" />
    <DateTimeField label="Inicio" value={draft.startsAt} minimumDate={new Date()} disabled={busy || frozen} onChange={value => setDraft(current => {
      const currentEnd = Date.parse(current.endsAt);
      const suggestedEnd = new Date(Date.parse(value) + 2 * 60 * 60 * 1000).toISOString();
      return { ...current, startsAt: value, endsAt: currentEnd <= Date.parse(value) ? suggestedEnd : current.endsAt };
    })} />
    <DateTimeField label="Fin" value={draft.endsAt} minimumDate={startDate} disabled={busy || frozen} onChange={value => change('endsAt', value)} />
    <Field label="Precio en soles (S/) · 0 para gratis" value={draft.price} onChangeText={value => change('price', value)} keyboardType="decimal-pad" editable={!busy} />
    <Field label="Cupo · vacío para sin límite" value={draft.capacity} onChangeText={value => change('capacity', value)} keyboardType="number-pad" editable={!busy} />
    {error && <Notice error text={error} />}
    <Button title={busy ? 'Guardando…' : createdId ? 'Reintentar imágenes' : activityId ? 'Guardar cambios' : 'Publicar actividad'}
      disabled={busy || loadingActivity || !draft.latitude || !draft.longitude} onPress={submit} />
    <Button title={createdId ? 'Ver la actividad sin esas imágenes' : 'Cancelar'} variant="secondary" disabled={busy}
      onPress={() => { if (createdId) router.replace(`/activity/${createdId}`); else router.back(); }} />
  </FormScreen>;
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 10 },
  tile: { width: 96, gap: 5 },
  thumb: { width: 96, height: 96, borderRadius: 14, backgroundColor: colors.softGreen },
  primary: { alignSelf: 'flex-start', color: '#FFFFFF', backgroundColor: colors.coral, fontSize: 11, fontWeight: '900', paddingHorizontal: 7, paddingVertical: 3, borderRadius: 8, overflow: 'hidden' },
  tileAction: { minHeight: 28, justifyContent: 'center' }, tileActionText: { color: colors.ink, fontSize: 11, fontWeight: '800', textDecorationLine: 'underline' },
  tileState: { color: colors.muted, fontSize: 11, fontWeight: '700' }, failed: { color: colors.danger }, tileStatus: { alignSelf: 'flex-start' },
  remove: { position: 'absolute', top: 4, right: 4, width: 28, height: 28, borderRadius: 14, backgroundColor: '#000000AA', alignItems: 'center', justifyContent: 'center' },
  removeText: { color: '#FFFFFF', fontSize: 18, lineHeight: 20, fontWeight: '800' },
});
