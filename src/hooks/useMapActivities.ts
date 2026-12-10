import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useAuth } from './useAuth';
import { getMapActivities } from '../services/activities';
import { ApiError } from '../services/api';
import type { MapActivities, MapQuery } from '../types/activity';

const empty: MapActivities = { activities: [], hasMore: false };
/**
 * Consulta tras terminar de mover el mapa (con espera breve) y conserva los marcadores mientras renueva.
 * `query` null significa «aún no se conoce el área visible».
 */
export function useMapActivities(query: MapQuery | null) {
  const { session, expireSession } = useAuth();
  const token = session?.token ?? '';
  const [revision, setRevision] = useState(0);
  const [focused, setFocused] = useState(false);
  const [state, setState] = useState<{ data: MapActivities; dataKey: string; error: string | null; loading: boolean }>({ data: empty, dataKey: '', error: null, loading: true });
  const refresh = useCallback(() => setRevision(value => value + 1), []);
  const key = query ? `${token}:${query.phase}:${JSON.stringify(query)}` : '';
  useFocusEffect(useCallback(() => {
    setFocused(true); refresh();
    return () => setFocused(false);
  }, [refresh]));
  useEffect(() => {
    if (!focused || !query) return;
    let active = true;
    const timer = setTimeout(() => {
      if (active) setState(current => ({ ...current, loading: true, error: null }));
      void getMapActivities(token, query).then(data => {
        if (active) setState({ data, dataKey: `${token}:${query.phase}`, error: null, loading: false });
      }).catch(error => {
        if (!active) return;
        if (error instanceof ApiError && error.code === 'UNAUTHORIZED') expireSession();
        setState(current => ({ ...current, loading: false, error: error instanceof Error ? error.message : 'No se pudieron cargar las actividades.' }));
      });
    }, 400);
    return () => { active = false; clearTimeout(timer); };
  // `key` resume la consulta: evita repetir la petición si el objeto cambia sin cambiar valores.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focused, key, revision, expireSession]);
  useEffect(() => {
    if (!focused) return;
    const subscription = AppState.addEventListener('change', value => { if (value === 'active') refresh(); });
    const timer = setInterval(() => { if (AppState.currentState === 'active') refresh(); }, 60_000);
    return () => { subscription.remove(); clearInterval(timer); };
  }, [focused, refresh]);
  // Al cambiar de filtro o de sesión no se muestran marcadores de la consulta anterior.
  const data = query && state.dataKey === `${token}:${query.phase}` ? state.data : empty;
  return { ...data, loading: state.loading, error: state.error, refresh };
}
