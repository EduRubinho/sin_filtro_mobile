import type { PropsWithChildren, ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BrandMark } from './BrandMark';
import { colors } from './theme';

/**
 * Pantallas de acceso (login, registro, onboarding): franja coral con la marca y la ilustración,
 * y debajo una hoja blanca redondeada con el formulario. `step` marca el avance (1 o 2 de 2).
 */
export function FormScreen({ title, subtitle, step, hero = false, leading, children }: PropsWithChildren<{ title: string; subtitle: string; step?: 1 | 2; hero?: boolean; leading?: ReactNode }>) {
  return (
    <SafeAreaView style={formStyles.safe} edges={['top', 'left', 'right']}>
      <KeyboardAvoidingView style={formStyles.fill} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView contentContainerStyle={formStyles.scroll} keyboardShouldPersistTaps="handled" bounces={false}>
          <View style={formStyles.top}>
            {leading}
            <View style={formStyles.brand}><BrandMark /></View>
            <Text style={formStyles.tagline}>Planes reales, personas reales</Text>
            {hero && <AuthHero />}
          </View>
          <View style={formStyles.sheet}>
            <View style={formStyles.card}>
              {step && <View style={formStyles.progress} accessibilityLabel={`Paso ${step} de 2`}>
                <View style={[formStyles.bar, formStyles.barActive]} /><View style={[formStyles.bar, step === 2 && formStyles.barActive]} />
                <Text style={formStyles.stepText}>Paso {step} de 2</Text>
              </View>}
              <Text accessibilityRole="header" style={formStyles.title}>{title}</Text>
              <Text style={formStyles.subtitle}>{subtitle}</Text>
              {children}
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/** Ilustración: tres personas sobre colinas, con un sol coral. */
function AuthHero() {
  return <View style={formStyles.hero} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    <View style={formStyles.sun} />
    <View style={[formStyles.hill, formStyles.hillBack]} />
    <View style={[formStyles.hill, formStyles.hillFront]} />
    <View style={formStyles.people}>
      <View style={formStyles.person}><View style={formStyles.head} /><View style={formStyles.body} /></View>
      <View style={[formStyles.person, { transform: [{ scale: 1.1 }] }]}><View style={[formStyles.head, { backgroundColor: '#C96E58' }]} /><View style={[formStyles.body, { backgroundColor: colors.coral }]} /></View>
      <View style={formStyles.person}><View style={formStyles.head} /><View style={formStyles.body} /></View>
    </View>
  </View>;
}

export const formStyles = StyleSheet.create({
  fill: { flex: 1 }, safe: { flex: 1, backgroundColor: colors.softCoral },
  scroll: { flexGrow: 1 },
  top: { alignItems: 'center', paddingHorizontal: 24, paddingTop: 18, paddingBottom: 44 },
  brand: { alignSelf: 'center' },
  tagline: { color: colors.muted, fontSize: 14, fontWeight: '600', marginTop: 2 },
  hero: { alignSelf: 'stretch', maxWidth: 440, height: 120, marginTop: 18, borderRadius: 26, overflow: 'hidden', backgroundColor: '#FFF8F5', borderWidth: 1.5, borderColor: '#F7D3C6' },
  sun: { position: 'absolute', top: 18, left: '50%', width: 28, height: 28, marginLeft: -14, borderRadius: 14, backgroundColor: colors.coral },
  hill: { position: 'absolute', borderRadius: 180, backgroundColor: '#BFD2BD' },
  hillBack: { width: 290, height: 120, left: -40, bottom: -78 },
  hillFront: { width: 300, height: 135, right: -70, bottom: -90, backgroundColor: '#86A98D' },
  people: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 70, flexDirection: 'row', justifyContent: 'center', alignItems: 'flex-end', gap: 8 },
  person: { alignItems: 'center' }, head: { width: 22, height: 22, borderRadius: 11, backgroundColor: '#D7A178', marginBottom: -2, zIndex: 2 },
  body: { width: 44, height: 46, borderTopLeftRadius: 20, borderTopRightRadius: 20, backgroundColor: colors.ink },
  sheet: { flex: 1, marginTop: -24, paddingHorizontal: 22, paddingTop: 26, paddingBottom: 36, borderTopLeftRadius: 30, borderTopRightRadius: 30, backgroundColor: '#FFFDFB',
    shadowColor: '#17352D', shadowOpacity: 0.08, shadowRadius: 14, shadowOffset: { width: 0, height: -4 }, elevation: 6 },
  card: { width: '100%', maxWidth: 440, alignSelf: 'center' },
  progress: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 16 },
  bar: { height: 6, width: 38, borderRadius: 3, backgroundColor: '#F1E6DF' }, barActive: { backgroundColor: colors.coral },
  stepText: { color: colors.coral, fontSize: 12, fontWeight: '900', marginLeft: 6 },
  title: { color: colors.ink, fontSize: 30, lineHeight: 35, fontWeight: '900', marginBottom: 6, letterSpacing: -0.8 },
  subtitle: { color: colors.muted, fontSize: 15, lineHeight: 22, marginBottom: 22 },
  label: { color: colors.text, fontSize: 14, fontWeight: '800', marginBottom: 8 },
  input: { backgroundColor: '#FFF8F5', borderColor: '#F6DDD4', borderWidth: 1.5, borderRadius: 18,
    minHeight: 54, paddingHorizontal: 16, paddingVertical: 14, fontSize: 16, color: colors.text, marginBottom: 16 },
  actions: { gap: 10, marginTop: 6 },
  note: { fontSize: 12, lineHeight: 18, color: colors.muted, marginTop: 18, textAlign: 'center' },
  error: { color: colors.danger, fontSize: 14, lineHeight: 21, marginBottom: 12, padding: 12, borderRadius: 14, backgroundColor: '#FFF2EF', overflow: 'hidden' },
});
