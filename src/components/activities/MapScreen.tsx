import { router } from 'expo-router';
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import MapView, { Circle, Marker, type Region } from 'react-native-maps';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../hooks/useAuth';
import { useCurrentLocation } from '../../hooks/useCurrentLocation';
import { useMapActivities } from '../../hooks/useMapActivities';
import type { MapActivity, MapQuery } from '../../types/activity';
import { formatPrice } from '../../utils/format';
import { colors, shadow } from '../ui/theme';
import { ActivityImage } from './ActivityImage';

const INITIAL_REGION: Region = { latitude: -18.0066, longitude: -70.2463, latitudeDelta: 0.08, longitudeDelta: 0.08 };
const RADII = [500, 1000, 2000, 5000, 10000] as const;
const round = (value: number, digits: number) => Number(value.toFixed(digits));
const clampLatitude = (value: number) => Math.max(-90, Math.min(90, value));
const normalizeLongitude = (value: number) => ((value + 180) % 360 + 360) % 360 - 180;
const radiusLabel = (meters: number) => meters < 1000 ? `${meters} m` : `${meters / 1000} km`;

/** Área visible redondeada (~10 m) para no repetir consultas por movimientos mínimos. */
function boundsOf(region: Region) {
  const latitude = clampLatitude(region.latitude), longitude = normalizeLongitude(region.longitude);
  const halfLat = Math.min(region.latitudeDelta, 179) / 2, halfLng = Math.min(region.longitudeDelta, 359) / 2;
  return {
    south: round(Math.max(-90, latitude - halfLat), 4), north: round(Math.min(90, latitude + halfLat), 4),
    west: round(Math.max(-180, longitude - halfLng), 4), east: round(Math.min(180, longitude + halfLng), 4),
  };
}

export function MapScreen() {
  const { session, error: authError } = useAuth();
  const { position, locating, error, needsSettings, locate } = useCurrentLocation();
  const map = useRef<MapView>(null);
  const [mapReady, setMapReady] = useState(false);
  const [region, setRegion] = useState<Region>(INITIAL_REGION);
  const [phase, setPhase] = useState<'active' | 'finished'>('active');
  const [radius, setRadius] = useState<number>(1000);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const center = useMemo(() => ({ latitude: round(clampLatitude(region.latitude), 3), longitude: round(normalizeLongitude(region.longitude), 3) }), [region.latitude, region.longitude]);
  const query = useMemo<MapQuery | null>(() => {
    if (!mapReady) return null;
    return phase === 'active' ? { phase, bounds: boundsOf(region) } : { phase, ...center, radiusMeters: radius };
  }, [mapReady, phase, region, center, radius]);
  const { activities, loading, error: activitiesError, hasMore, refresh } = useMapActivities(query);
  const selected = activities.find(activity => activity.id === selectedId);
  const name = session?.user.profile.displayName || session?.user.email || 'S';

  useEffect(() => { void locate(); }, [locate]);
  useEffect(() => {
    if (!mapReady || !position) return;
    map.current?.animateToRegion({ latitude: position.latitude, longitude: position.longitude, latitudeDelta: 0.015, longitudeDelta: 0.015 }, 500);
  }, [mapReady, position]);

  function chooseRadius(meters: number) {
    setSelectedId(null); setRadius(meters);
    // Encuadra el círculo elegido para que se vea completo.
    const delta = Math.min(2, (meters * 2.6) / 111_000);
    map.current?.animateToRegion({ latitude: region.latitude, longitude: region.longitude, latitudeDelta: delta, longitudeDelta: delta }, 350);
  }

  async function openSettings() {
    try { await Linking.openSettings(); }
    catch { Alert.alert('Ajustes', 'Abre los ajustes del dispositivo para permitir el acceso a tu ubicación.'); }
  }

  const status = loading ? null : activities.length
    ? phase === 'active'
      ? `${activities.length}${hasMore ? '+' : ''} actividades en esta zona`
      : `${activities.length}${hasMore ? '+' : ''} finalizadas a ${radiusLabel(radius)}`
    : phase === 'active' ? 'Sin actividades en esta zona' : `Sin finalizadas a ${radiusLabel(radius)}`;

  return <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
    <View style={styles.header}>
      <View style={styles.headingRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.eyebrow}>SINFILTRO</Text>
          <Text accessibilityRole="header" style={styles.title}>¿Qué hacemos hoy?</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Abrir mi perfil" onPress={() => router.navigate('/profile')}
          style={({ pressed }) => [styles.avatar, pressed && styles.pressed]}>
          <Text style={styles.avatarText}>{name.slice(0, 1).toUpperCase()}</Text>
        </Pressable>
      </View>
      <Text numberOfLines={1} style={styles.greeting}>Hola, {name}</Text>
      <View style={styles.filters}>
        {(['active', 'finished'] as const).map(value => <Pressable key={value} accessibilityRole="tab" accessibilityState={{ selected: phase === value }}
          onPress={() => { setSelectedId(null); setPhase(value); }} style={[styles.filter, phase === value && styles.filterActive]}>
          <Text style={phase === value ? styles.filterActiveText : styles.filterText}>{value === 'active' ? 'Activas' : 'Finalizadas'}</Text>
        </Pressable>)}
      </View>
    </View>

    {(authError || activitiesError) && <View style={styles.topError}><Text accessibilityRole="alert" style={styles.errorText}>{authError || activitiesError}</Text></View>}
    <View style={styles.mapArea}>
      <MapView ref={map} style={styles.map} initialRegion={INITIAL_REGION} onMapReady={() => setMapReady(true)}
        onRegionChangeComplete={next => setRegion(next)} moveOnMarkerPress={false} showsMyLocationButton={false} showsCompass toolbarEnabled={false}>
        {phase === 'finished' && <Circle center={center} radius={radius} strokeColor="#111111AA" fillColor="#11111110" strokeWidth={2} />}
        {activities.map(activity => <ActivityMarker key={`${activity.id}-${activity.phase}`} activity={activity}
          selected={selectedId === activity.id} onPress={() => setSelectedId(activity.id)} />)}
        {position && <Marker coordinate={position} title="Tu ubicación" description={position.accuracy === null ? undefined : `Precisión aproximada: ${Math.round(position.accuracy)} m`}>
          <View style={styles.userMarker}><View style={styles.userMarkerCore} /></View>
        </Marker>}
      </MapView>

      <View style={styles.mapTools} pointerEvents="box-none">
        <View pointerEvents="none" style={styles.mapStatus}>
          {loading ? <ActivityIndicator size="small" color={colors.ink} /> : <Text style={styles.mapStatusText}>{status}</Text>}
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Actualizar actividades" disabled={loading} onPress={refresh} style={[styles.refreshButton, loading && styles.disabled]}><Text style={styles.refreshText}>↻</Text></Pressable>
      </View>
      {phase === 'active' && hasMore && !loading && <View pointerEvents="none" style={styles.hint}><Text style={styles.hintText}>Hay más actividades: acerca el mapa para verlas todas.</Text></View>}

      {phase === 'finished' && !selected && <View style={styles.radiusPanel}>
        <View style={styles.radiusHeader}>
          <Text style={styles.radiusTitle}>Radio de búsqueda</Text>
          <Text style={styles.radiusValue}>{radiusLabel(radius)}</Text>
        </View>
        <View accessibilityRole="radiogroup" style={styles.radiusRow}>
          {RADII.map(meters => <Pressable key={meters} accessibilityRole="radio" accessibilityState={{ checked: radius === meters }} onPress={() => chooseRadius(meters)}
            style={[styles.radiusChip, radius === meters && styles.radiusChipActive]}>
            <Text style={[styles.radiusChipText, radius === meters && styles.radiusChipTextActive]}>{radiusLabel(meters)}</Text>
          </Pressable>)}
        </View>
        <Text style={styles.radiusHelp}>Mueve el mapa para cambiar el centro del círculo.</Text>
      </View>}

      {selected && <Pressable accessibilityRole="button" accessibilityLabel={`Ver detalle de ${selected.title}`} onPress={() => router.push(selected.phase === 'finished' ? `/album/${selected.id}` : `/activity/${selected.id}`)} style={styles.activityCard}>
        <ActivityImage path={selected.thumbUrl} style={styles.activityImage} />
        <View style={styles.activityInfo}>
          <View style={styles.cardTop}><Text style={styles.tag}>{selected.phase === 'finished' ? 'Finalizada' : selected.phase === 'ongoing' ? 'En curso' : 'Próxima'}</Text><Pressable accessibilityRole="button" accessibilityLabel="Cerrar" onPress={event => { event.stopPropagation(); setSelectedId(null); }} hitSlop={10}><Text style={styles.closeText}>×</Text></Pressable></View>
          <Text style={styles.activityTitle} numberOfLines={1}>{selected.title}</Text>
          <Text style={styles.meta} numberOfLines={1}>◷  {new Date(selected.startsAt).toLocaleString('es-PE', { weekday: 'short', hour: 'numeric', minute: '2-digit' })}</Text>
          <Text style={styles.meta} numberOfLines={1}>⌖  {selected.locationName}</Text>
          <View style={styles.detailLink}><Text style={styles.price}>{formatPrice(selected.price)}</Text><Text style={styles.detailText}>{selected.phase === 'finished' ? 'Ver álbum →' : 'Ver detalle →'}</Text></View>
        </View>
      </Pressable>}

      {!selected && <Pressable accessibilityRole="button" disabled={locating} onPress={locate} style={[styles.locationButton, phase === 'finished' && styles.raised, locating && styles.disabled]}><Text style={styles.locationText}>{locating ? 'Localizando…' : '⌖  Mi ubicación'}</Text></Pressable>}
      {!selected && <Pressable accessibilityRole="button" onPress={() => router.push('/publish')} style={({ pressed }) => [styles.createButton, phase === 'finished' && styles.raised, pressed && styles.pressed]}><Text style={styles.createButtonText}>＋  Crear actividad</Text></Pressable>}
      {needsSettings && <Pressable accessibilityRole="button" onPress={openSettings} style={styles.settingsButton}><Text style={styles.settingsText}>Abrir ajustes</Text></Pressable>}
      {error && <View style={styles.locationError}><Text accessibilityRole="alert" style={styles.errorText}>{error}</Text></View>}
    </View>
  </SafeAreaView>;
}

/**
 * Miniatura pública (240 px) de la imagen principal. Activas: borde coral. Finalizadas: borde blanco y negro.
 * El marcador sigue la vista solo hasta que la imagen carga; después se congela para no ralentizar el mapa.
 */
const ActivityMarker = memo(function ActivityMarker({ activity, selected, onPress }: { activity: MapActivity; selected: boolean; onPress: () => void }) {
  // Cada cambio visual (selección o imagen) vuelve a seguir la vista hasta que la imagen carga o pasan 3 s.
  const viewKey = `${selected}:${activity.thumbUrl}`;
  const [frozenKey, setFrozenKey] = useState<string | null>(null);
  const finished = activity.phase === 'finished';
  useEffect(() => { const timer = setTimeout(() => setFrozenKey(viewKey), 3000); return () => clearTimeout(timer); }, [viewKey]);
  return <Marker identifier={`activity-${activity.id}`} coordinate={{ latitude: activity.latitude, longitude: activity.longitude }}
    title={activity.title} description={activity.locationName} tracksViewChanges={frozenKey !== viewKey} anchor={{ x: 0.5, y: 0.5 }} onPress={onPress}>
    <View style={[styles.marker, finished ? styles.finishedMarker : styles.activeMarker, selected && styles.selectedMarker]}>
      <View style={[styles.markerInner, finished && styles.finishedInner]}>
        <ActivityImage path={activity.thumbUrl} style={styles.markerImage} onLoadEnd={() => setTimeout(() => setFrozenKey(viewKey), 50)} />
      </View>
    </View>
  </Marker>;
});

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  header: { paddingHorizontal: 20, paddingTop: 10, paddingBottom: 14, backgroundColor: colors.background, zIndex: 2 },
  headingRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  eyebrow: { color: colors.coral, fontSize: 11, fontWeight: '900', letterSpacing: 2.2, marginBottom: 3 },
  title: { color: colors.ink, fontSize: 30, lineHeight: 36, fontWeight: '900', letterSpacing: -0.9 },
  greeting: { color: colors.muted, fontSize: 13, marginTop: 2 },
  avatar: { width: 46, height: 46, borderRadius: 23, backgroundColor: colors.softCoral, borderWidth: 1, borderColor: '#F0D5CD', alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: colors.coral, fontWeight: '900', fontSize: 18 },
  filters: { flexDirection: 'row', gap: 8, marginTop: 13 },
  filter: { minHeight: 36, justifyContent: 'center', paddingHorizontal: 15, borderRadius: 18, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  filterActive: { backgroundColor: colors.ink, borderColor: colors.ink },
  filterText: { color: colors.text, fontWeight: '700', fontSize: 13 }, filterActiveText: { color: '#FFFFFF', fontWeight: '800', fontSize: 13 },
  mapArea: { flex: 1, overflow: 'hidden' }, map: { flex: 1 },
  topError: { backgroundColor: '#FFF2EF', paddingHorizontal: 20, paddingVertical: 9 }, errorText: { color: colors.danger, fontSize: 13, lineHeight: 18, textAlign: 'center' },
  marker: { width: 54, height: 54, borderRadius: 27, padding: 3, ...shadow },
  activeMarker: { backgroundColor: colors.coral },
  finishedMarker: { backgroundColor: '#111111' },
  selectedMarker: { transform: [{ scale: 1.15 }], backgroundColor: colors.ink },
  markerInner: { flex: 1, borderRadius: 24, borderWidth: 2, borderColor: '#FFFFFF', overflow: 'hidden', backgroundColor: colors.softGreen },
  finishedInner: { borderWidth: 3 },
  markerImage: { width: '100%', height: '100%' },
  userMarker: { width: 30, height: 30, borderRadius: 15, backgroundColor: '#2F80ED44', alignItems: 'center', justifyContent: 'center' },
  userMarkerCore: { width: 15, height: 15, borderRadius: 8, backgroundColor: colors.blue, borderWidth: 3, borderColor: '#FFFFFF' },
  mapTools: { position: 'absolute', top: 12, left: 14, right: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  mapStatus: { minHeight: 38, paddingHorizontal: 14, borderRadius: 19, backgroundColor: '#FFFFFFEE', justifyContent: 'center', ...shadow },
  mapStatusText: { color: colors.ink, fontSize: 12, fontWeight: '700' },
  refreshButton: { width: 38, height: 38, borderRadius: 19, backgroundColor: '#FFFFFFEE', alignItems: 'center', justifyContent: 'center', ...shadow }, refreshText: { color: colors.ink, fontSize: 23, fontWeight: '800' },
  hint: { position: 'absolute', top: 58, alignSelf: 'center', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 14, backgroundColor: '#123A31E6' },
  hintText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  radiusPanel: { position: 'absolute', left: 14, right: 14, bottom: 80, padding: 14, borderRadius: 20, backgroundColor: '#FFFFFFF5', gap: 10, ...shadow },
  radiusHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  radiusTitle: { color: colors.ink, fontSize: 14, fontWeight: '900' }, radiusValue: { color: colors.coral, fontSize: 18, fontWeight: '900' },
  radiusRow: { flexDirection: 'row', gap: 6 },
  radiusChip: { flex: 1, minHeight: 40, borderRadius: 12, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
  radiusChipActive: { backgroundColor: '#111111', borderColor: '#111111' },
  radiusChipText: { color: colors.ink, fontSize: 12, fontWeight: '800' }, radiusChipTextActive: { color: '#FFFFFF' },
  radiusHelp: { color: colors.muted, fontSize: 12 },
  activityCard: { position: 'absolute', left: 14, right: 14, bottom: 82, height: 126, borderRadius: 22, padding: 10, backgroundColor: colors.surface, flexDirection: 'row', gap: 12, overflow: 'hidden', ...shadow },
  activityImage: { width: 112, height: 106, borderRadius: 16, backgroundColor: colors.softGreen },
  activityInfo: { flex: 1, paddingVertical: 2 }, cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  tag: { color: colors.coral, fontWeight: '800', fontSize: 12 }, closeText: { color: colors.muted, fontSize: 26, lineHeight: 26 },
  activityTitle: { color: colors.text, fontWeight: '900', fontSize: 18, marginBottom: 4 }, meta: { color: colors.muted, fontSize: 12, lineHeight: 18 }, price: { color: colors.ink, fontWeight: '800', fontSize: 12, marginTop: 2 },
  detailLink: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, detailText: { color: colors.coral, fontSize: 12, fontWeight: '900', marginTop: 2 },
  locationButton: { position: 'absolute', left: 14, bottom: 16, height: 48, borderRadius: 24, paddingHorizontal: 16, justifyContent: 'center', backgroundColor: '#FFFFFFF2', ...shadow },
  locationText: { color: colors.ink, fontWeight: '800', fontSize: 13 },
  createButton: { position: 'absolute', right: 14, bottom: 16, height: 54, borderRadius: 27, paddingHorizontal: 20, justifyContent: 'center', backgroundColor: colors.ink, ...shadow },
  raised: { bottom: 14 },
  createButtonText: { color: '#FFFFFF', fontWeight: '900', fontSize: 15 },
  settingsButton: { position: 'absolute', top: 54, right: 12, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 15, backgroundColor: '#FFFFFFEE' }, settingsText: { color: colors.ink, fontSize: 12, fontWeight: '700' },
  locationError: { position: 'absolute', top: 54, left: 14, right: 14, padding: 9, borderRadius: 12, backgroundColor: '#FFF2EFF2' },
  disabled: { opacity: 0.5 }, pressed: { transform: [{ scale: 0.98 }], opacity: 0.92 },
});
