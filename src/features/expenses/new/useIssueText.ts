import { useTranslation } from 'react-i18next';

import { formatMoney } from 'lib/format';
import type { SplitIssue, SplitState } from '../split';

/** Words for the API's verdict. Only wording is chosen here; every number comes from the API. */
export const useIssueText = () => {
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
