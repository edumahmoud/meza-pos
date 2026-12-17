import React,{useCallback,useEffect,useRef,useState} from 'react';
import {CalendarDays} from 'lucide-react';
import {api} from '../api';
type Leave={id:string;leave_type:string;from_date:string;to_date:string;days:number;reason:string|null;status:string;staff_name?:string;decider_name?:string;decision_note?:string};
type Data={mine:Leave[];queue:Leave[];canDecide:boolean;annualAllowance:number;annualUsed:number;annualRemaining:number;types:Record<string,string>};
const statusName=(s:string)=>({pending:'قيد المراجعة',approved:'موافق عليها',rejected:'مرفوضة'} as Record<string,string>)[s]||s;
export default function LeavesPanel({notify}:{notify:(m:string,t:'success'|'error')=>void}){
 const [data,setData]=useState<Data>();const [error,setError]=useState('');const [busy,setBusy]=useState(false);
 const [form,setForm]=useState({leave_type:'annual',from_date:'',to_date:'',reason:''});
 const pending=useRef<{signature:string;key:string}|null>(null);
 const load=useCallback(async()=>{setData(await api<Data>('leaves'));setError('');},[]);
 useEffect(()=>{void load().catch(e=>setError(e.message));},[load]);
 const submit=async(e:React.FormEvent)=>{
  e.preventDefault(); if(busy)return;
  const signature=JSON.stringify(form);
  if(pending.current?.signature!==signature)pending.current={signature,key:crypto.randomUUID()};
  setBusy(true);
  try{await api('leaves','POST',{...form,request_key:pending.current.key});pending.current=null;
   setForm({leave_type:'annual',from_date:'',to_date:'',reason:''});await load();notify('تم إرسال طلب الإجازة.','success');
  }catch(err){notify(err instanceof Error?err.message:'تعذر إرسال الطلب.','error');}finally{setBusy(false);}
 };
 const decide=async(id:string,decision:'approved'|'rejected')=>{if(busy)return;setBusy(true);
  try{await api(`leaves/${id}/decision`,'POST',{decision});await load();notify(decision==='approved'?'تمت الموافقة على الطلب.':'تم رفض الطلب.','success');}
  catch(err){notify(err instanceof Error?err.message:'تعذر تنفيذ القرار.','error');}finally{setBusy(false);}};
 if(!data)return <p role={error?'alert':'status'} className="p-8">{error||'جاري تحميل الإجازات…'}</p>;
 return <main dir="rtl" className="space-y-6 select-text">
  <header className="bg-white border rounded-[2rem] p-6 flex flex-wrap justify-between gap-4 items-center">
   <h2 className="font-black text-xl flex items-center gap-3"><CalendarDays/> الإجازات</h2>
   <p className="text-xs font-bold">رصيدك السنوي: {data.annualRemaining} من {data.annualAllowance} يوم</p>
  </header>
  <form onSubmit={submit} className="bg-white border rounded-[2rem] p-6 grid md:grid-cols-4 gap-4 items-end">
   <label className="text-xs font-bold">النوع<select className="block w-full border rounded-xl p-2" value={form.leave_type} onChange={e=>setForm({...form,leave_type:e.target.value})}>
     {Object.entries(data.types).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
   <label className="text-xs font-bold">من<input required type="date" className="block w-full border rounded-xl p-2" value={form.from_date} onChange={e=>setForm({...form,from_date:e.target.value})}/></label>
   <label className="text-xs font-bold">إلى<input required type="date" className="block w-full border rounded-xl p-2" value={form.to_date} onChange={e=>setForm({...form,to_date:e.target.value})}/></label>
   <label className="text-xs font-bold">السبب<input className="block w-full border rounded-xl p-2" value={form.reason} onChange={e=>setForm({...form,reason:e.target.value})}/></label>
   <button disabled={busy} className="bg-indigo-600 text-white rounded-xl px-5 py-2 font-black md:col-span-4 justify-self-start">إرسال الطلب</button>
  </form>
  {data.canDecide&&<section className="bg-white border rounded-[2rem] p-6"><h3 className="font-black mb-3">طلبات تنتظر قرارك</h3>
   <div className="space-y-3">{data.queue.map(l=><div key={l.id} className="border rounded-2xl p-4 flex flex-wrap justify-between gap-3 items-center">
     <div><p className="font-black text-sm">{l.staff_name}</p><p className="text-xs text-slate-500">{data.types[l.leave_type]||l.leave_type} · {l.from_date} → {l.to_date} ({l.days} يوم)</p>
      {l.reason&&<p className="text-xs mt-1">{l.reason}</p>}</div>
     <div className="flex gap-2"><button disabled={busy} className="bg-emerald-600 text-white rounded-xl px-4 py-2 text-xs" onClick={()=>void decide(l.id,'approved')}>موافقة</button>
      <button disabled={busy} className="border rounded-xl px-4 py-2 text-xs text-rose-700" onClick={()=>void decide(l.id,'rejected')}>رفض</button></div>
   </div>)}{!data.queue.length&&<p className="text-center text-slate-500">لا طلبات معلّقة.</p>}</div>
  </section>}
  <section className="bg-white border rounded-[2rem] p-6"><h3 className="font-black mb-3">طلباتي</h3>
   <div className="space-y-2">{data.mine.map(l=><div key={l.id} className="border rounded-xl p-3 text-sm flex flex-wrap justify-between gap-2">
     <span>{data.types[l.leave_type]||l.leave_type} · {l.from_date} → {l.to_date}</span>
     <span className="font-black">{statusName(l.status)}</span></div>)}
    {!data.mine.length&&<p className="text-center text-slate-500">لا طلبات سابقة.</p>}</div>
  </section>
 </main>;
}
