import { createElement, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router';
import { skipToken } from '@reduxjs/toolkit/query';
import { Lock, Pause, Pencil, Play, Repeat, Square } from 'lucide-react';
import toast from 'react-hot-toast';
import styled from 'styled-components';

import { Avatar, Button, Card, ConfirmDialog, EmptyState, IconLink, ListRow, MoneyText, Muted, PageSpinner, PlaceholderLabel, Screen, Section, TopBar } from 'components';
import { getFileUrl } from 'lib/config';
import { formatMoney, formatShortDate } from 'lib/format';
import { routes } from 'lib/routes';
import { categoryIcon, categoryKey } from 'features/expenses/categories';
import { usePreviewSplitQuery } from 'features/expenses/api';
import { useGetGroupQuery } from 'features/groups/api';
import { getDisplayName, type User } from 'features/users/types';
import { useCurrentUserId } from 'features/users/api';
import { useChangeRecurringStatusMutation, useGetRecurringPaymentQuery } from './api';
import { StatusTag } from './StatusTag';
import { RecurringStatus, type RecurringAction } from './types';

const Hero = styled(Card)`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: ${({ theme }) => theme.space(1)};
  text-align: center;
`;

const HeroIcon = styled.span`
  display: flex;
  align-items: center;
  justify-content: center;
  width: 56px;
  height: 56px;
  margin-bottom: ${({ theme }) => theme.space(2)};
  border-radius: ${({ theme }) => theme.radius.lg};
  background: ${({ theme }) => theme.colors.brandSoft};
  color: ${({ theme }) => theme.colors.brand};
`;

const HeroAmount = styled(MoneyText)`
  font-size: ${({ theme }) => theme.font.size.xl};
  font-weight: ${({ theme }) => theme.font.weight.semibold};
`;

const Hint = styled(Card)<{ $tone: 'warning' | 'negative' }>`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.space(3)};
  background: ${({ theme, $tone }) => theme.colors[`${$tone}Soft`]};
  color: ${({ theme, $tone }) => theme.colors[$tone]};
  font-size: ${({ theme }) => theme.font.size.sm};
`;

const Actions = styled.div`
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: ${({ theme }) => theme.space(3)};
`;

const NoteText = styled.p`
  white-space: pre-wrap;
  overflow-wrap: anywhere;
`;

const day = (date: string) => formatShortDate(`${date}T12:00:00`);

const RecurringPaymentPage = () => {
  const { t } = useTranslation('expenses');
  const { groupId = '', recurringId = '' } = useParams();
  const userId = useCurrentUserId();
  const [confirmingStop, setConfirmingStop] = useState(false);

  const { data: payment, isLoading } = useGetRecurringPaymentQuery(recurringId);
  const { data: group } = useGetGroupQuery(groupId);
  // Shares come from the API, with the same rules and rounding the charges are saved with.
  const { data: preview } = usePreviewSplitQuery(
    payment ? { payerDetails: payment.payerDetails, partialsAssignments: payment.partialsAssignments } : skipToken,
  );
  const [changeStatus, { isLoading: isChanging, originalArgs }] = useChangeRecurringStatusMutation();

  const usersById = useMemo(() => new Map<string, User>((group?.participants ?? []).map(user => [user.id, user])), [group]);
  const charges = useMemo(
    () =>
      (group?.transactions ?? [])
        .filter(transaction => transaction.recurringPaymentId === recurringId)
        .toSorted((a, b) => b.paymentDateUtc.localeCompare(a.paymentDateUtc)),
    [group, recurringId],
  );

  const act = async (action: RecurringAction) => {
    const result = await changeStatus({ id: recurringId, groupId, action });
    setConfirmingStop(false);
    if ('data' in result) toast.success(t(`recurringToast_${action}`));
  };

  const personRow = (personId: string, amount: number, currencyCode: string) => {
    const user = usersById.get(personId);
    const name = user ? getDisplayName(user) : t('formerMember');
    return (
      <ListRow
        key={personId}
        leading={<Avatar name={name} src={getFileUrl(user?.avatarId)} size={36} />}
        title={personId === userId ? t('you', { ns: 'groups', name }) : name}
        subtitle={user?.isPlaceholder && <PlaceholderLabel />}
        trailing={<MoneyText>{formatMoney(amount, currencyCode)}</MoneyText>}
      />
    );
  };

  const renderBody = () => {
    if (isLoading) return <PageSpinner />;
    if (!payment) return <EmptyState icon={<Repeat size={28} />} title={t('recurringNotFound')} />;

    const { status, currencyCode } = payment;
    const busy = (action: RecurringAction) => isChanging && originalArgs?.action === action;

    return (
      <>
        <Hero $padded>
          <HeroIcon aria-hidden>{createElement(categoryIcon(payment.category), { size: 28 })}</HeroIcon>
          <strong>{payment.name}</strong>
          <HeroAmount>{formatMoney(payment.totalAmount, currencyCode)}</HeroAmount>
          <Muted>
            {t(`frequencyLong_${payment.frequency}`)} · {t(categoryKey(payment.category), { ns: 'common' })}
          </Muted>
          {status === RecurringStatus.Active ? <Muted>{t('nextChargeOn', { date: day(payment.nextChargeDate) })}</Muted> : <StatusTag status={status} />}
        </Hero>

        {status !== RecurringStatus.Stopped && payment.isLocked && (
          <Hint $padded $tone="negative">
            <Lock size={20} aria-hidden />
            {t('recurringLockedHint')}
          </Hint>
        )}
        {status === RecurringStatus.Paused && !payment.isLocked && (
          <Hint $padded $tone="warning">
            <Pause size={20} aria-hidden />
            {t('recurringPausedHint')}
          </Hint>
        )}
        {status === RecurringStatus.Stopped && <Muted>{t('recurringEndedHint')}</Muted>}

        {status !== RecurringStatus.Stopped && (
          <Actions>
            {status === RecurringStatus.Active ? (
              <Button variant="secondary" icon={<Pause size={18} />} loading={busy('pause')} onClick={() => void act('pause')}>
                {t('pause')}
              </Button>
            ) : (
              <Button icon={<Play size={18} />} loading={busy('resume')} onClick={() => void act('resume')}>
                {t('resume')}
              </Button>
            )}
            <Button variant="secondary" icon={<Square size={16} />} onClick={() => setConfirmingStop(true)}>
              {t('stop')}
            </Button>
          </Actions>
        )}

        {payment.note && (
          <Section title={t('note')}>
            <Card $padded>
              <NoteText>{payment.note}</NoteText>
            </Card>
          </Section>
        )}

        <Section title={t('paidBy')}>
          <Card>{payment.payerDetails.map(payer => personRow(payer.payerId, payer.amount, currencyCode))}</Card>
        </Section>

        {preview && preview.shares.length > 0 && (
          <Section title={t('splitBetween', { count: preview.shares.length })}>
            <Card>{preview.shares.map(share => personRow(share.userId, share.partialAmount, currencyCode))}</Card>
          </Section>
        )}

        <Section title={t('addedSoFar')}>
          <Card $padded={charges.length === 0}>
            {charges.length === 0 ? (
              <Muted>{status === RecurringStatus.Active ? t('nothingAddedYet', { date: day(payment.nextChargeDate) }) : t('nothingAdded')}</Muted>
            ) : (
              charges.map(charge => (
                <ListRow
                  key={charge.id}
                  to={routes.expense(groupId, charge.id)}
                  title={formatShortDate(charge.paymentDateUtc)}
                  trailing={<MoneyText>{formatMoney(charge.totalAmount, charge.currencyCode)}</MoneyText>}
                />
              ))
            )}
          </Card>
        </Section>

        <ConfirmDialog
          open={confirmingStop}
          title={t('stopTitle', { name: payment.name })}
          message={t('stopMessage')}
          confirmLabel={t('stop')}
          destructive
          loading={busy('stop')}
          onConfirm={() => void act('stop')}
          onClose={() => setConfirmingStop(false)}
        />
      </>
    );
  };

  return (
    <Screen
      topBar={
        <TopBar
          title={t('recurringPayment')}
          back={routes.group(groupId)}
          actions={
            payment &&
            payment.status !== RecurringStatus.Stopped && (
              <IconLink tone="onBrand" to={routes.editRecurringPayment(groupId, recurringId)} label={t('edit')} icon={<Pencil size={20} />} />
            )
          }
        />
      }
    >
      {renderBody()}
    </Screen>
  );
};

export default RecurringPaymentPage;
