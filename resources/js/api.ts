import {dateOnly, timeOnly} from './format';
let csrf = document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content ?? '';

async function refreshCsrf(): Promise<void> {
  try {
    const r = await fetch('/api/session', {credentials: 'same-origin', cache: 'no-store', headers: {'Accept': 'application/json'}});
    const d = await r.json().catch(() => ({}));
    if (typeof d.csrf === 'string') csrf = d.csrf;
  } catch { /* offline: keep the old token */ }
}

export async function api<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const send = () => fetch(`/api/${path}`, {method, credentials: 'same-origin', cache: 'no-store',
    headers: {'Accept': 'application/json', 'Content-Type': 'application/json', 'X-CSRF-TOKEN': csrf},
    ...(body === undefined ? {} : {body: JSON.stringify(body)})});

  let response = await send();
  if (response.status === 419) {
    await refreshCsrf();
    response = await send();
  }
  const data = await response.json().catch(() => ({}));
  if (typeof data.csrf === 'string') csrf = data.csrf;
  if (!response.ok) {
    if (response.status === 419) { await refreshCsrf(); throw new Error('انتهت صلاحية الطلب. جرّب مرة أخرى.'); }
    if (response.status === 401) {
      try { window.dispatchEvent(new Event('meeza:unauthorized')); } catch { /* ignore */ }
      throw new Error('انتهت الجلسة. سجّل الدخول من جديد.');
    }
    throw new Error(data.message || 'لم يتم حفظ الطلب.');
  }
  return data as T;
}

export function hydrateDates<T extends {timestamp: number}>(row: T): T & {date: string, time: string} {
  return {...row, date: dateOnly(row.timestamp), time: timeOnly(row.timestamp)};
}
