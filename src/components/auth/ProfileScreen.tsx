import { useEffect, useState } from 'react';
import { Alert, Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useAuth } from '../../hooks/useAuth';
import { FormScreen, formStyles } from '../ui/FormScreen';
import { AppHeader, Pill, SheetBody } from '../ui/AppHeader';
import { ProfileIcon } from '../ui/Icons';
import { Avatar } from '../ui/Avatar';
import { colors, shadow } from '../ui/theme';
import { pickAvatarImage } from '../../utils/pickImages';

export function ProfileScreen({ onboarding = false }: { onboarding?: boolean }) {
  const { session, saveProfile, saveAvatar, removeAvatar, busy, error, clearError, logout } = useAuth();
  const [photoError, setPhotoError] = useState<string | null>(null);
  const avatarUrl = session?.user.profile.avatarUrl ?? null;
  const [displayName, setDisplayName] = useState(session?.user.profile.displayName ?? '');
  const [bio, setBio] = useState(session?.user.profile.bio ?? '');
  useEffect(() => { clearError(); }, [clearError]);

  async function submit() {
    Keyboard.dismiss();
    const saved = await saveProfile({ displayName, bio });
    if (saved && !onboarding) { if (router.canGoBack()) router.back(); else router.replace('/profile'); }
  }

  // La foto se guarda al momento, aparte del nombre y la biografía.
  async function changePhoto(camera: boolean) {
    setPhotoError(null); clearError();
    try { const uri = await pickAvatarImage(camera); if (uri) await saveAvatar(uri); }
    catch (caught) { setPhotoError(caught instanceof Error ? caught.message : 'No se pudo preparar la foto.'); }
  }
  const choosePhoto = () => Alert.alert('Foto de perfil', undefined, [
    { text: 'Elegir de la galería', onPress: () => { void changePhoto(false); } },
    { text: 'Tomar foto', onPress: () => { void changePhoto(true); } },
    ...(avatarUrl ? [{ text: 'Quitar foto', style: 'destructive' as const, onPress: () => { setPhotoError(null); void removeAvatar(); } }] : []),
    { text: 'Cancelar', style: 'cancel' as const },
  ]);

  if (!onboarding) {
    return <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      <AppHeader back={{ disabled: busy }} icon={<ProfileIcon color={colors.coral} filled size={22} />} title="Editar perfil"
        subtitle="Así te verán los demás en tu perfil." showProfile={false} />
      <SheetBody><KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.preview}>
            <View style={styles.cover} />
            <Pressable accessibilityRole="button" accessibilityLabel={avatarUrl ? 'Cambiar foto de perfil' : 'Agregar foto de perfil'} disabled={busy} onPress={choosePhoto}
              style={({ pressed }) => [styles.avatarRing, pressed && { transform: [{ scale: 0.96 }] }]}>
              <Avatar name={displayName || 'S'} url={avatarUrl} size={102} style={styles.avatar} />
              <View style={styles.cameraBadge}><Text style={styles.cameraText}>{avatarUrl ? '✎' : '＋'}</Text></View>
            </Pressable>
            <Text style={styles.previewName} numberOfLines={1}>{displayName.trim() || 'Tu nombre'}</Text>
            <Text style={styles.previewBio} numberOfLines={2}>{bio.trim() || 'Un poco de ti y de los planes que disfrutas'}</Text>
            <View style={styles.photoActions}>
              <Pill title={avatarUrl ? 'Cambiar foto' : 'Agregar foto'} variant="soft" disabled={busy} onPress={choosePhoto} />
            </View>
            {photoError && <Text accessibilityRole="alert" style={styles.photoError}>{photoError}</Text>}
          </View>
          <View style={styles.card}>
            <Text style={styles.label}>¿Cómo te llamas?</Text>
            <TextInput style={styles.input} accessibilityLabel="Nombre" value={displayName} onChangeText={setDisplayName}
              placeholder="Tu nombre" placeholderTextColor="#8A8F8C" autoCapitalize="words" maxLength={80} editable={!busy} />
            <View style={styles.labelRow}><Text style={styles.label}>Sobre ti <Text style={styles.optional}>(opcional)</Text></Text><Text style={styles.counter}>{bio.length}/500</Text></View>
            <TextInput style={[styles.input, styles.bio]} accessibilityLabel="Biografía" value={bio} onChangeText={setBio}
              placeholder="Un poco de ti y de los planes que disfrutas" placeholderTextColor="#8A8F8C"
              multiline maxLength={500} textAlignVertical="top" editable={!busy} />
          </View>
          {error && <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={formStyles.error}>{error}</Text>}
          <Pill title={busy ? 'Guardando…' : 'Guardar cambios'} busy={busy} disabled={!displayName.trim()} onPress={() => { void submit(); }} />
        </ScrollView>
      </KeyboardAvoidingView></SheetBody>
    </SafeAreaView>;
  }

  return (
    <FormScreen step={2} title="Hazlo a tu manera" subtitle="Cuéntanos un poco de ti para empezar a conocer gente.">
      <Text style={formStyles.label}>¿Cómo te llamas?</Text>
      <TextInput style={formStyles.input} accessibilityLabel="Nombre" value={displayName} onChangeText={setDisplayName}
        placeholder="Tu nombre" placeholderTextColor="#A79C95" autoCapitalize="words" maxLength={80} editable={!busy} />
      <Text style={formStyles.label}>Sobre ti <Text style={styles.optional}>(opcional)</Text></Text>
      <TextInput style={[formStyles.input, styles.formBio]} accessibilityLabel="Biografía" value={bio} onChangeText={setBio}
        placeholder="Un poco de ti y de los planes que disfrutas" placeholderTextColor="#A79C95"
        multiline maxLength={500} textAlignVertical="top" editable={!busy} />
      {error && <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={formStyles.error}>{error}</Text>}
      <View style={formStyles.actions}>
        <Pill title={busy ? 'Guardando…' : 'Explorar el mapa'} busy={busy} disabled={!displayName.trim()} onPress={() => { void submit(); }} />
        <Pill title="Cerrar sesión" variant="outline" disabled={busy} onPress={() => { void logout(); }} />
      </View>
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface }, fill: { flex: 1 },
  content: { paddingHorizontal: 18, paddingTop: 12, paddingBottom: 36, gap: 16 },
  preview: { alignItems: 'center', gap: 4, paddingHorizontal: 16, paddingBottom: 16, borderRadius: 24, backgroundColor: colors.surface, overflow: 'hidden', ...shadow },
  cover: { position: 'absolute', top: 0, left: 0, right: 0, height: 62, backgroundColor: colors.softCoral },
  avatarRing: { marginTop: 16, marginBottom: 6, width: 110, height: 110, borderRadius: 55, padding: 4, backgroundColor: colors.coral },
  avatar: { borderWidth: 3, borderColor: colors.surface },
  cameraBadge: { position: 'absolute', right: 0, bottom: 2, width: 34, height: 34, borderRadius: 17, backgroundColor: colors.coral, borderWidth: 3, borderColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  cameraText: { color: '#FFFFFF', fontSize: 15, fontWeight: '900' },
  previewName: { color: colors.text, fontSize: 20, fontWeight: '900', textAlign: 'center' }, previewBio: { color: colors.muted, fontSize: 13, lineHeight: 18, textAlign: 'center' },
  photoActions: { flexDirection: 'row', gap: 8, marginTop: 8 },
  photoError: { color: colors.danger, fontSize: 13, textAlign: 'center', marginTop: 4 },
  card: { padding: 16, borderRadius: 22, backgroundColor: colors.surface, ...shadow },
  label: { color: colors.text, fontSize: 15, fontWeight: '800', marginBottom: 8 },
  labelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }, counter: { color: colors.muted, fontSize: 12 },
  input: { backgroundColor: '#FFFDFB', borderWidth: 1.5, borderColor: '#EFE7E0', borderRadius: 16, minHeight: 52, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16, color: colors.text, marginBottom: 16 },
  bio: { minHeight: 110, marginBottom: 0 }, formBio: { minHeight: 96, marginBottom: 24 },
  optional: { color: colors.muted, fontWeight: '400' },
});
