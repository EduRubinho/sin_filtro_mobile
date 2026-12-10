import { request, ApiError, getBaseUrl } from './api.ts';
import type { ActivityImage, ActivityParticipant, MapActivity, MapActivities, MapQuery, OrganizerReview, PendingReview, UserPlan, UserPlans } from '../types/activity.ts';
import type { ActivityDetail, EventStatus, PublishActivityInput } from '../types/event.ts';


const isId = (value: unknown): value is string => typeof value === 'string' && /^[1-9][0-9]*$/.test(value);
const IMAGE_PATH = /^\/activity-images\/[a-f0-9-]{36}\.jpg$/;
const isImagePath = (value: unknown): value is string => typeof value === 'string' && IMAGE_PATH.test(value);

/** URL absoluta de una imagen pública de presentación; la clave es inmutable y se puede cachear. */
export function activityImageSource(path: string) {
  return { uri: `${getBaseUrl()}${path}`, cache: 'force-cache' as const };
}

function isActivityImage(value: unknown): value is ActivityImage {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  return isId(v.id) && isImagePath(v.url) && isImagePath(v.thumbUrl) &&
    [v.width, v.height].every(n => typeof n === 'number' && Number.isInteger(n) && n > 0);
}

function isActivity(value: unknown): value is MapActivity {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  return ['upcoming', 'ongoing', 'finished'].includes(v.phase as string) && typeof v.id === 'string' && /^[1-9][0-9]*$/.test(v.id) &&
    ['title', 'description', 'locationName', 'timeZone'].every(key => typeof v[key] === 'string') &&
    (v.thumbUrl === null || isImagePath(v.thumbUrl)) &&
    typeof v.latitude === 'number' && Number.isFinite(v.latitude) && Math.abs(v.latitude) <= 90 &&
    typeof v.longitude === 'number' && Number.isFinite(v.longitude) && Math.abs(v.longitude) <= 180 &&
    typeof v.price === 'number' && Number.isFinite(v.price) && v.price >= 0 &&
    typeof v.distanceMeters === 'number' && Number.isFinite(v.distanceMeters) && v.distanceMeters >= 0 &&
    typeof v.startsAt === 'string' && Number.isFinite(Date.parse(v.startsAt)) &&
    typeof v.endsAt === 'string' && Number.isFinite(Date.parse(v.endsAt)) && Date.parse(v.endsAt) > Date.parse(v.startsAt);
}

function isUserPlan(value: unknown): value is UserPlan {
  if (!value || typeof value !== 'object') return false;
  const plan = value as Record<string, unknown>;
  return typeof plan.id === 'string' && /^[1-9][0-9]*$/.test(plan.id) &&
    ['title', 'locationName'].every(key => typeof plan[key] === 'string') && (plan.thumbUrl === null || isImagePath(plan.thumbUrl)) &&
    typeof plan.startsAt === 'string' && Number.isFinite(Date.parse(plan.startsAt)) &&
    typeof plan.endsAt === 'string' && Number.isFinite(Date.parse(plan.endsAt)) && Date.parse(plan.endsAt) > Date.parse(plan.startsAt) &&
    typeof plan.status === 'string' && ['published', 'cancelled', 'completed'].includes(plan.status) &&
    (plan.capacity === null || typeof plan.capacity === 'number' && Number.isInteger(plan.capacity) && plan.capacity > 0) &&
    typeof plan.participantCount === 'number' && Number.isInteger(plan.participantCount) && plan.participantCount >= 0 &&
    typeof plan.relation === 'string' && ['organizer', 'participant'].includes(plan.relation) &&
    typeof plan.chatAvailable === 'boolean' && typeof plan.chatReadOnly === 'boolean' &&
    typeof plan.unreadCount === 'number' && Number.isInteger(plan.unreadCount) && plan.unreadCount >= 0 &&
    (plan.review === undefined || isPlanReview(plan.review));
}

function isMyReview(value: unknown): boolean {
  if (!value || typeof value !== 'object') return false;
  const mine = value as Record<string, unknown>;
  return isRating(mine.rating) && (mine.comment === null || typeof mine.comment === 'string');
}

function isPlanReview(value: unknown): boolean {
  if (!value || typeof value !== 'object') return false;
  const review = value as Record<string, unknown>;
  return typeof review.canReview === 'boolean' && (review.mine === null || isMyReview(review.mine));
}

function isParticipant(value: unknown): value is ActivityParticipant {
  if (!value || typeof value !== 'object') return false;
  const participant = value as Record<string, unknown>;
  return typeof participant.id === 'string' && /^[1-9][0-9]*$/.test(participant.id) &&
    typeof participant.displayName === 'string' && participant.displayName.length > 0 && participant.displayName.length <= 254 &&
    typeof participant.joinedAt === 'string' && Number.isFinite(Date.parse(participant.joinedAt));
}

function isActivityDetail(value: unknown): value is ActivityDetail {
  if (!value || typeof value !== 'object') return false;
  const activity = value as Record<string, unknown>;
  const organizer = activity.organizer as Record<string, unknown> | undefined;
  const viewer = activity.viewer as Record<string, unknown> | undefined;
  const statuses: EventStatus[] = ['draft', 'published', 'cancelled', 'completed'];
  const album = activity.album as Record<string, unknown> | undefined;
  const chat = activity.chat as Record<string, unknown> | undefined;
  const review = activity.review as Record<string, unknown> | undefined;
  const mine = review?.mine as Record<string, unknown> | null | undefined;
  return !!album && Array.isArray(activity.images) && activity.images.every(isActivityImage) &&
    !!chat && typeof chat.available === 'boolean' && typeof chat.readOnly === 'boolean' &&
    typeof chat.unreadCount === 'number' && Number.isInteger(chat.unreadCount) && chat.unreadCount >= 0 &&
    !!review && typeof review.canReview === 'boolean' &&
    (mine === null || (!!mine && isRating(mine.rating) && (mine.comment === null || typeof mine.comment === 'string'))) &&
    !!album && ['enabled', 'canView', 'canUpload'].every(key => typeof album[key] === 'boolean') &&
    ['private', 'public'].includes(activity.albumVisibility as string) && typeof activity.id === 'string' && /^[1-9][0-9]*$/.test(activity.id) &&
    typeof activity.organizerId === 'string' &&
    ['title', 'description', 'locationName', 'timeZone'].every(key => typeof activity[key] === 'string') &&
    typeof activity.latitude === 'number' && Number.isFinite(activity.latitude) && Math.abs(activity.latitude) <= 90 &&
    typeof activity.longitude === 'number' && Number.isFinite(activity.longitude) && Math.abs(activity.longitude) <= 180 &&
    typeof activity.price === 'number' && Number.isFinite(activity.price) && activity.price >= 0 &&
    (activity.capacity === null || typeof activity.capacity === 'number' && Number.isInteger(activity.capacity) && activity.capacity > 0) &&
    typeof activity.status === 'string' && statuses.includes(activity.status as EventStatus) &&
    typeof activity.startsAt === 'string' && Number.isFinite(Date.parse(activity.startsAt)) &&
    typeof activity.endsAt === 'string' && Number.isFinite(Date.parse(activity.endsAt)) &&
    (activity.completedAt === null || typeof activity.completedAt === 'string' && Number.isFinite(Date.parse(activity.completedAt))) &&
    typeof activity.createdAt === 'string' && Number.isFinite(Date.parse(activity.createdAt)) &&
    typeof activity.updatedAt === 'string' && Number.isFinite(Date.parse(activity.updatedAt)) &&
    !!organizer && typeof organizer.id === 'string' && typeof organizer.displayName === 'string' &&
    Array.isArray(activity.participants) && activity.participants.every(isParticipant) &&
    typeof activity.participantCount === 'number' && Number.isInteger(activity.participantCount) && activity.participantCount === activity.participants.length &&
    (activity.availableSpots === null || typeof activity.availableSpots === 'number' && Number.isInteger(activity.availableSpots) && activity.availableSpots >= 0) &&
    !!viewer && typeof viewer.isOrganizer === 'boolean' && typeof viewer.isJoined === 'boolean';
}

export function isPendingReview(value: unknown): value is PendingReview {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  const organizer = v.organizer as Record<string, unknown> | undefined;
  return isId(v.activityId) && typeof v.title === 'string' && (v.thumbUrl === null || isImagePath(v.thumbUrl)) &&
    typeof v.endsAt === 'string' && Number.isFinite(Date.parse(v.endsAt)) &&
    !!organizer && isId(organizer.id) && typeof organizer.displayName === 'string';
}

function isRating(value: unknown): value is number { return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 5; }

export function isReview(value: unknown): value is OrganizerReview {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  const reviewer = v.reviewer as Record<string, unknown> | undefined;
  return isId(v.activityId) && typeof v.activityTitle === 'string' && isRating(v.rating) &&
    (v.comment === null || typeof v.comment === 'string') && typeof v.createdAt === 'string' && Number.isFinite(Date.parse(v.createdAt)) &&
    !!reviewer && isId(reviewer.id) && typeof reviewer.displayName === 'string';
}

function activityResponse(data: unknown): ActivityDetail {
  if (!data || typeof data !== 'object' || !('activity' in data) || !isActivityDetail(data.activity)) {
    throw new ApiError('SERVER', 'El servidor devolvió un detalle de actividad inválido.');
  }
  return data.activity;
}


const validLatitude = (value: number) => Number.isFinite(value) && Math.abs(value) <= 90;
const validLongitude = (value: number) => Number.isFinite(value) && Math.abs(value) <= 180;

/** Activas: todo el área visible (sin radio). Finalizadas: búsqueda por radio de hasta 10 km. */
export async function getMapActivities(token: string, query: MapQuery): Promise<MapActivities> {
  let params: URLSearchParams;
  if (query.phase === 'active') {
    const { south, west, north, east } = query.bounds;
    if (![south, north].every(validLatitude) || ![west, east].every(validLongitude) || south >= north || west >= east) {
      throw new ApiError('INVALID_INPUT', 'Área del mapa inválida.');
    }
    params = new URLSearchParams({ phase: 'active', south: String(south), west: String(west), north: String(north), east: String(east) });
  } else {
    const { latitude, longitude, radiusMeters } = query;
    if (!validLatitude(latitude) || !validLongitude(longitude) || !Number.isFinite(radiusMeters) || radiusMeters <= 0 || radiusMeters > 10000) {
      throw new ApiError('INVALID_INPUT', 'Ubicación de búsqueda inválida.');
    }
    params = new URLSearchParams({ phase: 'finished', lat: String(latitude), lng: String(longitude), radiusMeters: String(radiusMeters) });
  }
  const data = await request(`/activities/map?${params}`, { token });
  if (!data || typeof data !== 'object') throw new ApiError('SERVER', 'No se pudieron leer las actividades.');
  const result = data as Record<string, unknown>;
  if (!Array.isArray(result.activities) || result.activities.length > 200 || !result.activities.every(isActivity) || typeof result.hasMore !== 'boolean') {
    throw new ApiError('SERVER', 'El servidor devolvió actividades inválidas.');
  }
  return { activities: result.activities, hasMore: result.hasMore };
}

export async function getMyPlans(token: string): Promise<UserPlans> {
  const data = await request('/activities/mine', { token });
  if (!data || typeof data !== 'object') throw new ApiError('SERVER', 'No se pudieron leer tus planes.');
  const plans = data as Record<string, unknown>;
  if (!Array.isArray(plans.organized) || !Array.isArray(plans.participating) ||
    plans.organized.length > 100 || plans.participating.length > 100 ||
    !plans.organized.every(isUserPlan) || !plans.participating.every(isUserPlan) ||
    plans.organized.some(plan => plan.relation !== 'organizer') || plans.participating.some(plan => plan.relation !== 'participant')) {
    throw new ApiError('SERVER', 'El servidor devolvió planes inválidos.');
  }
  // Un backend anterior no envía `review`: se trata como «sin valoración disponible» en lugar de romper Planes.
  const withReview = (plan: UserPlan): UserPlan => plan.review ? plan : { ...plan, review: { canReview: false, mine: null } };
  return { organized: plans.organized.map(withReview), participating: plans.participating.map(withReview) };
}

export async function publishActivity(token: string, input: PublishActivityInput): Promise<string> {
  const data = await request('/activities', { token, method: 'POST', body: input });
  if (!data || typeof data !== 'object' || !('event' in data) || !data.event || typeof data.event !== 'object' ||
    !('id' in data.event) || typeof data.event.id !== 'string' || !/^[1-9][0-9]*$/.test(data.event.id)) {
    throw new ApiError('SERVER', 'El servidor no confirmó la actividad publicada.');
  }
  return data.event.id;
}

export async function getActivity(token: string, id: string): Promise<ActivityDetail> {
  return activityResponse(await request(`/activities/${id}`, { token }));
}

export async function getActivityParticipants(token: string, id: string): Promise<ActivityParticipant[]> {
  const data = await request(`/activities/${id}/participants`, { token });
  if (!data || typeof data !== 'object' || !('participants' in data) || !Array.isArray(data.participants) || !data.participants.every(isParticipant)) {
    throw new ApiError('SERVER', 'El servidor devolvió participantes inválidos.');
  }
  return data.participants;
}

export async function joinActivity(token: string, id: string): Promise<ActivityDetail> {
  return activityResponse(await request(`/activities/${id}/join`, { token, method: 'POST' }));
}

export async function leaveActivity(token: string, id: string): Promise<ActivityDetail> {
  return activityResponse(await request(`/activities/${id}/join`, { token, method: 'DELETE' }));
}

export async function updateActivity(token: string, id: string, input: PublishActivityInput): Promise<ActivityDetail> {
  return activityResponse(await request(`/activities/${id}`, { token, method: 'PATCH', body: input }));
}

export async function cancelActivity(token: string, id: string): Promise<ActivityDetail> {
  return activityResponse(await request(`/activities/${id}/cancel`, { token, method: 'POST' }));
}

function activityPath(id: string) {
  if (!isId(id)) throw new ApiError('INVALID_INPUT', 'Actividad inválida.');
  return `/activities/${id}`;
}

/** Sube una imagen de presentación (JPEG). La clave estable hace seguro reintentar si se perdió la respuesta. */
export function uploadActivityImage(token: string, activityId: string, uri: string, uploadId: string): Promise<ActivityImage> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${getBaseUrl()}${activityPath(activityId)}/images`);
    xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    xhr.setRequestHeader('Content-Type', 'image/jpeg');
    xhr.setRequestHeader('X-Upload-ID', uploadId);
    xhr.timeout = 120_000;
    xhr.onerror = xhr.ontimeout = xhr.onabort = () => reject(new ApiError('NETWORK', 'No se completó la subida de la imagen.'));
    xhr.onload = () => {
      try {
        const data = JSON.parse(xhr.responseText);
        if (xhr.status === 201 && isActivityImage(data.image)) resolve(data.image);
        else reject(new ApiError(xhr.status === 401 ? 'UNAUTHORIZED' : xhr.status === 403 ? 'FORBIDDEN' : xhr.status === 409 ? 'CONFLICT' : 'SERVER', data.error?.message ?? 'No se pudo subir la imagen.'));
      } catch { reject(new ApiError('SERVER', 'Respuesta de imagen inválida.')); }
    };
    xhr.send({ uri, type: 'image/jpeg', name: 'activity.jpg' } as unknown as XMLHttpRequestBodyInit);
  });
}

export async function deleteActivityImage(token: string, activityId: string, imageId: string): Promise<void> {
  if (!isId(imageId)) throw new ApiError('INVALID_INPUT', 'Imagen inválida.');
  await request(`${activityPath(activityId)}/images/${imageId}`, { token, method: 'DELETE' });
}

export async function makePrimaryActivityImage(token: string, activityId: string, imageId: string): Promise<ActivityImage[]> {
  if (!isId(imageId)) throw new ApiError('INVALID_INPUT', 'Imagen inválida.');
  const data = await request(`${activityPath(activityId)}/images/${imageId}/primary`, { token, method: 'POST' });
  if (!data || typeof data !== 'object' || !('images' in data) || !Array.isArray(data.images) || !data.images.every(isActivityImage)) {
    throw new ApiError('SERVER', 'El servidor devolvió imágenes inválidas.');
  }
  return data.images;
}

/** Valoración de 0 a 5 estrellas; el backend comprueba la asistencia validada. */
export async function reviewOrganizer(token: string, activityId: string, rating: number, comment: string): Promise<OrganizerReview> {
  if (!isRating(rating)) throw new ApiError('INVALID_INPUT', 'Elige de 0 a 5 estrellas.');
  const data = await request(`${activityPath(activityId)}/review`, { token, method: 'PUT', body: { rating, comment: comment.trim() || null } });
  if (!data || typeof data !== 'object' || !('review' in data) || !isReview(data.review)) throw new ApiError('SERVER', 'El servidor no confirmó la valoración.');
  return data.review;
}

/** Actividades finalizadas a las que asististe y cuyo organizador aún no valoraste. */
export async function getPendingReviews(token: string): Promise<PendingReview[]> {
  const data = await request('/reviews/pending', { token });
  if (!data || typeof data !== 'object' || !('pending' in data) || !Array.isArray(data.pending) || !data.pending.every(isPendingReview)) {
    throw new ApiError('SERVER', 'El servidor devolvió valoraciones pendientes inválidas.');
  }
  return data.pending;
}
