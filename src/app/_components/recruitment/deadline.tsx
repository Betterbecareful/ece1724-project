const formatter = new Intl.DateTimeFormat("en", {
  month: "short",
  day: "numeric",
  year: "numeric",
  hour: "numeric",
  minute: "numeric",
  timeZone: "UTC",
  timeZoneName: "short",
});

export function Deadline({ value }: { value: Date }) {
  return <time dateTime={value.toISOString()}>{formatter.format(value)}</time>;
}
