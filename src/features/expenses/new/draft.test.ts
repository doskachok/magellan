import { buildAssignments, buildPayerDetails } from '../split';
import { SplitMethod, type Transaction } from '../types';
import { TransactionCategory } from '../categories';
import { RecurringFrequency, RecurringStatus, type RecurringPayment } from 'features/recurring/types';
import { toDateInputValue } from 'lib/format';
import { createDraft, draftFromExpense, draftFromRecurring, draftReducer, splitFromAssignments, type ExpenseDraft } from './draft';

const members = ['alice', 'bob', 'carol'];

const expense = (overrides: Partial<Transaction>): Transaction => ({
  id: 'e1',
  ownerId: 'alice',
  name: 'Dinner',
  paymentDateUtc: new Date('2026-10-12T12:00:00').toISOString(),
  currencyCode: 'EUR',
  isSettlement: false,
  note: null,
  isLocked: false,
  receipts: [],
  category: TransactionCategory.Other,
  payerDetails: [{ payerId: 'alice', amount: 30 }],
  partialsAssignments: [],
  partialsAssignmentsTranslated: [],
  ...overrides,
});

// What NewExpensePage sends for a draft.
const roundTrip = (draft: ExpenseDraft) => ({
  payerDetails: buildPayerDetails(draft.payerMode === 'single' ? { [draft.payerId]: draft.amount } : draft.payerAmounts),
  partialsAssignments: buildAssignments(draft.split, members),
});

describe('draftFromExpense', () => {
  it('prefills the details and starts at the first step', () => {
    const draft = draftFromExpense(expense({ note: 'Birthday', category: TransactionCategory.FoodAndDrink }), 'g1', members);

    expect(draft.category).toBe(TransactionCategory.FoodAndDrink);

    expect(draft).toMatchObject({ step: 0, groupId: 'g1', name: 'Dinner', date: '2026-10-12', currencyCode: 'EUR', note: 'Birthday' });
    expect(draft.receipts).toEqual([]);
  });

  it('round-trips an equal split with someone left out', () => {
    const original = expense({
      partialsAssignments: [
        { userId: 'alice', partialAmount: 0, splitMethod: SplitMethod.Equal },
        { userId: 'carol', partialAmount: 0, splitMethod: SplitMethod.Equal },
      ],
    });

    const draft = draftFromExpense(original, 'g1', members);

    expect(draft.split.mode).toBe('equal');
    expect(roundTrip(draft)).toEqual({ payerDetails: original.payerDetails, partialsAssignments: original.partialsAssignments });
  });

  it.each([
    ['amount', SplitMethod.AssignedAmount, [10.5, 19.5]],
    ['percent', SplitMethod.Percentage, [40, 60]],
    ['shares', SplitMethod.Shares, [1, 2]],
  ] as const)('round-trips a %s split', (mode, splitMethod, [first, second]) => {
    const original = expense({
      partialsAssignments: [
        { userId: 'alice', partialAmount: first, splitMethod },
        { userId: 'bob', partialAmount: second, splitMethod },
      ],
    });

    const draft = draftFromExpense(original, 'g1', members);

    expect(draft.split.mode).toBe(mode);
    expect(roundTrip(draft)).toEqual({ payerDetails: original.payerDetails, partialsAssignments: original.partialsAssignments });
  });

  it.each([
    ['equal', SplitMethod.Equal, [0, 0]],
    ['proportional', SplitMethod.Shares, [10, 5]],
  ] as const)('round-trips amounts with the rest split %s', (rest, splitMethod, [first, second]) => {
    const original = expense({
      partialsAssignments: [
        { userId: 'alice', partialAmount: 10, splitMethod: SplitMethod.AssignedAmount },
        { userId: 'bob', partialAmount: 5, splitMethod: SplitMethod.AssignedAmount },
        { userId: 'carol', partialAmount: 3, splitMethod: SplitMethod.AssignedAmount },
        { userId: 'alice', partialAmount: first, splitMethod },
        { userId: 'bob', partialAmount: second, splitMethod },
      ],
    });

    const draft = draftFromExpense(original, 'g1', members);

    expect(draft.split).toMatchObject({ mode: 'amount', rest, restIncluded: { alice: true, bob: true, carol: false } });
    expect(roundTrip(draft)).toEqual({ payerDetails: original.payerDetails, partialsAssignments: original.partialsAssignments });
  });

  it('keeps members without an amount ticked for a proportional rest', () => {
    const original = expense({
      partialsAssignments: [
        { userId: 'alice', partialAmount: 20, splitMethod: SplitMethod.AssignedAmount },
        { userId: 'alice', partialAmount: 20, splitMethod: SplitMethod.Shares },
      ],
    });

    expect(draftFromExpense(original, 'g1', members).split.restIncluded).toEqual({ alice: true, bob: true, carol: true });
  });

  it('round-trips several payers', () => {
    const original = expense({
      payerDetails: [
        { payerId: 'alice', amount: 20 },
        { payerId: 'bob', amount: 12.4 },
      ],
      partialsAssignments: [{ userId: 'carol', partialAmount: 0, splitMethod: SplitMethod.Equal }],
    });

    const draft = draftFromExpense(original, 'g1', members);

    expect(draft.payerMode).toBe('multiple');
    expect(roundTrip(draft).payerDetails).toEqual(original.payerDetails);
  });

  describe('keeps the picked calendar day', () => {
    const originalTz = process.env.TZ;
    afterEach(() => {
      process.env.TZ = originalTz;
    });

    it.each(['Pacific/Kiritimati', 'Pacific/Pago_Pago', 'Europe/Kyiv'])('in %s', timeZone => {
      process.env.TZ = timeZone;
      // Created the way NewExpensePage sends dates: local noon of the chosen day.
      const paymentDateUtc = new Date('2026-10-12T12:00:00').toISOString();

      expect(draftFromExpense(expense({ paymentDateUtc }), 'g1', members).date).toBe('2026-10-12');
    });
  });
});

describe('draftReducer receipts', () => {
  const file = (name: string) => new File(['x'], name, { type: 'image/png' });

  it('adds and removes pending receipts', () => {
    const start = draftFromExpense(expense({}), 'g1', members);
    const added = draftReducer(start, { type: 'addReceipts', files: [file('a.png'), file('b.png')] });

    expect(added.receipts.map(receipt => receipt.file.name)).toEqual(['a.png', 'b.png']);

    const removed = draftReducer(added, { type: 'removeReceipt', key: added.receipts[0].key });
    expect(removed.receipts.map(receipt => receipt.file.name)).toEqual(['b.png']);
  });

  it('marks stored receipts for removal on save', () => {
    const start = draftFromExpense(expense({}), 'g1', members);

    expect(draftReducer(start, { type: 'removeStoredReceipt', receiptId: 'r1' }).removedReceiptIds).toEqual(['r1']);
  });
});

describe('createDraft', () => {
  it('starts as Other', () => {
    expect(createDraft('g1').category).toBe(TransactionCategory.Other);
  });
});

describe('draftFromRecurring', () => {
  const recurring = (overrides: Partial<RecurringPayment>): RecurringPayment => ({
    id: 'r1',
    groupId: 'g1',
    ownerId: 'alice',
    name: 'Netflix',
    note: null,
    category: TransactionCategory.Other,
    currencyCode: 'EUR',
    frequency: RecurringFrequency.Monthly,
    status: RecurringStatus.Active,
    anchorDate: '2099-01-15',
    nextChargeDate: '2099-01-15',
    totalAmount: 18,
    isLocked: false,
    payerDetails: [{ payerId: 'alice', amount: 18 }],
    partialsAssignments: [
      { userId: 'alice', partialAmount: 0, splitMethod: SplitMethod.Equal },
      { userId: 'bob', partialAmount: 0, splitMethod: SplitMethod.Equal },
    ],
    ...overrides,
  });

  it('round-trips the template and keeps the frequency', () => {
    const original = recurring({});
    const draft = draftFromRecurring(original, members);

    expect(draft.repeats).toBe(RecurringFrequency.Monthly);
    expect(draft.date).toBe('2099-01-15');
    expect(draft.groupId).toBe('g1');
    expect(roundTrip({ ...draft, payerId: 'alice' })).toEqual({
      payerDetails: original.payerDetails,
      partialsAssignments: original.partialsAssignments,
    });
  });

  it('moves a next charge in the past up to today', () => {
    expect(draftFromRecurring(recurring({ nextChargeDate: '2020-01-15' }), members).date).toBe(toDateInputValue());
  });
});

describe('draftReducer repeats', () => {
  it('starts as a one-off and drops picked receipts once it repeats', () => {
    const start = draftReducer(createDraft('g1'), { type: 'addReceipts', files: [new File(['x'], 'a.png')] });
    expect(start.repeats).toBeNull();

    const repeating = draftReducer(start, { type: 'update', patch: { repeats: RecurringFrequency.Weekly } });
    expect(repeating.repeats).toBe(RecurringFrequency.Weekly);
    expect(repeating.receipts).toEqual([]);
  });
});

describe('default split', () => {
  const byShares = splitFromAssignments(
    [
      { userId: 'alice', partialAmount: 2, splitMethod: SplitMethod.Shares },
      { userId: 'bob', partialAmount: 1.5, splitMethod: SplitMethod.Shares },
    ],
    members,
  );

  it('fills in a new expense, leaving out members without a share', () => {
    const draft = draftReducer(createDraft('g1'), { type: 'startSplit', defaultSplit: byShares });

    expect(roundTrip(draft).partialsAssignments).toEqual([
      { userId: 'alice', partialAmount: 2, splitMethod: SplitMethod.Shares },
      { userId: 'bob', partialAmount: 1.5, splitMethod: SplitMethod.Shares },
    ]);
  });

  it('does not overwrite what was typed, until another group is picked', () => {
    let draft = draftReducer(createDraft('g1'), { type: 'startSplit', defaultSplit: byShares });
    draft = draftReducer(draft, { type: 'setSplitValue', userId: 'bob', value: '4' });
    draft = draftReducer(draft, { type: 'startSplit', defaultSplit: byShares });
    expect(draft.split.values).toEqual({ alice: '2', bob: '4' });

    draft = draftReducer(draft, { type: 'selectGroup', groupId: 'g2' });
    draft = draftReducer(draft, { type: 'startSplit', defaultSplit: byShares });
    expect(draft.split.values).toEqual({ alice: '2', bob: '1.5' });
  });

  it('never touches the split of an expense being edited', () => {
    const draft = draftFromExpense(
      expense({ partialsAssignments: [{ userId: 'carol', partialAmount: 0, splitMethod: SplitMethod.Equal }] }),
      'g1',
      members,
    );

    expect(draftReducer(draft, { type: 'startSplit', defaultSplit: byShares })).toBe(draft);
  });
});
