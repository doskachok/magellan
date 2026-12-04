import { routes } from './routes';

/** Absolute invite link; `placeholderId` preselects "I'm …" on the join page. */
export const inviteUrl = (token: string, placeholderId?: string) => `${window.location.origin}${routes.join(token, placeholderId)}`;

/** Opens the device's share sheet where there is one, otherwise copies the link. */
export const shareLink = async (url: string, title: string): Promise<'shared' | 'copied' | 'cancelled'> => {
  if (navigator.share) {
    try {
      await navigator.share({ url, title });
      return 'shared';
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled';
      // Sharing can be refused (e.g. no user gesture); copying still works.
    }
  }
  await navigator.clipboard.writeText(url);
  return 'copied';
};
