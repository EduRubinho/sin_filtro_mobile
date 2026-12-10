import { router } from 'expo-router';
import { ActivityIndicator, ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../hooks/useAuth';
import { useOrganizerProfile } from '../../hooks/useOrganizerProfile';
import { Button } from '../ui/Button';
import { BackButton } from '../ui/BackButton';
import { colors } from '../ui/theme';
import { ProfileBio, ProfileHeader, ReviewList } from './ProfileParts';

/** Perfil de otra persona. Usa la misma cabecera que «Mi perfil». */
export function UserProfileScreen({ userId }: { userId: string }) {
  const { session } = useAuth();
  const { profile, reviews, error, loadingMore, reload, loadMore } = useOrganizerProfile(userId);
  const own = session?.user.id === userId;

  return <SafeAreaView style={styles.screen}><ScrollView contentContainerStyle={styles.content}>
    <BackButton />
    {error && !profile ? <><Text accessibilityRole="alert" style={styles.error}>{error}</Text><Button title="Reintentar" onPress={() => { void reload(); }} /></>
      : !profile ? <ActivityIndicator color={colors.ink} /> : <>
        <ProfileHeader name={profile.displayName} summary={reviews?.summary}>
          {own && <Button title="Editar perfil" variant="secondary" onPress={() => router.push('/edit-profile')} />}
        </ProfileHeader>
        <ProfileBio bio={profile.bio} emptyText="Todavía no agregó una descripción." />
        <Text style={styles.heading}>Reseñas como organizador</Text>
        <ReviewList page={reviews} emptyText="Aún nadie ha valorado sus actividades." loadingMore={loadingMore} onMore={() => { void loadMore(); }} />
        {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
      </>}
  </ScrollView></SafeAreaView>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background }, content: { padding: 24, gap: 18 },
  heading: { color: colors.ink, fontWeight: '900', fontSize: 18 }, error: { color: colors.danger },
});
