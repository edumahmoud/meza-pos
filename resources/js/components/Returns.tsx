
import React, { useState, useMemo, useRef } from 'react';
import { Search, RotateCcw, ArrowRight, History, Calendar, Trash2, Check, Copy, ShoppingCart, Lock, ArrowUpDown } from 'lucide-react';
import { Invoice, ReturnRecord, ReturnItem, User as UserType } from '../types';

interface ReturnsProps {
  invoices: Invoice[];
  returns: ReturnRecord[];
  onAddReturn: (record: ReturnRecord, key:string) => Promise<void>;
  onDeleteReturn: (id: string, reason: string) => void;
  onShowToast?: (message: string, type: 'success' | 'error') => void;
  user: UserType;
  canReturn: boolean;
}

const Returns: React.FC<ReturnsProps> = ({ invoices, returns, onAddReturn, onDeleteReturn, onShowToast, user, canReturn }) => {
  const [invoiceId, setInvoiceId] = useState('');
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [returnItems, setReturnItems] = useState<Record<string, number>>({});
  const [sortConfig, setSortConfig] = useState<{ key: string, direction: 'asc' | 'desc' } | null>({ key: 'timestamp', direction: 'desc' });

  const sortedReturns = useMemo(() => {
    let items = returns.filter(r => !r.isDeleted);
    if (sortConfig !== null) {
      items.sort((a: any, b: any) => {
        if (a[sortConfig.key] < b[sortConfig.key]) return sortConfig.direction === 'asc' ? -1 : 1;
        if (a[sortConfig.key] > b[sortConfig.key]) return sortConfig.direction === 'asc' ? 1 : -1;
        return 0;
      });
    }
    return items;
  }, [returns, sortConfig]);

  const handleSort = (key: string) => {
    let direction: 'asc' | 'desc' = 'asc';
    if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  const [saving,setSaving]=useState(false);
  const pending=useRef<{signature:string;key:string}|null>(null);
  if (!canReturn) {
    return (
      <div className="flex flex-col items-center justify-center py-40 animate-in text-center space-y-4">
         <div className="w-20 h-20 bg-rose-50 text-rose-500 rounded-3xl flex items-center justify-center shadow-sm"><Lock size={40}/></div>
         <h3 className="text-xl font-black text-slate-800">صلاحية معطلة</h3>
         <p className="text-slate-400 font-bold text-xs uppercase tracking-widest max-w-xs">عفواً، لا يملك حسابك الحالي صلاحية الوصول لنظام المرتجعات المالية. يرجى مراجعة الإدارة.</p>
      </div>
    );
  }

  const handleSearchInvoice = () => {
    const q = invoiceId.trim().replace(/^#/, '');
    if (!q) { onShowToast?.('اكتب رقم الفاتورة أولاً.', 'error'); return; }
    const active = invoices.filter(i => !i.isDeleted && i.status === 'completed');
    const inv = active.find(i => i.id.toLowerCase() === q.toLowerCase())
      || active.find(i => String(i.docNo ?? '') === q)
      || active.find(i => String(i.docNo ?? '').padStart(4, '0') === q)
      || active.find(i => String(i.docNo ?? '').startsWith(q));
    if (inv) { setSelectedInvoice(inv); setReturnItems({}); }
    else { onShowToast?.("لم يتم العثور على فاتورة نشطة بهذا الرقم", "error"); setInvoiceId(''); setSelectedInvoice(null); }
  };

  const processReturn = async () => {
    if (!selectedInvoice || saving) return;

    const items: ReturnItem[] = (Object.entries(returnItems) as [string, number][])
      .filter(([_, qty]) => qty > 0)
      .map(([productId, qty]) => {
        const invItem = selectedInvoice.items.find(i => i.productId === productId)!;
        return {
          productId,
          name: invItem.name,
          quantity: qty,
          refundAmount: qty * invItem.unitPrice,
          wholesalePriceAtSale: invItem.wholesalePriceAtSale
        };
      });

    if (items.length === 0) return onShowToast?.('حدد كمية صنف واحد على الأقل', "error");

    const now = new Date();
    const record: ReturnRecord = {
      id: '',
      invoiceId: selectedInvoice.id,
      items,
      totalRefund: items.reduce((a, b) => a + b.refundAmount, 0),
      date: now.toLocaleDateString('ar-EG'),
      time: now.toLocaleTimeString('ar-EG'),
      timestamp: now.getTime(),
      createdBy: user.id,
      branchId: user.branchId,
      isDeleted: false
    };

    const signature=JSON.stringify([record.invoiceId,items]);
    if(pending.current?.signature!==signature) pending.current={signature,key:crypto.randomUUID()};
    setSaving(true);
    try {
      await onAddReturn(record,pending.current.key);
      pending.current=null;
      onShowToast?.('تم تسجيل المرتجع بنجاح','success');
      setSelectedInvoice(null); setInvoiceId('');
    } catch(err) { onShowToast?.(err instanceof Error ? err.message : 'تعذر حفظ المرتجع','error'); }
    finally { setSaving(false); }
  };

  return (
    <div className="space-y-8 animate-in select-text" dir="rtl">
      <div className="bg-white p-6 rounded-[2rem] border border-slate-200 shadow-sm flex flex-col md:flex-row gap-4 items-center">
        <div className="relative flex-1"><Search className="absolute right-5 top-1/2 -translate-y-1/2 text-slate-400" size={18} /><input type="text" placeholder="رقم الفاتورة للمرتجع..." className="w-full pr-14 pl-4 py-3 bg-slate-50 rounded-xl outline-none font-bold text-sm" value={invoiceId} onChange={(e) => setInvoiceId(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleSearchInvoice()} /></div>
        <button onClick={handleSearchInvoice} className="px-8 py-3 bg-indigo-600 text-white font-black rounded-xl text-xs flex items-center gap-3">بحث<ArrowRight size={18} /></button>
      </div>

      {selectedInvoice && <section className="bg-white rounded-[2rem] border border-slate-100 p-6 space-y-5" aria-label="أصناف المرتجع">
        <div className="flex justify-between items-start gap-4">
          <div><h2 className="font-black text-slate-800">أصناف الفاتورة</h2><p className="text-xs text-slate-500 mt-1" dir="ltr">{selectedInvoice.id}</p></div>
          <button className="text-slate-500 hover:text-slate-900 px-4 py-2" onClick={()=>setSelectedInvoice(null)}>إلغاء</button>
        </div>
        <div className="divide-y">{selectedInvoice.items.map(item=>{
          const returned=returns.filter(r=>!r.isDeleted&&r.invoiceId===selectedInvoice.id).flatMap(r=>r.items)
            .filter(i=>i.productId===item.productId).reduce((sum,line)=>sum+line.quantity,0);
          const available=Math.max(0,item.quantity-returned);
          return <label key={item.productId} className="flex justify-between items-center gap-4 py-3">
            <span className="font-bold">{item.name}<span className="text-xs text-slate-500 block">متاح للإرجاع: {available}</span></span>
            <input type="number" aria-label={`كمية المرتجع: ${item.name}`} className="w-20 text-center bg-slate-50 rounded-xl px-2 py-2"
              min={0} max={available} step={1} disabled={saving||!available} value={returnItems[item.productId]??0}
              onChange={e=>setReturnItems({...returnItems,[item.productId]:Math.min(available,Math.max(0,Math.floor(Number(e.target.value)||0)))})}/>
          </label>;
        })}</div>
        <p className="text-xs text-slate-500">النظام بيحسب مبلغ المرتجع بعد خصم الفاتورة.</p>
        <button title={!selectedInvoice?'اختر فاتورة أولاً':''} disabled={saving||!selectedInvoice} onClick={()=>void processReturn()} className="px-8 py-3 bg-indigo-600 text-white rounded-xl font-black text-xs disabled:opacity-60">{saving?'جاري تسجيل المرتجع':'تسجيل المرتجع'}</button>
      </section>}

      <div className="bg-white rounded-[2rem] border border-slate-100 shadow-sm overflow-hidden">
        <div className="p-8 border-b bg-slate-50/30 flex items-center gap-4"><History size={20} className="text-rose-500" /><h3 className="text-lg font-black text-slate-800">سجل مرتجعات ميزة النشط</h3></div>
        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead className="bg-slate-50 text-slate-400 font-black uppercase text-[8px] border-b">
              <tr>
                <th className="px-8 py-5 cursor-pointer hover:text-indigo-600" onClick={() => handleSort('id')}>رقم المرتجع <ArrowUpDown size={10} className="inline ml-1" /></th>
                <th className="px-8 py-5 cursor-pointer hover:text-indigo-600" onClick={() => handleSort('invoiceId')}>الأصل <ArrowUpDown size={10} className="inline ml-1" /></th>
                <th className="px-8 py-5 text-center cursor-pointer hover:text-indigo-600" onClick={() => handleSort('timestamp')}>التوقيت <ArrowUpDown size={10} className="inline ml-1" /></th>
                <th className="px-8 py-5 text-center cursor-pointer hover:text-indigo-600" onClick={() => handleSort('totalRefund')}>القيمة <ArrowUpDown size={10} className="inline ml-1" /></th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {sortedReturns.length === 0 ? (
                <tr><td colSpan={4} className="p-16 text-center text-slate-300 font-bold italic">لا توجد مرتجعات نشطة</td></tr>
              ) : sortedReturns.map(rec => (
                <tr key={rec.id} className="hover:bg-slate-50/50">
                  <td className="px-8 py-5 font-black text-indigo-600">#{rec.docNo ?? '—'}</td>
                  <td className="px-8 py-5 font-bold text-slate-500">#{rec.invoiceDocNo ?? '—'}</td>
                  <td className="px-8 py-5 text-center text-slate-400">{rec.date} | {rec.time}</td>
                  <td className="px-8 py-5 font-black text-rose-600 text-center">{rec.totalRefund.toLocaleString()} ج.م</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default Returns;
