import { useRef, useState } from 'react';
import { Keyboard, Text, TextInput } from 'react-native';
import type { TextInputInstance } from 'react-native';
import type { Credentials } from '../../types/auth';
import { Pill } from '../ui/AppHeader';
import { formStyles as styles } from '../ui/FormScreen';

interface LoginFormProps {
  busy: boolean;
  onSubmit: (credentials: Credentials) => Promise<unknown>;
}

export function LoginForm({ busy, onSubmit }: LoginFormProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const passwordInput = useRef<TextInputInstance>(null);

  async function submit() {
    if (busy) return;
    Keyboard.dismiss();
    const credentials = { email, password };
    setPassword('');
    await onSubmit(credentials);
  }

  return (
    <>
      <Text style={styles.label}>Correo electrónico</Text>
      <TextInput
        accessibilityLabel="Correo electrónico"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        keyboardType="email-address"
        textContentType="username"
        placeholder="tu@correo.com"
        placeholderTextColor="#A79C95"
        value={email}
        onChangeText={setEmail}
        editable={!busy}
        maxLength={254}
        returnKeyType="next"
        onSubmitEditing={() => passwordInput.current?.focus()}
        style={styles.input}
      />
      <Text style={styles.label}>Contraseña</Text>
      <TextInput
        ref={passwordInput}
        accessibilityLabel="Contraseña"
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="current-password"
        textContentType="password"
        placeholder="Tu contraseña"
        placeholderTextColor="#A79C95"
        value={password}
        onChangeText={setPassword}
        editable={!busy}
        maxLength={64}
        returnKeyType="go"
        onSubmitEditing={submit}
        style={styles.input}
      />
      <Pill title={busy ? 'Ingresando…' : 'Iniciar sesión'} busy={busy} onPress={() => { void submit(); }} />
    </>
  );
}
