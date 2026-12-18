import React,{useCallback,useEffect,useState} from 'react';
import {BarChart3} from 'lucide-react';
import {api} from '../api';
import {moneyFromCents as money} from '../format';
import Amount from './Amount';
import StatCard from './StatCard';
import {TrendingUp, Wallet, ArrowUpRight, Landmark} from 'lucide-react';
import {num} from '../format';
type Row={branchId:string;branchName:string;netSalesCents:number;saleReturnsCents:number;costOfGoodsCents:number;grossProfitCents:number;expensesCents:number;supplierReturnsCents:number;netCashCents:number;stockValueCents:number};
type Data={branches:Row[];totals:Record<string,number>;from:string|null;to:string|null};
export default function ReportsPanel(){
 const [data,setData]=useState<Data>();const [error,setError]=useState('');const [from,setFrom]=useState('');const [to,setTo]=useState('');
 const load=useCallback(async()=>{const q=new URLSearchParams();if(from)q.set('from',from);if(to)q.set('to',to);
   setData(await api<Data>(`reports${q.toString()?`?${q}`:''}`));setError('');},[from,to]);
 useEffect(()=>{void load().catch(e=>setError(e.message));},[load]);
 if(!data)return <p role={error?'alert':'status'} className="p-8">{error||'جاري تحميل التقارير…'}</p>;
 const netSales = Number(data.totals.netSalesCents ?? 0) / 100;
 const marginPct = netSales > 0 ? (Number(data.totals.grossProfitCents ?? 0) / 100 / netSales) * 100 : 0;
 const expensePct = netSales > 0 ? (Number(data.totals.expensesCents ?? 0) / 100 / netSales) * 100 : 0;
 return <main dir="rtl" className="space-y-6 select-text">
  <header className="bg-white border rounded-[2rem] p-6 flex flex-wrap gap-4 items-end justify-between">
   <h2 className="font-black text-xl flex items-center gap-3"><BarChart3/> تقارير الفروع</h2>
   <div className="flex gap-3 items-end"><label className="text-xs font-bold">من<input type="date" className="block border rounded-xl p-2" value={from} onChange={e=>setFrom(e.target.value)}/></label>
   <label className="text-xs font-bold">إلى<input type="date" className="block border rounded-xl p-2" value={to} onChange={e=>setTo(e.target.value)}/></label></div>
  </header>
  <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
   <StatCard label="صافي المبيعات" tone="indigo" icon={TrendingUp} value={<Amount cents value={data.totals.netSalesCents}/>} hint={`${num(data.branches.length)} فرع`}/>
   <StatCard label="الربح الإجمالي" tone="emerald" icon={Wallet} value={<Amount cents value={data.totals.grossProfitCents}/>} pct={marginPct} hint="هامش الربح"/>
   <StatCard label="المصروفات" tone="rose" icon={ArrowUpRight} value={<Amount cents value={data.totals.expensesCents}/>} pct={expensePct} hint="من المبيعات"/>
   <StatCard label="صافي النقد" tone="sky" icon={Landmark} value={<Amount cents value={data.totals.netCashCents}/>} bars={data.branches.map(b=>b.netCashCents)} hint="حركة كل فرع"/>
  </div>
  <section className="md:hidden space-y-3">{data.branches.map(b=><div key={b.branchId} className="bg-white border rounded-2xl p-4 space-y-2">
    <p className="font-black">{b.branchName}</p>
    <div className="grid grid-cols-2 gap-2 text-xs">
      <span className="text-slate-500">صافي المبيعات</span><span className="font-black text-left"><Amount cents value={b.netSalesCents}/></span>
      <span className="text-slate-500">مرتجع بيع</span><span className="font-black text-left"><Amount cents value={b.saleReturnsCents}/></span>
      <span className="text-slate-500">تكلفة المبيعات</span><span className="font-black text-left"><Amount cents value={b.costOfGoodsCents}/></span>
      <span className="text-slate-500">ربح إجمالي</span><span className="font-black text-left text-emerald-700">{money(b.grossProfitCents)}</span>
      <span className="text-slate-500">مصروفات</span><span className="font-black text-left"><Amount cents value={b.expensesCents}/></span>
      <span className="text-slate-500">مرتجع توريد</span><span className="font-black text-left"><Amount cents value={b.supplierReturnsCents}/></span>
      <span className="text-slate-500">صافي النقد</span><span className="font-black text-left"><Amount cents value={b.netCashCents}/></span>
      <span className="text-slate-500">قيمة المخزون</span><span className="font-black text-left"><Amount cents value={b.stockValueCents}/></span>
    </div></div>)}</section>
  <section className="hidden md:block bg-white border rounded-[2rem] overflow-x-auto"><table className="w-full text-right min-w-[860px]">
   <thead className="bg-slate-50"><tr>{['الفرع','صافي المبيعات','مرتجع بيع','تكلفة المبيعات','ربح إجمالي','مصروفات','مرتجع توريد','صافي النقد','قيمة المخزون'].map(h=><th key={h} className="p-3 text-xs">{h}</th>)}</tr></thead>
   <tbody>{data.branches.map(b=><tr key={b.branchId} className="border-t text-sm"><td className="p-3 font-black">{b.branchName}</td>
    <td className="p-3"><Amount cents value={b.netSalesCents}/></td><td className="p-3"><Amount cents value={b.saleReturnsCents}/></td><td className="p-3"><Amount cents value={b.costOfGoodsCents}/></td>
    <td className="p-3 font-black text-emerald-700"><Amount cents value={b.grossProfitCents}/></td><td className="p-3"><Amount cents value={b.expensesCents}/></td>
    <td className="p-3"><Amount cents value={b.supplierReturnsCents}/></td><td className="p-3"><Amount cents value={b.netCashCents}/></td><td className="p-3"><Amount cents value={b.stockValueCents}/></td></tr>)}</tbody>
  </table></section>
  <p className="text-xs text-slate-500">التكلفة من قيمة التكلفة المخزّنة وقت البيع (متوسط مرجح للفرع)، مش من سعر الشراء الحالي.</p>
 </main>;
}
