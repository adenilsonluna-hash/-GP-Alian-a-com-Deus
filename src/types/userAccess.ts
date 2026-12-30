import type { AccessTabKey, DefaultMemberAccessMode } from './calendar';

export type VerificationChannel = 'member_phone';

export interface VerifiedUserProfile {
  id: string;
  fullName: string;
  coupleNames?: string | null;
  memberCoupleId?: string | null;
  memberKey?: string | null;
  accessMode?: DefaultMemberAccessMode;
  allowedTabs?: AccessTabKey[];
  phoneMasked: string | null;
  emailMasked: string | null;
  preferredChannel: VerificationChannel;
  verifiedAt: string;
  createdAt: string;
}

export interface MemberPhoneLoginResponse {
  ok: boolean;
  token?: string;
  expiresAt?: string;
  user?: VerifiedUserProfile;
  error?: string;
}

export interface UserSessionMeResponse {
  authenticated: boolean;
  token?: string;
  user?: VerifiedUserProfile;
}
