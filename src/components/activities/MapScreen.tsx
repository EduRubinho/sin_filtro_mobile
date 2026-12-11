import { router } from 'expo-router';
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Linking, Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import MapView, { Circle, Marker, type Region } from 'react-native-maps';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../hooks/useAuth';
import { useCurrentLocation } from '../../hooks/useCurrentLocation';
import { useMapActivities } from '../../hooks/useMapActivities';
import type { MapActivity, MapQuery } from '../../types/activity';
import { formatPrice } from '../../utils/format';
import { AppHeader, Chip, ChipDivider, ChipRow } from '../ui/AppHeader';
import { MapIcon } from '../ui/Icons';
import { colors, shadow } from '../ui/theme';
import { ActivityImage } from './ActivityImage';

const INITIAL_REGION: Region = { latitude: -18.0066, longitude: -70.2463, latitudeDelta: 0.08, longitudeDelta: 0.08 };
const RADII = [500, 1000, 2000, 5000, 10000] as const;
/** Distancia en pantalla (px) bajo la cual dos marcadores se agrupan. */
const CLUSTER_PX = 64;
const CARD_GAP = 12;
const round = (value: number, digits: number) => Number(value.toFixed(digits));
const clampLatitude = (value: number) => Math.max(-90, Math.min(90, value));
const normalizeLongitude = (value: number) => ((value + 180) % 360 + 360) % 360 - 180;
const radiusLabel = (meters: number) => meters < 1000 ? `${meters} m` : `${meters / 1000} km`;
const distanceLabel = (meters: number) => meters < 1000 ? `a ${Math.round(meters)} m` : `a ${(meters / 1000).toFixed(1)} km`;
const phaseLabel = (activity: MapActivity) => activity.phase === 'finished' ? 'Finalizada' : activity.phase === 'ongoing' ? 'En curso' : 'Próxima';

/** Área visible redondeada (~10 m) para no repetir consultas por movimientos mínimos. */
function boundsOf(region: Region) {
  const latitude = clampLatitude(region.latitude), longitude = normalizeLongitude(region.longitude);
  const halfLat = Math.min(region.latitudeDelta, 179) / 2, halfLng = Math.min(region.longitudeDelta, 359) / 2;
  return {
    south: round(Math.max(-90, latitude - halfLat), 4), north: round(Math.min(90, latitude + halfLat), 4),
    west: round(Math.max(-180, longitude - halfLng), 4), east: round(Math.min(180, longitude + halfLng), 4),
  };
}

type Group = { key: string; latitude: number; longitude: number; items: MapActivity[] };

/** Agrupa por celdas de ~CLUSTER_PX en pantalla; se recalcula al terminar de mover el mapa. */
function clusterize(activities: MapActivity[], region: Region, size: { width: number; height: number }): Group[] {
  if (!size.width || !size.height) return activities.map(a => ({ key: a.id, latitude: a.latitude, longitude: a.longitude, items: [a] }));
  const cellLat = region.latitudeDelta * (CLUSTER_PX / size.height), cellLng = region.longitudeDelta * (CLUSTER_PX / size.width);
  const cells = new Map<string, MapActivity[]>();
  for (const activity of activities) {
    const cell = `${Math.floor(activity.latitude / cellLat)}:${Math.floor(activity.longitude / cellLng)}`;
    cells.set(cell, [...(cells.get(cell) ?? []), activity]);
  }
  return [...cells.entries()].map(([cell, items]) => ({
    key: items.length === 1 ? items[0].id : `cluster-${cell}-${items.length}`,
    latitude: items.reduce((sum, a) => sum + a.latitude, 0) / items.length,
    longitude: items.reduce((sum, a) => sum + a.longitude, 0) / items.length,
    items,
  }));
}

export function MapScreen() {
  const { session, error: authError } = useAuth();
  const { position, locating, error, needsSettings, locate } = useCurrentLocation();
  const { width } = useWindowDimensions();
  const map = useRef<MapView>(null);
  const list = useRef<FlatList<MapActivity>>(null);
  const [mapReady, setMapReady] = useState(false);
  const [mapSize, setMapSize] = useState({ width: 0, height: 0 });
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
  const groups = useMemo(() => clusterize(activities, region, mapSize), [activities, region, mapSize]);
  const name = session?.user.profile.displayName || session?.user.email || 'S';
  const cardWidth = Math.min(340, width - 64);

  useEffect(() => { void locate(); }, [locate]);
  useEffect(() => {
    if (!mapReady || !position) return;
    map.current?.animateToRegion({ latitude: position.latitude, longitude: position.longitude, latitudeDelta: 0.015, longitudeDelta: 0.015 }, 500);
  }, [mapReady, position]);

  function choosePhase(value: 'active' | 'finished') { setSelectedId(null); setPhase(value); }

  function chooseRadius(meters: number) {
    setSelectedId(null); setRadius(meters);
    // Encuadra el círculo elegido para que se vea completo.
    const delta = Math.min(2, (meters * 2.6) / 111_000);
    map.current?.animateToRegion({ latitude: region.latitude, longitude: region.longitude, latitudeDelta: delta, longitudeDelta: delta }, 350);
  }

  /** Marcador tocado: lo resalta y lleva el carrusel a su tarjeta. */
  function select(activity: MapActivity) {
    setSelectedId(activity.id);
    const index = activities.findIndex(item => item.id === activity.id);
    if (index >= 0) list.current?.scrollToIndex({ index, animated: true });
  }

  /** Grupo tocado: acerca el mapa a sus actividades; si están en el mismo punto, muestra la primera. */
  function openGroup(group: Group) {
    const lats = group.items.map(a => a.latitude), lngs = group.items.map(a => a.longitude);
    const span = Math.max(Math.max(...lats) - Math.min(...lats), Math.max(...lngs) - Math.min(...lngs));
    if (span < 0.00005) { select(group.items[0]); return; }
    map.current?.fitToCoordinates(group.items.map(a => ({ latitude: a.latitude, longitude: a.longitude })), { edgePadding: { top: 120, right: 80, bottom: 80, left: 80 }, animated: true });
  }

  function showAll() {
    if (!activities.length) return;
    setSelectedId(null);
    map.current?.fitToCoordinates(activities.map(a => ({ latitude: a.latitude, longitude: a.longitude })), { edgePadding: { top: 120, right: 70, bottom: 70, left: 70 }, animated: true });
  }

  function onCardSettled(offset: number) {
    const activity = activities[Math.round(offset / (cardWidth + CARD_GAP))];
    if (!activity || activity.id === selectedId) return;
    setSelectedId(activity.id);
    map.current?.animateCamera({ center: { latitude: activity.latitude, longitude: activity.longitude } }, { duration: 350 });
  }

  function open(activity: MapActivity) { router.push(activity.phase === 'finished' ? `/album/${activity.id}` : `/activity/${activity.id}`); }

  async function directions(activity: MapActivity) {
    const { latitude, longitude } = activity;
    const url = Platform.OS === 'ios' ? `http://maps.apple.com/?daddr=${latitude},${longitude}` : `geo:${latitude},${longitude}?q=${latitude},${longitude}(${encodeURIComponent(activity.title)})`;
    try { await Linking.openURL(url); } catch { Alert.alert('Cómo llegar', 'No se pudo abrir la aplicación de mapas.'); }
  }

  async function openSettings() {
    try { await Linking.openSettings(); }
    catch { Alert.alert('Ajustes', 'Abre los ajustes del dispositivo para permitir el acceso a tu ubicación.'); }
  }

  const count = `${activities.length}${hasMore ? '+' : ''}`;
  const status = loading && !activities.length ? 'Buscando actividades…' : activities.length
    ? phase === 'active' ? `${count} ${activities.length === 1 ? 'actividad' : 'actividades'} en esta zona` : `${count} finalizadas a ${radiusLabel(radius)}`
    : phase === 'active' ? 'Sin actividades en esta zona' : `Sin finalizadas a ${radiusLabel(radius)}`;

  return <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
    <AppHeader icon={<MapIcon color={colors.coral} filled size={22} />} title="¿Qué hacemos hoy?" subtitle={`Hola, ${name}`}
      onRefresh={refresh} refreshing={loading} />

    <View style={styles.mapArea} onLayout={event => setMapSize({ width: event.nativeEvent.layout.width, height: event.nativeEvent.layout.height })}>
      <MapView ref={map} style={StyleSheet.absoluteFill} initialRegion={INITIAL_REGION} onMapReady={() => setMapReady(true)}
        onRegionChangeComplete={next => setRegion(next)} moveOnMarkerPress={false} showsMyLocationButton={false} showsCompass={false} toolbarEnabled={false}
        mapPadding={{ top: 56, right: 0, bottom: 28, left: 0 }}>
        {phase === 'finished' && <Circle center={center} radius={radius} strokeColor={colors.coral} fillColor="#F27D641A" strokeWidth={2} />}
        {groups.map(group => group.items.length === 1
          ? <ActivityMarker key={`${group.key}-${group.items[0].phase}`} activity={group.items[0]} selected={selectedId === group.key} onPress={() => select(group.items[0])} />
          : <ClusterMarker key={group.key} group={group} onPress={() => openGroup(group)} />)}
        {position && <Marker coordinate={position} title="Tu ubicación" description={position.accuracy === null ? undefined : `Precisión aproximada: ${Math.round(position.accuracy)} m`}>
          <View style={styles.userMarker}><View style={styles.userMarkerCore} /></View>
        </Marker>}
      </MapView>

      <ChipRow floating>
        {(['active', 'finished'] as const).map(value => <Chip key={value} label={value === 'active' ? 'Activas' : 'Finalizadas'} active={phase === value} onPress={() => choosePhase(value)} />)}
        {phase === 'finished' && <>
          <ChipDivider />
          {RADII.map(meters => <Chip key={meters} role="radio" label={radiusLabel(meters)} active={radius === meters} onPress={() => chooseRadius(meters)} />)}
        </>}
      </ChipRow>

      <View pointerEvents="box-none" style={styles.notices}>
        {(authError || activitiesError) && <View style={styles.notice}><Text accessibilityRole="alert" style={styles.errorText}>{authError || activitiesError}</Text></View>}
        {error && <View style={styles.notice}>
          <Text accessibilityRole="alert" style={styles.errorText}>{error}</Text>
          {needsSettings && <Pressable accessibilityRole="button" onPress={openSettings} style={styles.noticeAction}><Text style={styles.noticeActionText}>Abrir ajustes</Text></Pressable>}
        </View>}
        {phase === 'active' && hasMore && !loading && <View pointerEvents="none" style={styles.hint}><Text style={styles.hintText}>Hay más actividades: acerca el mapa para verlas todas.</Text></View>}
      </View>

      <Pressable accessibilityRole="button" accessibilityLabel={locating ? 'Localizando' : 'Ir a mi ubicación'} disabled={locating} onPress={locate}
        style={({ pressed }) => [styles.locateButton, locating && styles.disabled, pressed && styles.pressed]}>
        {locating ? <ActivityIndicator size="small" color={colors.coral} /> : <Text style={styles.locateIcon}>➤</Text>}
      </Pressable>
    </View>

    <View style={styles.sheet}>
      <View style={styles.grabber} />
      <View style={styles.sheetHeader}>
        <View style={{ flex: 1 }}>
          <Text style={styles.sheetTitle} numberOfLines={1}>{status}</Text>
          {phase === 'finished' && <Text style={styles.sheetHelp}>Mueve el mapa para cambiar el centro del círculo.</Text>}
        </View>
        {activities.length > 1 && <Pressable accessibilityRole="button" accessibilityLabel="Ver todas las actividades en el mapa" onPress={showAll}
          style={({ pressed }) => [styles.seeAll, pressed && styles.pressed]}>
          <Text style={styles.seeAllText}>Ver todas</Text>
        </Pressable>}
      </View>
      {activities.length ? <FlatList ref={list} horizontal data={activities} keyExtractor={item => `${item.id}-${item.phase}`} showsHorizontalScrollIndicator={false}
        snapToInterval={cardWidth + CARD_GAP} decelerationRate="fast" contentContainerStyle={styles.cards}
        getItemLayout={(_, index) => ({ length: cardWidth + CARD_GAP, offset: (cardWidth + CARD_GAP) * index, index })}
        onMomentumScrollEnd={event => onCardSettled(event.nativeEvent.contentOffset.x)}
        renderItem={({ item }) => <ActivityCard activity={item} width={cardWidth} selected={item.id === selectedId} onOpen={() => open(item)} onDirections={() => { void directions(item); }} />} />
        : <View style={[styles.emptyCard, { marginHorizontal: 20 }]}>
          <View style={styles.emptyIcon}><MapIcon color={colors.coral} size={26} /></View>
          <View style={{ flex: 1 }}>
            <Text style={styles.emptyTitle}>{loading ? 'Cargando…' : 'Nada por aquí todavía'}</Text>
            <Text style={styles.emptyText}>{phase === 'active' ? 'Mueve el mapa o crea la primera actividad de la zona.' : 'Prueba con un radio más grande.'}</Text>
          </View>
          {phase === 'active' && !loading && <Pressable accessibilityRole="button" onPress={() => router.push('/publish')} style={({ pressed }) => [styles.emptyAction, pressed && styles.pressed]}><Text style={styles.emptyActionText}>Crear</Text></Pressable>}
        </View>}
    </View>
  </SafeAreaView>;
}

function ActivityCard({ activity, width, selected, onOpen, onDirections }: { activity: MapActivity; width: number; selected: boolean; onOpen: () => void; onDirections: () => void }) {
  const finished = activity.phase === 'finished';
  return <Pressable accessibilityRole="button" accessibilityLabel={`${finished ? 'Ver álbum de' : 'Ver detalle de'} ${activity.title}`} onPress={onOpen}
    style={({ pressed }) => [styles.card, { width }, selected && styles.cardSelected, pressed && styles.cardPressed]}>
    <View style={styles.cardImageWrap}>
      <ActivityImage path={activity.thumbUrl} style={styles.cardImage} />
      <View style={[styles.cardTag, activity.phase === 'ongoing' && styles.cardTagLive, finished && styles.cardTagDone]}>
        {activity.phase === 'ongoing' && <View style={styles.liveDot} />}
        <Text style={styles.cardTagText}>{phaseLabel(activity)}</Text>
      </View>
    </View>
    <View style={styles.cardBody}>
      <Text numberOfLines={1} style={styles.cardTitle}>{activity.title}</Text>
      <Text numberOfLines={1} style={styles.cardMeta}>{new Date(activity.startsAt).toLocaleString('es-PE', { weekday: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</Text>
      <Text numberOfLines={1} style={styles.cardPlace}>{activity.locationName}</Text>
      <View style={styles.cardFooter}>
        <View style={{ flex: 1 }}>
          <Text style={styles.cardPrice}>{formatPrice(activity.price)}</Text>
          <Text style={styles.cardDistance}>{distanceLabel(activity.distanceMeters)}</Text>
        </View>
        {!finished && <Pressable accessibilityRole="button" accessibilityLabel={`Cómo llegar a ${activity.title}`} hitSlop={4} onPress={event => { event.stopPropagation(); onDirections(); }}
          style={({ pressed }) => [styles.roundAction, pressed && styles.pressed]}>
          <Text style={styles.roundActionIcon}>➤</Text>
        </Pressable>}
        <View style={[styles.roundAction, styles.roundActionStrong]}><Text style={styles.roundActionArrow}>→</Text></View>
      </View>
    </View>
  </Pressable>;
}

/**
 * Miniatura pública (240 px) de la imagen principal. Activas: anillo coral. Finalizadas: anillo ciruela oscuro.
 * El marcador sigue la vista solo hasta que la imagen carga; después se congela para no ralentizar el mapa.
 */
const ActivityMarker = memo(function ActivityMarker({ activity, selected, onPress }: { activity: MapActivity; selected: boolean; onPress: () => void }) {
  // Cada cambio visual (selección o imagen) vuelve a seguir la vista hasta que la imagen carga o pasan 3 s.
  const viewKey = `${selected}:${activity.thumbUrl}`;
  const [frozenKey, setFrozenKey] = useState<string | null>(null);
  const finished = activity.phase === 'finished';
  useEffect(() => { const timer = setTimeout(() => setFrozenKey(viewKey), 3000); return () => clearTimeout(timer); }, [viewKey]);
  return <Marker identifier={`activity-${activity.id}`} coordinate={{ latitude: activity.latitude, longitude: activity.longitude }}
    tracksViewChanges={frozenKey !== viewKey} anchor={{ x: 0.5, y: 0.5 }} onPress={onPress}>
    <View style={[styles.marker, finished ? styles.finishedMarker : styles.activeMarker, selected && styles.selectedMarker]}>
      <View style={styles.markerInner}>
        <ActivityImage path={activity.thumbUrl} style={styles.markerImage} onLoadEnd={() => setTimeout(() => setFrozenKey(viewKey), 50)} />
      </View>
    </View>
  </Marker>;
});

/** Grupo de actividades cercanas: burbuja coral translúcida con el número. */
const ClusterMarker = memo(function ClusterMarker({ group, onPress }: { group: Group; onPress: () => void }) {
  const [tracking, setTracking] = useState(true);
  useEffect(() => { const timer = setTimeout(() => setTracking(false), 600); return () => clearTimeout(timer); }, []);
  const size = group.items.length >= 10 ? 76 : 66;
  return <Marker identifier={group.key} coordinate={{ latitude: group.latitude, longitude: group.longitude }} tracksViewChanges={tracking} anchor={{ x: 0.5, y: 0.5 }} onPress={onPress}
    accessibilityLabel={`${group.items.length} actividades. Toca para acercar.`}>
    <View style={[styles.clusterHalo, { width: size, height: size, borderRadius: size / 2 }]}>
      <View style={styles.cluster}><Text style={styles.clusterText}>{group.items.length > 99 ? '99+' : group.items.length}</Text></View>
    </View>
  </Marker>;
});

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  mapArea: { flex: 1, backgroundColor: colors.softGreen },
  notices: { position: 'absolute', top: 60, left: 14, right: 14, gap: 8, alignItems: 'center' },
  notice: { alignSelf: 'stretch', padding: 10, borderRadius: 14, backgroundColor: '#FFF2EFF2', gap: 6, alignItems: 'center' },
  errorText: { color: colors.danger, fontSize: 13, lineHeight: 18, textAlign: 'center' },
  noticeAction: { minHeight: 36, paddingHorizontal: 14, borderRadius: 18, justifyContent: 'center', backgroundColor: colors.surface },
  noticeActionText: { color: colors.ink, fontSize: 13, fontWeight: '800' },
  hint: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 14, backgroundColor: '#123A31E6' },
  hintText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  locateButton: { position: 'absolute', right: 16, bottom: 40, width: 56, height: 56, borderRadius: 28, backgroundColor: '#FFFFFFF5', alignItems: 'center', justifyContent: 'center', ...shadow },
  locateIcon: { color: colors.coral, fontSize: 24, transform: [{ rotate: '-45deg' }] },

  marker: { width: 58, height: 58, borderRadius: 29, padding: 3, ...shadow },
  activeMarker: { backgroundColor: colors.coral },
  finishedMarker: { backgroundColor: '#3A2A33' },
  selectedMarker: { transform: [{ scale: 1.18 }], backgroundColor: colors.ink },
  markerInner: { flex: 1, borderRadius: 26, borderWidth: 2.5, borderColor: '#FFFFFF', overflow: 'hidden', backgroundColor: colors.softGreen },
  markerImage: { width: '100%', height: '100%' },
  clusterHalo: { backgroundColor: '#F27D6455', alignItems: 'center', justifyContent: 'center' },
  cluster: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#F27D64E6', borderWidth: 2, borderColor: '#FFFFFF66', alignItems: 'center', justifyContent: 'center' },
  clusterText: { color: '#FFFFFF', fontSize: 20, fontWeight: '900' },
  userMarker: { width: 30, height: 30, borderRadius: 15, backgroundColor: '#2F80ED44', alignItems: 'center', justifyContent: 'center' },
  userMarkerCore: { width: 15, height: 15, borderRadius: 8, backgroundColor: colors.blue, borderWidth: 3, borderColor: '#FFFFFF' },

  sheet: { marginTop: -26, paddingTop: 6, paddingBottom: 10, borderTopLeftRadius: 28, borderTopRightRadius: 28, backgroundColor: '#FFFDFB',
    shadowColor: '#17352D', shadowOpacity: 0.12, shadowRadius: 16, shadowOffset: { width: 0, height: -6 }, elevation: 10 },
  grabber: { alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: '#D9D6CE', marginBottom: 8 },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, marginBottom: 9 },
  sheetTitle: { color: colors.text, fontSize: 17, fontWeight: '800', letterSpacing: -0.3 },
  sheetHelp: { color: colors.muted, fontSize: 12, marginTop: 2 },
  seeAll: { minHeight: 34, paddingHorizontal: 15, borderRadius: 17, justifyContent: 'center', backgroundColor: colors.coral, ...shadow, shadowColor: colors.coral, shadowOpacity: 0.35, shadowRadius: 8 },
  seeAllText: { color: '#FFFFFF', fontWeight: '900', fontSize: 14 },
  cards: { paddingHorizontal: 20, gap: CARD_GAP, paddingBottom: 4 },
  card: { height: 126, flexDirection: 'row', borderRadius: 22, backgroundColor: colors.surface, borderWidth: 1.5, borderColor: 'transparent', ...shadow },
  cardSelected: { borderColor: colors.coral },
  cardPressed: { transform: [{ scale: 0.98 }] },
  cardImageWrap: { width: '42%', borderTopLeftRadius: 20, borderBottomLeftRadius: 20, overflow: 'hidden', backgroundColor: colors.softGreen },
  cardImage: { width: '100%', height: '100%' },
  cardTag: { position: 'absolute', top: 7, left: 7, flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 7, paddingVertical: 3, borderRadius: 10, backgroundColor: '#FFFFFFEE' },
  cardTagLive: { backgroundColor: colors.coral }, cardTagDone: { backgroundColor: '#3A2A33E6' },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#FFFFFF' },
  cardTagText: { color: colors.ink, fontSize: 11, fontWeight: '900' },
  cardBody: { flex: 1, paddingHorizontal: 12, paddingVertical: 9 },
  cardTitle: { color: colors.text, fontSize: 16, lineHeight: 20, fontWeight: '900' },
  cardMeta: { color: colors.text, fontSize: 12.5, fontWeight: '600', marginTop: 2, textTransform: 'capitalize' },
  cardPlace: { color: colors.muted, fontSize: 12.5, marginTop: 1 },
  cardFooter: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, marginTop: 'auto' },
  cardPrice: { color: colors.ink, fontSize: 13, fontWeight: '900' }, cardDistance: { color: colors.muted, fontSize: 11, marginTop: 1 },
  roundAction: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.softCoral, alignItems: 'center', justifyContent: 'center' },
  roundActionStrong: { backgroundColor: colors.coral },
  roundActionIcon: { color: colors.coral, fontSize: 14, transform: [{ rotate: '-45deg' }] },
  roundActionArrow: { color: '#FFFFFF', fontSize: 17, fontWeight: '900', marginTop: -2 },
  emptyCard: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 22, backgroundColor: colors.surface, ...shadow },
  emptyIcon: { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.softCoral, alignItems: 'center', justifyContent: 'center' },
  emptyTitle: { color: colors.text, fontSize: 16, fontWeight: '900' }, emptyText: { color: colors.muted, fontSize: 13, lineHeight: 18, marginTop: 2 },
  emptyAction: { minHeight: 40, paddingHorizontal: 16, borderRadius: 20, backgroundColor: colors.coral, justifyContent: 'center' }, emptyActionText: { color: '#FFFFFF', fontWeight: '900' },
  disabled: { opacity: 0.5 }, pressed: { transform: [{ scale: 0.95 }], opacity: 0.85 },
});
