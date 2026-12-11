import { useState } from 'react';
import { Image, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { getBaseUrl } from '../../services/api';
import { colors } from './theme';

/** Foto de perfil, o la inicial si no hay foto o falla la carga. Las rutas /avatars/… son inmutables. */
export function Avatar({ name, url, size = 42, style }: { name: string; url?: string | null; size?: number; style?: StyleProp<ViewStyle> }) {
  const [failed, setFailed] = useState<string | null>(null);
  let uri: string | null = null;
  if (url && failed !== url) { try { uri = `${getBaseUrl()}${url}`; } catch { /* sin URL configurada: inicial */ } }
  return <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 2 }, style]}>
    {uri ? <Image source={{ uri, cache: 'force-cache' }} style={StyleSheet.absoluteFill} resizeMode="cover" onError={() => setFailed(url ?? null)} accessibilityIgnoresInvertColors />
      : <Text style={[styles.initial, { fontSize: Math.round(size * 0.4) }]}>{name.trim().slice(0, 1).toLocaleUpperCase() || '?'}</Text>}
  </View>;
}

const styles = StyleSheet.create({
  avatar: { backgroundColor: colors.softCoral, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  initial: { color: colors.coral, fontWeight: '900' },
});
