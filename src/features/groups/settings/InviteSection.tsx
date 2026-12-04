import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link2, RefreshCw } from 'lucide-react';
import toast from 'react-hot-toast';
import styled from 'styled-components';

import { Button, Card, ConfirmDialog, Muted, Section } from 'components';
import { inviteUrl, shareLink } from 'lib/share';
import { useGetInviteTokenQuery, useResetInviteMutation } from '../api';
import type { Group } from '../types';

const Body = styled(Card)`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.space(3)};
`;

/** Share the group's invite link, or reset it so links shared before stop working. */
export const InviteSection = ({ group }: { group: Group }) => {
  const { t } = useTranslation('groups');
  const [isConfirmingReset, setIsConfirmingReset] = useState(false);
  const { data: token } = useGetInviteTokenQuery(group.id);
  const [resetInvite, { isLoading: isResetting }] = useResetInviteMutation();

  const share = async () => {
    if (!token) return;
    const result = await shareLink(inviteUrl(token), t('inviteTitle', { name: group.name }));
    if (result === 'copied') toast.success(t('inviteCopied'));
  };

  const reset = async () => {
    const result = await resetInvite(group.id);
    setIsConfirmingReset(false);
    if ('data' in result) toast.success(t('inviteReset'));
  };

  return (
    <Section title={t('inviteSection')}>
      <Body $padded>
        <Muted>{t('inviteHint')}</Muted>
        <Button fullWidth icon={<Link2 size={18} />} disabled={!token} onClick={() => void share()}>
          {t('shareInvite')}
        </Button>
        <Button variant="ghost" fullWidth icon={<RefreshCw size={18} />} onClick={() => setIsConfirmingReset(true)}>
          {t('resetInvite')}
        </Button>
      </Body>
      <ConfirmDialog
        open={isConfirmingReset}
        title={t('resetInviteTitle')}
        message={t('resetInviteMessage')}
        confirmLabel={t('resetInvite')}
        loading={isResetting}
        onConfirm={() => void reset()}
        onClose={() => setIsConfirmingReset(false)}
      />
    </Section>
  );
};
