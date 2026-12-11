export interface User {
  id: string;
  email: string;
  role: 'user' | 'admin';
  profile: Profile;
}

export interface Credentials {
  email: string;
  password: string;
}

export interface Session {
  token: string;
  expiresAt: string;
  user: User;
}

export interface ProfileInput {
  displayName: string;
  bio: string;
}
export interface Profile extends Omit<ProfileInput, 'displayName'> {
  displayName: string | null;
  /** Ruta /avatars/… o null. Opcional mientras el backend antiguo no la envíe. */
  avatarUrl?: string | null;
  completed: boolean;
}
