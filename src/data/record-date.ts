export function shortDate(date: string): string {
  const [, month, day] = date.split("-");
  return day ? `${month}/${day}` : `${Number(month)}月`;
}
