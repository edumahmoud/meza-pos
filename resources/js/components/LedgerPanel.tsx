import React,{useCallback,useEffect,useRef,useState} from 'react';
import {Landmark,ArrowDownLeft,ArrowUpRight} from 'lucide-react';
import {api} from '../api';
const kindNames:Record<string,string>={opening:'رصيد افتتاحي',purchase:'دخول توريد',purchase_payment:'سداد وقت التوريد',supplier_payment:'دفعة مورد',
 purchase_return:'مرتجع توريد',purchase_refund:'رد نقدي من المورد',sale:'بيع',sale_return:'مرتجع بيع',expense:'مصروف'};
type Row={id:string;kind:string;document_id:string;occurred_at:number;cash_cents:number|null;quantity_delta:number|null;stock_value_cents:number|null;product_name:string|null;quantity_after:number|null};
type Data={branch:string;cashCents:number;inflowCents:number;outflowCents:number;stockValueCents:number;stockUnits:number;movements:Row[]};
const egp=new Intl.NumberFormat('ar-EG',{minimumFractionDigits:2,maximumFractionDigits:2});
const money=(v:number)=>`${egp.format(Number(v)/100)} ج.م`;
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
  <header className="bg-white rounded-[2rem] border p-6 flex justify-between items-center gap-4"><div><h2 className="font-black text-xl flex items-center gap-3"><Landmark/> الخزينة وسجل الحركة</h2><p className="text-sm text-slate-600 mt-2">{data.branch}</p></div><button className="bg-indigo-600 text-white rounded-xl px-4 py-3" onClick={()=>setOpen(x=>!x)}>تسجيل مصروف</button></header>
  {open&&<form className="bg-white border rounded-[2rem] p-6 flex flex-wrap gap-4 items-end" onSubmit={recordExpense}>
   <label>الوصف<input required value={description} onChange={e=>setDescription(e.target.value)} className="block border rounded-xl p-2"/></label>
   <label>المبلغ<input required min="0.01" step="0.01" type="number" value={amount} onChange={e=>setAmount(e.target.value)} className="block border rounded-xl p-2"/></label>
   <button disabled={busy} className="bg-indigo-600 text-white rounded-xl px-4 py-2">حفظ المصروف</button>
  </form>}
  <div className="grid md:grid-cols-4 gap-4"><div className="bg-white border rounded-[2rem] p-5"><ArrowDownLeft className="text-emerald-600"/> المقبوضات <strong className="block text-xl mt-1">{money(data.inflowCents)}</strong></div>
   <div className="bg-white border rounded-[2rem] p-5"><ArrowUpRight className="text-rose-600"/> المدفوعات <strong className="block text-xl mt-1">{money(data.outflowCents)}</strong></div>
   <div className="bg-indigo-950 text-white rounded-[2rem] p-5">صافي حركة النقد <strong className="block text-xl mt-1">{money(data.cashCents)}</strong><small>بدون رصيد افتتاحي نقدي</small></div>
   <div className="bg-white border rounded-[2rem] p-5">قيمة مخزون الفرع <strong className="block text-xl mt-1">{money(data.stockValueCents)}</strong><small>الوحدات: {data.stockUnits}</small></div></div>
  <section className="bg-white border rounded-[2rem] overflow-hidden"><h3 className="font-black p-5 border-b">آخر ١٠٠ حركة</h3><div className="overflow-x-auto"><table className="w-full text-right min-w-[720px]"><thead className="bg-slate-50"><tr>{['التوقيت','الحركة','المستند','الصنف','الكمية','رصيد الصنف','أثر قيمة المخزون','النقد'].map(x=><th key={x} className="p-3">{x}</th>)}</tr></thead><tbody>{data.movements.map(r=><tr className="border-t text-xs" key={r.id}><td className="p-3">{new Date(r.occurred_at).toLocaleString('ar-EG',{timeZone:'Africa/Cairo'})}</td><td className="p-3">{kindNames[r.kind]||r.kind}</td><td dir="ltr" className="p-3">{r.document_id}</td><td className="p-3">{r.product_name||'—'}</td><td className="p-3">{r.quantity_delta===null?'—':Number(r.quantity_delta)}</td><td className="p-3">{r.quantity_after===null?'—':Number(r.quantity_after)}</td><td className="p-3">{r.stock_value_cents===null?'—':money(r.stock_value_cents)}</td><td className="p-3">{r.cash_cents===null?'—':money(r.cash_cents)}</td></tr>)}</tbody></table>{!data.movements.length&&<p className="p-6 text-center text-slate-500">لا توجد حركة في الفرع حتى الآن.</p>}</div></section>
 </main>;
}
