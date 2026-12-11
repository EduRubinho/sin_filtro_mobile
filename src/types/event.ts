import type { ActivityImage, ActivityParticipant } from './activity';

export type EventStatus = 'draft' | 'published' | 'cancelled' | 'completed';

export interface EventInput {
  albumVisibility: 'public' | 'private';
  organizerId: string;
  title: string;
  description: string;
  /** Nombre breve del lugar; la ubicación exacta son las coordenadas. */
  locationName: string;
  latitude: number;
  longitude: number;
  startsAt: string;
  endsAt: string;
  timeZone: string;
  /** Siempre en soles (PEN); 0 = Gratis. */
  price: number;
  capacity: number | null;
  status: EventStatus;
}

export interface EventRecord extends EventInput {
  id: string;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ActivityDetail extends EventRecord {
  album: { enabled: boolean; canView: boolean; canUpload: boolean };
  images: ActivityImage[];
  chat: { available: boolean; readOnly: boolean; unreadCount: number };
  review: { canReview: boolean; mine: { rating: number; comment: string | null } | null };
  organizer: { id: string; displayName: string; avatarUrl?: string | null };
  participants: ActivityParticipant[];
  participantCount: number;
  availableSpots: number | null;
  viewer: { isOrganizer: boolean; isJoined: boolean };
}

export type PublishActivityInput = Omit<EventInput, 'organizerId' | 'status'>;
