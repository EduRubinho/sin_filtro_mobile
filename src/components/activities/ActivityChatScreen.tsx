import { UserIdentity } from '../users/UserIdentity';
import { useState } from 'react';
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useActivityChat } from '../../hooks/useActivityChat';
import { useAuth } from '../../hooks/useAuth';
import type { ChatMessage } from '../../types/chat';
import { AppHeader } from '../ui/AppHeader';
import { ChatIcon } from '../ui/Icons';
import { colors, shadow } from '../ui/theme';

export function ActivityChatScreen({ activityId }: { activityId: string }) {
  const { session } = useAuth();
  const { chat, messages, loading, loadingMore, sending, connected, error, load, loadMore, send } = useActivityChat(activityId);
  const [text, setText] = useState('');

  async function submit() {
    const body = text.trim();
    if (!body || body.length > 1000) return;
    if (await send(body)) setText('');
  }

  return <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
    <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : 'height'} keyboardVerticalOffset={0}>
      <AppHeader icon={<View style={styles.headIcon}><ChatIcon color={colors.coral} background={colors.softCoral} /><View style={[styles.dot, connected && styles.dotOnline]} /></View>}
        title={chat?.activityTitle || 'Chat de la actividad'} subtitle={connected ? 'En tiempo real' : 'Conectando…'} back={{}} showProfile={false} />
      {chat?.readOnly && <View style={styles.readOnly}><Text style={styles.readOnlyText}>Este encuentro terminó. El chat está disponible solo para lectura temporalmente.</Text></View>}
      {error && <View style={styles.errorBox}><Text accessibilityRole="alert" style={styles.error}>{error}</Text></View>}
      {hasNoMessages(loading, messages)
        ? <View style={styles.empty}>
          <View style={styles.emptyIcon}><ChatIcon color={colors.coral} background={colors.softCoral} /></View>
          <Text style={styles.emptyTitle}>Empieza la coordinación</Text>
          <Text style={styles.emptyText}>Aquí pueden acordar el punto de encuentro y qué necesita llevar cada persona.</Text>
        </View>
        : <FlatList inverted style={styles.listBg} data={messages} keyExtractor={message => message.id} contentContainerStyle={styles.list}
          keyboardShouldPersistTaps="handled" onEndReached={() => { void loadMore(); }} onEndReachedThreshold={0.3}
          ListFooterComponent={loadingMore ? <ActivityIndicator color={colors.coral} /> : undefined}
          renderItem={({ item }) => <MessageBubble message={item} own={item.sender.id === session?.user.id} />}
        />}
      {loading && !messages.length ? <View style={styles.loading}><ActivityIndicator color={colors.coral} /><Text style={styles.emptyText}>Cargando mensajes…</Text></View> : null}
      {!chat && !loading && <Pressable accessibilityRole="button" onPress={() => { void load(); }} style={styles.retry}><Text style={styles.retryText}>Reintentar</Text></Pressable>}
      {chat && !chat.readOnly && <View style={styles.composer}>
        <TextInput value={text} onChangeText={setText} editable={!sending} multiline maxLength={1000} placeholder="Escribe un mensaje" placeholderTextColor="#7A817D" style={styles.input} />
        <Pressable accessibilityRole="button" accessibilityLabel="Enviar mensaje" disabled={sending || !text.trim()} onPress={() => { void submit(); }} style={[styles.send, (sending || !text.trim()) && styles.disabled]}><Text style={styles.sendText}>➤</Text></Pressable>
      </View>}
    </KeyboardAvoidingView>
  </SafeAreaView>;
}

function MessageBubble({ message, own }: { message: ChatMessage; own: boolean }) {
  return <View style={[styles.messageRow, own && styles.ownRow]}>
    {!own && <UserIdentity userId={message.sender.id} name={message.sender.displayName} avatarUrl={message.sender.avatarUrl} size={32} showName={false} />}
    <View style={[styles.bubble, own && styles.ownBubble]}>
      {!own && <View style={styles.senderRow}><Text numberOfLines={1} style={styles.sender}>{message.sender.displayName}</Text>{message.sender.isOrganizer && <Text style={styles.organizer}>ORGANIZA</Text>}</View>}
      <Text style={[styles.body, own && styles.ownBody]}>{message.body}</Text>
      <Text style={[styles.time, own && styles.ownTime]}>{new Date(message.createdAt).toLocaleTimeString('es-PE', { hour: 'numeric', minute: '2-digit' })}</Text>
    </View>
  </View>;
}

function hasNoMessages(loading: boolean, messages: ChatMessage[]) { return !loading && messages.length === 0; }

const styles = StyleSheet.create({
  fill: { flex: 1 }, screen: { flex: 1, backgroundColor: colors.surface },
  headIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.softCoral, alignItems: 'center', justifyContent: 'center' },
  dot: { position: 'absolute', right: -1, bottom: -1, width: 11, height: 11, borderRadius: 6, borderWidth: 2, borderColor: '#FFF8F5', backgroundColor: '#B7BDB9' }, dotOnline: { backgroundColor: '#38A169' },
  readOnly: { marginHorizontal: 14, marginTop: 10, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 16, backgroundColor: colors.softCoral }, readOnlyText: { color: colors.danger, textAlign: 'center', fontSize: 12, lineHeight: 17, fontWeight: '700' },
  errorBox: { marginHorizontal: 14, marginTop: 10, padding: 10, borderRadius: 14, backgroundColor: '#FFF0ED' }, error: { color: colors.danger, textAlign: 'center', fontSize: 12 },
  listBg: { backgroundColor: '#FFFDFB' }, list: { paddingHorizontal: 14, paddingVertical: 16 },
  loading: { position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: '#FFFDFB' },
  empty: { flex: 1, paddingHorizontal: 32, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFDFB' },
  emptyIcon: { width: 72, height: 72, borderRadius: 36, backgroundColor: colors.softCoral, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  emptyTitle: { color: colors.ink, fontSize: 20, fontWeight: '900' }, emptyText: { color: colors.muted, textAlign: 'center', lineHeight: 20, marginTop: 6 },
  messageRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, marginVertical: 4 }, ownRow: { justifyContent: 'flex-start', flexDirection: 'row-reverse' },
  bubble: { maxWidth: '78%', backgroundColor: colors.surface, borderRadius: 20, borderBottomLeftRadius: 6, paddingHorizontal: 14, paddingVertical: 9, ...shadow, shadowOpacity: 0.08, shadowRadius: 8 },
  ownBubble: { backgroundColor: colors.coral, borderBottomLeftRadius: 20, borderBottomRightRadius: 6, shadowColor: colors.coral, shadowOpacity: 0.25 },
  senderRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 2 },
  sender: { color: colors.coral, fontSize: 12, fontWeight: '900', flexShrink: 1 },
  organizer: { color: colors.ink, fontSize: 8, fontWeight: '900', backgroundColor: colors.softGreen, borderRadius: 6, overflow: 'hidden', paddingHorizontal: 5, paddingVertical: 2 },
  body: { color: colors.text, fontSize: 15, lineHeight: 20 }, ownBody: { color: '#FFFFFF' },
  time: { color: colors.muted, fontSize: 10, textAlign: 'right', marginTop: 3 }, ownTime: { color: '#FFFFFFCC' },
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: 10, paddingHorizontal: 14, paddingTop: 10, paddingBottom: 12, backgroundColor: colors.surface,
    shadowColor: '#17352D', shadowOpacity: 0.08, shadowRadius: 10, shadowOffset: { width: 0, height: -3 }, elevation: 6 },
  input: { flex: 1, maxHeight: 110, minHeight: 48, borderRadius: 24, borderWidth: 1.5, borderColor: '#F6DDD4', backgroundColor: '#FFF8F5', paddingHorizontal: 18, paddingVertical: 12, color: colors.text, fontSize: 15 },
  send: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.coral, alignItems: 'center', justifyContent: 'center', ...shadow, shadowColor: colors.coral, shadowOpacity: 0.35 },
  sendText: { color: '#FFFFFF', fontSize: 19, fontWeight: '900' }, disabled: { opacity: 0.4 },
  retry: { alignSelf: 'center', margin: 18, backgroundColor: colors.coral, borderRadius: 22, paddingHorizontal: 20, paddingVertical: 12 }, retryText: { color: '#FFFFFF', fontWeight: '900' },
});
