export interface MapActivity {
  phase: 'upcoming' | 'ongoing' | 'finished';
  id: string; title: string; description: string; locationName: string;
  latitude: number; longitude: number; startsAt: string; endsAt: string; timeZone: string;
  /** Siempre en soles (PEN); 0 = Gratis. */
  price: number; distanceMeters: number;
  /** Ruta de la miniatura pública de la imagen principal, o null para la imagen de respaldo. */
  thumbUrl: string | null;
}
export interface MapActivities { activities: MapActivity[]; hasMore: boolean }
export interface MapBounds { south: number; west: number; north: number; east: number }
/** Activas: área visible del mapa. Finalizadas: centro y radio elegidos. */
export type MapQuery =
  | { phase: 'active'; bounds: MapBounds }
  | { phase: 'finished'; latitude: number; longitude: number; radiusMeters: number };

export interface ActivityParticipant {
  id: string;
  displayName: string;
  avatarUrl?: string | null;
  joinedAt: string;
}

export type UserPlanStatus = 'published' | 'cancelled' | 'completed';
export type UserPlanRelation = 'organizer' | 'participant';

export interface UserPlan {
  id: string;
  title: string;
  locationName: string;
  thumbUrl: string | null;
  startsAt: string;
  endsAt: string;
  status: UserPlanStatus;
  capacity: number | null;
  participantCount: number;
  relation: UserPlanRelation;
  chatAvailable: boolean;
  chatReadOnly: boolean;
  unreadCount: number;
  review: PlanReview;
}

export interface MyReview { rating: number; comment: string | null }
/** canReview: asistencia validada a una actividad finalizada de otro organizador. */
export interface PlanReview { canReview: boolean; mine: MyReview | null }

export interface UserPlans {
  organized: UserPlan[];
  participating: UserPlan[];
}

export interface ActivityImage { id: string; url: string; thumbUrl: string; width: number; height: number }

export interface OrganizerReview {
  activityId: string; activityTitle: string; rating: number; comment: string | null; createdAt: string;
  reviewer: { id: string; displayName: string; avatarUrl?: string | null };
}
/** Actividad a la que asististe y cuyo organizador aún no valoraste. */
export interface PendingReview {
  activityId: string; title: string; thumbUrl: string | null; endsAt: string;
  organizer: { id: string; displayName: string };
}
export interface ReviewPage { summary: { average: number | null; count: number }; reviews: OrganizerReview[]; hasMore: boolean }
