import type { PropsWithChildren } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { useStableSafeAreaInsets } from '../../hooks/useStableSafeAreaInsets';
import { colors, shadow } from './theme';

/** Mismos nombres que la app de usuarios: «actividad» es femenino. */
export const labels = { draft: 'Borrador', published: 'Publicada', completed: 'Finalizada', cancelled: 'Cancelada', active: 'Activo', suspended: 'Suspendido', deleted: 'Eliminado' };

/** Fecha sin segundos; con `timeZone` se muestra la hora del lugar del evento (igual que el detalle de la app). */
export const formatDate = (value: string, timeZone?: string) => new Intl.DateTimeFormat('es-PE', {
  timeZone, day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true,
}).format(new Date(value));

export function Field({ label, ...props }: TextInputProps & { label: string }) {
  return <View style={s.field}><Text style={s.label}>{label}</Text><TextInput accessibilityLabel={label} placeholderTextColor="#A79C95" style={[s.input, props.multiline && { minHeight: 96, textAlignVertical: 'top' }]} {...props} /></View>;
}

/** Píldora seleccionable: coral cuando está elegida. */
export function Choice({ label, selected = false, onPress, disabled = false }: { label: string; selected?: boolean; onPress: () => void; disabled?: boolean }) {
  return <Pressable accessibilityRole="button" accessibilityState={{ selected, disabled }} disabled={disabled} onPress={onPress}
    style={({ pressed }) => [s.choice, selected && s.selected, disabled && !selected && { opacity: 0.45 }, pressed && { transform: [{ scale: 0.96 }] }]}>
    <Text style={[s.choiceText, selected && { color: '#FFFFFF' }]}>{label}</Text>
  </Pressable>;
}

/** Hoja a pantalla completa del panel: cabecera blanca con botón redondo de cerrar y cuerpo redondeado. */
export function Sheet({ title, subtitle = 'SinFiltro · Admin', onClose, busy = false, children }: PropsWithChildren<{ title: string; subtitle?: string; onClose: () => void; busy?: boolean }>) {
  const insets = useStableSafeAreaInsets();
  return <Modal animationType="slide" presentationStyle="fullScreen" statusBarTranslucent={false} onRequestClose={() => { if (!busy) onClose(); }}>
    <View style={[s.sheetScreen, { paddingTop: insets.top }]}>
      <View style={s.sheetHeader}>
        <Pressable accessibilityRole="button" accessibilityLabel="Cerrar" disabled={busy} onPress={onClose} hitSlop={6}
          style={({ pressed }) => [s.close, busy && { opacity: 0.5 }, pressed && { transform: [{ scale: 0.94 }] }]}>
          <Text style={s.closeText}>✕</Text>
        </Pressable>
        <View style={s.sheetHeading}>
          <Text style={s.brand}>{subtitle.toUpperCase()}</Text>
          <Text accessibilityRole="header" numberOfLines={1} style={s.title}>{title}</Text>
        </View>
      </View>
      <View style={s.sheetSurface}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[s.sheetBody, { paddingBottom: 40 + insets.bottom }]}>{children}</ScrollView>
        </KeyboardAvoidingView>
      </View>
    </View>
  </Modal>;
}

export function Notice({ text, error = false }: { text: string; error?: boolean }) {
  return <Text accessibilityRole={error ? 'alert' : undefined} accessibilityLiveRegion="polite" style={[s.note, error && s.error]}>{text}</Text>;
}

export const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  brand: { color: colors.coral, letterSpacing: 1.6, fontWeight: '900', fontSize: 11 },
  title: { color: colors.ink, fontSize: 24, fontWeight: '900', flexShrink: 1, letterSpacing: -0.5 },
  note: { color: colors.muted, fontSize: 13, lineHeight: 19, marginVertical: 6 },
  error: { color: colors.danger, backgroundColor: '#FFF2EF', borderRadius: 14, overflow: 'hidden', padding: 12, fontWeight: '600' },
  row: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', alignItems: 'center' },
  choice: { borderRadius: 20, paddingHorizontal: 16, paddingVertical: 9, minHeight: 40, justifyContent: 'center', backgroundColor: colors.surface, ...shadow, shadowOpacity: 0.12, shadowRadius: 6, shadowOffset: { width: 0, height: 2 } },
  selected: { backgroundColor: colors.coral }, choiceText: { color: colors.text, fontWeight: '800' },
  card: { backgroundColor: colors.surface, borderRadius: 22, padding: 16, marginBottom: 12, gap: 6, ...shadow, shadowOpacity: 0.08, shadowRadius: 12 },
  cardTitle: { color: colors.text, fontWeight: '900', fontSize: 17 }, meta: { color: colors.muted, lineHeight: 20 },
  badge: { color: colors.coral, fontWeight: '900', fontSize: 12 },
  sheetScreen: { flex: 1, backgroundColor: colors.surface },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18, paddingTop: 8, paddingBottom: 18 },
  sheetHeading: { flex: 1, gap: 2 },
  close: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', ...shadow, shadowOpacity: 0.12, shadowRadius: 8 },
  closeText: { color: colors.ink, fontSize: 17, fontWeight: '900' },
  sheetSurface: { flex: 1, backgroundColor: '#FFFDFB', borderTopLeftRadius: 28, borderTopRightRadius: 28,
    shadowColor: '#17352D', shadowOpacity: 0.08, shadowRadius: 14, shadowOffset: { width: 0, height: -4 }, elevation: 6 },
  sheetBody: { padding: 18, width: '100%', maxWidth: 680, alignSelf: 'center' },
  field: { marginBottom: 14 }, label: { color: colors.text, fontWeight: '800', marginBottom: 7, fontSize: 14 },
  input: { color: colors.text, backgroundColor: '#FFF8F5', borderWidth: 1.5, borderColor: '#F6DDD4', borderRadius: 16, paddingHorizontal: 14, paddingVertical: 13, minHeight: 52, fontSize: 16 },
});
