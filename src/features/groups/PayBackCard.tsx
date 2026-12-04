import { useTranslation } from 'react-i18next';
import { Copy, ExternalLink } from 'lucide-react';
import toast from 'react-hot-toast';
import styled from 'styled-components';

import { Button, Card, Muted } from 'components';
import { useGetPaymentDetailsQuery } from 'features/users/api';

const Body = styled(Card)`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.space(3)};
`;

const Title = styled.h3`
  font-size: ${({ theme }) => theme.font.size.md};
  font-weight: ${({ theme }) => theme.font.weight.semibold};
`;

const Note = styled.p`
  white-space: pre-wrap;
  overflow-wrap: anywhere;
`;

/** The lender's own payment link and details, so the debtor can pay before recording it. */
export const PayBackCard = ({ lenderId, lenderName }: { lenderId: string; lenderName: string }) => {
  const { t } = useTranslation('groups');
  const { data: details } = useGetPaymentDetailsQuery(lenderId);
  if (!details) return null;

  const copy = async (text: string) => {
    await navigator.clipboard.writeText(text).catch(() => undefined);
    toast.success(t('paymentCopied'));
  };

  return (
    <Body $padded>
      <Title>{t('payBackTitle', { name: lenderName })}</Title>
      {!details.paymentLink && !details.paymentNote && <Muted>{t('payBackNone', { name: lenderName })}</Muted>}
      {details.paymentNote && (
        <>
          <Note>{details.paymentNote}</Note>
          <Button variant="secondary" fullWidth icon={<Copy size={18} />} onClick={() => void copy(details.paymentNote!)}>
            {t('copyPaymentNote')}
          </Button>
        </>
      )}
      {details.paymentLink && (
        <Button
          variant="secondary"
          fullWidth
          icon={<ExternalLink size={18} />}
          onClick={() => window.open(details.paymentLink!, '_blank', 'noopener,noreferrer')}
        >
          {t('openPaymentLink')}
        </Button>
      )}
      <Muted>{t('payBackHint')}</Muted>
    </Body>
  );
};
