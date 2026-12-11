import { router } from 'expo-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Alert, Image, Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../hooks/useAuth';
import { deleteActivityImage, getActivity, makePrimaryActivityImage, publishActivity, updateActivity, uploadActivityImage } from '../../services/activities';
import { eventDraft, eventPayload, type EventDraft } from '../../utils/eventForm';
import { pickJpegImages, uploadKey } from '../../utils/pickImages';
import { ApiError } from '../../services/api';
import type { ActivityImage as SavedImage } from '../../types/activity';
import { AppHeader, Chip, Pill, SheetBody } from '../ui/AppHeader';
import { PlansIcon } from '../ui/Icons';
import { LocationPicker } from '../ui/LocationPicker';
import { DateTimeField } from '../ui/DateTimeField';
import { Field, Notice } from '../ui/FormControls';
import { colors, shadow } from '../ui/theme';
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

  const title = activityId ? 'Editar actividad' : 'Publicar actividad';
  const header = <AppHeader icon={<PlansIcon color={colors.coral} filled size={22} />} title={title}
    subtitle={loadingActivity ? 'Cargando tu actividad…' : activityId ? 'Actualiza lo que verán los participantes' : 'Completa los datos y elige el punto de encuentro'}
    back={{ disabled: busy }} showProfile={false} />;
  if (loadingActivity) return <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>{header}
    <SheetBody><View style={styles.center}><ActivityIndicator color={colors.coral} /></View></SheetBody>
  </SafeAreaView>;

  const frozen = !!activityId && Number.isFinite(Date.parse(draft.startsAt)) && Date.parse(draft.startsAt) <= openedAt;
  const showPending = pending.filter(image => image.status !== 'done');
  const imageCount = saved.length + showPending.length;
  return <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
    {header}
    <SheetBody>
      <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Section step="1" title="Imágenes" hint={imageCount ? `${imageCount} de ${MAX_IMAGES} · la primera es la principal` : 'Sin imágenes se mostrará una imagen de respaldo.'}>
            {imageCount > 0 && <View style={styles.grid}>
              {saved.map((image, index) => <View key={image.id} style={styles.tile}>
                <ActivityImage path={image.thumbUrl} style={styles.thumb} />
                {index === 0 ? <Text style={styles.primary}>Principal</Text> : <Pressable accessibilityRole="button" disabled={busy} onPress={() => { void primarySaved(image); }} style={styles.tileAction}><Text style={styles.tileActionText}>Hacer principal</Text></Pressable>}
                {activityId && <Pressable accessibilityRole="button" accessibilityLabel="Quitar imagen" disabled={busy} onPress={() => removeSaved(image)} style={styles.remove}><Text style={styles.removeText}>×</Text></Pressable>}
              </View>)}
              {showPending.map((image, index) => <View key={image.key} style={styles.tile}>
                <Image source={{ uri: image.uri }} style={styles.thumb} />
                {image.status === 'uploading' ? <ActivityIndicator style={styles.tileStatus} color={colors.coral} />
                  : !saved.length && index === 0 ? <Text style={styles.primary}>Principal</Text>
                    : !saved.length ? <Pressable accessibilityRole="button" disabled={busy} onPress={() => primaryPending(image.key)} style={styles.tileAction}><Text style={styles.tileActionText}>Hacer principal</Text></Pressable>
                      : <Text style={[styles.tileState, image.status === 'failed' && styles.failed]}>{image.status === 'failed' ? 'Falló' : 'Por subir'}</Text>}
                {image.status !== 'uploading' && <Pressable accessibilityRole="button" accessibilityLabel="Quitar de la selección" disabled={busy} onPress={() => setPending(current => current.filter(item => item.key !== image.key))} style={styles.remove}><Text style={styles.removeText}>×</Text></Pressable>}
              </View>)}
            </View>}
            {remaining > 0 && <View style={styles.row}>
              <Pill title="＋ Galería" grow disabled={busy} onPress={() => { void pick(false); }} />
              <Pill title="Cámara" variant="outline" grow disabled={busy} onPress={() => { void pick(true); }} />
            </View>}
          </Section>

          <Section step="2" title="Privacidad del álbum" hint="Queda fija al publicar. Público: cualquiera puede ver las fotos. Privado: solo asistentes validados. En ambos casos, subir fotos requiere asistencia validada y que la actividad termine.">
            <View style={styles.chips}>{(['private', 'public'] as const).map(value => <Chip key={value} role="radio" label={value === 'private' ? 'Privado' : 'Público'} active={draft.albumVisibility === value}
              onPress={() => { if (!busy && !targetId) change('albumVisibility', value); }} />)}</View>
          </Section>

          <Section step="3" title="Detalles">
            <Field label="Título" value={draft.title} onChangeText={value => change('title', value)} maxLength={140} editable={!busy} />
            <Field label="Descripción" placeholder="¿Qué harán? ¿Qué deben llevar?" value={draft.description} onChangeText={value => change('description', value)} maxLength={4000} multiline editable={!busy} />
          </Section>

          <Section step="4" title="Lugar">
            {frozen && <Notice text="El lugar y el horario quedan bloqueados después del inicio." />}
            <Field label="Nombre del lugar" placeholder="Ej.: Parque Perú, cancha 2" value={draft.locationName} onChangeText={value => change('locationName', value)} maxLength={160} editable={!busy && !frozen} />
            <LocationPicker disabled={busy || frozen} value={draft.latitude && draft.longitude ? { latitude: Number(draft.latitude), longitude: Number(draft.longitude) } : null}
              onChange={location => setDraft(current => ({ ...current, latitude: String(location.latitude), longitude: String(location.longitude) }))} />
          </Section>

          <Section step="5" title="Fecha y hora" hint="Zona America/Lima">
            <DateTimeField label="Inicio" value={draft.startsAt} minimumDate={new Date()} disabled={busy || frozen} onChange={value => setDraft(current => {
              const currentEnd = Date.parse(current.endsAt);
              const suggestedEnd = new Date(Date.parse(value) + 2 * 60 * 60 * 1000).toISOString();
              return { ...current, startsAt: value, endsAt: currentEnd <= Date.parse(value) ? suggestedEnd : current.endsAt };
            })} />
            <DateTimeField label="Fin" value={draft.endsAt} minimumDate={startDate} disabled={busy || frozen} onChange={value => change('endsAt', value)} />
          </Section>

          <Section step="6" title="Precio y cupo">
            <View style={styles.row}>
              <View style={styles.half}><Field label="Precio (S/)" placeholder="0 = gratis" value={draft.price} onChangeText={value => change('price', value)} keyboardType="decimal-pad" editable={!busy} /></View>
              <View style={styles.half}><Field label="Cupo" placeholder="Sin límite" value={draft.capacity} onChangeText={value => change('capacity', value)} keyboardType="number-pad" editable={!busy} /></View>
            </View>
          </Section>

          {error && <View style={styles.errorCard}><Notice error text={error} /></View>}
          {!draft.latitude || !draft.longitude ? <Text style={styles.missing}>Marca el punto de encuentro en el mapa para continuar.</Text> : null}
          <View style={styles.actions}>
            <Pill title={busy ? 'Guardando…' : createdId ? 'Reintentar imágenes' : activityId ? 'Guardar cambios' : 'Publicar actividad'} busy={busy}
              disabled={loadingActivity || !draft.latitude || !draft.longitude} onPress={submit} />
            <Pill title={createdId ? 'Ver la actividad sin esas imágenes' : 'Cancelar'} variant="outline" disabled={busy}
              onPress={() => { if (createdId) router.replace(`/activity/${createdId}`); else router.back(); }} />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SheetBody>
  </SafeAreaView>;
}

/** Tarjeta numerada de una parte del formulario. */
function Section({ step, title, hint, children }: { step: string; title: string; hint?: string; children: ReactNode }) {
  return <View style={styles.card}>
    <View style={styles.cardHead}>
      <View style={styles.step}><Text style={styles.stepText}>{step}</Text></View>
      <Text accessibilityRole="header" style={styles.cardTitle}>{title}</Text>
    </View>
    {hint && <Text style={styles.hint}>{hint}</Text>}
    {children}
  </View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface }, fill: { flex: 1 }, center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { padding: 16, paddingBottom: 40, gap: 14 },
  card: { backgroundColor: colors.surface, borderRadius: 22, padding: 16, gap: 10, ...shadow, shadowOpacity: 0.08, shadowRadius: 12 },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  step: { width: 28, height: 28, borderRadius: 14, backgroundColor: colors.softCoral, alignItems: 'center', justifyContent: 'center' },
  stepText: { color: colors.coral, fontSize: 13, fontWeight: '900' },
  cardTitle: { color: colors.ink, fontSize: 17, fontWeight: '900', letterSpacing: -0.2 },
  hint: { color: colors.muted, fontSize: 13, lineHeight: 19, marginTop: -2 },
  row: { flexDirection: 'row', gap: 10 }, half: { flex: 1 }, chips: { flexDirection: 'row', gap: 8, paddingVertical: 2 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { width: 92, gap: 5 },
  thumb: { width: 92, height: 92, borderRadius: 16, backgroundColor: colors.softGreen },
  primary: { alignSelf: 'flex-start', color: '#FFFFFF', backgroundColor: colors.coral, fontSize: 11, fontWeight: '900', paddingHorizontal: 7, paddingVertical: 3, borderRadius: 8, overflow: 'hidden' },
  tileAction: { minHeight: 28, justifyContent: 'center' }, tileActionText: { color: colors.coral, fontSize: 11, fontWeight: '800' },
  tileState: { color: colors.muted, fontSize: 11, fontWeight: '700' }, failed: { color: colors.danger }, tileStatus: { alignSelf: 'flex-start' },
  remove: { position: 'absolute', top: 4, right: 4, width: 26, height: 26, borderRadius: 13, backgroundColor: '#000000AA', alignItems: 'center', justifyContent: 'center' },
  removeText: { color: '#FFFFFF', fontSize: 17, lineHeight: 19, fontWeight: '800' },
  errorCard: { paddingHorizontal: 14, borderRadius: 16, backgroundColor: '#FFF2EF' },
  missing: { color: colors.muted, fontSize: 13, textAlign: 'center' },
  actions: { gap: 10, marginTop: 2 },
});
