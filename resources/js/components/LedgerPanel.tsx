import React,{useCallback,useEffect,useRef,useState} from 'react';
import {Landmark,ArrowDownLeft,ArrowUpRight} from 'lucide-react';
import {api} from '../api';
import {docLabel, moneyFromCents, dt, num} from '../format';
import Amount from './Amount';
import StatCard from './StatCard';
import {Wallet, Package} from 'lucide-react';
const kindNames:Record<string,string>={opening:'رصيد افتتاحي',purchase:'دخول توريد',purchase_payment:'سداد وقت التوريد',supplier_payment:'دفعة مورد',
 purchase_return:'مرتجع توريد',purchase_refund:'رد نقدي من المورد',sale:'بيع',sale_return:'مرتجع بيع',expense:'مصروف'};
type Row={id:string;kind:string;document_id:string;document_no:number|null;occurred_at:number;cash_cents:number|null;quantity_delta:number|null;stock_value_cents:number|null;product_name:string|null;quantity_after:number|null};
type Data={branch:string;cashCents:number;inflowCents:number;outflowCents:number;stockValueCents:number;stockUnits:number;movements:Row[]};
export default function LedgerPanel({notify}:{notify:(s:string,t:'success'|'error')=>void}){
 const [data,setData]=useState<Data>();const [err,setErr]=useState('');const [open,setOpen]=useState(false);const [description,setDescription]=useState('');
 const [amount,setAmount]=useState('');const [busy,setBusy]=useState(false);const pending=useRef<{signature:string;key:string}|null>(null);
 const refresh=useCallback(async()=>{setData(await api<Data>('ledger'));setErr('');},[]);
 useEffect(()=>{void refresh().catch(e=>setErr(e.message));},[refresh]);
 const recordExpense=async(e:React.FormEvent)=>{
  e.preventDefault(); if(busy)return;const signature=JSON.stringify([description,amount]);
  if(pending.current?.signature!==signature)pending.current={signature,key:crypto.randomUUID()};
  setBusy(true);try{await api('expenses','POST',{description,amount,request_key:pending.current.key});pending.current=null;
   setDescription('');setAmount('');setOpen(false);notify('تم تسجيل المصروف في الخزينة.','success');
   await refresh().catch(()=>notify('اتحفظ المصروف لكن تحديث الخزينة تعذر.','error'));
  }catch(ex){notify(ex instanceof Error?ex.message:'تعذر حفظ المصروف','error');}finally{setBusy(false);}
 };
 if(!data)return <p role={err?'alert':'status'} className="p-8">{err||'جاري تحميل الخزينة…'}</p>;
 return <main dir="rtl" className="space-y-6 select-text">
  <header className="bg-white rounded-[2rem] border p-6 flex justify-between items-center gap-4"><div><h2 className="font-black text-base md:text-xl flex items-center gap-3"><Landmark/> الخزينة وسجل الحركة</h2><p className="text-sm text-slate-600 mt-2">{data.branch}</p></div><button className="bg-indigo-600 text-white rounded-xl px-4 py-3" onClick={()=>setOpen(x=>!x)} className="bg-indigo-600 text-white rounded-xl px-4 py-2.5 text-sm font-black whitespace-nowrap">تسجيل مصروف</button></header>
  {open&&<form className="bg-white border rounded-[2rem] p-6 flex flex-wrap gap-4 items-end" onSubmit={recordExpense}>
   <label>الوصف<input required value={description} onChange={e=>setDescription(e.target.value)} className="block border rounded-xl p-2"/></label>
   <label>المبلغ<input required min="0.01" step="0.01" type="number" value={amount} onChange={e=>setAmount(e.target.value)} className="block border rounded-xl p-2"/></label>
   <button disabled={busy} className="bg-indigo-600 text-white rounded-xl px-4 py-2 disabled:opacity-60 flex items-center gap-2">{busy&&<span className="w-3 h-3 rounded-full border-2 border-white/40 border-t-white animate-spin"/>}{busy?'جارٍ الحفظ…':'حفظ المصروف'}</button>
  </form>}
  <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
   <StatCard label="المقبوضات" tone="emerald" icon={ArrowDownLeft} value={<Amount cents value={data.inflowCents}/>} bars={data.movements.filter(m=>m.cash_cents>0).map(m=>m.cash_cents)} hint="داخل الخزنة"/>
   <StatCard label="المدفوعات" tone="rose" icon={ArrowUpRight} value={<Amount cents value={data.outflowCents}/>} bars={data.movements.filter(m=>m.cash_cents<0).map(m=>Math.abs(m.cash_cents))} hint="خارج الخزنة"/>
   <StatCard label="صافي حركة النقد" tone="indigo" icon={Wallet} value={<Amount cents value={data.cashCents}/>} pct={Number(data.inflowCents)>0 ? (Number(data.cashCents)/Number(data.inflowCents))*100 : 0} hint="بدون رصيد افتتاحي"/>
   <StatCard label="قيمة مخزون الفرع" tone="sky" icon={Package} value={<Amount cents value={data.stockValueCents}/>} hint={`الوحدات: ${num(data.stockUnits)}`}/>
  </div>
  <section className="bg-white border rounded-[2rem] overflow-hidden"><h3 className="font-black p-5 border-b">آخر ١٠٠ حركة</h3>
  <div className="md:hidden divide-y">{data.movements.map(r=><div key={r.id} className="p-4 space-y-1">
    <div className="flex justify-between items-center"><span className="font-black text-sm">{kindNames[r.kind]||r.kind}</span><span className="text-[11px] text-slate-500">{dt(r.occurred_at)}</span></div>
    <div className="flex justify-between text-xs"><span className="text-slate-500">{docLabel(r.kind, r.document_no)}{r.product_name?` · ${r.product_name}`:''}</span>
      <span className="font-black">{r.cash_cents!==null?<Amount cents value={r.cash_cents}/>:r.stock_value_cents!==null?<Amount cents value={r.stock_value_cents}/>:'—'}</span></div>
    {r.quantity_delta!==null&&<p className="text-[11px] text-slate-400">الكمية {num(Number(r.quantity_delta))} · الرصيد {num(Number(r.quantity_after))}</p>}
  </div>)}{!data.movements.length&&<p className="p-6 text-center text-slate-500">لا توجد حركة في الفرع حتى الآن.</p>}</div>
  <div className="hidden md:block overflow-x-auto"><table className="w-full text-right min-w-[720px]"><thead className="bg-slate-50"><tr>{['التوقيت','الحركة','المستند','الصنف','الكمية','رصيد الصنف','أثر قيمة المخزون','النقد'].map(x=><th key={x} className="p-3">{x}</th>)}</tr></thead><tbody>{data.movements.map(r=><tr className="border-t text-xs" key={r.id}><td className="p-3">{dt(r.occurred_at)}</td><td className="p-3">{kindNames[r.kind]||r.kind}</td><td className="p-3">{docLabel(r.kind, r.document_no)}</td><td className="p-3">{r.product_name||'—'}</td><td className="p-3">{r.quantity_delta===null?'—':num(Number(r.quantity_delta))}</td><td className="p-3">{r.quantity_after===null?'—':num(Number(r.quantity_after))}</td><td className="p-3">{r.stock_value_cents===null?'—':<Amount cents value={r.stock_value_cents}/>}</td><td className="p-3">{r.cash_cents===null?'—':<Amount cents value={r.cash_cents}/>}</td></tr>)}</tbody></table>{!data.movements.length&&<p className="p-6 text-center text-slate-500">لا توجد حركة في الفرع حتى الآن.</p>}</div></section>
 </main>;
}
