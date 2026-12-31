import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertCircle, CheckCircle2, CircleDashed } from 'lucide-react';
import toast from 'react-hot-toast';

import { Avatar, Button, Card, Muted, Section, SegmentedControl, Stack } from 'components';
import { getFileUrl } from 'lib/config';
import { useDebouncedValue } from 'lib/useDebouncedValue';
import { usePreviewSplitQuery } from 'features/expenses/api';
import { createDraft, splitFromAssignments } from 'features/expenses/new/draft';
import { AmountInput } from 'features/expenses/new/parts';
import { ChoiceRow, Notice, RowName } from 'features/expenses/new/parts.styles';
import { useIssueText } from 'features/expenses/new/useIssueText';
import { buildAssignments, type SplitMode } from 'features/expenses/split';
import { getDisplayName } from 'features/users/types';
import { useSetDefaultSplitMutation } from '../api';
import type { Group } from '../types';

/** Fixed amounts are left out: they only fit an expense of one particular size. */
const DEFAULT_MODES: SplitMode[] = ['equal', 'percent', 'shares'];

/** The split new expenses in the group start with. Remounted by its key when the stored one changes. */
export const DefaultSplitSection = ({ group }: { group: Group }) => {
  const { t } = useTranslation('groups');
  const { t: te } = useTranslation('expenses');
  const issueText = useIssueText();
  const [setDefaultSplit, { isLoading: isSaving }] = useSetDefaultSplitMutation();

  const memberIds = useMemo(() => group.participants.map(member => member.id), [group]);
  const [saved] = useState(() =>
    group.defaultSplit?.length ? splitFromAssignments(group.defaultSplit, memberIds) : createDraft().split,
  );
  const [split, setSplit] = useState(saved);
  const isEqual = split.mode === 'equal';

  // Whether it adds up is the API's call, as for an expense; the amount doesn't matter for percent and shares.
  const request = useMemo(
    () => ({
      payerDetails: [{ payerId: memberIds[0] ?? '', amount: 100 }],
      partialsAssignments: buildAssignments(split, memberIds),
    }),
    [split, memberIds],
  );
  const previewed = useDebouncedValue(request, 250);
  const { data: preview, isFetching } = usePreviewSplitQuery(previewed, { skip: isEqual || previewed.partialsAssignments.length === 0 });

  const isEmpty = request.partialsAssignments.length === 0;
  const issue = isEmpty ? ({ kind: 'noParticipants' } as const) : preview?.issue;
  const isValid = isEqual || (!isEmpty && previewed === request && !isFetching && issue === null);
  const isChanged = JSON.stringify(request.partialsAssignments) !== JSON.stringify(buildAssignments(saved, memberIds));
  const tone = isValid ? 'positive' : issue && !isEmpty ? 'negative' : 'neutral';
  const NoticeIcon = { positive: CheckCircle2, negative: AlertCircle, neutral: CircleDashed }[tone];

  const save = async () => {
    const result = await setDefaultSplit({ groupId: group.id, partialsAssignments: isEqual ? [] : request.partialsAssignments });
    if (!('error' in result)) toast.success(t('defaultSplitSaved'));
  };

  return (
    <Section title={t('defaultSplit')}>
      <Stack>
        <Muted>{t('defaultSplitHint')}</Muted>
        <SegmentedControl
          label={t('defaultSplit')}
          value={split.mode}
          onChange={mode => setSplit({ ...split, mode, values: mode === saved.mode ? saved.values : {} })}
          options={DEFAULT_MODES.map(value => ({ value, label: te(`mode_${value}`) }))}
        />
        {!isEqual && (
          <>
            <Card>
              {group.participants.map(member => {
                const name = getDisplayName(member);
                return (
                  <ChoiceRow key={member.id} as="div">
                    <Avatar name={name} src={getFileUrl(member.avatarId)} size={36} />
                    <RowName>{name}</RowName>
                    <AmountInput
                      label={te(`valueFor_${split.mode}`, { name })}
                      placeholder={split.mode === 'percent' ? '0 %' : '0'}
                      value={split.values[member.id] ?? ''}
                      onValueChange={value => setSplit({ ...split, values: { ...split.values, [member.id]: value } })}
                    />
                  </ChoiceRow>
                );
              })}
            </Card>
            <Notice $tone={tone} role="status">
              <NoticeIcon size={18} aria-hidden />
              {issue ? issueText(issue, split, 100, group.currencyCode) : isValid ? te('splitBalanced') : te('splitChecking')}
            </Notice>
          </>
        )}
        {(isChanged || isSaving) && (
          <Button fullWidth disabled={!isValid} loading={isSaving} onClick={() => void save()}>
            {t('saveDefaultSplit')}
          </Button>
        )}
      </Stack>
    </Section>
  );
};
