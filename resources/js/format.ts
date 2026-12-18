/** Shared display helpers: Latin digits everywhere, Arabic labels, one money format. */
const LOCALE = 'ar-EG-u-nu-latn';
export const num = (value: number | string, fractionDigits = 0): string =>
  Number(value ?? 0).toLocaleString(LOCALE, {minimumFractionDigits: fractionDigits, maximumFractionDigits: fractionDigits});
export const money = (value: number | string): string => `${num(value, 2)} ج.م`;
export const moneyFromCents = (cents: number | string): string => `${num(Number(cents ?? 0) / 100, 2)} ج.م`;
const parts = (ms: number) => {
  const d = new Date(ms);
  const date = d.toLocaleDateString('en-GB', {timeZone: 'Africa/Cairo'});
  const time = d.toLocaleTimeString('en-GB', {timeZone: 'Africa/Cairo', hour: '2-digit', minute: '2-digit'});
  return {date, time};
};
export const dt = (ms: number): string => { const {date, time} = parts(ms); return `${date} · ${time}`; };
export const dateOnly = (ms: number): string => parts(ms).date;
export const timeOnly = (ms: number): string => parts(ms).time;

export const docKind: Record<string, string> = {
  sale: 'بيع', sale_return: 'مرتجع بيع', purchase: 'توريد', purchase_payment: 'دفعة توريد',
  purchase_return: 'مرتجع توريد', supplier_payment: 'دفعة مورد', supplier_refund: 'استرداد مورد',
  staff_payment: 'حركة موظف', expense: 'مصروف', message: 'رسالة', leave: 'إجازة', archive: 'أرشفة',
};
/** "بيع #12" — a stable human number instead of an internal id. */
export const docLabel = (kind: string, no?: number | null): string =>
  no ? `${docKind[kind] ?? kind} #${no}` : (docKind[kind] ?? kind);
