import type { InputHTMLAttributes } from 'react';
import styled from 'styled-components';

import { isAmountInput } from './draft';

const StyledInput = styled.input`
  width: 104px;
  min-height: 44px;
  padding: ${({ theme }) => theme.space(0, 3)};
  border: 1px solid ${({ theme }) => theme.colors.borderStrong};
  border-radius: ${({ theme }) => theme.radius.sm};
  background: ${({ theme }) => theme.colors.surface};
  font-variant-numeric: tabular-nums;
  text-align: right;

  &:focus {
    outline: none;
    border-color: ${({ theme }) => theme.colors.brand};
    box-shadow: 0 0 0 1px ${({ theme }) => theme.colors.brand};
  }
`;

interface AmountInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'> {
  value: string;
  label: string;
  onValueChange: (value: string) => void;
}

/** Compact decimal input used inside list rows; rejects keystrokes that would make an invalid amount. */
export const AmountInput = ({ value, label, onValueChange, ...rest }: AmountInputProps) => (
  <StyledInput
    type="text"
    inputMode="decimal"
    autoComplete="off"
    placeholder="0"
    aria-label={label}
    value={value}
    onChange={event => {
      if (isAmountInput(event.target.value)) onValueChange(event.target.value);
    }}
    {...rest}
  />
);
