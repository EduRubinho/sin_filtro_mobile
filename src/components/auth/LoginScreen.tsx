import { useEffect } from 'react';
import { router } from 'expo-router';
import { Text, View } from 'react-native';
import { useAuth } from '../../hooks/useAuth';
import { LoginForm } from './LoginForm';
import { Pill } from '../ui/AppHeader';
import { FormScreen, formStyles } from '../ui/FormScreen';

export function LoginScreen() {
  const { busy, error, login, clearError } = useAuth();
  useEffect(() => { clearError(); }, [clearError]);

  return (
    <FormScreen hero title="Tu próximo plan empieza aquí." subtitle="Accede a tu cuenta y descubre actividades cerca de ti.">
      {error && <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={formStyles.error}>{error}</Text>}
      <LoginForm busy={busy} onSubmit={login} />
      <View style={formStyles.actions}>
        <Pill title="Crear cuenta" variant="outline" disabled={busy} onPress={() => { clearError(); router.push('/register'); }} />
      </View>
      <Text style={formStyles.note}>Tu sesión se mantiene protegida durante 30 minutos.</Text>
    </FormScreen>
  );
}
