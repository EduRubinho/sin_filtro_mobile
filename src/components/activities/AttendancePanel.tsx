import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { ActivityIndicator, AppState, StyleSheet, Text, TextInput, View } from 'react-native';
import { getAttendance, issueAttendancePin, revokeAttendancePin, validateAttendance } from '../../services/attendance';
import { ApiError } from '../../services/api';
import { useAuth } from '../../hooks/useAuth';
import type { AttendanceInfo, IssuedPin } from '../../types/attendance';
import { Pill } from '../ui/AppHeader';
import { colors, shadow } from '../ui/theme';

const time = (value: string) => new Date(value).toLocaleString('es-PE', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

/** El servidor decide horarios/permisos. El PIN en claro solo vive en esta pantalla. */
export function AttendancePanel({ activityId }: { activityId: string }) {
  const { session, expireSession } = useAuth();
  const token = session?.token ?? '';
  const [info, setInfo] = useState<AttendanceInfo | null>(null);
  const [issued, setIssued] = useState<IssuedPin | null>(null);
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const locked = useRef(false);
  const active = useRef(false);
  const failure = useCallback((caught: unknown) => {
    if (caught instanceof ApiError && caught.code === 'UNAUTHORIZED') expireSession();
    if (active.current) setError(caught instanceof Error ? caught.message : 'No se pudo consultar la asistencia.');
  }, [expireSession]);
  const refresh = useCallback(async () => {
    const next = await getAttendance(token, activityId);
    if (!active.current) return;
    setInfo(next);
    setIssued(current => current && next.open && next.codeExpiresAt === current.expiresAt ? current : null);
  }, [activityId, token]);

  useFocusEffect(useCallback(() => {
    active.current = true;
    void refresh().catch(failure);
    const timer = setInterval(() => { if (AppState.currentState === 'active' && !locked.current) void refresh().catch(failure); }, 15_000);
    const subscription = AppState.addEventListener('change', state => {
      setIssued(null); setPin('');
      if (state === 'active') void refresh().catch(failure);
    });
    return () => { active.current = false; clearInterval(timer); subscription.remove(); setIssued(null); setPin(''); };
  }, [failure, refresh]));

  async function run(action: () => Promise<void>) {
    if (locked.current) return;
    locked.current = true; setBusy(true); setError(null);
    try { await action(); } catch (caught) { failure(caught); }
    finally {
      try { await refresh(); } catch (caught) { failure(caught); }
      locked.current = false;
      if (active.current) setBusy(false);
    }
  }

  return <View style={styles.section}>
    <View style={styles.head}>
      <View style={styles.icon}><Text style={styles.iconText}>✓</Text></View>
      <Text accessibilityRole="header" style={styles.title}>Asistencia</Text>
    </View>
    {!info && !error && <ActivityIndicator color={colors.coral} />}
    {info && <>
      <View style={styles.stats}>
        <Stat value={info.enrolled} label="Inscritos" />
        <Stat value={info.confirmed} label="Confirmados" />
        <Stat value={info.pending} label="Pendientes" />
      </View>
      {info.isOrganizer ? <>
        {issued && info.open && <View style={styles.pinBox}>
          <Text style={styles.note}>Comparte este PIN presencialmente</Text>
          <Text selectable accessibilityLabel={`PIN ${issued.pin.split('').join(' ')}`} style={styles.pin}>{issued.pin}</Text>
          <Text style={styles.note}>Vence: {time(issued.expiresAt)}</Text>
        </View>}
        {!issued && info.codeExpiresAt && <Text style={styles.note}>Existe un PIN vigente hasta {time(info.codeExpiresAt)}. Por seguridad no puede recuperarse; puedes regenerarlo.</Text>}
        {info.open && <Pill title={busy ? 'Procesando…' : info.codeExpiresAt ? 'Regenerar PIN' : 'Generar PIN'} disabled={busy} onPress={() => { void run(async () => {
          const next = await issueAttendancePin(token, activityId);
          if (active.current) setIssued(next);
        }); }} />}
        {info.codeExpiresAt && <Pill title="Revocar PIN" variant="danger" disabled={busy} onPress={() => { void run(async () => {
          await revokeAttendancePin(token, activityId); if (active.current) setIssued(null);
        }); }} />}

      </> : null}
      {info.validatedAt ? <Text style={styles.confirmed}>✓  Asistencia confirmada · {time(info.validatedAt)}</Text> : <>
        {info.lockedUntil && <Text style={styles.error}>Intentos bloqueados hasta {time(info.lockedUntil)}.</Text>}
        {info.open && <>
          <Text style={styles.note}>{info.isOrganizer ? 'Confirma tu propia asistencia ingresando el PIN vigente. Es una declaración personal y no ocupa cupo.' : 'Pide el PIN al organizador durante el encuentro.'}</Text>
          <TextInput accessibilityLabel="PIN de asistencia de seis dígitos" placeholder="000000" value={pin}
            onChangeText={value => setPin(value.replace(/\D/g, '').slice(0, 6))} maxLength={6} keyboardType="number-pad"
            editable={!busy && !info.lockedUntil} placeholderTextColor="#C9C3BA" style={styles.input} />
          <Pill title={busy ? 'Validando…' : 'Validar asistencia'} disabled={busy || !!info.lockedUntil || pin.length !== 6}
            onPress={() => { void run(async () => { await validateAttendance(token, activityId, pin); if (active.current) setPin(''); }); }} />
        </>}
      </>}
    </>}
    {error && <><Text accessibilityRole="alert" style={styles.error}>{error}</Text><Pill title="Actualizar asistencia" variant="outline" disabled={busy} onPress={() => { void run(async () => {}); }} /></>}
  </View>;
}

function Stat({ value, label }: { value: number; label: string }) {
  return <View style={styles.stat}><Text style={styles.statValue}>{value}</Text><Text style={styles.statLabel}>{label}</Text></View>;
}

const styles = StyleSheet.create({
  section: { gap: 10, padding: 16, borderRadius: 22, backgroundColor: colors.surface, ...shadow, shadowOpacity: 0.08, shadowRadius: 12 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  icon: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.softCoral, alignItems: 'center', justifyContent: 'center' },
  iconText: { color: colors.coral, fontSize: 16, fontWeight: '900' },
  title: { color: colors.ink, fontSize: 17, fontWeight: '900' },
  stats: { flexDirection: 'row', gap: 8 },
  stat: { flex: 1, paddingVertical: 10, borderRadius: 16, backgroundColor: '#FFF8F5', alignItems: 'center' },
  statValue: { color: colors.coral, fontSize: 20, fontWeight: '900' }, statLabel: { color: colors.muted, fontSize: 11, fontWeight: '700', marginTop: 1 },
  note: { color: colors.muted, fontSize: 13, lineHeight: 20 },
  pinBox: { padding: 16, backgroundColor: '#FFF8F5', borderRadius: 18, borderWidth: 1.5, borderColor: colors.coral, borderStyle: 'dashed', alignItems: 'center' },
  pin: { fontSize: 38, letterSpacing: 6, fontWeight: '900', color: colors.coral, marginVertical: 6 },
  input: { backgroundColor: '#FFF8F5', color: colors.ink, borderRadius: 18, borderWidth: 1.5, borderColor: '#F6DDD4', padding: 14, fontSize: 26, fontWeight: '800', textAlign: 'center', letterSpacing: 10 },
  confirmed: { color: colors.ink, fontWeight: '800', padding: 14, backgroundColor: colors.softGreen, borderRadius: 16, overflow: 'hidden', textAlign: 'center' }, error: { color: colors.danger, lineHeight: 20 },
});
