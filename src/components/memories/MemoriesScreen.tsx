import { AlbumImage } from './AlbumImage';
import { useCallback, useRef, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../hooks/useAuth';
import { useCurrentLocation } from '../../hooks/useCurrentLocation';
import { listAlbums } from '../../services/albums';
import { ApiError } from '../../services/api';
import type { Album } from '../../types/album';
import { AppHeader, Chip, ChipDivider, ChipRow, pressedChip } from '../ui/AppHeader';
import { MemoriesIcon } from '../ui/Icons';
import { LocationPicker, type SelectedLocation } from '../ui/LocationPicker';
import { colors, shadow } from '../ui/theme';

const RADII = [500, 1000, 5000] as const;
const radiusLabel = (meters: number) => meters < 1000 ? `${meters} m` : `${meters / 1000} km`;

export function MemoriesScreen() {
  const { session, expireSession } = useAuth();
  const token = session?.token ?? '';
  const [mode, setMode] = useState<'mine' | 'nearby'>('mine');
  const [radius, setRadius] = useState(500);
  const [point, setPoint] = useState<SelectedLocation | null>(null);
  const { position, locate, locating, error: gpsError } = useCurrentLocation();
  const [albums, setAlbums] = useState<Album[]>([]);
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const generation = useRef(0);
  const lock = useRef(false);
  const center = point ?? position;
  const canLoad = mode === 'mine' || !!center;

  const load = useCallback(async (offset = 0) => {
    const version = ++generation.current; lock.current = true; setBusy(true); setError('');
    try {
      const data = await listAlbums(token, mode, offset, center ?? undefined, radius);
      if (version === generation.current) {
        setAlbums(old => offset ? [...old, ...data.albums.filter(a => !old.some(b => a.activityId === b.activityId))] : data.albums);
        setMore(data.hasMore);
      }
    } catch (e) {
      if (version === generation.current) {
        if (e instanceof ApiError && e.code === 'UNAUTHORIZED') expireSession();
        setError(e instanceof Error ? e.message : 'No se pudieron cargar los recuerdos.');
      }
    } finally { if (version === generation.current) { setBusy(false); lock.current = false; } }
  }, [token, mode, center, radius, expireSession]);

  useFocusEffect(useCallback(() => {
    setAlbums([]); setMore(false); setError(''); setBusy(false);
    if (mode === 'mine' || center) void load();
    return () => { generation.current++; lock.current = false; };
  }, [load, mode, center]));

  const photos = albums.reduce((sum, album) => sum + album.photoCount, 0);
  const subtitle = mode === 'mine' ? 'Los momentos de tus encuentros.' : center ? `Álbumes a ${radiusLabel(radius)} de tu punto` : 'Elige un punto para buscar';
  const summary = `${albums.length}${more ? '+' : ''} ${albums.length === 1 ? 'álbum' : 'álbumes'} · ${photos} fotos`;

  return <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
    <AppHeader icon={<MemoriesIcon color={colors.coral} filled size={22} />} title="Recuerdos" subtitle={subtitle}
      onRefresh={canLoad ? () => { void load(); } : undefined} refreshing={busy} />
    <View style={styles.body}>
      <ChipRow>
        <Chip label="Mis recuerdos" active={mode === 'mine'} onPress={() => setMode('mine')} />
        <Chip label="Cercanos" active={mode === 'nearby'} onPress={() => setMode('nearby')} />
        {mode === 'nearby' && <>
          <ChipDivider />
          {RADII.map(r => <Chip key={r} role="radio" label={radiusLabel(r)} active={radius === r} onPress={() => setRadius(r)} />)}
        </>}
      </ChipRow>

      <ScrollView contentContainerStyle={styles.content}>
        {mode === 'nearby' && <View style={styles.searchCard}>
          <View style={styles.searchTop}>
            <View style={{ flex: 1 }}>
              <Text style={styles.searchTitle}>Centro de búsqueda</Text>
              <Text style={styles.searchHelp}>{point ? 'Punto elegido en el mapa' : position ? 'Tu ubicación actual' : 'Sin punto todavía'}</Text>
            </View>
            <Pressable accessibilityRole="button" disabled={locating} onPress={() => { setPoint(null); void locate(); }}
              style={({ pressed }) => [styles.gpsButton, locating && styles.disabled, pressed && pressedChip]}>
              {locating ? <ActivityIndicator size="small" color="#FFFFFF" /> : <Text style={styles.gpsText}>➤  Usar mi ubicación</Text>}
            </Pressable>
          </View>
          <LocationPicker value={center} onChange={setPoint} />
          {gpsError && <Text style={styles.error}>{gpsError}</Text>}
        </View>}

        {error && <View style={styles.errorBox}><Text accessibilityRole="alert" style={styles.error}>{error}</Text></View>}
        {busy && !albums.length && <View style={styles.center}><ActivityIndicator color={colors.coral} /><Text style={styles.emptyText}>Cargando recuerdos…</Text></View>}

        {!busy && !error && !albums.length && <View style={styles.emptyCard}>
          <View style={styles.emptyIcon}><MemoriesIcon color={colors.coral} size={28} /></View>
          <Text style={styles.emptyTitle}>{mode === 'nearby' && !center ? 'Elige dónde buscar' : 'Aún no hay recuerdos'}</Text>
          <Text style={styles.emptyText}>{mode === 'nearby' && !center ? 'Elige un punto o usa el GPS para buscar.' : mode === 'mine' ? 'Tus actividades finalizadas con asistencia confirmada aparecerán aquí.' : 'No hay álbumes accesibles en este radio.'}</Text>
        </View>}

        {albums.length > 0 && <Text style={styles.sectionTitle}>{summary}</Text>}
        {albums.map(album => <AlbumCard key={album.activityId} album={album} token={token} onOpen={() => router.push(`/album/${album.activityId}`)} />)}

        {more && <Pressable accessibilityRole="button" disabled={busy} onPress={() => { if (!lock.current) void load(albums.length); }}
          style={({ pressed }) => [styles.moreButton, busy && styles.disabled, pressed && pressedChip]}>
          {busy ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.moreText}>Cargar más</Text>}
        </Pressable>}
      </ScrollView>
    </View>
  </SafeAreaView>;
}

function AlbumCard({ album, token, onOpen }: { album: Album; token: string; onOpen: () => void }) {
  const isPrivate = album.visibility === 'private';
  return <Pressable accessibilityRole="button" accessibilityLabel={`Abrir álbum ${album.title}`} onPress={onOpen}
    style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}>
    <View style={styles.imageWrap}>
      {album.coverId ? <AlbumImage token={token} photoId={album.coverId} style={styles.image} />
        : <View style={[styles.image, styles.placeholder]}><MemoriesIcon color={colors.coral} size={30} /><Text style={styles.placeholderText}>Aún sin fotos</Text></View>}
      <View style={[styles.tag, isPrivate && styles.tagPrivate]}><Text style={[styles.tagText, isPrivate && styles.tagTextLight]}>{isPrivate ? 'Privado' : 'Público'}</Text></View>
    </View>
    <View style={styles.cardBody}>
      <Text numberOfLines={2} style={styles.cardTitle}>{album.title}</Text>
      <Text numberOfLines={1} style={styles.meta}>{new Date(album.endsAt).toLocaleDateString('es-PE', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</Text>
      <Text numberOfLines={1} style={styles.place}>{album.locationName}</Text>
      <View style={styles.cardFooter}>
        <View style={styles.photoCount}><Text style={styles.photoCountText}>{album.photoCount} {album.photoCount === 1 ? 'foto' : 'fotos'}</Text></View>
        <View style={styles.roundStrong}><Text style={styles.roundArrow}>→</Text></View>
      </View>
    </View>
  </Pressable>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  body: { flex: 1, backgroundColor: '#FFFDFB', borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingTop: 6,
    shadowColor: '#17352D', shadowOpacity: 0.08, shadowRadius: 14, shadowOffset: { width: 0, height: -4 }, elevation: 6 },
  content: { paddingHorizontal: 18, paddingTop: 4, paddingBottom: 32, gap: 14 },
  sectionTitle: { color: colors.text, fontSize: 19, fontWeight: '800', letterSpacing: -0.3, marginLeft: 2 },
  searchCard: { padding: 14, borderRadius: 22, backgroundColor: colors.surface, gap: 4, ...shadow },
  searchTop: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 6 },
  searchTitle: { color: colors.text, fontSize: 16, fontWeight: '900' }, searchHelp: { color: colors.muted, fontSize: 12, marginTop: 1 },
  gpsButton: { minHeight: 40, paddingHorizontal: 14, borderRadius: 20, backgroundColor: colors.coral, justifyContent: 'center', alignItems: 'center' },
  gpsText: { color: '#FFFFFF', fontWeight: '900', fontSize: 13 },
  errorBox: { borderRadius: 14, padding: 11, backgroundColor: '#FFF2EF' }, error: { color: colors.danger, fontSize: 13, textAlign: 'center' },
  center: { minHeight: 220, alignItems: 'center', justifyContent: 'center', gap: 10 },
  emptyCard: { alignItems: 'center', padding: 24, borderRadius: 24, backgroundColor: colors.surface, ...shadow },
  emptyIcon: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.softCoral, alignItems: 'center', justifyContent: 'center' },
  emptyTitle: { color: colors.text, fontSize: 19, fontWeight: '900', marginTop: 14 }, emptyText: { color: colors.muted, fontSize: 14, lineHeight: 20, textAlign: 'center', marginTop: 6 },
  card: { flexDirection: 'row', height: 156, borderRadius: 22, backgroundColor: colors.surface, ...shadow }, cardPressed: { transform: [{ scale: 0.98 }] },
  imageWrap: { width: '42%', borderTopLeftRadius: 22, borderBottomLeftRadius: 22, overflow: 'hidden', backgroundColor: colors.softGreen },
  image: { position: 'absolute', width: '100%', height: '100%' },
  placeholder: { alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: colors.softCoral }, placeholderText: { color: colors.muted, fontSize: 12, fontWeight: '700' },
  tag: { position: 'absolute', top: 8, left: 8, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 10, backgroundColor: '#FFFFFFEE' },
  tagPrivate: { backgroundColor: '#3A2A33E6' }, tagText: { color: colors.ink, fontSize: 11, fontWeight: '900' }, tagTextLight: { color: '#FFFFFF' },
  cardBody: { flex: 1, padding: 12, paddingLeft: 13 },
  cardTitle: { color: colors.text, fontSize: 17, lineHeight: 21, fontWeight: '900' },
  meta: { color: colors.text, fontSize: 13, fontWeight: '600', marginTop: 4, textTransform: 'capitalize' },
  place: { color: colors.muted, fontSize: 13, marginTop: 2 },
  cardFooter: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 'auto', paddingTop: 8 },
  photoCount: { flex: 1, alignSelf: 'center' }, photoCountText: { alignSelf: 'flex-start', overflow: 'hidden', color: colors.coral, backgroundColor: colors.softCoral, fontSize: 12, fontWeight: '900', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12 },
  roundStrong: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.coral, alignItems: 'center', justifyContent: 'center' },
  roundArrow: { color: '#FFFFFF', fontSize: 19, fontWeight: '900', marginTop: -2 },
  moreButton: { alignSelf: 'center', minHeight: 44, paddingHorizontal: 26, borderRadius: 22, backgroundColor: colors.coral, justifyContent: 'center', ...shadow, shadowColor: colors.coral, shadowOpacity: 0.35 },
  moreText: { color: '#FFFFFF', fontWeight: '900', fontSize: 15 },
  disabled: { opacity: 0.55 },
});
