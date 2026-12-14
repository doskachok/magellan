import { api, ApiTag } from 'store/api';
import { expenseTags } from 'features/expenses/api';
import type { CreateRecurringPayment, RecurringAction, RecurringPayment, UpdateRecurringPayment } from './types';

/** Saving or resuming may add expenses right away, so the expense caches go too. */
const recurringTags = (groupId: string, id?: string) => [
  { type: ApiTag.RecurringPayments, id: groupId },
  ...(id ? [{ type: ApiTag.RecurringPayments, id }] : []),
  ...expenseTags(groupId),
];

export const recurringApi = api.injectEndpoints({
  endpoints: build => ({
    getRecurringPayments: build.query<RecurringPayment[], string>({
      query: groupId => `recurring-payments?groupId=${groupId}`,
      providesTags: (_result, _error, groupId) => [{ type: ApiTag.RecurringPayments, id: groupId }],
    }),
    getRecurringPayment: build.query<RecurringPayment, string>({
      query: id => `recurring-payments/${id}`,
      providesTags: (_result, _error, id) => [{ type: ApiTag.RecurringPayments, id }],
    }),
    createRecurringPayment: build.mutation<RecurringPayment, CreateRecurringPayment>({
      query: body => ({ url: 'recurring-payments', method: 'POST', body }),
      invalidatesTags: (_result, _error, { groupId }) => recurringTags(groupId),
    }),
    updateRecurringPayment: build.mutation<RecurringPayment, UpdateRecurringPayment>({
      query: body => ({ url: 'recurring-payments', method: 'PUT', body }),
      invalidatesTags: (_result, _error, { id, groupId }) => recurringTags(groupId, id),
    }),
    changeRecurringStatus: build.mutation<RecurringPayment, { id: string; groupId: string; action: RecurringAction }>({
      query: ({ id, action }) => ({ url: `recurring-payments/${id}/${action}`, method: 'POST' }),
      invalidatesTags: (_result, _error, { id, groupId }) => recurringTags(groupId, id),
    }),
  }),
});

export const {
  useGetRecurringPaymentsQuery,
  useGetRecurringPaymentQuery,
  useCreateRecurringPaymentMutation,
  useUpdateRecurringPaymentMutation,
  useChangeRecurringStatusMutation,
} = recurringApi;
