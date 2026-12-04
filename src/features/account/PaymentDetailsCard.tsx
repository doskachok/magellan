import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';

import { Button, Card, Section, Stack, TextField } from 'components';
import { getFieldErrors } from 'store/errors';
import { useGetPaymentDetailsQuery, useUpdatePaymentDetailsMutation } from 'features/users/api';
import type { PaymentDetails, User } from 'features/users/types';

const PaymentForm = ({ user, details }: { user: User; details: PaymentDetails }) => {
  const { t } = useTranslation('account');
  const [updatePaymentDetails, { isLoading, error }] = useUpdatePaymentDetailsMutation();
  const fieldErrors = getFieldErrors(error);

  const {
    register,
    handleSubmit,
    reset,
    formState: { isDirty },
  } = useForm<PaymentDetails>({ defaultValues: { paymentLink: details.paymentLink ?? '', paymentNote: details.paymentNote ?? '' } });

  const onSubmit = async (form: PaymentDetails) => {
    const result = await updatePaymentDetails({ userId: user.id, ...form });
    if ('error' in result) return;
    reset(form);
    toast.success(t('paymentSaved'));
  };

  return (
    <Card $padded as="form" onSubmit={handleSubmit(onSubmit)} noValidate>
      <Stack>
        <TextField
          label={t('paymentLink')}
          hint={t('paymentLinkHint')}
          placeholder="https://revolut.me/…"
          inputMode="url"
          autoComplete="off"
          error={fieldErrors.paymentLink}
          {...register('paymentLink')}
        />
        <TextField
          label={t('paymentNote')}
          hint={t('paymentNoteHint')}
          maxLength={200}
          autoComplete="off"
          error={fieldErrors.paymentNote}
          {...register('paymentNote')}
        />
        <Button type="submit" fullWidth disabled={!isDirty} loading={isLoading}>
          {t('saveChanges')}
        </Button>
      </Stack>
    </Card>
  );
};

/** How others in your groups can pay you back. */
export const PaymentDetailsCard = ({ user }: { user: User }) => {
  const { t } = useTranslation('account');
  const { data: details } = useGetPaymentDetailsQuery(user.id);

  return <Section title={t('paymentTitle')}>{details && <PaymentForm user={user} details={details} />}</Section>;
};
