/** Shared display helpers: Latin digits everywhere, Arabic labels, one money format. */
const LOCALE = 'ar-EG-u-nu-latn';
export const num = (value: number | string, fractionDigits = 0): string =>
  Number(value ?? 0).toLocaleString(LOCALE, {minimumFractionDigits: fractionDigits, maximumFractionDigits: fractionDigits});
const NBSP = '\u00A0';
const short = (n: number, d = 2) => n.toLocaleString('en-US', {maximumFractionDigits: d, minimumFractionDigits: 0});
/** Split so the number can stay LTR and the currency RTL, without either wrapping away from the other. */
export const moneyParts = (value: number | string): {n: string; u: string} => {
  const v = Number(value ?? 0); const a = Math.abs(v);
  if (a >= 1e9) return {n: `${short(v / 1e9)} مليار`, u: 'ج.م'};
  if (a >= 1e6) return {n: `${short(v / 1e6)} م`, u: 'ج.م'};
  return {n: num(v, 2), u: 'ج.م'};
};
export const money = (value: number | string): string => { const p = moneyParts(value); return `${p.n}${NBSP}${p.u}`; };
export const moneyFromCents = (cents: number | string): string => money(Number(cents ?? 0) / 100);
export const moneyCompact = (value: number | string): string => money(value);
export const moneyCompactFromCents = (cents: number | string): string => money(Number(cents ?? 0) / 100);
const parts = (ms: number) => {
  const d = new Date(ms);
  return {
    date: d.toLocaleDateString('en-GB', {timeZone: 'Africa/Cairo'}),
    time: d.toLocaleTimeString('en-GB', {timeZone: 'Africa/Cairo', hour: '2-digit', minute: '2-digit'}),
  };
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
