import { StyleSheet, View, type ColorValue } from 'react-native';

/** Íconos dibujados con vistas: sin fuentes ni dependencias nativas nuevas. `filled` marca la pestaña activa. */
type IconProps = { color: ColorValue; filled?: boolean; size?: number };

export function MapIcon({ color, filled = false, size = 24 }: IconProps) {
  const pin = size * 0.7;
  return <View style={[s.box, { width: size, height: size }]}>
    <View style={{ width: pin, height: pin, marginTop: -size * 0.12, borderRadius: pin / 2, borderBottomRightRadius: 0, borderWidth: 2.2, borderColor: color,
      backgroundColor: filled ? color : 'transparent', transform: [{ rotate: '45deg' }], alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: pin * 0.32, height: pin * 0.32, borderRadius: pin, backgroundColor: filled ? '#FFFFFF' : color }} />
    </View>
  </View>;
}

export function PlansIcon({ color, filled = false, size = 24 }: IconProps) {
  const width = size * 0.82, height = size * 0.74;
  return <View style={[s.box, { width: size, height: size }]}>
    <View style={{ width, height, marginTop: size * 0.1, borderRadius: 4, borderWidth: 2.2, borderColor: color, overflow: 'hidden' }}>
      <View style={{ height: height * 0.3, backgroundColor: color }} />
      <View style={s.calendarGrid}>{[0, 1, 2, 3].map(dot => <View key={dot} style={{ width: 3.5, height: 3.5, borderRadius: 1, backgroundColor: filled ? color : 'transparent', borderWidth: filled ? 0 : 1, borderColor: color }} />)}</View>
    </View>
    {[0.3, 0.7].map(left => <View key={left} style={{ position: 'absolute', top: size * 0.02, left: size * left - 1, width: 2.4, height: size * 0.2, borderRadius: 2, backgroundColor: color }} />)}
  </View>;
}

export function MemoriesIcon({ color, filled = false, size = 24 }: IconProps) {
  const frame = size * 0.72;
  return <View style={[s.box, { width: size, height: size }]}>
    <View style={{ position: 'absolute', top: size * 0.06, right: size * 0.04, width: frame, height: frame, borderRadius: 5, borderWidth: 2, borderColor: color, opacity: 0.55 }} />
    <View style={{ position: 'absolute', bottom: size * 0.06, left: size * 0.04, width: frame, height: frame, borderRadius: 5, borderWidth: 2.2, borderColor: color,
      backgroundColor: filled ? color : 'transparent', overflow: 'hidden' }}>
      <View style={{ position: 'absolute', top: frame * 0.16, right: frame * 0.16, width: frame * 0.22, height: frame * 0.22, borderRadius: frame, backgroundColor: filled ? '#FFFFFF' : color }} />
      <View style={{ position: 'absolute', bottom: -frame * 0.3, left: frame * 0.02, width: frame * 0.6, height: frame * 0.6, transform: [{ rotate: '45deg' }], backgroundColor: filled ? '#FFFFFF' : color }} />
    </View>
  </View>;
}

export function ProfileIcon({ color, filled = false, size = 24 }: IconProps) {
  return <View style={[s.box, { width: size, height: size }]}>
    <View style={{ width: size * 0.42, height: size * 0.42, borderRadius: size, borderWidth: 2.2, borderColor: color, backgroundColor: filled ? color : 'transparent' }} />
    <View style={{ width: size * 0.78, height: size * 0.36, marginTop: size * 0.06, borderTopLeftRadius: size, borderTopRightRadius: size,
      borderWidth: 2.2, borderBottomWidth: 0, borderColor: color, backgroundColor: filled ? color : 'transparent' }} />
  </View>;
}

/** Chevron de retroceso; se usa dentro de BackButton. */
export function ChevronLeft({ color, size = 12 }: { color: ColorValue; size?: number }) {
  return <View style={{ width: size, height: size, marginLeft: size * 0.35, borderLeftWidth: 2.6, borderBottomWidth: 2.6, borderColor: color, transform: [{ rotate: '45deg' }] }} />;
}

/** Burbuja de chat con tres puntos. */
export function ChatIcon({ color, background }: { color: ColorValue; background: ColorValue }) {
  return <View style={[s.chatBubble, { borderColor: color }]}>
    <View style={s.chatDots}>{[0, 1, 2].map(dot => <View key={dot} style={[s.chatDot, { backgroundColor: color }]} />)}</View>
    <View style={[s.chatTail, { borderColor: color, backgroundColor: background }]} />
  </View>;
}

const s = StyleSheet.create({
  box: { alignItems: 'center', justifyContent: 'center' },
  calendarGrid: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignContent: 'center', justifyContent: 'center', gap: 2.5, paddingHorizontal: 3 },
  chatBubble: { width: 25, height: 20, borderWidth: 2, borderRadius: 6, justifyContent: 'center', alignItems: 'center' },
  chatDots: { flexDirection: 'row', gap: 3 }, chatDot: { width: 3, height: 3, borderRadius: 2 },
  chatTail: { position: 'absolute', bottom: -5, left: 4, width: 7, height: 7, borderLeftWidth: 2, borderBottomWidth: 2, transform: [{ skewY: '-35deg' }] },
});
