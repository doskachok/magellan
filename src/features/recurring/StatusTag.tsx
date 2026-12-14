import { useTranslation } from 'react-i18next';
import styled from 'styled-components';

import { RecurringStatus } from './types';

const Tag = styled.span<{ $ended: boolean }>`
  flex-shrink: 0;
  padding: ${({ theme }) => theme.space(0.5, 2)};
  border-radius: ${({ theme }) => theme.radius.pill};
  background: ${({ theme, $ended }) => ($ended ? theme.colors.surfaceMuted : theme.colors.warningSoft)};
  color: ${({ theme, $ended }) => ($ended ? theme.colors.textMuted : theme.colors.warning)};
  font-size: ${({ theme }) => theme.font.size.xs};
  font-weight: ${({ theme }) => theme.font.weight.semibold};
`;

/** "Paused" or "Ended"; an active payment shows its next charge instead, so it gets no tag. */
export const StatusTag = ({ status }: { status: RecurringStatus }) => {
  const { t } = useTranslation('expenses');
  if (status === RecurringStatus.Active) return null;
  return <Tag $ended={status === RecurringStatus.Stopped}>{t(status === RecurringStatus.Paused ? 'statusPaused' : 'statusEnded')}</Tag>;
};
