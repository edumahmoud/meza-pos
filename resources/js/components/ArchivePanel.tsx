import React,{useCallback,useEffect,useState} from 'react';
import {Archive} from 'lucide-react';
import {api} from '../api';
import {dt} from '../format';
const TYPE_AR:Record<string,string>={branch:'فرع',staff:'موظف',product:'صنف',supplier:'مورد',expense:'مصروف',sale:'فاتورة',purchase:'توريد'};
type Entry={id:string;doc_no:number|null;item_type:string;item_id:string;deleter_name:string|null;reason:string|null;timestamp:number};
export default function ArchivePanel(){
 const [entries,setEntries]=useState<Entry[]>([]);const [types,setTypes]=useState<string[]>([]);const [type,setType]=useState('');const [error,setError]=useState('');
 const load=useCallback(async()=>{const q=new URLSearchParams();if(type)q.set('type',type);
   const res=await api<{entries:Entry[];types:string[]}>(`archive${q.toString()?`?${q}`:''}`);setEntries(res.entries);setTypes(res.types);setError('');},[type]);
 useEffect(()=>{void load().catch(e=>setError(e.message));},[load]);
 return <main dir="rtl" className="space-y-6 select-text">
  <header className="bg-white border rounded-[2rem] p-6 flex justify-between items-center gap-4">
   <h2 className="font-black text-xl flex items-center gap-3"><Archive/> الأرشيف</h2>
   <select className="border rounded-xl p-2" value={type} onChange={e=>setType(e.target.value)} aria-label="نوع العنصر">
    <option value="">كل الأنواع</option>{types.map(t=><option key={t} value={t}>{TYPE_AR[t]??t}</option>)}</select>
  </header>
  {error&&<p role="alert" className="text-rose-700 p-4">{error}</p>}
  <section className="bg-white border rounded-[2rem] overflow-x-auto"><table className="w-full text-right min-w-[640px]">
   <thead className="bg-slate-50"><tr>{['التوقيت','النوع','المعرّف','بواسطة','السبب'].map(h=><th key={h} className="p-3 text-xs">{h}</th>)}</tr></thead>
   <tbody>{entries.map(e=><tr key={e.id} className="border-t text-xs"><td className="p-3">{dt(e.timestamp)}</td>
    <td className="p-3">{TYPE_AR[e.item_type]??e.item_type}</td><td className="p-3">#{e.doc_no ?? '—'}</td><td className="p-3">{e.deleter_name||'—'}</td><td className="p-3">{e.reason||'—'}</td></tr>)}</tbody>
  </table>{!entries.length&&<p className="p-6 text-center text-slate-500">لا يوجد عناصر مؤرشفة.</p>}</section>
 </main>;
}
