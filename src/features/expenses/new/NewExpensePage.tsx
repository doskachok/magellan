import { useMemo, useReducer, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router';
import { ChevronDown, Plus, UsersRound, X } from 'lucide-react';
import toast from 'react-hot-toast';

import { Avatar, Button, ButtonLink, Dialog, EmptyState, PageSpinner, Screen, TopBar } from 'components';
import { CURRENCIES, getFileUrl } from 'lib/config';
import { parseAmount, roundMoney } from 'lib/format';
import { routes } from 'lib/routes';
import { useDebouncedValue } from 'lib/useDebouncedValue';
import { withViewTransition } from 'lib/viewTransitions';
import { useGetGroupQuery, useGetGroupsQuery } from 'features/groups/api';
import { useCurrentUserId } from 'features/users/api';
import {
  useCreateTransactionMutation,
  useDeleteReceiptMutation,
  useGetTransactionQuery,
  usePreviewSplitQuery,
  useUpdateTransactionMutation,
  useUploadReceiptMutation,
} from '../api';
import { buildAssignments, buildPayerDetails, sumInputs } from '../split';
import type { Transaction } from '../types';
import { useCreateRecurringPaymentMutation, useGetRecurringPaymentQuery, useUpdateRecurringPaymentMutation } from 'features/recurring/api';
import { RecurringStatus, type RecurringPayment } from 'features/recurring/types';
import { createDraft, draftFromExpense, draftFromRecurring, draftReducer, splitFromAssignments, type ExpenseDraft } from './draft';
import { ChoiceRow, DialogList, FooterActions, GroupPill, Radio, RowName, RowSubtitle, StepCount } from './parts.styles';
import { DetailsStep, PaidByStep, SplitStep } from './steps';

interface ExpenseFormProps {
  initialDraft: ExpenseDraft;
  /** Set when editing an existing expense. */
  existing?: Transaction;
  /** Set when editing a recurring payment. */
  existingRecurring?: RecurringPayment;
}

const ExpenseForm = ({ initialDraft, existing, existingRecurring }: ExpenseFormProps) => {
  const { t } = useTranslation('expenses');
  const navigate = useNavigate();
  const userId = useCurrentUserId();

  const [draft, dispatch] = useReducer(draftReducer, initialDraft);
  const [showErrors, setShowErrors] = useState(false);
  const [isFinishing, setIsFinishing] = useState(false);
  // Opened on demand, not on entry: the screen opens with the amount focused and the keyboard up.
  const [isGroupPickerOpen, setIsGroupPickerOpen] = useState(false);

  const { data: groups = [], isLoading: isGroupsLoading } = useGetGroupsQuery({ archived: false });
  const { data: group, isFetching: isGroupFetching } = useGetGroupQuery(draft.groupId, { skip: !draft.groupId });
  const [createTransaction, { isLoading: isCreating }] = useCreateTransactionMutation();
  const [updateTransaction, { isLoading: isUpdatingExpense }] = useUpdateTransactionMutation();
  const [createRecurring, { isLoading: isCreatingRecurring }] = useCreateRecurringPaymentMutation();
  const [updateRecurring, { isLoading: isUpdatingRecurring }] = useUpdateRecurringPaymentMutation();
  const isUpdating = isUpdatingExpense || isCreatingRecurring || isUpdatingRecurring;
  const [uploadReceipt] = useUploadReceiptMutation();
  const [deleteReceipt] = useDeleteReceiptMutation();

  const members = useMemo(() => group?.participants ?? [], [group]);
  const memberIds = useMemo(() => members.map(member => member.id), [members]);

  // No default split reads as an equal one between everyone.
  const defaultSplit = useMemo(
    () => (group?.defaultSplit?.length ? splitFromAssignments(group.defaultSplit, memberIds) : createDraft().split),
    [group, memberIds],
  );

  // Unset choices fall back to sensible defaults instead of being synced into state by effects.
  const groupCurrency = groups.find(item => item.id === draft.groupId)?.currencyCode ?? group?.currencyCode;
  const currencyCode = draft.currencyCode || groupCurrency || CURRENCIES[0];
  const payerId = draft.payerId || (memberIds.includes(userId) ? userId : (memberIds[0] ?? ''));

  const total = draft.payerMode === 'single' ? roundMoney(parseAmount(draft.amount)) : sumInputs(draft.payerAmounts);

  // What saving would send. The split step shows the API's preview of it: shares and whether it adds up
  // are computed only there, with the same code that validates and stores the expense.
  const split = useMemo(
    () => ({
      payerDetails: buildPayerDetails(draft.payerMode === 'single' ? { [payerId]: draft.amount } : draft.payerAmounts),
      partialsAssignments: buildAssignments(draft.split, memberIds),
    }),
    [draft.payerMode, draft.amount, draft.payerAmounts, draft.split, payerId, memberIds],
  );
  const previewedSplit = useDebouncedValue(split, 250);
  // `data` keeps showing the previous preview while the next one loads, so numbers don't flicker.
  const { data: preview, isFetching: isPreviewing } = usePreviewSplitQuery(previewedSplit, { skip: draft.step !== 2 });
  // Until the preview catches up with the latest input, it can't vouch for it.
  const previewIsCurrent = previewedSplit === split && !isPreviewing;

  const stepIsValid = [
    Boolean(draft.groupId && draft.name.trim() && draft.date) && (draft.payerMode === 'multiple' || total > 0),
    total > 0 && Boolean(payerId),
    previewIsCurrent && preview?.issue === null,
  ][draft.step];

  const goBack = () => {
    setShowErrors(false);
    if (draft.step === 0) navigate(-1);
    else withViewTransition('back', () => dispatch({ type: 'goTo', step: (draft.step - 1) as 0 | 1 }));
  };

  // The expense is already saved here, so a failed receipt doesn't undo it; the API error toast names the problem.
  const syncReceipts = async (transactionId: string) => {
    for (const receiptId of draft.removedReceiptIds) {
      await deleteReceipt({ transactionId, groupId: draft.groupId, receiptId });
    }
    for (const receipt of draft.receipts) {
      const result = await uploadReceipt({ transactionId, groupId: draft.groupId, file: receipt.file, fileName: receipt.file.name });
      if ('error' in result) toast.error(t('receiptUploadFailed', { name: receipt.file.name }));
    }
  };

  const saveRecurring = async (frequency: NonNullable<ExpenseDraft['repeats']>) => {
    const body = {
      groupId: draft.groupId,
      name: draft.name.trim(),
      currencyCode,
      note: draft.note.trim() || null,
      category: draft.category,
      frequency,
      // Noon UTC: the API reads the calendar day from it and bills on that day.
      paymentDateUtc: `${draft.date}T12:00:00Z`,
      ...split,
    };

    const result = existingRecurring ? await updateRecurring({ ...body, id: existingRecurring.id }) : await createRecurring(body);
    if (!('data' in result) || !result.data) return;

    toast.success(t(existingRecurring ? 'recurringSaved' : 'recurringAdded'));
    navigate(routes.recurringPayment(draft.groupId, result.data.id), { replace: true });
  };

  const save = async () => {
    if (draft.repeats !== null) return saveRecurring(draft.repeats);

    const body = {
      groupId: draft.groupId,
      name: draft.name.trim(),
      currencyCode,
      note: draft.note.trim() || null,
      category: draft.category,
      // Noon local time keeps the chosen calendar day stable across time zones.
      paymentDateUtc: new Date(`${draft.date}T12:00:00`).toISOString(),
      ...split,
    };

    const result = existing ? await updateTransaction({ ...body, id: existing.id }) : await createTransaction(body);
    if (!('data' in result) || !result.data) return;

    setIsFinishing(true);
    await syncReceipts(result.data.id);
    setIsFinishing(false);

    toast.success(t(existing ? 'expenseSaved' : 'expenseAdded'));
    navigate(existing ? routes.expense(draft.groupId, existing.id) : routes.group(draft.groupId), { replace: true });
  };

  const goNext = () => {
    if (!stepIsValid) {
      setShowErrors(true);
      if (!draft.groupId) setIsGroupPickerOpen(true);
      return;
    }
    setShowErrors(false);
    if (draft.step === 2) void save();
    else
      withViewTransition('forward', () => {
        if (draft.step === 1) dispatch({ type: 'startSplit', defaultSplit });
        dispatch({ type: 'goTo', step: (draft.step + 1) as 1 | 2 });
      });
  };

  const renderStep = () => {
    if (draft.step > 0 && isGroupFetching) return <PageSpinner />;

    switch (draft.step) {
      case 0:
        return (
          <DetailsStep
            draft={draft}
            dispatch={dispatch}
            currencyCode={currencyCode}
            showErrors={showErrors}
            editing={existing && { storedReceipts: existing.receipts }}
            editingRecurring={Boolean(existingRecurring)}
            total={total}
            onSubmit={goNext}
          />
        );
      case 1:
        return (
          <PaidByStep
            draft={draft}
            dispatch={dispatch}
            members={members}
            payerId={payerId}
            currencyCode={currencyCode}
            total={total}
            showErrors={showErrors}
          />
        );
      case 2:
        return (
          <SplitStep
            draft={draft}
            dispatch={dispatch}
            members={members}
            currencyCode={currencyCode}
            total={total}
            defaultSplit={defaultSplit}
            preview={preview}
            isPreviewing={!previewIsCurrent}
            showErrors={showErrors}
          />
        );
    }
  };

  const title = existingRecurring ? t('editRecurring') : existing ? t('editExpense') : draft.repeats !== null ? t('newRecurring') : t('newExpense');
  const groupName = groups.find(item => item.id === draft.groupId)?.name ?? group?.name;
  // The group can change only on step 1 of a new expense: later steps are built on its members.
  const canPickGroup = !existing && !existingRecurring && draft.step === 0;
  const pillState = !draft.groupId ? (showErrors ? 'error' : 'missing') : canPickGroup ? 'set' : 'fixed';
  const topBar = (
    <TopBar
      plain
      title={title}
      back={true}
      backIcon={existing || existingRecurring ? undefined : <X size={22} />}
      backLabel={existing || existingRecurring ? undefined : t('cancel', { ns: 'common' })}
      center={
        <GroupPill
          type="button"
          $state={pillState}
          disabled={!canPickGroup}
          aria-label={groupName ? t('groupIs', { name: groupName }) : t('chooseGroup')}
          onClick={() => setIsGroupPickerOpen(true)}
        >
          <span>{groupName ?? t('chooseGroup')}</span>
          {canPickGroup && <ChevronDown size={16} aria-hidden />}
        </GroupPill>
      }
      actions={<StepCount aria-label={t('stepOf', { step: draft.step + 1, count: 3 })}>{draft.step + 1}/3</StepCount>}
    />
  );
  const plainTopBar = <TopBar plain title={title} back={true} />;

  if (isGroupsLoading) return <Screen topBar={plainTopBar}><PageSpinner /></Screen>;

  if (groups.length === 0 && !existing && !existingRecurring) {
    return (
      <Screen topBar={plainTopBar}>
        <EmptyState
          icon={<UsersRound size={28} />}
          title={t('noGroupsTitle')}
          description={t('noGroupsDescription')}
          action={
            <ButtonLink to={routes.newGroup} icon={<Plus size={20} />}>
              {t('createGroup')}
            </ButtonLink>
          }
        />
      </Screen>
    );
  }

  return (
    <Screen
      pinned
      topBar={topBar}
      footer={
        draft.step === 0 ? (
          // The ✕ in the bar cancels, so step 1 has a single action.
          <Button onClick={goNext} disabled={showErrors && !stepIsValid}>
            {t('continue')}
          </Button>
        ) : (
          <FooterActions>
            <Button variant="secondary" onClick={goBack}>
              {t('back', { ns: 'common' })}
            </Button>
            <Button onClick={goNext} loading={isCreating || isUpdating || isFinishing} disabled={showErrors && !stepIsValid}>
              {draft.step === 2 ? t(draft.repeats !== null ? 'saveRecurring' : 'saveExpense') : t('continue')}
            </Button>
          </FooterActions>
        )
      }
    >
      {renderStep()}
      <Dialog open={isGroupPickerOpen} title={t('whichGroup')} onClose={() => setIsGroupPickerOpen(false)}>
        <DialogList role="radiogroup" aria-label={t('group')}>
          {groups.map(item => (
            <ChoiceRow key={item.id}>
              <Avatar name={item.name} src={getFileUrl(item.avatarId)} size={36} />
              <RowName>
                {item.name}
                <RowSubtitle>{item.currencyCode}</RowSubtitle>
              </RowName>
              <Radio
                name="group"
                checked={draft.groupId === item.id}
                onChange={() => {
                  dispatch({ type: 'selectGroup', groupId: item.id });
                  setIsGroupPickerOpen(false);
                }}
              />
            </ChoiceRow>
          ))}
        </DialogList>
      </Dialog>
    </Screen>
  );
};

const EditExpense = ({ groupId, expenseId }: { groupId: string; expenseId: string }) => {
  const { t } = useTranslation('expenses');
  const { data: expense, isLoading } = useGetTransactionQuery(expenseId);
  const { data: group, isLoading: isGroupLoading } = useGetGroupQuery(groupId);

  if (isLoading || isGroupLoading) return <Screen topBar={<TopBar plain title={t('editExpense')} back={true} />}><PageSpinner /></Screen>;
  if (!expense || !group) return <Navigate to={routes.group(groupId)} replace />;
  // Repayments are edited in a dialog on their own page, and locked expenses can't be edited at all.
  if (expense.isSettlement || expense.isLocked) return <Navigate to={routes.expense(groupId, expenseId)} replace />;

  const draft = draftFromExpense(expense, groupId, group.participants.map(member => member.id));
  return <ExpenseForm key={expense.id} initialDraft={draft} existing={expense} />;
};

const EditRecurring = ({ groupId, recurringId }: { groupId: string; recurringId: string }) => {
  const { t } = useTranslation('expenses');
  const { data: payment, isLoading } = useGetRecurringPaymentQuery(recurringId);
  const { data: group, isLoading: isGroupLoading } = useGetGroupQuery(groupId);

  if (isLoading || isGroupLoading) return <Screen topBar={<TopBar plain title={t('editRecurring')} back={true} />}><PageSpinner /></Screen>;
  if (!payment || !group) return <Navigate to={routes.group(groupId)} replace />;
  if (payment.status === RecurringStatus.Stopped) return <Navigate to={routes.recurringPayment(groupId, recurringId)} replace />;

  const draft = draftFromRecurring(payment, group.participants.map(member => member.id));
  return <ExpenseForm key={payment.id} initialDraft={draft} existingRecurring={payment} />;
};

const NewExpensePage = () => {
  const { groupId, expenseId, recurringId } = useParams();
  const [searchParams] = useSearchParams();

  if (groupId && recurringId) return <EditRecurring groupId={groupId} recurringId={recurringId} />;
  if (groupId && expenseId) return <EditExpense groupId={groupId} expenseId={expenseId} />;
  return <ExpenseForm initialDraft={createDraft(searchParams.get('groupId') ?? '')} />;
};

export default NewExpensePage;
