import assert from 'node:assert/strict';
import { afterEach, beforeEach, mock, test } from 'node:test';
import { activityImageSource, cancelActivity, getActivity, getActivityParticipants, getMapActivities, getMyPlans, getPendingReviews, joinActivity, leaveActivity, publishActivity, reviewOrganizer, updateActivity } from '../src/services/activities.ts';
import { getOrganizerReviews } from '../src/services/profiles.ts';
import { formatPrice } from '../src/utils/format.ts';
const original = process.env.EXPO_PUBLIC_API_URL;
beforeEach(() => { process.env.EXPO_PUBLIC_API_URL = 'https://api.example.com'; });
afterEach(() => { mock.restoreAll(); if (original === undefined) delete process.env.EXPO_PUBLIC_API_URL; else process.env.EXPO_PUBLIC_API_URL = original; });
const activity = { phase: 'upcoming', id: '1', title: 'Vóley', description: '', locationName: 'Parque', latitude: -12.04, longitude: -77.03,
  startsAt: '2027-01-01T12:00:00Z', endsAt: '2027-01-01T14:00:00Z', timeZone: 'America/Lima', price: 0, distanceMeters: 12, thumbUrl: '/activity-images/0f8fad5b-d9cb-469f-a165-70867728950e.jpg' };
const image = { id: '4', url: '/activity-images/1f8fad5b-d9cb-469f-a165-70867728950e.jpg', thumbUrl: '/activity-images/2f8fad5b-d9cb-469f-a165-70867728950e.jpg', width: 1600, height: 900 };
const detail = { ...activity, albumVisibility: 'private', album: { enabled: false, canView: false, canUpload: false }, organizerId: '2', images: [image], chat: { available: true, readOnly: false, unreadCount: 3 }, review: { canReview: false, mine: null }, capacity: 10, status: 'published',
  completedAt: null, createdAt: '2026-12-01T12:00:00Z', updatedAt: '2026-12-01T12:00:00Z',
  organizer: { id: '2', displayName: 'Andrea' }, participants: [{ id: '3', displayName: 'Lucía', joinedAt: '2026-12-15T12:00:00Z' }],
  participantCount: 1, availableSpots: 9, viewer: { isOrganizer: false, isJoined: true } };
const bounds = { south: -12.1, west: -77.1, north: -12, east: -77 };
test('Activas consultan el área visible sin radio; Finalizadas usan el radio elegido', async () => {
  let path = '', headers: unknown;
  mock.method(globalThis, 'fetch', async (url: unknown, init?: RequestInit) => { path = String(url); headers = init?.headers; return Response.json({ activities: [activity], hasMore: false }); });
  assert.deepEqual(await getMapActivities('token', { phase: 'active', bounds }), { activities: [activity], hasMore: false });
  assert.equal(path, 'https://api.example.com/activities/map?phase=active&south=-12.1&west=-77.1&north=-12&east=-77');
  assert.deepEqual(headers, { Authorization: 'Bearer token' });
  await getMapActivities('token', { phase: 'finished', latitude: -12.04, longitude: -77.03, radiusMeters: 2000 });
  assert.equal(path, 'https://api.example.com/activities/map?phase=finished&lat=-12.04&lng=-77.03&radiusMeters=2000');
  await assert.rejects(getMapActivities('token', { phase: 'active', bounds: { ...bounds, south: -11 } }), { code: 'INVALID_INPUT' });
  await assert.rejects(getMapActivities('token', { phase: 'finished', latitude: 91, longitude: 0, radiusMeters: 500 }), { code: 'INVALID_INPUT' });
  await assert.rejects(getMapActivities('token', { phase: 'finished', latitude: 0, longitude: 0, radiusMeters: -1 }), { code: 'INVALID_INPUT' });
  assert.equal(activityImageSource(activity.thumbUrl).uri, `https://api.example.com${activity.thumbUrl}`);
  assert.equal(formatPrice(0), 'Gratis'); assert.equal(formatPrice(12.5), 'S/ 12.50');
});
test('respuestas vacías, errores de sesión y marcadores inválidos', async () => {
  mock.method(globalThis, 'fetch', async () => Response.json({ activities: [], hasMore: false }));
  assert.deepEqual(await getMapActivities('token', { phase: 'active', bounds }), { activities: [], hasMore: false });
  mock.method(globalThis, 'fetch', async () => Response.json({ activities: [{ ...activity, thumbUrl: null }], hasMore: false }));
  assert.equal((await getMapActivities('token', { phase: 'active', bounds })).activities[0].thumbUrl, null);
  for (const changed of [{ latitude: '12' }, { longitude: 181 }, { endsAt: 'bad' }, { price: -1 }, { distanceMeters: null }, { thumbUrl: 'https://evil.example/x.jpg' }, { thumbUrl: '/photos/1/content' }]) {
    mock.method(globalThis, 'fetch', async () => Response.json({ activities: [{ ...activity, ...changed }], hasMore: false }));
    await assert.rejects(getMapActivities('token', { phase: 'active', bounds }), { code: 'SERVER' });
  }
  mock.method(globalThis, 'fetch', async () => new Response(null, { status: 401 }));
  await assert.rejects(getMapActivities('token', { phase: 'active', bounds }), { code: 'UNAUTHORIZED' });
});
test('usuario publica una actividad sin enviar organizador ni estado', async () => {
  let body: Record<string, unknown> = {}, method = '', authorization = '';
  mock.method(globalThis, 'fetch', async (_url: unknown, init?: RequestInit) => {
    body = JSON.parse(String(init?.body)); method = String(init?.method);
    authorization = (init?.headers as Record<string, string>).Authorization;
    return Response.json({ event: { id: '9' } }, { status: 201 });
  });
  const input = { albumVisibility: 'private' as const, title: 'Vóley', description: '', locationName: 'Parque',
    latitude: -18.0066, longitude: -70.2463, startsAt: '2027-01-01T12:00:00Z', endsAt: '2027-01-01T14:00:00Z',
    timeZone: 'America/Lima', price: 0, capacity: null };
  assert.equal(await publishActivity('token', input), '9');
  assert.equal(method, 'POST'); assert.equal(authorization, 'Bearer token');
  assert.deepEqual(body, input);
  assert.equal('organizerId' in body, false); assert.equal('status' in body, false);
  mock.method(globalThis, 'fetch', async () => Response.json({ event: {} }, { status: 201 }));
  await assert.rejects(publishActivity('token', input), { code: 'SERVER' });
});
test('detalle y participación usan rutas del usuario y validan sus respuestas', async () => {
  const calls: { url: string; method: string }[] = [];
  mock.method(globalThis, 'fetch', async (url: unknown, init?: RequestInit) => {
    calls.push({ url: String(url), method: String(init?.method ?? 'GET') });
    if (String(url).endsWith('/participants')) return Response.json({ participants: detail.participants, participantCount: 1 });
    return Response.json({ activity: detail });
  });
  assert.deepEqual(await getActivity('token', '1'), detail);
  assert.deepEqual(await getActivityParticipants('token', '1'), detail.participants);
  assert.deepEqual(await joinActivity('token', '1'), detail);
  assert.deepEqual(await leaveActivity('token', '1'), detail);
  assert.deepEqual(await cancelActivity('token', '1'), detail);
  const input = { albumVisibility: 'private' as const, title: 'Vóley', description: '', locationName: 'Parque',
    latitude: -12.04, longitude: -77.03, startsAt: detail.startsAt, endsAt: detail.endsAt, timeZone: 'America/Lima', price: 0, capacity: 10 };
  assert.deepEqual(await updateActivity('token', '1', input), detail);
  assert.deepEqual(calls.map(call => [call.url.replace('https://api.example.com', ''), call.method]), [
    ['/activities/1', 'GET'], ['/activities/1/participants', 'GET'], ['/activities/1/join', 'POST'],
    ['/activities/1/join', 'DELETE'], ['/activities/1/cancel', 'POST'], ['/activities/1', 'PATCH'],
  ]);
  for (const changed of [{ participantCount: 2 }, { chat: { available: true, readOnly: false, unreadCount: -1 } }, { images: [{ ...image, url: 'http://x' }] },
    { review: { canReview: true, mine: { rating: 6, comment: null } } }, { categoryName: undefined, images: undefined }]) {
    mock.method(globalThis, 'fetch', async () => Response.json({ activity: { ...detail, ...changed } }));
    await assert.rejects(getActivity('token', '1'), { code: 'SERVER' }, JSON.stringify(changed));
  }
});
test('mis planes separa actividades organizadas y participadas', async () => {
  const organized = { id: '8', title: 'Café', locationName: 'Centro', thumbUrl: null, startsAt: '2027-02-01T12:00:00Z',
    endsAt: '2027-02-01T14:00:00Z', status: 'published', capacity: 6, participantCount: 2, relation: 'organizer',
    chatAvailable: true, chatReadOnly: false, unreadCount: 3, review: { canReview: false, mine: null } };
  const participating = { ...organized, id: '9', title: 'Arte', status: 'completed', relation: 'participant', chatReadOnly: true,
    review: { canReview: true, mine: { rating: 4, comment: null } } };
  let url = '';
  mock.method(globalThis, 'fetch', async (value: unknown) => { url = String(value); return Response.json({ organized: [organized], participating: [participating] }); });
  assert.deepEqual(await getMyPlans('token'), { organized: [organized], participating: [participating] });
  assert.equal(url, 'https://api.example.com/activities/mine');
  mock.method(globalThis, 'fetch', async () => Response.json({ organized: [{ ...organized, relation: 'participant' }], participating: [] }));
  await assert.rejects(getMyPlans('token'), { code: 'SERVER' });
  for (const review of [null, { canReview: true, mine: { rating: 7, comment: null } }]) {
    mock.method(globalThis, 'fetch', async () => Response.json({ organized: [{ ...organized, review }], participating: [] }));
    await assert.rejects(getMyPlans('token'), { code: 'SERVER' });
  }
  // Backend anterior sin `review`: Planes sigue funcionando, sin opción de valorar.
  const { review: _omitted, ...legacy } = organized;
  mock.method(globalThis, 'fetch', async () => Response.json({ organized: [legacy], participating: [] }));
  assert.deepEqual((await getMyPlans('token')).organized[0].review, { canReview: false, mine: null });
});

test('valoraciones pendientes usan la sesión y validan la respuesta', async () => {
  const item = { activityId: '9', title: 'Arte', thumbUrl: null, endsAt: '2027-02-01T14:00:00Z', organizer: { id: '2', displayName: 'Edu' } };
  let url = '';
  mock.method(globalThis, 'fetch', async (value: unknown) => { url = String(value); return Response.json({ pending: [item] }); });
  assert.deepEqual(await getPendingReviews('token'), [item]);
  assert.equal(url, 'https://api.example.com/reviews/pending');
  mock.method(globalThis, 'fetch', async () => Response.json({ pending: [{ ...item, organizer: null }] }));
  await assert.rejects(getPendingReviews('token'), { code: 'SERVER' });
});

test('reseñas: el asistente envía 0 a 5 estrellas y el perfil recibe promedio y cantidad', async () => {
  const review = { activityId: '1', activityTitle: 'Vóley', rating: 0, comment: null, createdAt: '2027-01-02T12:00:00Z', reviewer: { id: '3', displayName: 'Lucía' } };
  let body: unknown, method = '', url = '';
  mock.method(globalThis, 'fetch', async (value: unknown, init?: RequestInit) => {
    url = String(value); method = String(init?.method ?? 'GET'); body = init?.body ? JSON.parse(String(init.body)) : undefined;
    return String(value).includes('/profiles/') ? Response.json({ summary: { average: 2.5, count: 2 }, reviews: [review], hasMore: false }) : Response.json({ review });
  });
  assert.deepEqual(await reviewOrganizer('token', '1', 0, '   '), review);
  assert.equal(method, 'PUT'); assert.equal(url, 'https://api.example.com/activities/1/review');
  assert.deepEqual(body, { rating: 0, comment: null });
  await assert.rejects(reviewOrganizer('token', '1', 6, ''), { code: 'INVALID_INPUT' });
  await assert.rejects(reviewOrganizer('token', '1', 2.5, ''), { code: 'INVALID_INPUT' });
  const page = await getOrganizerReviews('token', '2', 20);
  assert.equal(url, 'https://api.example.com/profiles/2/reviews?offset=20');
  assert.deepEqual(page.summary, { average: 2.5, count: 2 });
  mock.method(globalThis, 'fetch', async () => Response.json({ summary: { average: 7, count: 1 }, reviews: [], hasMore: false }));
  await assert.rejects(getOrganizerReviews('token', '2'), { code: 'SERVER' });
});
