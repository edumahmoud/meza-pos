import React,{useCallback,useEffect,useState} from 'react';
import {BarChart3} from 'lucide-react';
import {api} from '../api';
type Row={branchId:string;branchName:string;netSalesCents:number;saleReturnsCents:number;costOfGoodsCents:number;grossProfitCents:number;expensesCents:number;supplierReturnsCents:number;netCashCents:number;stockValueCents:number};
type Data={branches:Row[];totals:Record<string,number>;from:string|null;to:string|null};
const money=(c:number)=>`${(Number(c)/100).toLocaleString('ar-EG',{minimumFractionDigits:2,maximumFractionDigits:2})} ج.م`;
export default function ReportsPanel(){
 const [data,setData]=useState<Data>();const [error,setError]=useState('');const [from,setFrom]=useState('');const [to,setTo]=useState('');
 const load=useCallback(async()=>{const q=new URLSearchParams();if(from)q.set('from',from);if(to)q.set('to',to);
   setData(await api<Data>(`reports${q.toString()?`?${q}`:''}`));setError('');},[from,to]);
 useEffect(()=>{void load().catch(e=>setError(e.message));},[load]);
 if(!data)return <p role={error?'alert':'status'} className="p-8">{error||'جاري تحميل التقارير…'}</p>;
 return <main dir="rtl" className="space-y-6 select-text">
  <header className="bg-white border rounded-[2rem] p-6 flex flex-wrap gap-4 items-end justify-between">
   <h2 className="font-black text-xl flex items-center gap-3"><BarChart3/> تقارير الفروع</h2>
   <div className="flex gap-3 items-end"><label className="text-xs font-bold">من<input type="date" className="block border rounded-xl p-2" value={from} onChange={e=>setFrom(e.target.value)}/></label>
   <label className="text-xs font-bold">إلى<input type="date" className="block border rounded-xl p-2" value={to} onChange={e=>setTo(e.target.value)}/></label></div>
  </header>
  <div className="grid md:grid-cols-4 gap-4">
   <div className="bg-white border rounded-[2rem] p-5">صافي المبيعات<strong className="block text-xl mt-1">{money(data.totals.netSalesCents)}</strong></div>
   <div className="bg-emerald-50 border rounded-[2rem] p-5">الربح الإجمالي<strong className="block text-xl mt-1">{money(data.totals.grossProfitCents)}</strong></div>
   <div className="bg-white border rounded-[2rem] p-5">المصروفات<strong className="block text-xl mt-1">{money(data.totals.expensesCents)}</strong></div>
   <div className="bg-indigo-950 text-white rounded-[2rem] p-5">صافي النقد<strong className="block text-xl mt-1">{money(data.totals.netCashCents)}</strong></div>
  </div>
  <section className="bg-white border rounded-[2rem] overflow-x-auto"><table className="w-full text-right min-w-[860px]">
   <thead className="bg-slate-50"><tr>{['الفرع','صافي المبيعات','مرتجع بيع','تكلفة المبيعات','ربح إجمالي','مصروفات','مرتجع توريد','صافي النقد','قيمة المخزون'].map(h=><th key={h} className="p-3 text-xs">{h}</th>)}</tr></thead>
   <tbody>{data.branches.map(b=><tr key={b.branchId} className="border-t text-sm"><td className="p-3 font-black">{b.branchName}</td>
    <td className="p-3">{money(b.netSalesCents)}</td><td className="p-3">{money(b.saleReturnsCents)}</td><td className="p-3">{money(b.costOfGoodsCents)}</td>
    <td className="p-3 font-black text-emerald-700">{money(b.grossProfitCents)}</td><td className="p-3">{money(b.expensesCents)}</td>
    <td className="p-3">{money(b.supplierReturnsCents)}</td><td className="p-3">{money(b.netCashCents)}</td><td className="p-3">{money(b.stockValueCents)}</td></tr>)}</tbody>
  </table></section>
  <p className="text-xs text-slate-500">التكلفة من قيمة التكلفة المخزّنة وقت البيع (متوسط مرجح للفرع)، مش من سعر الشراء الحالي.</p>
 </main>;
}
