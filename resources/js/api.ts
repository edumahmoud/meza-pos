import {dateOnly, timeOnly} from './format';
let csrf = document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content ?? '';
export async function api<T>(path: string, method='GET', body?: unknown): Promise<T> {
  const response = await fetch(`/api/${path}`, {method, credentials: 'same-origin', cache: 'no-store',
    headers: {'Accept':'application/json','Content-Type':'application/json','X-CSRF-TOKEN':csrf},
    ...(body===undefined ? {} : {body:JSON.stringify(body)})});
  const data=await response.json().catch(()=>({}));
  if (typeof data.csrf==='string') csrf=data.csrf;
  if (!response.ok) {
    if(response.status===419){await api('session').catch(()=>{}); throw new Error('انتهت صلاحية الطلب. جرّب مرة أخرى.');}
    if(response.status===401){
      if(!location.pathname.includes('/login')){ try{ window.dispatchEvent(new Event('meeza:unauthorized')); }catch{/* ignore */} }
      throw new Error('سجّل الدخول مرة أخرى.');
    }
    throw new Error(data.message || 'لم يتم حفظ الطلب.');
  }
  return data as T;
}
export function hydrateDates<T extends {timestamp:number}>(row:T):T & {date:string,time:string}{
  return {...row,date:dateOnly(row.timestamp),time:timeOnly(row.timestamp)};
}
