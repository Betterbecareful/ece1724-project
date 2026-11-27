/** Format an integer in the currency's minor units using its standard precision. */
export function formatQuote({
  amountMinor,
  currency,
}: {
  amountMinor: number;
  currency: string;
}) {
  const formatter = new Intl.NumberFormat("en", {
    style: "currency",
    currency,
  });
  const decimalPlaces = formatter.resolvedOptions().maximumFractionDigits ?? 2;
  return formatter.format(amountMinor / 10 ** decimalPlaces);
}
