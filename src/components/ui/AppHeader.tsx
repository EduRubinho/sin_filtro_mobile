import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '../../hooks/useAuth';
import { Avatar } from './Avatar';
import { BrandMark } from './BrandMark';
import { colors, shadow } from './theme';

/**
 * Cabecera blanca de las pestañas principales (Mapa, Planes, Recuerdos):
 * actualizar · logo · avatar, y debajo una píldora con borde coral y una acción redonda opcional.
 */
export function AppHeader({ icon, title, subtitle, onRefresh, refreshing = false, action, back, showProfile = true, trailing }: {
  icon: ReactNode; title: string; subtitle: string; onRefresh?: () => void; refreshing?: boolean;
  action?: { label: string; onPress: () => void; disabled?: boolean };
  /** Muestra «volver» en lugar de «actualizar». */
  back?: { label?: string; onPress?: () => void; disabled?: boolean };
  showProfile?: boolean;
  /** Reemplaza el avatar de la derecha (p. ej. «Salir» en el panel de administración). */
  trailing?: ReactNode;
}) {
  const { session } = useAuth();
  const name = session?.user.profile.displayName || session?.user.email || 'S';
  return <View style={styles.header}>
    <View style={styles.topRow}>
      {back ? <Pressable accessibilityRole="button" accessibilityLabel={back.label ?? 'Volver'} disabled={back.disabled} hitSlop={6}
        onPress={back.onPress ?? (() => { if (router.canGoBack()) router.back(); else router.replace('/map'); })}
        style={({ pressed }) => [styles.backButton, back.disabled && styles.disabled, pressed && pressedChip]}>
        <View style={styles.chevronLeft} />
      </Pressable> : onRefresh ? <Pressable accessibilityRole="button" accessibilityLabel="Actualizar" disabled={refreshing} onPress={onRefresh} hitSlop={6}
        style={({ pressed }) => [styles.iconButton, pressed && pressedChip]}>
        {refreshing ? <ActivityIndicator size="small" color={colors.coral} /> : <Text style={styles.refreshText}>↻</Text>}
      </Pressable> : <View style={styles.iconButton} />}
      <BrandMark compact />
      {trailing ?? (showProfile ? <Pressable accessibilityRole="button" accessibilityLabel="Abrir mi perfil" onPress={() => router.navigate('/profile')}
        style={({ pressed }) => [styles.profile, pressed && pressedChip]}>
        <View style={styles.avatarRing}><Avatar name={name} url={session?.user.profile.avatarUrl} size={43} style={styles.avatar} /></View>
        <View style={styles.chevronDown} />
      </Pressable> : <View style={styles.iconButton} />)}
    </View>
    <View style={styles.searchRow}>
      <View style={styles.pill}>
        {icon}
        <View style={styles.pillCopy}>
          <Text accessibilityRole="header" numberOfLines={1} style={styles.title}>{title}</Text>
          <Text numberOfLines={1} style={styles.subtitle}>{subtitle}</Text>
        </View>
      </View>
      {action && <Pressable accessibilityRole="button" accessibilityLabel={action.label} disabled={action.disabled} onPress={action.onPress}
        style={({ pressed }) => [styles.actionButton, action.disabled && styles.disabled, pressed && pressedChip]}>
        <Text style={styles.actionText}>＋</Text>
      </Pressable>}
    </View>
  </View>;
}

/** Fila horizontal de chips; `floating` para usarla sobre el mapa. */
export function ChipRow({ children, floating = false }: { children: ReactNode; floating?: boolean }) {
  return <ScrollView horizontal showsHorizontalScrollIndicator={false} style={[styles.chipsBar, floating && styles.chipsFloating]} contentContainerStyle={styles.chips}>
    {children}
  </ScrollView>;
}

export function Chip({ label, active, role = 'tab', count, onPress }: { label: string; active: boolean; role?: 'tab' | 'radio'; count?: number; onPress: () => void }) {
  return <Pressable accessibilityRole={role} accessibilityState={role === 'tab' ? { selected: active } : { checked: active }} onPress={onPress}
    style={({ pressed }) => [styles.chip, active && styles.chipActive, pressed && pressedChip]}>
    <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
    {count !== undefined && <View style={[styles.chipCount, active && styles.chipCountActive]}><Text style={[styles.chipCountText, active && styles.chipCountTextActive]}>{count}</Text></View>}
  </Pressable>;
}

/** Hoja blanca redondeada bajo la cabecera, como la del mapa. */
export function SheetBody({ children }: { children: ReactNode }) { return <View style={styles.sheet}>{children}</View>; }

/** Botón en píldora: coral (principal), suave, peligro o contorno. */
export function Pill({ title, onPress, variant = 'coral', disabled = false, busy = false, grow = false }: {
  title: string; onPress: () => void; variant?: 'coral' | 'soft' | 'danger' | 'outline'; disabled?: boolean; busy?: boolean; grow?: boolean;
}) {
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled: disabled || busy, busy }} disabled={disabled || busy} onPress={onPress}
    style={({ pressed }) => [styles.pill2, styles[`pill_${variant}`], grow && styles.grow, (disabled || busy) && styles.disabled, pressed && pressedChip]}>
    {busy ? <ActivityIndicator color={variant === 'coral' ? '#FFFFFF' : colors.coral} /> : <Text style={[styles.pillText, styles[`pillText_${variant}`]]}>{title}</Text>}
  </Pressable>;
}

export function ChipDivider() { return <View style={styles.chipDivider} />; }

export const pressedChip = { transform: [{ scale: 0.95 }], opacity: 0.85 } as const;

const styles = StyleSheet.create({
  header: { backgroundColor: colors.surface, paddingHorizontal: 18, paddingBottom: 12, gap: 12, zIndex: 2 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 52 },
  iconButton: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  refreshText: { color: colors.ink, fontSize: 26, fontWeight: '700', marginTop: -2 },
  profile: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44 },
  avatarRing: { width: 48, height: 48, borderRadius: 24, padding: 2.5, backgroundColor: colors.coral },
  avatar: { borderWidth: 2, borderColor: colors.surface },
  chevronDown: { width: 9, height: 9, marginTop: -5, borderRightWidth: 2.2, borderBottomWidth: 2.2, borderColor: colors.ink, transform: [{ rotate: '45deg' }] },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  pill: { flex: 1, minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, borderRadius: 18, borderWidth: 1.5, borderColor: colors.coral, backgroundColor: '#FFF8F5', ...shadow, shadowOpacity: 0.06 },
  pillCopy: { flex: 1 },
  title: { color: colors.ink, fontSize: 18, lineHeight: 22, fontWeight: '900', letterSpacing: -0.4 },
  subtitle: { color: colors.muted, fontSize: 13, lineHeight: 17 },
  actionButton: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.coral, alignItems: 'center', justifyContent: 'center', ...shadow, shadowColor: colors.coral, shadowOpacity: 0.4 },
  actionText: { color: '#FFFFFF', fontSize: 28, fontWeight: '800', marginTop: -2 },
  backButton: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface, ...shadow, shadowOpacity: 0.12, shadowRadius: 8 },
  chevronLeft: { width: 11, height: 11, marginLeft: 4, borderLeftWidth: 2.6, borderBottomWidth: 2.6, borderColor: colors.ink, transform: [{ rotate: '45deg' }] },
  disabled: { opacity: 0.5 }, grow: { flex: 1 },
  sheet: { flex: 1, backgroundColor: '#FFFDFB', borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingTop: 6,
    shadowColor: '#17352D', shadowOpacity: 0.08, shadowRadius: 14, shadowOffset: { width: 0, height: -4 }, elevation: 6 },
  pill2: { minHeight: 48, paddingHorizontal: 20, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  pill_coral: { backgroundColor: colors.coral, ...shadow, shadowColor: colors.coral, shadowOpacity: 0.35, shadowRadius: 10 },
  pill_soft: { backgroundColor: colors.softCoral }, pill_danger: { backgroundColor: '#FFF2EF' },
  pill_outline: { backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.coral },
  pillText: { fontSize: 15, fontWeight: '900' }, pillText_coral: { color: '#FFFFFF' }, pillText_soft: { color: colors.coral },
  pillText_danger: { color: colors.danger }, pillText_outline: { color: colors.coral },
  chipsBar: { flexGrow: 0 },
  chipsFloating: { position: 'absolute', top: 10, left: 0, right: 0 },
  chips: { paddingHorizontal: 14, paddingVertical: 8, gap: 8, alignItems: 'center' },
  chip: { minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 18, borderRadius: 20, backgroundColor: '#FFFFFFF5', ...shadow, shadowOpacity: 0.14, shadowRadius: 8, shadowOffset: { width: 0, height: 3 } },
  chipActive: { backgroundColor: colors.coral },
  chipText: { color: colors.text, fontSize: 15, fontWeight: '700' }, chipTextActive: { color: '#FFFFFF', fontWeight: '900' },
  chipCount: { minWidth: 22, height: 22, paddingHorizontal: 6, borderRadius: 11, backgroundColor: colors.softCoral, alignItems: 'center', justifyContent: 'center' },
  chipCountActive: { backgroundColor: '#FFFFFF' },
  chipCountText: { color: colors.coral, fontSize: 12, fontWeight: '900' }, chipCountTextActive: { color: colors.coral },
  chipDivider: { width: 1.5, height: 24, borderRadius: 1, backgroundColor: '#E4DED4', marginHorizontal: 2 },
});
