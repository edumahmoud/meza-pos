import React,{useMemo,useRef,useState} from 'react';
import {RotateCcw} from 'lucide-react';
import {PurchaseRecord} from '../types';

type Props={purchase:PurchaseRecord;alreadyReturned:Record<string,number>;onClose:()=>void;
  onSubmit:(items:{productId:string;quantity:number}[],notes:string,key:string)=>Promise<void>;
  notify:(message:string,type:'success'|'error')=>void};

export default function PurchaseReturnPanel({purchase,alreadyReturned,onClose,onSubmit,notify}:Props){
 const [quantities,setQuantities]=useState<Record<string,number>>({});
 const [notes,setNotes]=useState('');const [busy,setBusy]=useState(false);
 const pending=useRef<{signature:string;key:string}|null>(null);
 const lines=useMemo(()=>purchase.items.map(item=>({...item,remaining:item.quantity-(alreadyReturned[item.productId]??0)})),[purchase,alreadyReturned]);
 const chosen=lines.filter(l=>Number(quantities[l.productId]??0)>0);
 const credit=chosen.reduce((sum,l)=>sum+Number(quantities[l.productId])*l.costPrice,0);
 const submit=async(e:React.FormEvent)=>{
  e.preventDefault(); if(busy)return;
  const items=chosen.map(l=>({productId:l.productId,quantity:Number(quantities[l.productId])}));
  if(!items.length)return notify('اختار كمية لصنف واحد على الأقل.','error');
  if(chosen.some(l=>Number(quantities[l.productId])>l.remaining))return notify('الكمية أكبر من المتبقي في الفاتورة.','error');
  const signature=JSON.stringify([purchase.id,items,notes]);
  if(pending.current?.signature!==signature)pending.current={signature,key:crypto.randomUUID()};
  setBusy(true);
  try{await onSubmit(items,notes,pending.current.key);pending.current=null;onClose();}
  catch(err){notify(err instanceof Error?err.message:'تعذر تسجيل مرتجع التوريد.','error');}
  finally{setBusy(false);}
 };
 return <form onSubmit={submit} dir="rtl" className="fixed inset-0 z-[1400] bg-slate-900/60 backdrop-blur-md flex items-center justify-center p-4">
  <div className="bg-white rounded-[2rem] w-full max-w-2xl overflow-hidden">
   <header className="p-6 bg-indigo-950 text-white flex justify-between items-center"><h3 className="font-black flex items-center gap-2"><RotateCcw size={18}/> مرتجع توريد للفاتورة {purchase.id}</h3><button type="button" onClick={onClose} aria-label="إغلاق">✕</button></header>
   <div className="p-6 space-y-3 max-h-[50vh] overflow-y-auto">
    {lines.map(l=><label key={l.productId} className="flex items-center justify-between gap-4 border rounded-2xl p-3">
      <span className="text-sm font-bold">{l.name}<small className="block text-slate-500">المتبقي {l.remaining} · سعر الفاتورة {l.costPrice} ج.م</small></span>
      <input aria-label={`كمية المرتجع ${l.name}`} type="number" min="0" max={l.remaining} value={quantities[l.productId]??''} disabled={l.remaining<=0}
        onChange={e=>setQuantities({...quantities,[l.productId]:Math.max(0,Math.min(l.remaining,Number(e.target.value)))})}
        className="w-24 border rounded-xl p-2 text-center"/>
    </label>)}
    <label className="block text-sm font-bold">ملاحظات<input className="block w-full border rounded-xl p-2 mt-1" value={notes} onChange={e=>setNotes(e.target.value)}/></label>
   </div>
   <footer className="p-6 bg-slate-50 border-t flex flex-wrap gap-3 items-center justify-between">
    <p className="text-xs font-bold text-slate-600">رصيد دائن عند المورد: <strong>{credit.toFixed(2)} ج.م</strong> · لا حركة نقدية في الخزينة</p>
    <div className="flex gap-3"><button type="button" onClick={onClose} className="px-4 py-2 rounded-xl border">إلغاء</button>
    <button title={!chosen.length?'حدّد كمية لصنف واحد على الأقل':''} disabled={busy||!chosen.length} className="px-5 py-2 rounded-xl bg-indigo-600 text-white font-black">تسجيل المرتجع</button></div>
   </footer>
  </div>
 </form>;
}
