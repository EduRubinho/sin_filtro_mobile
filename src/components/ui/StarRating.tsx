import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from './theme';

/** Muestra o permite elegir de 0 a 5 estrellas. Tocar la estrella ya elegida baja a 0. */
export function StarRating({ value, onChange, size = 22, disabled = false }: { value: number; onChange?: (value: number) => void; size?: number; disabled?: boolean }) {
  return <View accessibilityRole={onChange ? 'adjustable' : 'image'} accessibilityLabel={`${value} de 5 estrellas`} style={styles.row}>
    {[1, 2, 3, 4, 5].map(star => {
      const glyph = <Text style={[styles.star, { fontSize: size, lineHeight: size + 4 }, star <= value ? styles.on : styles.off]}>★</Text>;
      return onChange
        ? <Pressable key={star} accessibilityRole="button" accessibilityLabel={`${star} estrellas`} disabled={disabled} hitSlop={4}
          onPress={() => onChange(star === value ? 0 : star)} style={styles.touch}>{glyph}</Pressable>
        : <View key={star}>{glyph}</View>;
    })}
  </View>;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 2 }, touch: { minWidth: 40, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  star: { fontWeight: '900' }, on: { color: colors.coral }, off: { color: '#D9D6CE' },
});
