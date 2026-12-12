import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { listUsers } from '../../services/admin';
import type { AdminUser } from '../../types/admin';
import { useAdminTask } from '../../hooks/useAdminTask';
import { Choice, Notice, s } from '../ui/FormControls';
import { Avatar } from '../ui/Avatar';
import { colors } from '../ui/theme';

export function OrganizerPicker({ token, selected, onSelect, disabled }: { token: string; selected: string; onSelect: (user: AdminUser) => void; disabled: boolean }) {
  const [page, setPage] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const { fail, error, clearError } = useAdminTask();
  useEffect(() => {
    let active = true;
    void listUsers(token, page * 10, 10).then(values => { if (active) setUsers(values); })
      .catch(error => { if (active) fail(error); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [token, page, attempt, fail]);
  const move = (value: number) => { setLoading(true); clearError(); setPage(value); };
  return <View style={styles.box}>
    {loading ? <ActivityIndicator color={colors.coral} /> : error ? <><Notice error text={error} /><Choice label="Reintentar" onPress={() => { setLoading(true); clearError(); setAttempt(value => value + 1); }} /></> : <>
      {users.map(user => {
        const off = disabled || user.status !== 'active', active = selected === user.id;
        return <Pressable key={user.id} accessibilityRole="radio" accessibilityState={{ checked: active, disabled: off }} disabled={off} onPress={() => onSelect(user)}
          style={[styles.option, active && styles.optionActive, off && !active && { opacity: 0.45 }]}>
          <Avatar name={user.profile.displayName || user.email} url={user.profile.avatarUrl} size={36} />
          <View style={{ flex: 1 }}>
            <Text numberOfLines={1} style={[styles.name, active && styles.light]}>{user.profile.displayName || 'Sin nombre'}{user.status !== 'active' ? ' (inactivo)' : ''}</Text>
            <Text numberOfLines={1} style={[styles.email, active && styles.light]}>{user.email} · #{user.id}</Text>
          </View>
          {active && <Text style={styles.check}>✓</Text>}
        </Pressable>;
      })}
      {!users.length && <Notice text="No hay usuarios en esta página. Crea una cuenta desde la sección Usuarios si aún no existe." />}
      <View style={[s.row, { justifyContent: 'space-between' }]}><Choice label="‹ Anterior" disabled={disabled || page === 0} onPress={() => move(page - 1)} /><Text style={s.meta}>Página {page + 1}</Text><Choice label="Siguiente ›" disabled={disabled || users.length < 10} onPress={() => move(page + 1)} /></View>
    </>}
  </View>;
}

const styles = StyleSheet.create({
  box: { gap: 8, marginTop: 4 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderRadius: 16, backgroundColor: '#FFF8F5', borderWidth: 1.5, borderColor: '#F6DDD4' },
  optionActive: { backgroundColor: colors.coral, borderColor: colors.coral },
  name: { color: colors.text, fontWeight: '800' }, email: { color: colors.muted, fontSize: 12 }, light: { color: '#FFFFFF' },
  check: { color: '#FFFFFF', fontSize: 18, fontWeight: '900' },
});
