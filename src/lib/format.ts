const LOCALE = 'en-GB';

const moneyFormatters = new Map<string, Intl.NumberFormat>();

const getMoneyFormatter = (currencyCode: string) => {
  let formatter = moneyFormatters.get(currencyCode);
  if (!formatter) {
    formatter = new Intl.NumberFormat(LOCALE, {
      style: 'currency',
      currency: currencyCode || 'USD',
      currencyDisplay: 'narrowSymbol',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    moneyFormatters.set(currencyCode, formatter);
  }
  return formatter;
};

export const formatMoney = (amount: number, currencyCode: string) => getMoneyFormatter(currencyCode).format(amount);

const amountFormatter = new Intl.NumberFormat(LOCALE, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Money without its currency, for when the symbol is shown on its own. */
export const formatAmount = (amount: number) => amountFormatter.format(amount);

/** e.g. `€`, `₴`; the code itself where the locale has no symbol. */
export const currencySymbol = (currencyCode: string) =>
  getMoneyFormatter(currencyCode).formatToParts(0).find(part => part.type === 'currency')?.value ?? currencyCode;

export const formatDay = (date: Date | string) => {
  const value = new Date(date);
  const sameYear = value.getFullYear() === new Date().getFullYear();
  return value.toLocaleDateString(LOCALE, {
    weekday: 'short',
    day: 'numeric',
    month: 'long',
    ...(sameYear ? {} : { year: 'numeric' }),
  });
};

export const formatShortDate = (date: Date | string) =>
  new Date(date).toLocaleDateString(LOCALE, { day: 'numeric', month: 'short', year: 'numeric' });

/** Local calendar date as `yyyy-mm-dd`, the value format of `<input type="date">`. */
export const toDateInputValue = (date: Date = new Date()) => {
  const offsetMs = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offsetMs).toISOString().slice(0, 10);
};

export const dayKey = (date: Date | string) => toDateInputValue(new Date(date));

export const getInitials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(part => part[0]!.toUpperCase())
    .join('');

/** Rounds to cents to keep sums of user-entered decimals comparable. */
export const roundMoney = (value: number) => Math.round(value * 100) / 100;

/** Parses user input that may use a comma as decimal separator; returns 0 for empty/invalid input. */
export const parseAmount = (value: string) => {
  const parsed = Number.parseFloat(value.replace(',', '.'));
  return Number.isFinite(parsed) ? parsed : 0;
};

export type Tone = 'positive' | 'negative' | 'neutral';

/** Classifies a signed balance, treating sub-cent rounding noise as zero. */
export const toneOf = (amount: number): Tone => (amount > 0.005 ? 'positive' : amount < -0.005 ? 'negative' : 'neutral');

const percentFormatter = new Intl.NumberFormat(LOCALE, { style: 'percent', maximumFractionDigits: 0 });

/** `part` of `whole` as a whole-number percentage; 0 when there is no whole. */
export const formatPercent = (part: number, whole: number) => percentFormatter.format(whole ? part / whole : 0);

/** A calendar month (1-12) as "Mar" or, with the year, "Mar 2026". */
export const formatMonth = (year: number, month: number, withYear = false) =>
  new Date(year, month - 1, 1).toLocaleDateString(LOCALE, { month: 'short', ...(withYear ? { year: 'numeric' } : {}) });
