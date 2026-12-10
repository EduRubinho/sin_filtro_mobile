import { router } from 'expo-router';
import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { ChevronLeft } from './Icons';
import { colors, shadow } from './theme';

/**
 * Control de retroceso único de la app. `floating` se usa sobre imágenes o mapas.
 * Si no hay historial (p. ej. al abrir un enlace), vuelve al mapa.
 */
export function BackButton({ onPress, label = 'Volver', floating = false, disabled = false, style }: {
  onPress?: () => void; label?: string; floating?: boolean; disabled?: boolean; style?: StyleProp<ViewStyle>;
}) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} hitSlop={6}
    onPress={onPress ?? (() => { if (router.canGoBack()) router.back(); else router.replace('/map'); })}
    style={({ pressed }) => [styles.button, floating && styles.floating, pressed && styles.pressed, disabled && styles.disabled, style]}>
    <ChevronLeft color={colors.ink} />
  </Pressable>;
}

const styles = StyleSheet.create({
  button: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  floating: { backgroundColor: '#FFFFFFEC', borderWidth: 0, ...shadow },
  pressed: { opacity: 0.7, transform: [{ scale: 0.96 }] }, disabled: { opacity: 0.45 },
});
