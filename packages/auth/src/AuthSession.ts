export interface AuthSession {
  idToken: string;
  accessToken: string;
  sub: string;
  email: string | null;
  expiresAt: number;
}
