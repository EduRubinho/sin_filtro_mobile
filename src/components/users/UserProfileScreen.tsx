import { router } from 'expo-router';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../hooks/useAuth';
import { useOrganizerProfile } from '../../hooks/useOrganizerProfile';
import { AppHeader, Pill, SheetBody } from '../ui/AppHeader';
import { ProfileIcon } from '../ui/Icons';
import { colors } from '../ui/theme';
import { ProfileBio, ProfileHeader, ReviewList } from './ProfileParts';

/** Perfil de otra persona. Usa la misma cabecera que «Mi perfil». */
export function UserProfileScreen({ userId }: { userId: string }) {
  const { session } = useAuth();
  const { profile, reviews, error, loadingMore, reload, loadMore } = useOrganizerProfile(userId);
  const own = session?.user.id === userId;

  return <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
    <AppHeader back={{}} icon={<ProfileIcon color={colors.coral} filled size={22} />} title={profile?.displayName ?? 'Perfil'}
      subtitle="Perfil y reseñas como organizador" />
    <SheetBody><ScrollView contentContainerStyle={styles.content}>
      {error && !profile ? <><Text accessibilityRole="alert" style={styles.error}>{error}</Text><Pill title="Reintentar" onPress={() => { void reload(); }} /></>
        : !profile ? <ActivityIndicator color={colors.coral} style={styles.loading} /> : <>
          <ProfileHeader name={profile.displayName} avatarUrl={profile.avatarUrl} summary={reviews?.summary}>
            {own && <View style={styles.actions}><Pill title="✎  Editar perfil" onPress={() => router.push('/edit-profile')} /></View>}
          </ProfileHeader>
          <ProfileBio bio={profile.bio} emptyText="Todavía no agregó una descripción." />
          <Text style={styles.heading}>Reseñas como organizador</Text>
          <ReviewList page={reviews} emptyText="Aún nadie ha valorado sus actividades." loadingMore={loadingMore} onMore={() => { void loadMore(); }} />
          {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
        </>}
    </ScrollView></SheetBody>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface }, content: { paddingHorizontal: 18, paddingTop: 12, paddingBottom: 36, gap: 16 },
  loading: { marginVertical: 40 }, actions: { marginTop: 6 },
  heading: { color: colors.text, fontSize: 19, fontWeight: '800', letterSpacing: -0.3, marginLeft: 2 }, error: { color: colors.danger, textAlign: 'center' },
});
