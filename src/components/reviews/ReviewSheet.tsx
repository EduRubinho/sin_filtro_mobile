import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../hooks/useAuth';
import type { MyReview } from '../../types/activity';
import { colors } from '../ui/theme';
import { ReviewForm } from './ReviewForm';

export interface ReviewTarget { activityId: string; title: string; organizerName?: string; initial: MyReview | null }

/** Hoja inferior para valorar sin salir de la lista (Planes y Perfil). */
export function ReviewSheet({ target, onClose, onSaved }: { target: ReviewTarget | null; onClose: () => void; onSaved: (activityId: string, review: MyReview) => void }) {
  const { session, expireSession } = useAuth();
  const { bottom } = useSafeAreaInsets();
  return <Modal visible={!!target} transparent animationType="slide" onRequestClose={onClose}>
    <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Pressable accessibilityRole="button" accessibilityLabel="Cerrar" style={styles.backdrop} onPress={onClose} />
      {target && <View style={[styles.sheet, { paddingBottom: 20 + bottom }]}>
        <View style={styles.handle} />
        <View style={styles.header}>
          <View style={styles.headerText}>
            <Text accessibilityRole="header" style={styles.title}>
              {target.initial ? 'Tu valoración' : target.organizerName ? `¿Cómo estuvo? Valora a ${target.organizerName}` : '¿Cómo estuvo? Valora al organizador'}
            </Text>
            <Text numberOfLines={2} style={styles.subtitle}>{target.title}</Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Cerrar" onPress={onClose} hitSlop={10} style={styles.close}>
            <Text style={styles.closeText}>×</Text>
          </Pressable>
        </View>
        <ReviewForm key={target.activityId} activityId={target.activityId} token={session?.token ?? ''} initial={target.initial} showSuccess={false}
          onUnauthorized={expireSession} onSaved={review => { onSaved(target.activityId, review); onClose(); }} />
      </View>}
    </KeyboardAvoidingView>
  </Modal>;
}

const styles = StyleSheet.create({
  fill: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: '#0D1F1A66' },
  sheet: { backgroundColor: colors.background, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 22, paddingTop: 10, gap: 12 },
  handle: { alignSelf: 'center', width: 42, height: 5, borderRadius: 3, backgroundColor: '#D9D6CE', marginBottom: 6 },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 }, headerText: { flex: 1, gap: 3 },
  title: { color: colors.ink, fontSize: 20, fontWeight: '900', lineHeight: 25 }, subtitle: { color: colors.muted, fontSize: 14, lineHeight: 20 },
  close: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.softGreen, alignItems: 'center', justifyContent: 'center' },
  closeText: { color: colors.ink, fontSize: 24, lineHeight: 26, fontWeight: '600' },
});
