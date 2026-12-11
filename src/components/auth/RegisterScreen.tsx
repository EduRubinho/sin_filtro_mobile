import { useEffect, useState } from 'react';
import { Keyboard, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { useAuth } from '../../hooks/useAuth';
import { Pill } from '../ui/AppHeader';
import { FormScreen, formStyles as styles } from '../ui/FormScreen';

export function RegisterScreen() {
  const { register, busy, error, clearError } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [validation, setValidation] = useState<string | null>(null);
  useEffect(() => { clearError(); }, [clearError]);

  async function submit() {
    if (busy) return;
    setValidation(null);
    if (password !== confirmation) { setValidation('Las contraseñas no coinciden.'); return; }
    if (password.length < 8 || password.length > 64) { setValidation('La contraseña debe tener entre 8 y 64 caracteres.'); return; }
    Keyboard.dismiss();
    const credentials = { email, password };
    setPassword(''); setConfirmation('');
    await register(credentials);
  }

  return (
    <FormScreen title="Crea tu cuenta" subtitle="Registra tus datos de forma segura para empezar." step={1}>
      <Text style={styles.label}>Correo electrónico</Text>
      <TextInput style={styles.input} accessibilityLabel="Correo electrónico" value={email} onChangeText={setEmail}
        placeholder="tu@correo.com" placeholderTextColor="#A79C95" keyboardType="email-address"
        autoCapitalize="none" autoCorrect={false} autoComplete="email" maxLength={254} editable={!busy} />
      <Text style={styles.label}>Contraseña</Text>
      <TextInput style={styles.input} accessibilityLabel="Contraseña" value={password} onChangeText={setPassword}
        placeholder="Entre 8 y 64 caracteres" placeholderTextColor="#A79C95" secureTextEntry autoCapitalize="none"
        autoCorrect={false} autoComplete="new-password" maxLength={64} editable={!busy} />
      <Text style={styles.label}>Confirmar contraseña</Text>
      <TextInput style={styles.input} accessibilityLabel="Confirmar contraseña" value={confirmation} onChangeText={setConfirmation}
        placeholder="Repite tu contraseña" placeholderTextColor="#A79C95" secureTextEntry autoCapitalize="none"
        autoCorrect={false} autoComplete="new-password" maxLength={64} editable={!busy} returnKeyType="go" onSubmitEditing={submit} />
      {(validation || error) && <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.error}>{validation || error}</Text>}
      <View style={styles.actions}>
        <Pill title={busy ? 'Creando cuenta…' : 'Continuar'} busy={busy} onPress={() => { void submit(); }} />
        <Pill title="Ya tengo una cuenta" variant="outline" disabled={busy} onPress={() => { clearError(); router.back(); }} />
      </View>
    </FormScreen>
  );
}
