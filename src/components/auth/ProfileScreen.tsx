import { useEffect, useState } from 'react';
import { Keyboard, StyleSheet, Text, TextInput } from 'react-native';
import { router } from 'expo-router';
import { useAuth } from '../../hooks/useAuth';
import { BackButton } from '../ui/BackButton';
import { Button } from '../ui/Button';
import { FormScreen, formStyles } from '../ui/FormScreen';
import { colors } from '../ui/theme';

export function ProfileScreen({ onboarding = false }: { onboarding?: boolean }) {
  const { session, saveProfile, busy, error, clearError, logout } = useAuth();
  const [displayName, setDisplayName] = useState(session?.user.profile.displayName ?? '');
  const [bio, setBio] = useState(session?.user.profile.bio ?? '');
  useEffect(() => { clearError(); }, [clearError]);

  async function submit() {
    Keyboard.dismiss();
    const saved = await saveProfile({ displayName, bio });
    if (saved && !onboarding) { if (router.canGoBack()) router.back(); else router.replace('/profile'); }
  }

  return (
    <FormScreen progress={onboarding} title={onboarding ? 'Hazlo a tu manera' : 'Editar perfil'}
      subtitle={onboarding ? 'Cuéntanos un poco de ti para empezar a conocer gente.' : 'Así te verán los demás en tu perfil.'}
      leading={onboarding ? undefined : <BackButton disabled={busy} style={styles.back} />}>
      <Text style={formStyles.label}>¿Cómo te llamas?</Text>
      <TextInput style={formStyles.input} accessibilityLabel="Nombre" value={displayName} onChangeText={setDisplayName}
        placeholder="Tu nombre" placeholderTextColor="#777B83" autoCapitalize="words" maxLength={80} editable={!busy} />
      <Text style={formStyles.label}>Sobre ti <Text style={styles.optional}>(opcional)</Text></Text>
      <TextInput style={[formStyles.input, styles.bio]} accessibilityLabel="Biografía" value={bio} onChangeText={setBio}
        placeholder="Un poco de ti y de los planes que disfrutas" placeholderTextColor="#777B83"
        multiline maxLength={500} textAlignVertical="top" editable={!busy} />
      {error && <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={formStyles.error}>{error}</Text>}
      <Button title={busy ? 'Guardando…' : onboarding ? 'Explorar el mapa' : 'Guardar cambios'}
        onPress={submit} disabled={busy || !displayName.trim()} />
      {onboarding && <Button title="Cerrar sesión" variant="secondary" disabled={busy} onPress={logout} />}
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  back: { marginBottom: 18 },
  optional: { color: colors.muted, fontWeight: '400' }, bio: { minHeight: 96, marginBottom: 24 },
});
