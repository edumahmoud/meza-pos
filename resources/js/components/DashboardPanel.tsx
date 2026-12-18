import React, {useEffect, useMemo, useState} from 'react';
import {api} from '../api';
import {dt, num} from '../format';
import Amount from './Amount';
import StatCard, {Donut} from './StatCard';
import {BarChart3, Receipt, Wallet, Landmark, Package, TrendingUp, TrendingDown, ArrowUpRight, ArrowDownLeft} from 'lucide-react';

type Point = {label: string; salesCents: number; returnsCents: number};
type Data = {
  period: string; salesCents: number; prevSalesCents: number; invoices: number; prevInvoices: number;
  expensesCents: number; returnsCents: number; netCashCents: number; stockValueCents: number;
  series: Point[]; topSales: Array<{docNo: number | null; totalCents: number; at: number}>;
  recent: Array<{id: string; kind: string; deltaCents: number; at: number}>;
};

const PERIODS: Array<{id: 'day' | 'week' | 'month' | 'year'; label: string}> = [
  {id: 'day', label: 'اليوم'}, {id: 'week', label: 'أسبوع'}, {id: 'month', label: 'شهر'}, {id: 'year', label: 'سنة'},
];
const KIND: Record<string, string> = {
  sale: 'بيع', sale_return: 'مرتجع بيع', purchase: 'توريد', purchase_payment: 'دفعة مورد',
  supplier_payment: 'دفعة مورد', expense: 'مصروف', staff_payment: 'حركة موظف', supplier_refund: 'مرتجع توريد', purchase_return: 'مرتجع توريد',
};

const delta = (now: number, before: number) => (before > 0 ? ((now - before) / before) * 100 : now > 0 ? 100 : 0);

export default function DashboardPanel() {
  const [period, setPeriod] = useState<'day' | 'week' | 'month' | 'year'>('month');
  const [data, setData] = useState<Data | null>(null);
  const [err, setErr] = useState('');
  const [hover, setHover] = useState<number | null>(null);

  useEffect(() => {
    let alive = true;
    setData(null);
    api<Data>(`dashboard?period=${period}`).then(d => { if (alive) { setData(d); setErr(''); } }).catch(e => alive && setErr(e.message));
    return () => { alive = false; };
  }, [period]);

  const chart = useMemo(() => {
    if (!data) return {bars: [] as Array<{label: string; sales: number; returns: number}>, max: 1, avg: 0};
    const bars = data.series.map(p => ({label: p.label, sales: p.salesCents / 100, returns: p.returnsCents / 100}));
    const max = Math.max(1, ...bars.map(b => b.sales));
    const avg = bars.length ? bars.reduce((a, b) => a + b.sales, 0) / bars.length : 0;
    return {bars, max, avg};
  }, [data]);

  if (err) return <p role="alert" className="p-8 text-rose-600 font-bold">{err}</p>;
  if (!data) return <p role="status" className="p-8">جاري تحميل الداشبورد…</p>;

  const salesDelta = delta(data.salesCents, data.prevSalesCents);
  const invoiceDelta = delta(data.invoices, data.prevInvoices);
  const cashPct = data.salesCents > 0 ? (data.netCashCents / data.salesCents) * 100 : 0;
  const expensePct = data.salesCents > 0 ? (data.expensesCents / data.salesCents) * 100 : 0;
  const topMax = Math.max(1, ...data.topSales.map(t => t.totalCents));

  const Trend = ({value}: {value: number}) => (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-black ${value >= 0 ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-600'}`}>
      {value >= 0 ? <TrendingUp size={11}/> : <TrendingDown size={11}/>}{num(Math.abs(value), 1)}%
    </span>
  );

  return (
    <main dir="rtl" className="space-y-4 md:space-y-6 select-text pb-6 md:pb-0">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg md:text-2xl font-black text-slate-800">لوحة المتابعة</h2>
          <p className="text-[11px] md:text-xs font-bold text-slate-400 mt-1">مبيعات · نقد · مخزون — {dt(Date.now())}</p>
        </div>
        <div className="flex bg-white border border-slate-100 rounded-xl p-1 gap-1 shadow-sm">
          {PERIODS.map(p => (
            <button key={p.id} onClick={() => setPeriod(p.id)}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-black transition-all ${period === p.id ? 'bg-indigo-600 text-white shadow' : 'text-slate-400'}`}>{p.label}</button>
          ))}
        </div>
      </header>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard label="صافي المبيعات" tone="indigo" icon={BarChart3} value={<Amount cents value={data.salesCents}/>} hint={<Trend value={salesDelta}/>}/>
        <StatCard label="عدد الفواتير" tone="sky" icon={Receipt} value={<>{num(data.invoices)}</>} hint={<Trend value={invoiceDelta}/>}/>
        <StatCard label="المصروفات" tone="rose" icon={ArrowUpRight} value={<Amount cents value={data.expensesCents}/>} pct={expensePct}/>
        <StatCard label="صافي النقد" tone="emerald" icon={ArrowDownLeft} value={<Amount cents value={data.netCashCents}/>} pct={cashPct}/>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 md:gap-4">
        <section className="lg:col-span-2 bg-white rounded-2xl border border-slate-100 shadow-sm p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-black text-slate-700">حركة المبيعات</h3>
            <span className="text-[10px] font-bold text-slate-400">المتوسط <Amount value={chart.avg}/></span>
          </div>
          <div className="relative h-[200px] flex items-end gap-1.5 border-b border-slate-100" onMouseLeave={() => setHover(null)}>
            <div className="absolute inset-x-0 top-0 flex justify-between text-[8px] font-bold text-slate-300 pointer-events-none">
              <span><Amount value={chart.max}/></span><span>0</span>
            </div>
            <div className="absolute inset-x-0 border-t border-dashed border-slate-200 pointer-events-none" style={{top: `${100 - (chart.avg / chart.max) * 100}%`}}/>
            {chart.bars.map((b, i) => (
              <div key={i} className="flex-1 flex flex-col items-center justify-end gap-1 h-full" onMouseEnter={() => setHover(i)}>
                <div className="w-full rounded-t-md bg-indigo-500/85 transition-all" style={{height: `${Math.max(3, (b.sales / chart.max) * 100)}%`}}/>
                <span className="text-[8px] font-bold text-slate-400 truncate max-w-full">{b.label}</span>
              </div>
            ))}
            {hover !== null && chart.bars[hover] && (
              <div className="absolute top-0 right-0 bg-slate-900 text-white text-[10px] font-black px-2.5 py-1.5 rounded-lg pointer-events-none">
                {chart.bars[hover].label}: <Amount value={chart.bars[hover].sales}/>
              </div>
            )}
          </div>
        </section>

        <section className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4 space-y-3">
          <h3 className="text-sm font-black text-slate-700">توزيع النقد</h3>
          <div className="flex items-center gap-3">
            <Donut pct={cashPct} tone="indigo" size={78}/>
            <div className="text-[11px] font-bold text-slate-500 space-y-1">
              <p>صافي النقد <Amount cents value={data.netCashCents}/></p>
              <p>مرتجعات <Amount cents value={data.returnsCents}/></p>
              <p>قيمة المخزون <Amount cents value={data.stockValueCents}/></p>
            </div>
          </div>
          <div className="pt-2 border-t space-y-2">
            <h4 className="text-[11px] font-black text-slate-500">أكبر الفواتير</h4>
            {data.topSales.map((t, i) => (
              <div key={i} className="space-y-1">
                <div className="flex justify-between text-[10px] font-bold text-slate-500"><span>بيع #{t.docNo ?? '—'}</span><span className="font-black text-slate-700"><Amount cents value={t.totalCents}/></span></div>
                <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden"><div className="h-full bg-indigo-500 rounded-full" style={{width: `${(t.totalCents / topMax) * 100}%`}}/></div>
              </div>
            ))}
            {!data.topSales.length && <p className="text-[10px] text-slate-400">لا توجد فواتير في الفترة دي.</p>}
          </div>
        </section>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 md:gap-4">
        <section className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4">
          <h3 className="text-sm font-black text-slate-700 mb-3">آخر الحركات</h3>
          <div className="space-y-2">
            {data.recent.map(r => (
              <div key={r.id} className="flex items-center justify-between gap-2">
                <div className="min-w-0"><p className="text-xs font-black text-slate-700 truncate">{KIND[r.kind] ?? r.kind}</p><p className="text-[10px] text-slate-400">{dt(r.at)}</p></div>
                <span className={`text-xs font-black whitespace-nowrap ${r.deltaCents >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}><Amount cents value={r.deltaCents}/></span>
              </div>
            ))}
            {!data.recent.length && <p className="text-[11px] text-slate-400">لا توجد حركات.</p>}
          </div>
        </section>

        <section className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4 flex items-center gap-4">
          <div className="relative">
            <Donut pct={Math.min(100, expensePct)} tone="rose" size={92}/>
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-black text-slate-700">نسبة المصروفات من المبيعات</h3>
            <p className="text-[11px] font-bold text-slate-400 mt-1">المصروفات <Amount cents value={data.expensesCents}/></p>
            <p className="text-[11px] font-bold text-slate-400">المبيعات <Amount cents value={data.salesCents}/></p>
            <div className="mt-2 flex items-center gap-2 text-[10px] font-black text-slate-500">
              <Wallet size={12}/><span>قيمة المخزون <Amount cents value={data.stockValueCents}/></span>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
