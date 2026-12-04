export interface User {
  id: string;
  name?: string | null;
  email: string;
  username: string;
  avatarId?: string | null;
  /** A name-only member who hasn't signed up. */
  isPlaceholder?: boolean;
}

export interface UpdateUser {
  id: string;
  name: string;
  avatarId?: string | null;
  paymentLink?: string | null;
  paymentNote?: string | null;
}

/** How to pay someone back; the API only shares it within your groups. */
export interface PaymentDetails {
  paymentLink?: string | null;
  paymentNote?: string | null;
}

export const getDisplayName = (user: Pick<User, 'name' | 'username'>) => user.name?.trim() || user.username;
