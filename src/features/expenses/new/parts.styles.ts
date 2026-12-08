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

export const VisuallyHidden = styled.span`
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
`;

/** Step 1 body: amount and title centred in the space above the footer. */
export const Composer = styled.div`
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: ${({ theme }) => theme.space(2.5)};
  min-height: 320px;
`;

export const AmountRow = styled.div`
  display: flex;
  align-items: baseline;
  justify-content: center;
  gap: ${({ theme }) => theme.space(1.5)};
  max-width: 100%;
`;

export const CurrencyButton = styled.button`
  min-width: ${({ theme }) => theme.layout.touchTarget};
  min-height: ${({ theme }) => theme.layout.touchTarget};
  padding: 0;
  border: none;
  border-radius: ${({ theme }) => theme.radius.sm};
  background: none;
  font: inherit;
  font-size: 30px;
  font-weight: ${({ theme }) => theme.font.weight.semibold};
  color: ${({ theme }) => theme.colors.textMuted};
  cursor: pointer;
`;

const bigAmount = (length: number) => (length <= 6 ? '64px' : length <= 8 ? '52px' : '42px');

export const BigAmountInput = styled.input<{ $length: number }>`
  /* Sized to its text, so the currency symbol stays next to the number. */
  width: ${({ $length }) => `${Math.max($length, 1) + 0.5}ch`};
  max-width: 100%;
  padding: 0;
  border: none;
  outline: none;
  background: none;
  font: inherit;
  font-size: ${({ $length }) => bigAmount($length)};
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  letter-spacing: -0.02em;
  line-height: 1.1;
  color: ${({ theme }) => theme.colors.text};
  caret-color: ${({ theme }) => theme.colors.brand};

  &::placeholder {
    color: ${({ theme }) => theme.colors.textDisabled};
  }
`;

export const BigAmount = styled.span<{ $length: number }>`
  font-size: ${({ $length }) => bigAmount($length)};
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  letter-spacing: -0.02em;
  line-height: 1.1;
`;

export const FieldError = styled.p`
  font-size: ${({ theme }) => theme.font.size.sm};
  font-weight: ${({ theme }) => theme.font.weight.semibold};
  color: ${({ theme }) => theme.colors.negative};
  text-align: center;
`;

export const MutedLine = styled.p`
  font-size: ${({ theme }) => theme.font.size.sm};
  color: ${({ theme }) => theme.colors.textMuted};
  text-align: center;
`;

export const TitleInput = styled.textarea<{ $invalid: boolean }>`
  width: 100%;
  margin-top: ${({ theme }) => theme.space(2)};
  padding: ${({ theme }) => theme.space(2, 1)};
  border: none;
  border-bottom: 2px solid ${({ theme, $invalid }) => ($invalid ? theme.colors.negative : 'transparent')};
  border-radius: 0;
  outline: none;
  resize: none;
  field-sizing: content;
  background: none;
  font: inherit;
  font-size: 18px;
  line-height: 1.35;
  text-align: center;
  color: ${({ theme }) => theme.colors.text};
  transition: border-color ${({ theme }) => theme.motion.fast};

  &:not(:placeholder-shown) {
    font-weight: ${({ theme }) => theme.font.weight.semibold};
  }

  &:focus {
    border-bottom-color: ${({ theme, $invalid }) => ($invalid ? theme.colors.negative : theme.colors.brand)};
  }

  &::placeholder {
    color: ${({ theme }) => theme.colors.textMuted};
  }
`;

export const Chips = styled.div`
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: ${({ theme }) => theme.space(2)};
  padding-top: ${({ theme }) => theme.space(2)};
`;

type ChipTone = 'default' | 'filled' | 'error';

/** Small pill for a default the user rarely changes; `filled` once it differs from the default. */
export const Chip = styled.button<{ $tone: ChipTone }>`
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: ${({ theme }) => theme.space(1.5)};
  min-width: ${({ theme }) => theme.layout.touchTarget};
  height: ${({ theme }) => theme.layout.touchTarget};
  padding: ${({ theme }) => theme.space(0, 3.5)};
  border: 1px solid
    ${({ theme, $tone }) => ({ default: theme.colors.border, filled: theme.colors.brandSoft, error: theme.colors.negative })[$tone]};
  border-radius: ${({ theme }) => theme.radius.pill};
  background: ${({ theme, $tone }) => ({ default: theme.colors.surface, filled: theme.colors.brandSoft, error: theme.colors.negativeSoft })[$tone]};
  font: inherit;
  font-size: 13px;
  font-weight: ${({ theme }) => theme.font.weight.semibold};
  color: ${({ theme, $tone }) => ({ default: theme.colors.text, filled: theme.colors.brandPressed, error: theme.colors.negative })[$tone]};
  cursor: pointer;
  transition: transform ${({ theme }) => theme.motion.fast};

  &:active {
    transform: scale(0.97);
  }

  /* The date chip is a label over a native date input, so tapping it opens the system picker. */
  input {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    opacity: 0;
    cursor: pointer;
  }
`;

/** The group in the step 1 header: tappable while it can still change. */
export const GroupPill = styled.button<{ $state: 'set' | 'missing' | 'error' | 'fixed' }>`
  display: inline-flex;
  align-items: center;
  gap: ${({ theme }) => theme.space(1.5)};
  max-width: 100%;
  min-width: 0;
  height: 36px;
  padding: ${({ theme, $state }) => ($state === 'fixed' ? theme.space(0, 2) : theme.space(0, 3, 0, 3.5))};
  border: ${({ theme, $state }) =>
    $state === 'missing' ? `1.5px dashed ${theme.colors.borderStrong}` : $state === 'error' ? `1.5px dashed ${theme.colors.negative}` : 'none'};
  border-radius: ${({ theme }) => theme.radius.pill};
  background: ${({ theme, $state }) => ($state === 'set' ? theme.colors.surfaceMuted : 'transparent')};
  font: inherit;
  font-size: ${({ theme }) => theme.font.size.sm};
  font-weight: ${({ theme }) => theme.font.weight.semibold};
  color: ${({ theme, $state }) => ({ set: theme.colors.text, fixed: theme.colors.text, missing: theme.colors.brand, error: theme.colors.negative })[$state]};
  cursor: ${({ $state }) => ($state === 'fixed' ? 'default' : 'pointer')};

  span {
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  svg {
    flex-shrink: 0;
  }
`;

export const StepCount = styled.span`
  width: ${({ theme }) => theme.layout.touchTarget};
  flex-shrink: 0;
  font-size: ${({ theme }) => theme.font.size.xs};
  font-weight: ${({ theme }) => theme.font.weight.semibold};
  color: ${({ theme }) => theme.colors.textMuted};
  text-align: center;
`;

export const CategoryGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: ${({ theme }) => theme.space(2)};
`;

export const CategoryOption = styled.button<{ $selected: boolean }>`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.space(2)};
  min-height: 46px;
  padding: ${({ theme }) => theme.space(0, 3)};
  border: 1px solid ${({ theme, $selected }) => ($selected ? theme.colors.brand : theme.colors.border)};
  border-radius: ${({ theme }) => theme.radius.md};
  background: ${({ theme, $selected }) => ($selected ? theme.colors.brandSoft : theme.colors.surface)};
  font: inherit;
  font-size: ${({ theme }) => theme.font.size.sm};
  font-weight: ${({ theme }) => theme.font.weight.semibold};
  color: ${({ theme, $selected }) => ($selected ? theme.colors.brandPressed : theme.colors.text)};
  text-align: left;
  cursor: pointer;

  svg {
    flex-shrink: 0;
  }
`;

/** Rows of a radio list inside a dialog, bleeding to the dialog's edges. */
export const DialogList = styled.div`
  margin: ${({ theme }) => theme.space(0, -5, -2)};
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
