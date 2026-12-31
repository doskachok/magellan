import { TransactionCategory } from '../categories';
import { toDateInputValue } from 'lib/format';
import type { AmountInputs, RestMode, SplitMode, SplitState } from '../split';
import { SplitMethod, type PartialAssignment, type Transaction } from '../types';
import type { RecurringFrequency, RecurringPayment } from 'features/recurring/types';

export type PayerMode = 'single' | 'multiple';

export const NOTE_MAX_LENGTH = 500;

/** A receipt picked in the form, uploaded once the expense is saved. */
export interface PendingReceipt {
  key: string;
  file: File;
}

export interface ExpenseDraft {
  step: 0 | 1 | 2;
  groupId: string;
  name: string;
  date: string;
  /** Empty means "use the group's currency". */
  currencyCode: string;
  /** Optional; empty means no note. */
  note: string;
  category: TransactionCategory;
  /** Null for a one-off expense; otherwise saving creates a recurring payment and `date` is its first (or next) charge. */
  repeats: RecurringFrequency | null;
  payerMode: PayerMode;
  /** Empty means "the current user". */
  payerId: string;
  amount: string;
  payerAmounts: AmountInputs;
  split: SplitState;
  /** False until the split step is first opened for the chosen group; the group's default split is filled in then. */
  splitStarted: boolean;
  /** Optional receipts to upload on save. */
  receipts: PendingReceipt[];
  /** Already stored receipts to remove on save (editing only). */
  removedReceiptIds: string[];
}

export type DraftAction =
  | { type: 'goTo'; step: ExpenseDraft['step'] }
  | { type: 'selectGroup'; groupId: string }
  | { type: 'update'; patch: Partial<Pick<ExpenseDraft, 'name' | 'date' | 'currencyCode' | 'note' | 'category' | 'repeats' | 'payerMode' | 'payerId' | 'amount'>> }
  | { type: 'setPayerAmount'; userId: string; value: string }
  | { type: 'startSplit'; defaultSplit: SplitState }
  | { type: 'setSplitMode'; mode: SplitMode; values?: AmountInputs }
  | { type: 'toggleIncluded'; userId: string; included: boolean }
  | { type: 'setSplitValue'; userId: string; value: string }
  | { type: 'setSplitRest'; rest: RestMode }
  | { type: 'toggleRestIncluded'; userId: string; included: boolean }
  | { type: 'addReceipts'; files: File[] }
  | { type: 'removeReceipt'; key: string }
  | { type: 'removeStoredReceipt'; receiptId: string };

const emptySplit = (): SplitState => ({ mode: 'equal', included: {}, values: {}, rest: 'none', restIncluded: {} });

export const createDraft = (groupId = ''): ExpenseDraft => ({
  step: 0,
  groupId,
  name: '',
  date: toDateInputValue(),
  currencyCode: '',
  note: '',
  category: TransactionCategory.Other,
  repeats: null,
  payerMode: 'single',
  payerId: '',
  amount: '',
  payerAmounts: {},
  split: emptySplit(),
  splitStarted: false,
  receipts: [],
  removedReceiptIds: [],
});

const METHOD_TO_MODE: Record<number, SplitMode> = {
  [SplitMethod.Equal]: 'equal',
  [SplitMethod.AssignedAmount]: 'amount',
  [SplitMethod.Percentage]: 'percent',
  [SplitMethod.Shares]: 'shares',
};

const money = (value: number) => value.toFixed(2);

/**
 * Reads the split back from assignments. Fixed amounts mixed with `Equal` or `Shares` entries are the
 * `amount` mode with its rest shared equally or proportionally (see `buildAssignments`).
 */
export const splitFromAssignments = (parts: PartialAssignment[], memberIds: string[]): SplitState => {
  const fixed = parts.filter(part => part.splitMethod === SplitMethod.AssignedAmount);
  const others = parts.filter(part => part.splitMethod !== SplitMethod.AssignedAmount);
  const mode = fixed.length ? 'amount' : (METHOD_TO_MODE[others[0]?.splitMethod ?? SplitMethod.Equal] ?? 'equal');
  // Only members with an amount take part in a proportional rest, so the others are left ticked.
  const withAmount = new Set(fixed.map(part => part.userId));
  const selected = (users: PartialAssignment[]) => {
    const ids = new Set(users.map(part => part.userId));
    const proportional = users.some(part => part.splitMethod === SplitMethod.Shares) && fixed.length > 0;
    return Object.fromEntries(memberIds.map(id => [id, ids.has(id) || (proportional && !withAmount.has(id))]));
  };

  if (mode === 'equal') return { ...emptySplit(), mode, included: selected(parts) };

  const rest: RestMode =
    !fixed.length || !others.length ? 'none' : others[0].splitMethod === SplitMethod.Shares ? 'proportional' : 'equal';
  return {
    ...emptySplit(),
    mode,
    values: Object.fromEntries((fixed.length ? fixed : others).map(part => [part.userId, mode === 'amount' ? money(part.partialAmount) : String(part.partialAmount)])),
    rest,
    restIncluded: rest === 'none' ? {} : selected(others),
  };
};

/** The draft that saving unchanged would turn back into the same expense. */
type ExpenseFields = Pick<Transaction, 'name' | 'paymentDateUtc' | 'currencyCode' | 'note' | 'category' | 'payerDetails' | 'partialsAssignments'>;

export const draftFromExpense = (expense: ExpenseFields, groupId: string, memberIds: string[]): ExpenseDraft => {
  const single = expense.payerDetails.length === 1;

  return {
    ...createDraft(groupId),
    name: expense.name,
    date: toDateInputValue(new Date(expense.paymentDateUtc)),
    currencyCode: expense.currencyCode,
    note: expense.note ?? '',
    category: expense.category ?? TransactionCategory.Other,
    payerMode: single ? 'single' : 'multiple',
    payerId: single ? expense.payerDetails[0].payerId : '',
    amount: single ? money(expense.payerDetails[0].amount) : '',
    payerAmounts: single ? {} : Object.fromEntries(expense.payerDetails.map(payer => [payer.payerId, money(payer.amount)])),
    split: splitFromAssignments(expense.partialsAssignments, memberIds),
    splitStarted: true,
  };
};

/** Editing a recurring payment: the date is its next charge, which can't be in the past (a paused one may lag behind). */
export const draftFromRecurring = (payment: RecurringPayment, memberIds: string[]): ExpenseDraft => {
  const today = toDateInputValue();
  const next = payment.nextChargeDate < today ? today : payment.nextChargeDate;
  return {
    ...draftFromExpense({ ...payment, paymentDateUtc: `${next}T12:00:00` }, payment.groupId, memberIds),
    repeats: payment.frequency,
  };
};

export const draftReducer = (draft: ExpenseDraft, action: DraftAction): ExpenseDraft => {
  switch (action.type) {
    case 'goTo':
      return { ...draft, step: action.step };
    case 'selectGroup':
      // Payers and participants belong to the group, so a different group starts them over.
      return { ...draft, groupId: action.groupId, currencyCode: '', payerId: '', payerAmounts: {}, split: emptySplit(), splitStarted: false };
    case 'update':
      // Receipts belong to single expenses, so they'd be lost on a recurring one: drop them when it starts repeating.
      return { ...draft, ...action.patch, ...(action.patch.repeats != null && { receipts: [] }) };
    case 'setPayerAmount':
      return { ...draft, payerAmounts: { ...draft.payerAmounts, [action.userId]: action.value } };
    case 'startSplit':
      // Only the first time: going back a step and returning keeps what was typed.
      return draft.splitStarted ? draft : { ...draft, split: action.defaultSplit, splitStarted: true };
    case 'setSplitMode':
      return { ...draft, split: { ...draft.split, mode: action.mode, values: action.values ?? {}, rest: 'none', restIncluded: {} } };
    case 'toggleIncluded':
      return { ...draft, split: { ...draft.split, included: { ...draft.split.included, [action.userId]: action.included } } };
    case 'setSplitValue':
      return { ...draft, split: { ...draft.split, values: { ...draft.split.values, [action.userId]: action.value } } };
    case 'setSplitRest':
      return { ...draft, split: { ...draft.split, rest: action.rest } };
    case 'toggleRestIncluded':
      return { ...draft, split: { ...draft.split, restIncluded: { ...draft.split.restIncluded, [action.userId]: action.included } } };
    case 'addReceipts':
      return { ...draft, receipts: [...draft.receipts, ...action.files.map(file => ({ key: crypto.randomUUID(), file }))] };
    case 'removeReceipt':
      return { ...draft, receipts: draft.receipts.filter(receipt => receipt.key !== action.key) };
    case 'removeStoredReceipt':
      return { ...draft, removedReceiptIds: [...draft.removedReceiptIds, action.receiptId] };
  }
};

/** Accepts partially typed decimals such as `12,` or `0.5`, at most two fraction digits. */
export const isAmountInput = (value: string) => /^\d*([.,]\d{0,2})?$/.test(value);
