import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router';
import { Link2Off } from 'lucide-react';
import styled from 'styled-components';

import { Avatar, Button, Card, EmptyState, Muted, PageSpinner, Screen, Section, TopBar } from 'components';
import { getFileUrl } from 'lib/config';
import { routes } from 'lib/routes';
import { getDisplayName } from 'features/users/types';
import { ChoiceRow, Radio, RowName, RowSubtitle } from 'features/expenses/new/parts.styles';
import { useGetInviteQuery, useJoinGroupMutation } from './api';

const Hero = styled(Card)`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: ${({ theme }) => theme.space(2)};
  text-align: center;
`;

const NEW_MEMBER = '';

/** Where an invite link lands: pick "I'm Eve" or join as someone new. */
const JoinGroupPage = () => {
  const { t } = useTranslation('groups');
  const navigate = useNavigate();
  const { token = '' } = useParams();
  const [searchParams] = useSearchParams();
  const { data: invite, isLoading, isError } = useGetInviteQuery(token);
  const [joinGroup, { isLoading: isJoining }] = useJoinGroupMutation();
  const [choice, setChoice] = useState(searchParams.get('as') ?? NEW_MEMBER);

  const join = async () => {
    const result = await joinGroup({ token, placeholderId: choice || undefined });
    if ('data' in result && result.data) navigate(routes.group(result.data), { replace: true });
  };

  const topBar = <TopBar title={t('joinTitle')} back={routes.groups} />;

  if (isLoading) return <Screen topBar={topBar}><PageSpinner /></Screen>;
  if (isError || !invite) {
    return (
      <Screen topBar={topBar}>
        <EmptyState icon={<Link2Off size={28} />} title={t('inviteInvalidTitle')} description={t('inviteInvalidDescription')} />
      </Screen>
    );
  }
  if (invite.isMember) return <Navigate to={routes.group(invite.groupId)} replace />;

  // A hint for a placeholder someone already took over falls back to joining as new.
  const selected = invite.placeholders.some(p => p.id === choice) ? choice : NEW_MEMBER;

  return (
    <Screen
      topBar={topBar}
      footer={
        <Button fullWidth loading={isJoining} onClick={() => void join()}>
          {t('joinGroup', { name: invite.name })}
        </Button>
      }
    >
      <Hero $padded>
        <Avatar name={invite.name} src={getFileUrl(invite.avatarId)} size={64} />
        <h2>{invite.name}</h2>
        <Muted>{t('memberCount', { count: invite.memberCount })}</Muted>
      </Hero>

      {invite.placeholders.length > 0 && (
        <Section title={t('whoAreYou')}>
          <Card role="radiogroup" aria-label={t('whoAreYou')}>
            {invite.placeholders.map(placeholder => (
              <ChoiceRow key={placeholder.id}>
                <Avatar name={getDisplayName(placeholder)} size={36} />
                <RowName>
                  {t('iAm', { name: getDisplayName(placeholder) })}
                  <RowSubtitle>{t('iAmHint')}</RowSubtitle>
                </RowName>
                <Radio name="who" checked={selected === placeholder.id} onChange={() => setChoice(placeholder.id)} />
              </ChoiceRow>
            ))}
            <ChoiceRow>
              <RowName>{t('iAmNew')}</RowName>
              <Radio name="who" checked={selected === NEW_MEMBER} onChange={() => setChoice(NEW_MEMBER)} />
            </ChoiceRow>
          </Card>
        </Section>
      )}
    </Screen>
  );
};

export default JoinGroupPage;
