import { Tabs, router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MapIcon, MemoriesIcon, PlansIcon, ProfileIcon } from '../../components/ui/Icons';
import { colors } from '../../components/ui/theme';

export default function UserTabsLayout() {
  return <Tabs screenOptions={{
    headerShown: false,
    lazy: true,
    tabBarHideOnKeyboard: true,
    tabBarActiveTintColor: colors.ink,
    tabBarInactiveTintColor: '#7D8581',
    tabBarLabelStyle: styles.label,
    tabBarItemStyle: styles.item,
    tabBarStyle: styles.bar,
  }}>
    <Tabs.Screen name="map" options={{ title: 'Mapa', tabBarIcon: ({ color, focused }) => <MapIcon color={color} filled={focused} /> }} />
    <Tabs.Screen name="plans" options={{ title: 'Planes', tabBarIcon: ({ color, focused }) => <PlansIcon color={color} filled={focused} /> }} />
    <Tabs.Screen name="create" options={{ title: 'Crear', tabBarButton: () => <CreateButton /> }} />
    <Tabs.Screen name="memories" options={{ title: 'Recuerdos', tabBarIcon: ({ color, focused }) => <MemoriesIcon color={color} filled={focused} /> }} />
    <Tabs.Screen name="profile" options={{ title: 'Perfil', tabBarIcon: ({ color, focused }) => <ProfileIcon color={color} filled={focused} /> }} />
  </Tabs>;
}

/** Botón coral central: abre el formulario para publicar una actividad. */
function CreateButton() {
  return <View style={styles.createSlot}>
    <Pressable accessibilityRole="button" accessibilityLabel="Crear actividad" hitSlop={6} onPress={() => router.push('/publish')}
      style={({ pressed }) => [styles.create, pressed && styles.createPressed]}>
      <Text style={styles.createPlus}>＋</Text>
    </Pressable>
  </View>;
}

const styles = StyleSheet.create({
  createSlot: { flex: 1, alignItems: 'center' },
  create: { width: 58, height: 58, borderRadius: 29, marginTop: -22, backgroundColor: colors.coral, alignItems: 'center', justifyContent: 'center',
    borderWidth: 4, borderColor: '#FFFEFB', shadowColor: colors.coral, shadowOpacity: 0.4, shadowRadius: 10, shadowOffset: { width: 0, height: 5 }, elevation: 8 },
  createPressed: { transform: [{ scale: 0.94 }] },
  createPlus: { color: '#FFFFFF', fontSize: 28, fontWeight: '800', marginTop: -2 },
  bar: { backgroundColor: '#FFFEFB', borderTopColor: '#E7E3DB', borderTopWidth: 1, height: 84, paddingTop: 8 },
  item: { paddingVertical: 3 }, label: { fontSize: 11, fontWeight: '800', marginBottom: 5, marginTop: 3 },
});
