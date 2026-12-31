export function shortDate(date: string): string {
  const [, month, day] = date.split("-");
  return day ? `${month}/${day}` : `${Number(month)}月`;
}

export function yearMonth(date: string): string {
  return date.slice(0, 7).replace("-", "/");
}
