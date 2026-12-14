import { createElement, useState, type ComponentProps, type Dispatch } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertCircle, AlignLeft, CalendarDays, CheckCircle2, CircleDashed, Paperclip, Repeat } from 'lucide-react';

import { Avatar, Button, Card, Dialog, PlaceholderLabel, SegmentedControl, Stack, TextAreaField, TextField } from 'components';
import { CURRENCIES, getFileUrl } from 'lib/config';
import { CATEGORIES, categoryIcon, categoryKey, TransactionCategory } from '../categories';
import { currencySymbol, formatAmount, formatMoney, formatShortDate, toDateInputValue } from 'lib/format';
import { getDisplayName, type User } from 'features/users/types';
import { SPLIT_MODES, type SplitIssue, type SplitPreview, type SplitState } from '../split';
import type { Receipt } from '../types';
import { FREQUENCIES } from 'features/recurring/types';
import { isAmountInput, NOTE_MAX_LENGTH, type DraftAction, type ExpenseDraft } from './draft';
import { AmountInput } from './parts';
import { ReceiptPicker } from './ReceiptPicker';
import {
  AmountRow,
  BigAmount,
  BigAmountInput,
  CategoryGrid,
  CategoryOption,
  Checkbox,
  Chip,
  Chips,
  ChoiceRow,
  Composer,
  CurrencyButton,
  DialogList,
  FieldError,
  MutedLine,
  Notice,
  Radio,
  RowAmount,
  RowName,
  RowSubtitle,
  StepHeading,
  TitleInput,
  VisuallyHidden,
} from './parts.styles';

const TotalField = ({ draft, dispatch, currencyCode, ...rest }: Pick<PaidByStepProps, 'draft' | 'dispatch' | 'currencyCode'> & Partial<ComponentProps<typeof TextField>>) => {
  const { t } = useTranslation('expenses');
  return (
    <TextField
      label={t('totalAmount', { currency: currencyCode })}
      inputMode="decimal"
      autoComplete="off"
      placeholder="0.00"
      value={draft.amount}
      onChange={event => {
        if (isAmountInput(event.target.value)) dispatch({ type: 'update', patch: { amount: event.target.value } });
      }}
      {...rest}
    />
  );
};

interface DetailsStepProps {
  draft: ExpenseDraft;
  dispatch: Dispatch<DraftAction>;
  currencyCode: string;
  showErrors: boolean;
  /** When editing: these receipts are already stored. */
  editing?: { storedReceipts: Receipt[] };
  /** Editing a recurring payment: it can't be turned back into a one-off, and the date is its next charge. */
  editingRecurring?: boolean;
  total: number;
  /** Enter on the title continues to the next step. */
  onSubmit: () => void;
}

type DetailsDialog = 'category' | 'currency' | 'note' | 'receipts' | 'repeats' | null;

/** Amount first, then what it was for; the rarely changed defaults are chips that open a picker. */
export const DetailsStep = ({ draft, dispatch, currencyCode, showErrors, editing, editingRecurring, total, onSubmit }: DetailsStepProps) => {
  const { t } = useTranslation('expenses');
  const [dialog, setDialog] = useState<DetailsDialog>(null);
  const closeDialog = () => setDialog(null);
  const storedReceipts = (editing?.storedReceipts ?? []).filter(receipt => !draft.removedReceiptIds.includes(receipt.id));
  const receiptCount = storedReceipts.length + draft.receipts.length;
  const update = (patch: Partial<ExpenseDraft>) => dispatch({ type: 'update', patch });

  const singlePayer = draft.payerMode === 'single';
  const amountError = showErrors && total <= 0 ? t('amountRequired') : undefined;
  const titleError = showErrors && !draft.name.trim() ? t('descriptionRequired') : undefined;
  const isToday = draft.date === toDateInputValue();
  const repeating = draft.repeats !== null;
  const dayText = !draft.date ? t('dateRequired') : isToday ? t('today') : formatShortDate(`${draft.date}T12:00:00`);
  const dateText = !draft.date || !repeating ? dayText : t(editingRecurring ? 'nextChargeOn' : 'firstChargeOn', { date: dayText });
  // Picked as a calendar day in the browser; the billing day is the same day of the month (or week, or year).
  const billingDay = draft.date ? new Date(`${draft.date}T12:00:00`) : new Date();

  return (
    <Composer>
      <AmountRow>
        <CurrencyButton type="button" aria-label={t('changeCurrency', { currency: currencyCode })} onClick={() => setDialog('currency')}>
          {currencySymbol(currencyCode)}
        </CurrencyButton>
        {singlePayer ? (
          <>
            <VisuallyHidden as="label" htmlFor="expense-amount">{t('amount')}</VisuallyHidden>
            <BigAmountInput
              id="expense-amount"
              $length={draft.amount.length || 1}
              inputMode="decimal"
              autoComplete="off"
              placeholder="0"
              // Not when editing, nor when coming back from a later step: the keyboard would only be in the way.
              autoFocus={!editing && !draft.amount}
              enterKeyHint="next"
              value={draft.amount}
              aria-invalid={Boolean(amountError)}
              aria-describedby={amountError ? 'expense-amount-error' : undefined}
              onChange={event => {
                if (isAmountInput(event.target.value)) update({ amount: event.target.value });
              }}
              onKeyDown={event => {
                if (event.key === 'Enter') document.getElementById('expense-title')?.focus();
              }}
            />
          </>
        ) : (
          // With several payers the total is the sum of their amounts, entered on the next step.
          <BigAmount $length={formatAmount(total).length}>{formatAmount(total)}</BigAmount>
        )}
      </AmountRow>
      {!singlePayer && <MutedLine>{t('paidBySeveral')}</MutedLine>}
      {amountError && <FieldError id="expense-amount-error" role="alert">{amountError}</FieldError>}

      <VisuallyHidden as="label" htmlFor="expense-title">{t('detailsTitle')}</VisuallyHidden>
      <TitleInput
        id="expense-title"
        rows={1}
        placeholder={t('detailsTitle')}
        autoComplete="off"
        enterKeyHint="next"
        $invalid={Boolean(titleError)}
        value={draft.name}
        aria-invalid={Boolean(titleError)}
        aria-describedby={titleError ? 'expense-title-error' : undefined}
        onChange={event => update({ name: event.target.value })}
        onKeyDown={event => {
          if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
          // A title is one line: Enter continues instead of adding a newline.
          event.preventDefault();
          onSubmit();
        }}
      />
      {titleError && <FieldError id="expense-title-error" role="alert">{titleError}</FieldError>}

      <Chips>
        <Chip as="label" $tone={!draft.date ? (showErrors ? 'error' : 'default') : isToday ? 'default' : 'filled'}>
          <CalendarDays size={15} aria-hidden />
          <span>{dateText}</span>
          <input type="date" aria-label={repeating ? t(editingRecurring ? 'nextCharge' : 'firstCharge') : t('date')} value={draft.date} onChange={event => update({ date: event.target.value })} />
        </Chip>
        <Chip type="button" $tone={draft.category === TransactionCategory.Other ? 'default' : 'filled'} onClick={() => setDialog('category')}>
          {createElement(categoryIcon(draft.category), { size: 15, 'aria-hidden': true })}
          <span>{t(categoryKey(draft.category), { ns: 'common' })}</span>
        </Chip>
        {!editing && (
          <Chip
            type="button"
            $tone={repeating ? 'filled' : 'default'}
            aria-label={repeating ? undefined : t('repeatsNever')}
            onClick={() => setDialog('repeats')}
          >
            <Repeat size={15} aria-hidden />
            {repeating && <span>{t(`frequency_${draft.repeats}`)}</span>}
          </Chip>
        )}
        {!repeating && <Chip
          type="button"
          $tone={receiptCount ? 'filled' : 'default'}
          aria-label={receiptCount ? t('receiptCount', { count: receiptCount }) : t('addReceipt')}
          onClick={() => setDialog('receipts')}
        >
          <Paperclip size={15} aria-hidden />
          {receiptCount > 0 && <span aria-hidden>{receiptCount}</span>}
        </Chip>}
        <Chip type="button" $tone={draft.note.trim() ? 'filled' : 'default'} aria-label={draft.note.trim() ? t('note') : t('addNote')} onClick={() => setDialog('note')}>
          <AlignLeft size={15} aria-hidden />
          {draft.note.trim() && <span aria-hidden>{t('note')}</span>}
        </Chip>
      </Chips>

      <Dialog open={dialog === 'category'} title={t('category')} onClose={closeDialog}>
        <CategoryGrid role="radiogroup" aria-label={t('category')}>
          {CATEGORIES.map(category => {
            const selected = draft.category === category;
            return (
              <CategoryOption
                key={category}
                type="button"
                role="radio"
                aria-checked={selected}
                $selected={selected}
                onClick={() => {
                  update({ category });
                  closeDialog();
                }}
              >
                {createElement(categoryIcon(category), { size: 18, 'aria-hidden': true })}
                {t(categoryKey(category), { ns: 'common' })}
              </CategoryOption>
            );
          })}
        </CategoryGrid>
      </Dialog>

      <Dialog open={dialog === 'repeats'} title={t('repeats')} onClose={closeDialog}>
        <DialogList role="radiogroup" aria-label={t('repeats')}>
          {[...(editingRecurring ? [] : [null]), ...FREQUENCIES].map(frequency => (
            <ChoiceRow key={frequency ?? 'never'}>
              <RowName>
                {frequency === null ? t('repeatsNever') : t(`frequencyLong_${frequency}`)}
                {frequency !== null && (
                  <RowSubtitle>{t(`billingDay_${frequency}`, { date: billingDay })}</RowSubtitle>
                )}
              </RowName>
              <Radio
                name="repeats"
                checked={draft.repeats === frequency}
                onChange={() => {
                  update({ repeats: frequency });
                  closeDialog();
                }}
              />
            </ChoiceRow>
          ))}
        </DialogList>
        <MutedLine>{t(editingRecurring ? 'repeatsEditHint' : 'repeatsHint')}</MutedLine>
      </Dialog>

      <Dialog open={dialog === 'currency'} title={t('currency')} onClose={closeDialog}>
        <DialogList role="radiogroup" aria-label={t('currency')}>
          {CURRENCIES.map(code => (
            <ChoiceRow key={code}>
              <RowName>
                {code}
                <RowSubtitle>{currencySymbol(code)}</RowSubtitle>
              </RowName>
              <Radio
                name="currency"
                checked={currencyCode === code}
                onChange={() => {
                  update({ currencyCode: code });
                  closeDialog();
                }}
              />
            </ChoiceRow>
          ))}
        </DialogList>
      </Dialog>

      <Dialog open={dialog === 'note'} title={t('note')} onClose={closeDialog}>
        <TextAreaField
          label={t('noteOptional')}
          maxLength={NOTE_MAX_LENGTH}
          rows={4}
          value={draft.note}
          hint={draft.note.length > NOTE_MAX_LENGTH - 50 ? t('noteLeft', { count: NOTE_MAX_LENGTH - draft.note.length }) : undefined}
          onChange={event => update({ note: event.target.value })}
        />
        <Button onClick={closeDialog}>{t('done')}</Button>
      </Dialog>

      <Dialog open={dialog === 'receipts'} title={t('receipts')} onClose={closeDialog}>
        <ReceiptPicker pending={draft.receipts} stored={storedReceipts} dispatch={dispatch} />
        <Button onClick={closeDialog}>{t('done')}</Button>
      </Dialog>
    </Composer>
  );
};

interface PaidByStepProps {
  draft: ExpenseDraft;
  dispatch: Dispatch<DraftAction>;
  members: User[];
  payerId: string;
  currencyCode: string;
  total: number;
  showErrors: boolean;
}

export const PaidByStep = ({ draft, dispatch, members, payerId, currencyCode, total, showErrors }: PaidByStepProps) => {
  const { t } = useTranslation('expenses');
  // The total comes from step 1; ask here only if this step was reached without one (several payers).
  const [needsAmount] = useState(() => draft.payerMode === 'multiple' || !draft.amount);

  return (
    <Stack>
      <StepHeading>
        <h2>{t('paidByTitle')}</h2>
        <p>{t('paidByDescription')}</p>
      </StepHeading>

      <SegmentedControl
        label={t('paidByTitle')}
        value={draft.payerMode}
        onChange={payerMode => dispatch({ type: 'update', patch: { payerMode } })}
        options={[
          { value: 'single', label: t('onePerson') },
          { value: 'multiple', label: t('severalPeople') },
        ]}
      />

      {draft.payerMode === 'single' ? (
        <>
          {needsAmount && (
            <Card $padded>
              <TotalField
                draft={draft}
                dispatch={dispatch}
                currencyCode={currencyCode}
                error={showErrors && total <= 0 ? t('amountRequired') : undefined}
              />
            </Card>
          )}
          <Card role="radiogroup" aria-label={t('whoPaid')}>
            {members.map(member => (
              <ChoiceRow key={member.id}>
                <Avatar name={getDisplayName(member)} src={getFileUrl(member.avatarId)} size={36} />
                <RowName>
                  {getDisplayName(member)}
                  {member.isPlaceholder && <RowSubtitle><PlaceholderLabel /></RowSubtitle>}
                </RowName>
                <Radio
                  name="payer"
                  checked={payerId === member.id}
                  onChange={() => dispatch({ type: 'update', patch: { payerId: member.id } })}
                />
              </ChoiceRow>
            ))}
          </Card>
        </>
      ) : (
        <>
          <Card>
            {members.map(member => (
              <ChoiceRow key={member.id} as="div">
                <Avatar name={getDisplayName(member)} src={getFileUrl(member.avatarId)} size={36} />
                <RowName>
                  {getDisplayName(member)}
                  {member.isPlaceholder && <RowSubtitle><PlaceholderLabel /></RowSubtitle>}
                </RowName>
                <AmountInput
                  label={t('amountPaidBy', { name: getDisplayName(member) })}
                  value={draft.payerAmounts[member.id] ?? ''}
                  onValueChange={value => dispatch({ type: 'setPayerAmount', userId: member.id, value })}
                />
              </ChoiceRow>
            ))}
          </Card>
          <Notice $tone={total > 0 ? 'positive' : showErrors ? 'negative' : 'neutral'} role="status">
            {total > 0 ? t('totalPaid', { amount: formatMoney(total, currencyCode) }) : t('amountRequired')}
          </Notice>
        </>
      )}
    </Stack>
  );
};

interface SplitStepProps {
  draft: ExpenseDraft;
  dispatch: Dispatch<DraftAction>;
  members: User[];
  currencyCode: string;
  total: number;
  /** The API's preview of the split; undefined until the first one arrives. */
  preview: SplitPreview | undefined;
  /** The preview doesn't reflect the latest input yet. */
  isPreviewing: boolean;
  showErrors: boolean;
}

/** Words for the API's verdict. Only wording is chosen here; every number comes from the API. */
const useIssueText = () => {
  const { t } = useTranslation('expenses');
  return (issue: SplitIssue, split: SplitState, total: number, currencyCode: string) => {
    const remaining = issue.remaining ?? 0;
    switch (issue.kind) {
      case 'noPayers':
        return t('amountRequired');
      case 'noParticipants':
        // Nothing was entered yet, so everything is still to be assigned.
        return {
          equal: t('issueNoParticipants'),
          amount: t('issueAmountLeft', { amount: formatMoney(total, currencyCode) }),
          percent: t('issuePercentLeft', { percent: 100 }),
          shares: t('issueNoShares'),
        }[split.mode];
      case 'noShares':
        return t('issueNoShares');
      case 'invalidSplit':
        return t('issueInvalidSplit');
      case 'amountMismatch':
        // With a rest option on, money left over means nobody was ticked to take it.
        if (remaining > 0 && split.mode === 'amount' && split.rest !== 'none') return t(`issueNoRestTakers_${split.rest}`);
        return remaining > 0
          ? t('issueAmountLeft', { amount: formatMoney(remaining, currencyCode) })
          : t('issueAmountOver', { amount: formatMoney(-remaining, currencyCode) });
      case 'percentMismatch':
        return remaining > 0 ? t('issuePercentLeft', { percent: remaining }) : t('issuePercentOver', { percent: -remaining });
    }
  };
};

export const SplitStep = ({ draft, dispatch, members, currencyCode, total, preview, isPreviewing, showErrors }: SplitStepProps) => {
  const { t } = useTranslation('expenses');
  const issueText = useIssueText();
  const { mode, rest } = draft.split;
  const sharingRest = mode === 'amount' && rest !== 'none';
  const shares = new Map(preview?.shares.map(share => [share.userId, share.partialAmount]));
  const balanced = preview?.issue === null && !isPreviewing;
  const tone = balanced ? 'positive' : showErrors && preview?.issue ? 'negative' : 'neutral';
  const NoticeIcon = { positive: CheckCircle2, negative: AlertCircle, neutral: CircleDashed }[tone];

  return (
    <Stack>
      <StepHeading>
        <h2>{t('splitTitle')}</h2>
        <p>{t('splitDescription', { amount: formatMoney(total, currencyCode) })}</p>
      </StepHeading>

      <SegmentedControl
        label={t('splitMethod')}
        value={mode}
        onChange={value => dispatch({ type: 'setSplitMode', mode: value })}
        options={SPLIT_MODES.map(value => ({ value, label: t(`mode_${value}`) }))}
      />

      <Card>
        {members.map(member => {
          const name = getDisplayName(member);
          const share = preview ? formatMoney(shares.get(member.id) ?? 0, currencyCode) : '—';

          if (mode === 'equal') {
            const included = draft.split.included[member.id] ?? true;
            return (
              <ChoiceRow key={member.id}>
                <Avatar name={name} src={getFileUrl(member.avatarId)} size={36} />
                <RowName>
                  {name}
                  {member.isPlaceholder && <RowSubtitle><PlaceholderLabel /></RowSubtitle>}
                </RowName>
                <RowAmount $muted={!included}>{share}</RowAmount>
                <Checkbox
                  checked={included}
                  aria-label={t('includeMember', { name })}
                  onChange={event => dispatch({ type: 'toggleIncluded', userId: member.id, included: event.target.checked })}
                />
              </ChoiceRow>
            );
          }

          return (
            <ChoiceRow key={member.id} as="div">
              <Avatar name={name} src={getFileUrl(member.avatarId)} size={36} />
              <RowName>
                {name}
                {member.isPlaceholder && <RowSubtitle><PlaceholderLabel /></RowSubtitle>}
                {(mode !== 'amount' || sharingRest) && <RowSubtitle>{share}</RowSubtitle>}
              </RowName>
              <AmountInput
                label={t(`valueFor_${mode}`, { name })}
                placeholder={mode === 'percent' ? '0 %' : '0'}
                value={draft.split.values[member.id] ?? ''}
                onValueChange={value => dispatch({ type: 'setSplitValue', userId: member.id, value })}
              />
              {sharingRest && (
                <Checkbox
                  checked={draft.split.restIncluded[member.id] ?? true}
                  aria-label={t('includeMemberInRest', { name })}
                  onChange={event => dispatch({ type: 'toggleRestIncluded', userId: member.id, included: event.target.checked })}
                />
              )}
            </ChoiceRow>
          );
        })}
      </Card>

      {mode === 'amount' && (
        <Card role="group" aria-label={t('splitRest')}>
          {(['equal', 'proportional'] as const).map(value => (
            <ChoiceRow key={value}>
              <RowName>
                {t(`splitRest_${value}`)}
                <RowSubtitle>{t(`splitRestHint_${value}`)}</RowSubtitle>
              </RowName>
              <Checkbox
                checked={rest === value}
                onChange={event => dispatch({ type: 'setSplitRest', rest: event.target.checked ? value : 'none' })}
              />
            </ChoiceRow>
          ))}
        </Card>
      )}

      <Notice $tone={tone} role="status">
        <NoticeIcon size={18} aria-hidden />
        {!preview
          ? t('splitChecking')
          : preview.issue
            ? issueText(preview.issue, draft.split, total, currencyCode)
            : t('splitBalanced')}
      </Notice>
    </Stack>
  );
};
