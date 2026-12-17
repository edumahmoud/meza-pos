import React,{useCallback,useEffect,useRef,useState} from 'react';
import {MessageSquare,Send} from 'lucide-react';
import {api} from '../api';
type Inbox={id:string;body:string;created_at_ms:number;read_at_ms:number|null;is_broadcast:boolean;sender_name:string;sender_id:string};
type Sent={id:string;body:string;created_at_ms:number;read_at_ms:number|null;is_broadcast:boolean;recipient_name:string|null};
type Colleague={id:string;full_name:string;role:string;branch_id:string};
type Data={inbox:Inbox[];sent:Sent[];colleagues:Colleague[];unread:number;canBroadcast:boolean};
const when=(ms:number)=>new Date(ms).toLocaleString('ar-EG',{timeZone:'Africa/Cairo'});
export default function MessagesPanel({notify}:{notify:(m:string,t:'success'|'error')=>void}){
 const [data,setData]=useState<Data>();const [error,setError]=useState('');const [body,setBody]=useState('');
 const [recipient,setRecipient]=useState('');const [broadcast,setBroadcast]=useState(false);const [busy,setBusy]=useState(false);
 const pending=useRef<{signature:string;key:string}|null>(null);
 const load=useCallback(async()=>{setData(await api<Data>('messages'));setError('');},[]);
 useEffect(()=>{void load().catch(e=>setError(e.message));},[load]);
 const send=async(e:React.FormEvent)=>{
  e.preventDefault(); if(busy||!body.trim())return;
  if(!broadcast&&!recipient)return notify('اختار مستلمًا.','error');
  const signature=JSON.stringify([body,recipient,broadcast]);
  if(pending.current?.signature!==signature)pending.current={signature,key:crypto.randomUUID()};
  setBusy(true);
  try{await api('messages','POST',{body:body.trim(),recipient_id:broadcast?null:recipient,broadcast,request_key:pending.current.key});
   pending.current=null;setBody('');await load();notify('تم إرسال الرسالة.','success');
  }catch(err){notify(err instanceof Error?err.message:'تعذر إرسال الرسالة.','error');}finally{setBusy(false);}
 };
 const markRead=async(id:string)=>{try{await api(`messages/${id}/read`,'POST');await load();}catch(err){notify(err instanceof Error?err.message:'تعذر تعليم الرسالة كمقروءة.','error');}};
 if(!data)return <p role={error?'alert':'status'} className="p-8">{error||'جاري تحميل المراسلات…'}</p>;
 return <main dir="rtl" className="space-y-6 select-text">
  <header className="bg-white border rounded-[2rem] p-6 flex justify-between items-center gap-4">
   <h2 className="font-black text-xl flex items-center gap-3"><MessageSquare/> المراسلات الداخلية</h2>
   <span className="text-xs font-black text-indigo-700">غير مقروء: {data.unread}</span>
  </header>
  <form onSubmit={send} className="bg-white border rounded-[2rem] p-6 space-y-4">
   <div className="flex flex-wrap gap-4 items-end">
    {data.canBroadcast&&<label className="text-xs font-bold flex items-center gap-2"><input type="checkbox" checked={broadcast} onChange={e=>setBroadcast(e.target.checked)}/> إرسال لكل الفرع</label>}
    {!broadcast&&<label className="text-xs font-bold">المستلم<select required className="block border rounded-xl p-2 min-w-[220px]" value={recipient} onChange={e=>setRecipient(e.target.value)}>
      <option value="">اختار زميل</option>{data.colleagues.map(c=><option key={c.id} value={c.id}>{c.full_name}</option>)}</select></label>}
   </div>
   <label className="block text-xs font-bold">الرسالة<textarea required maxLength={2000} rows={3} className="block w-full border rounded-xl p-3 mt-1" value={body} onChange={e=>setBody(e.target.value)}/></label>
   <button disabled={busy} className="bg-indigo-600 text-white rounded-xl px-5 py-2 font-black flex items-center gap-2"><Send size={16}/> إرسال</button>
  </form>
  <section className="bg-white border rounded-[2rem] p-6"><h3 className="font-black mb-3">الوارد</h3>
   <div className="space-y-3">{data.inbox.map(m=><article key={m.id} className={`border rounded-2xl p-4 ${m.read_at_ms?'bg-white':'bg-indigo-50'}`}>
     <header className="flex justify-between text-xs text-slate-500"><strong>{m.sender_name}</strong><span>{when(m.created_at_ms)}</span></header>
     <p className="mt-2 text-sm">{m.body}</p>
     <footer className="mt-2 flex gap-3 items-center text-xs">{m.is_broadcast&&<span className="text-indigo-600 font-black">لكل الفرع</span>}
      {!m.read_at_ms&&<button className="underline" onClick={()=>void markRead(m.id)}>تعليم كمقروء</button>}</footer></article>)}
    {!data.inbox.length&&<p className="text-center text-slate-500">لا رسائل واردة.</p>}</div>
  </section>
  <section className="bg-white border rounded-[2rem] p-6"><h3 className="font-black mb-3">المرسل</h3>
   <div className="space-y-2">{data.sent.map(m=><div key={m.id} className="border rounded-xl p-3 text-sm">
     <div className="flex justify-between text-xs text-slate-500"><span>{m.is_broadcast?'لكل الفرع':(m.recipient_name||'—')}</span><span>{when(m.created_at_ms)}</span></div>
     <p className="mt-1">{m.body}</p></div>)}</div>
  </section>
 </main>;
}
