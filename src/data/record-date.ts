/** 記録の行に出す日付。12/05 の形。日の分からない物（YYYY-MM）は 12月 */
export function shortDate(date: string): string {
  const [, month, day] = date.split("-");
  return day ? `${month}/${day}` : `${Number(month)}月`;
}
