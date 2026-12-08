import { useEffect, type ReactNode } from 'react';
import { NavLink, useMatch, useNavigate } from 'react-router';
import { ArrowLeft, Plus, UserRound, UsersRound } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import styled from 'styled-components';

import { openKeyboardEarly } from 'lib/keyboard';
import { routes } from 'lib/routes';
import { setNavDirection } from 'lib/viewTransitions';
import { IconButton } from './IconButton';
import { Content, Footer } from './Layout.styles';

const Root = styled.div<{ $withNav: boolean; $pinned: boolean }>`
  display: flex;
  flex-direction: column;
  min-height: 100%;
  background: ${({ theme }) => theme.colors.background};
  padding-bottom: ${({ theme, $withNav }) =>
    $withNav ? `calc(${theme.layout.bottomNavHeight} + env(safe-area-inset-bottom))` : 'env(safe-area-inset-bottom)'};

  /* Fills only the part of the screen the keyboard leaves visible, so the bars stay on it; the body scrolls. */
  ${({ $pinned }) =>
    $pinned &&
    `
    position: fixed;
    top: var(--visible-top, 0);
    right: 0;
    left: 0;
    height: var(--visible-height, 100%);
    min-height: 0;

    & > main {
      min-height: 0;
      overflow-y: auto;
      overscroll-behavior: contain;
    }
  `}
`;

/** Tracks the visual viewport, which iOS shrinks and pans for the keyboard while the layout viewport stays put. */
const useVisibleViewport = (enabled: boolean) => {
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!enabled || !viewport) return;
    const style = document.documentElement.style;
    const sync = () => {
      style.setProperty('--visible-top', `${viewport.offsetTop}px`);
      style.setProperty('--visible-height', `${viewport.height}px`);
    };
    sync();
    viewport.addEventListener('resize', sync);
    viewport.addEventListener('scroll', sync);
    return () => {
      viewport.removeEventListener('resize', sync);
      viewport.removeEventListener('scroll', sync);
      style.removeProperty('--visible-top');
      style.removeProperty('--visible-height');
    };
  }, [enabled]);
};

const Bar = styled.header<{ $plain: boolean }>`
  position: sticky;
  top: 0;
  z-index: 10;
  padding-top: env(safe-area-inset-top);
  background: ${({ theme, $plain }) => ($plain ? theme.colors.surface : theme.colors.brand)};
  color: ${({ theme, $plain }) => ($plain ? theme.colors.text : theme.colors.onBrand)};
  view-transition-name: top-bar;

  /* The global blue ring disappears on brand green. */
  :focus-visible {
    outline-color: ${({ theme, $plain }) => ($plain ? theme.colors.focus : theme.colors.onBrand)};
  }
`;

const BarInner = styled.div`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.space(1)};
  max-width: ${({ theme }) => theme.layout.maxWidth};
  height: ${({ theme }) => theme.layout.topBarHeight};
  margin: 0 auto;
  padding: ${({ theme }) => theme.space(0, 2)};
`;

const Center = styled.div`
  display: flex;
  flex: 1;
  justify-content: center;
  min-width: 0;
`;

const HiddenTitle = styled.h1`
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
`;

const BarTitle = styled.h1<{ $indent: boolean }>`
  flex: 1;
  min-width: 0;
  padding-left: ${({ theme, $indent }) => ($indent ? theme.space(2) : 0)};
  overflow: hidden;
  font-size: ${({ theme }) => theme.font.size.lg};
  font-weight: ${({ theme }) => theme.font.weight.semibold};
  white-space: nowrap;
  text-overflow: ellipsis;
`;

const Actions = styled.div`
  display: flex;
  align-items: center;
`;

interface TopBarProps {
  title: string;
  /** Route to go back to; `true` uses browser history. Omit for top-level screens. */
  back?: string | true;
  /** Replaces the default back arrow, e.g. an ✕ that cancels a flow. */
  backIcon?: ReactNode;
  backLabel?: string;
  actions?: ReactNode;
  /** White bar instead of brand green. */
  plain?: boolean;
  /** Shown in the middle instead of the title, which then stays for screen readers only. */
  center?: ReactNode;
}

export const TopBar = ({ title, back, backIcon, backLabel, actions, plain = false, center }: TopBarProps) => {
  const navigate = useNavigate();
  const { t } = useTranslation();

  const handleBack = () => {
    // Going back in history is a popstate, which already marks the transition as backwards.
    if (back === true) navigate(-1);
    else if (back) {
      setNavDirection('back');
      void navigate(back, { viewTransition: true });
    }
  };

  return (
    <Bar $plain={plain} data-top-fill={plain ? 'surface' : 'brand'}>
      <BarInner>
        {back && (
          <IconButton
            tone={plain ? 'default' : 'onBrand'}
            label={backLabel ?? t('back')}
            icon={backIcon ?? <ArrowLeft size={22} />}
            onClick={handleBack}
          />
        )}
        {center ? (
          <>
            <HiddenTitle>{title}</HiddenTitle>
            <Center>{center}</Center>
          </>
        ) : (
          <BarTitle $indent={!back}>{title}</BarTitle>
        )}
        {actions && <Actions>{actions}</Actions>}
      </BarInner>
    </Bar>
  );
};

interface ScreenProps {
  topBar: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  withNav?: boolean;
  /** Keeps the top bar and footer on screen while the keyboard is up; the content scrolls between them. */
  pinned?: boolean;
}

export const Screen = ({ topBar, children, footer, withNav = false, pinned = false }: ScreenProps) => {
  useVisibleViewport(pinned);
  return (
    <Root $withNav={withNav} $pinned={pinned}>
      {topBar}
      <Content>{children}</Content>
      {footer && <Footer>{footer}</Footer>}
      {withNav && <BottomNav />}
    </Root>
  );
};

const Nav = styled.nav`
  position: fixed;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 20;
  padding-bottom: env(safe-area-inset-bottom);
  background: ${({ theme }) => theme.colors.surface};
  border-top: 1px solid ${({ theme }) => theme.colors.border};
  view-transition-name: bottom-nav;
`;

const NavList = styled.ul`
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  max-width: ${({ theme }) => theme.layout.maxWidth};
  height: ${({ theme }) => theme.layout.bottomNavHeight};
  margin: 0 auto;
  padding: 0;
  list-style: none;
`;

const NavItem = styled(NavLink)`
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  height: 100%;

  & > svg,
  & > span:first-child {
    height: 28px;
  }
  color: ${({ theme }) => theme.colors.textMuted};
  font-size: ${({ theme }) => theme.font.size.xs};
  font-weight: ${({ theme }) => theme.font.weight.semibold};
  text-decoration: none;
  transition: color ${({ theme }) => theme.motion.fast};

  & > svg {
    transition: transform ${({ theme }) => theme.motion.spring};
  }

  &:active > svg {
    transform: scale(0.85);
  }

  &.active {
    color: ${({ theme }) => theme.colors.brand};
  }

  &.active > svg {
    transform: translateY(-2px);
  }
`;

const AddItem = styled(NavItem)`
  color: ${({ theme }) => theme.colors.brand};

  span:first-child {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 40px;
    height: 28px;
    border-radius: ${({ theme }) => theme.radius.pill};
    background: ${({ theme }) => theme.colors.brand};
    color: ${({ theme }) => theme.colors.onBrand};
    transition: transform ${({ theme }) => theme.motion.spring}, background ${({ theme }) => theme.motion.fast};
  }

  &:hover span:first-child {
    background: ${({ theme }) => theme.colors.brandHover};
  }

  &:active span:first-child {
    transform: scale(0.9);
  }
`;

const BottomNav = () => {
  const { t } = useTranslation();
  // Adding an expense from inside a group pre-selects that group.
  const groupMatch = useMatch(`${routes.groups}/:groupId/*`);
  const groupId = groupMatch?.params.groupId;
  const contextualGroupId = groupId && groupId !== 'new' ? groupId : undefined;

  return (
    <Nav aria-label={t('mainNavigation')}>
      <NavList>
        <li>
          <NavItem to={routes.groups} viewTransition onClick={() => setNavDirection('tab')}>
            <UsersRound size={22} aria-hidden />
            {t('groups')}
          </NavItem>
        </li>
        <li>
          <AddItem to={routes.newExpense(contextualGroupId)} viewTransition onClick={() => openKeyboardEarly('decimal')}>
            <span aria-hidden>
              <Plus size={20} />
            </span>
            <span>{t('addExpense')}</span>
          </AddItem>
        </li>
        <li>
          <NavItem to={routes.account} viewTransition onClick={() => setNavDirection('tab')}>
            <UserRound size={22} aria-hidden />
            {t('account')}
          </NavItem>
        </li>
      </NavList>
    </Nav>
  );
};
