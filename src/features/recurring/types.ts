import type { TransactionCategory } from 'features/expenses/categories';
import type { CreateTransaction, PartialAssignment, PayerDetail } from 'features/expenses/types';

/** Mirrors the backend `RecurringFrequency` enum. */
export enum RecurringFrequency {
  Weekly = 0,
  Monthly = 1,
  Yearly = 2,
}

/** Mirrors the backend `RecurringStatus` enum. */
export enum RecurringStatus {
  Active = 0,
  Paused = 1,
  Stopped = 2,
}

export const FREQUENCIES = [RecurringFrequency.Weekly, RecurringFrequency.Monthly, RecurringFrequency.Yearly] as const;

export interface RecurringPayment {
  id: string;
  groupId: string;
  ownerId: string;
  name: string;
  note?: string | null;
  category: TransactionCategory;
  currencyCode: string;
  frequency: RecurringFrequency;
  status: RecurringStatus;
  /** `yyyy-mm-dd`: every charge is counted from this day. */
  anchorDate: string;
  /** `yyyy-mm-dd`: the next charge not added yet. */
  nextChargeDate: string;
  totalAmount: number;
  /** Someone in the split left the group: it can't be resumed until the split is edited. */
  isLocked: boolean;
  payerDetails: PayerDetail[];
  partialsAssignments: PartialAssignment[];
}

/** `paymentDateUtc` is the first charge (the next one when editing), sent as noon UTC. */
export interface CreateRecurringPayment extends CreateTransaction {
  frequency: RecurringFrequency;
}

export interface UpdateRecurringPayment extends CreateRecurringPayment {
  id: string;
}

export type RecurringAction = 'pause' | 'resume' | 'stop';
