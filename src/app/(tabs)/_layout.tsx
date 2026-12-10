import { Tabs } from 'expo-router';
import { StyleSheet } from 'react-native';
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
    <Tabs.Screen name="memories" options={{ title: 'Recuerdos', tabBarIcon: ({ color, focused }) => <MemoriesIcon color={color} filled={focused} /> }} />
    <Tabs.Screen name="profile" options={{ title: 'Perfil', tabBarIcon: ({ color, focused }) => <ProfileIcon color={color} filled={focused} /> }} />
  </Tabs>;
}

const styles = StyleSheet.create({
  bar: { backgroundColor: '#FFFEFB', borderTopColor: '#E7E3DB', borderTopWidth: 1, height: 84, paddingTop: 8 },
  item: { paddingVertical: 3 }, label: { fontSize: 11, fontWeight: '800', marginBottom: 5, marginTop: 3 },
});
