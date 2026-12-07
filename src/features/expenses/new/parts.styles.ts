import styled from 'styled-components';

export const StepHeading = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.space(1)};

  h2 {
    font-size: ${({ theme }) => theme.font.size.lg};
    font-weight: ${({ theme }) => theme.font.weight.semibold};
  }

  p {
    color: ${({ theme }) => theme.colors.textMuted};
  }
`;

const NOTICE_COLORS = {
  positive: ['positive', 'positiveSoft'],
  negative: ['negative', 'negativeSoft'],
  neutral: ['textMuted', 'surfaceMuted'],
} as const;

/** Status line under a step: `neutral` for work in progress, `negative` only once errors are shown. */
export const Notice = styled.p<{ $tone: keyof typeof NOTICE_COLORS }>`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.space(2)};
  padding: ${({ theme }) => theme.space(3, 4)};
  border-radius: ${({ theme }) => theme.radius.md};
  background: ${({ theme, $tone }) => theme.colors[NOTICE_COLORS[$tone][1]]};
  color: ${({ theme, $tone }) => theme.colors[NOTICE_COLORS[$tone][0]]};
  font-size: ${({ theme }) => theme.font.size.sm};
  font-weight: ${({ theme }) => theme.font.weight.semibold};
`;

/** `<details>` whose summary shows the defaults, so they stay visible without a field each. */
export const Disclosure = styled.details`
  summary {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: ${({ theme }) => theme.space(3)};
    min-height: ${({ theme }) => theme.layout.touchTarget};
    font-weight: ${({ theme }) => theme.font.weight.semibold};
    list-style: none;
    cursor: pointer;
  }

  summary::-webkit-details-marker {
    display: none;
  }

  summary > svg {
    flex-shrink: 0;
  }

  &[open] > summary {
    margin-bottom: ${({ theme }) => theme.space(4)};
  }

  &[open] > summary > svg {
    transform: rotate(180deg);
  }
`;

export const FooterActions = styled.div`
  display: grid;
  grid-template-columns: 1fr 2fr;
  gap: ${({ theme }) => theme.space(3)};
`;

export const Radio = styled.input.attrs({ type: 'radio' })`
  width: 22px;
  height: 22px;
  margin: 0;
  accent-color: ${({ theme }) => theme.colors.brand};
`;

export const Checkbox = styled.input.attrs({ type: 'checkbox' })`
  width: 22px;
  height: 22px;
  margin: 0;
  accent-color: ${({ theme }) => theme.colors.brand};
`;

/** Full-width clickable row wrapping a radio or checkbox so the whole row is the touch target. */
export const ChoiceRow = styled.label`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.space(3)};
  min-height: 60px;
  padding: ${({ theme }) => theme.space(2, 4)};
  cursor: pointer;

  & + & {
    border-top: 1px solid ${({ theme }) => theme.colors.border};
  }
`;

export const RowName = styled.span`
  flex: 1;
  min-width: 0;
  overflow: hidden;
  font-weight: ${({ theme }) => theme.font.weight.semibold};
  white-space: nowrap;
  text-overflow: ellipsis;
`;

export const RowAmount = styled.span<{ $muted?: boolean }>`
  font-variant-numeric: tabular-nums;
  color: ${({ theme, $muted }) => ($muted ? theme.colors.textMuted : theme.colors.text)};
`;

export const RowSubtitle = styled.span`
  display: block;
  font-size: ${({ theme }) => theme.font.size.sm};
  font-weight: ${({ theme }) => theme.font.weight.regular};
  font-variant-numeric: tabular-nums;
  color: ${({ theme }) => theme.colors.textMuted};
`;
