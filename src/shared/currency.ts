function formatter(currency: string) {
  return new Intl.NumberFormat("en", { style: "currency", currency });
}

/** Decimal places the currency uses, such as 2 for CAD and 0 for JPY. */
export function currencyDigits(currency: string) {
  return formatter(currency).resolvedOptions().maximumFractionDigits ?? 2;
}

/** Format an integer in the currency's minor units using its standard precision. */
export function formatQuote({
  amountMinor,
  currency,
}: {
  amountMinor: number;
  currency: string;
}) {
  return formatter(currency).format(
    amountMinor / 10 ** currencyDigits(currency),
  );
}

/** Format an integer amount in minor units, for example 4000 CAD as CA$40.00. */
export function formatMoney(amountMinor: number, currency: string) {
  return formatQuote({ amountMinor, currency });
}

/**
 * Read an amount typed in major units, such as "40" or "12.50" for CAD.
 * @returns Integer minor units, or undefined for text that is not a non-negative amount with at most the currency's decimal places.
 */
export function toMinorUnits(value: string, currency: string) {
  if (!/^[A-Z]{3}$/.test(currency)) return undefined;
  const digits = currencyDigits(currency);
  const match = /^(\d{1,9})(?:\.(\d*))?$/.exec(value.trim().replace(/,/g, ""));
  if (!match || (match[2]?.length ?? 0) > digits) return undefined;
  return Number(match[1] + (match[2] ?? "").padEnd(digits, "0"));
}

/** The inverse of `toMinorUnits`, for prefilling form fields. */
export function toMajorUnits(amountMinor: number, currency: string) {
  return (amountMinor / 10 ** currencyDigits(currency)).toFixed(
    currencyDigits(currency),
  );
}
