import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { reviewOrganizer } from '../../services/activities';
import { ApiError } from '../../services/api';
import type { MyReview } from '../../types/activity';
import { Button } from '../ui/Button';
import { StarRating } from '../ui/StarRating';
import { colors } from '../ui/theme';

/**
 * Estrellas (0–5) y comentario opcional para valorar al organizador.
 * Se usa en el detalle de la actividad y en la hoja de valoración de Planes y Perfil.
 */
export function ReviewForm({ activityId, token, initial, onSaved, onUnauthorized, showSuccess = true }: {
  activityId: string; token: string; initial: MyReview | null;
  onSaved: (review: MyReview) => void; onUnauthorized: () => void; showSuccess?: boolean;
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
      if (showSuccess) setMessage({ text: 'Gracias, tu valoración quedó guardada.', error: false });
      onSaved({ rating: saved.rating, comment: saved.comment });
    } catch (caught) {
      if (caught instanceof ApiError && caught.code === 'UNAUTHORIZED') onUnauthorized();
      setMessage({ text: caught instanceof Error ? caught.message : 'No se pudo guardar la valoración.', error: true });
    } finally { setBusy(false); }
  }

  return <View style={styles.form}>
    <View style={styles.stars}>
      <StarRating value={rating} onChange={setRating} size={30} disabled={busy} />
      <Text style={styles.value}>{rating}/5</Text>
    </View>
    <TextInput value={comment} onChangeText={setComment} editable={!busy} maxLength={500} multiline
      accessibilityLabel="Comentario opcional" placeholder="¿Qué tal estuvo? (opcional)" placeholderTextColor="#7A817D" style={styles.input} />
    {message && <Text accessibilityRole={message.error ? 'alert' : undefined} accessibilityLiveRegion="polite"
      style={message.error ? styles.error : styles.ok}>{message.text}</Text>}
    <Button title={busy ? 'Guardando…' : initial ? 'Actualizar valoración' : 'Enviar valoración'} disabled={busy} onPress={() => { void save(); }} />
  </View>;
}

const styles = StyleSheet.create({
  form: { gap: 6 },
  stars: { flexDirection: 'row', alignItems: 'center', gap: 8 }, value: { color: colors.ink, fontWeight: '900' },
  input: { minHeight: 72, borderRadius: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, padding: 12, color: colors.text, textAlignVertical: 'top', fontSize: 15 },
  error: { color: colors.danger, lineHeight: 19 }, ok: { color: colors.ink, fontWeight: '700' },
});
