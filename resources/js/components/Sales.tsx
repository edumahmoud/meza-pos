
import React, { useState, useMemo, useRef } from 'react';
import {
  Search, ShoppingCart, Plus, Minus, Trash2, User,
  Receipt, Save, X, ShoppingBag, Phone, UserPlus, Eye, Clock, Calendar, Hash, Tag, Activity, Copy, Check, Calculator, Star, ArrowUpDown, Archive, PauseCircle, PlayCircle, UserCheck
} from 'lucide-react';
import { Product, Invoice, SaleItem, User as UserType, ViewType, SystemSettings } from '../types';
import {dateOnly, money, num} from '../format';
import Amount from './Amount';
import SlideToConfirm from './SlideToConfirm';

const copyToClipboard = (text: string, onShowToast?: any) => {
  navigator.clipboard.writeText(text);
  onShowToast?.(`تم نسخ الكود: ${text}`, "success");
};

const InvoiceTemplate: React.FC<{ invoice: Invoice, settings: SystemSettings }> = ({ invoice, settings }) => {
  const items = Array.isArray(invoice.items) ? invoice.items : [];
  return (
    <div className="bg-white text-slate-800 w-full max-w-[210mm] mx-auto p-12 shadow-sm border border-slate-100 rounded-[1.5rem]" dir="rtl" style={{ fontFamily: "'Cairo', sans-serif" }}>
      <div className="flex justify-between items-start mb-12">
        <div className="text-right">
          <h1 className="text-4xl font-black text-indigo-600 mb-1">{settings.appName}</h1>
          <p className="text-[10px] font-black text-slate-400 uppercase">سند مبيعات رقمي</p>
        </div>
        <div className="bg-indigo-50 px-6 py-3 rounded-2xl border border-indigo-100">
          <p className="text-[9px] font-black text-indigo-400 uppercase">الحالة</p>
          <p className="text-sm font-black text-indigo-700">{invoice.status === 'open' ? 'مسودة معلقة' : 'فاتورة مبيعات'}</p>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-12 py-8 border-y border-slate-100 mb-12">
        <div className="space-y-4">
          <div className="flex items-center gap-4"><div><p className="text-[9px] font-black text-slate-400 uppercase">رقم الفاتورة</p><p className="text-sm font-black text-slate-700">#{invoice.id}</p></div></div>
          <div className="flex items-center gap-4"><div><p className="text-[9px] font-black text-slate-400 uppercase">التاريخ</p><p className="text-sm font-black text-slate-700">{invoice.date} | {invoice.time}</p></div></div>
        </div>
        <div className="space-y-4">
          <div className="flex items-center gap-4 justify-end text-left"><div><p className="text-[9px] font-black text-slate-400 uppercase">العميل</p><p className="text-sm font-black text-slate-700">{invoice.customerName || 'عميل نقدي'}</p></div></div>
          <div className="flex items-center gap-4 justify-end text-left"><div><p className="text-[9px] font-black text-slate-400 uppercase">الموظف</p><p className="text-sm font-black text-slate-700">{invoice.creatorUsername || '---'}</p></div></div>
        </div>
      </div>
      <table className="w-full text-right mb-12">
        <thead className="bg-slate-50 text-[10px] font-black uppercase text-slate-400"><tr className="border-b"><th className="p-4">الصنف</th><th className="p-4 text-center">الكمية</th><th className="p-4 text-left">الإجمالي</th></tr></thead>
        <tbody className="divide-y divide-slate-50 font-bold text-xs">
          {items.map((it, idx) => (
            <tr key={idx}><td className="p-4">{it.name}</td><td className="p-4 text-center">{it.quantity}</td><td className="p-4 text-left">{it.subtotal.toLocaleString()} {settings.currency}</td></tr>
          ))}
        </tbody>
      </table>
      <div className="flex justify-end">
        <div className="w-64 bg-indigo-50 p-6 rounded-3xl text-indigo-900">
          <div className="flex justify-between mb-2 text-xs font-black opacity-60 uppercase"><span>الإجمالي:</span><span>{invoice.totalBeforeDiscount.toLocaleString()}</span></div>
          {invoice.totalBeforeDiscount > invoice.netTotal && <div className="flex justify-between mb-4 text-xs font-black text-rose-500"><span>خصم:</span><span>- <Amount value={Math.round((invoice.totalBeforeDiscount - invoice.netTotal) * 100) / 100}/></span></div>}
          <div className="flex justify-between pt-4 border-t border-indigo-200 font-black"><span>الصافي:</span><span className="text-xl">{invoice.netTotal.toLocaleString()} {settings.currency}</span></div>
        </div>
      </div>
    </div>
  );
};

interface SalesProps {
  products: Product[];
  invoices: Invoice[];
  onSaveInvoice: (invoice: Invoice, key: string, draftId?: string) => Promise<void>;
  onGoToView: (view: ViewType) => void;
  onShowToast: (message: string, type: 'success' | 'error') => void;
  user: UserType;
  settings: SystemSettings;
  canSell: boolean;
}

const Sales: React.FC<SalesProps> = ({ products, invoices, onSaveInvoice, onGoToView, onShowToast, user, settings, canSell }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [cart, setCart] = useState<SaleItem[]>([]);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [discountValue, setDiscountValue] = useState(0);
  const [discountType, setDiscountType] = useState<'percentage' | 'fixed'>('percentage');
  const [showCustomer, setShowCustomer] = useState(false);
  const [showOpenInvoices, setShowOpenInvoices] = useState(false);
  const [previewInvoice, setPreviewInvoice] = useState<Invoice | null>(null);

  const [logSearch, setLogSearch] = useState('');
  const [sortConfig, setSortConfig] = useState<{ key: string, direction: 'asc' | 'desc' } | null>({ key: 'timestamp', direction: 'desc' });

  const openInvoices = useMemo(() => invoices.filter(inv => inv.status === 'open' && !inv.isDeleted), [invoices]);
  const seesBranchDay = ['admin','general_manager','branch_manager','supervisor'].includes(user.role);
  const today = dateOnly(Date.now());
  const userTodaySalesTotal = useMemo(() =>
    invoices.filter(i => (seesBranchDay || i.createdBy === user.id) && i.status === 'completed' && !i.isDeleted && i.date === today)
    .reduce((sum, i) => sum + i.netTotal, 0),
    [invoices, user.id, seesBranchDay, today]
  );

  // الكشف عن العميل المميز
  const isFrequentCustomer = useMemo(() => {
    if (!customerPhone || customerPhone.length < 5) return false;
    const visits = invoices.filter(inv => !inv.isDeleted && inv.customerPhone === customerPhone).length;
    return visits >= 2;
  }, [customerPhone, invoices]);

  const sortedTodayLog = useMemo(() => {
    let list = invoices.filter(inv => !inv.isDeleted && inv.status === 'completed' && (inv.id.toLowerCase().includes(logSearch.toLowerCase()) || inv.customerName?.toLowerCase().includes(logSearch.toLowerCase())));
    if (sortConfig) {
      list.sort((a: any, b: any) => {
        if (a[sortConfig.key] < b[sortConfig.key]) return sortConfig.direction === 'asc' ? -1 : 1;
        if (a[sortConfig.key] > b[sortConfig.key]) return sortConfig.direction === 'asc' ? 1 : -1;
        return 0;
      });
    }
    return list;
  }, [invoices, logSearch, sortConfig]);

  const addToCart = (product: Product) => {
    if (!canSell) return onShowToast("صلاحية البيع معطلة", "error");
    const existing = cart.find(item => item.productId === product.id);
    if (existing) {
      if (existing.quantity >= product.stock) return onShowToast("الرصيد غير كافٍ", "error");
      setCart(cart.map(item => item.productId === product.id ? { ...item, quantity: item.quantity + 1, subtotal: (item.quantity + 1) * item.unitPrice } : item));
    } else {
      if (product.stock <= 0) return onShowToast("المنتج نفذ", "error");
      setCart([...cart, { productId: product.id, name: product.name, quantity: 1, unitPrice: product.retailPrice, wholesalePriceAtSale: product.wholesalePrice, subtotal: product.retailPrice }]);
    }
    setSearchTerm('');
  };

  const [draftId,setDraftId]=useState<string>();
  const [saving,setSaving]=useState(false);
  const pending=useRef<{signature:string;key:string}|null>(null);
  const handleCheckout = async (isDraft: boolean = false) => {
    if (saving || !canSell) return;
    if (cart.length === 0) return onShowToast("السلة فارغة", "error");
    const now = new Date();
    const subtotal = cart.reduce((a, b) => a + b.subtotal, 0);
    const actualDiscount = discountType === 'percentage' ? (subtotal * discountValue / 100) : discountValue;

    const invoice: Invoice = {
      id: '',
      items: cart, totalBeforeDiscount: subtotal,
      discountValue,
      discountType, netTotal: Math.max(0, subtotal - actualDiscount),
      date: now.toLocaleDateString('ar-EG'), time: now.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }),
      timestamp: now.getTime(), customerName: customerName || undefined, customerPhone: customerPhone || undefined,
      notes: notes || undefined, status: isDraft ? 'open' : 'completed', createdBy: user.id, creatorUsername: user.username,
      branchId: user.branchId, isDeleted: false
    };
    const signature=JSON.stringify([invoice.items,invoice.status,invoice.discountType,invoice.discountValue,invoice.customerName,invoice.customerPhone,invoice.notes,draftId]);
    if(pending.current?.signature!==signature) pending.current={signature,key:crypto.randomUUID()};
    setSaving(true);
    try {
      await onSaveInvoice(invoice,pending.current.key,draftId);
      pending.current=null;
      setDraftId(undefined);
      setCart([]); setCustomerName(''); setCustomerPhone(''); setNotes(''); setDiscountValue(0);
      onShowToast(isDraft ? 'تم تعليق الفاتورة' : 'تم حفظ واعتماد البيع', 'success');
    } catch(err) { onShowToast(err instanceof Error ? err.message : 'تعذر حفظ الفاتورة','error'); }
    finally { setSaving(false); }
  };

  const recallInvoice = (inv: Invoice) => {
    setDraftId(inv.id);
    setCart(inv.items); setCustomerName(inv.customerName || ''); setCustomerPhone(inv.customerPhone || '');
    setDiscountValue(inv.discountValue); setDiscountType(inv.discountType); setShowOpenInvoices(false);
  };

  return (
    <div className="space-y-8 animate-in font-['Cairo'] pb-64 md:pb-12 select-text" dir="rtl">
      <div className="flex flex-col md:flex-row justify-between items-center gap-4 md:gap-6 bg-white p-4 md:p-6 rounded-2xl md:rounded-[2.5rem] border border-slate-100 shadow-sm">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 bg-indigo-600 text-white rounded-2xl flex items-center justify-center shadow-lg"><ShoppingCart size={24}/></div>
          <div><h3 className="font-black text-slate-800 text-base md:text-lg">كاشير {settings.appName}</h3><p className="text-[10px] text-slate-400 font-bold">إجمالي مبيعات اليوم: <span className="text-indigo-600 font-black"><Amount value={userTodaySalesTotal}/></span></p></div>
        </div>
        <div className="flex gap-3">
          <button onClick={() => setShowOpenInvoices(true)} className="px-6 py-3 bg-slate-800 text-white font-black rounded-xl text-[10px] flex items-center gap-2 relative">
            <PauseCircle size={16}/> فواتير معلقة
            {openInvoices.length > 0 && <span className="absolute -top-1 -right-1 w-5 h-5 bg-rose-600 text-white rounded-full flex items-center justify-center text-[9px] border-2 border-white">{openInvoices.length}</span>}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 md:gap-8">
        <div className="lg:col-span-8 space-y-6">
          <div className="bg-white p-3 md:p-6 rounded-[2rem] md:rounded-[2.5rem] border border-slate-200">
            <div className="relative">
              <Search className="absolute right-5 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
              <input type="text" placeholder="ابحث عن منتج..." className="w-full pr-14 pl-4 py-4 bg-slate-50 rounded-2xl outline-none font-black text-sm" value={searchTerm} onChange={e => setSearchTerm(e.target.value)} />
              {searchTerm && (
                <div className="absolute top-full left-0 right-0 mt-2 bg-white rounded-2xl shadow-2xl border border-slate-100 z-50">
                  {products.filter(p => !p.isDeleted && (p.name.toLowerCase().includes(searchTerm.toLowerCase()) || p.code.toLowerCase().includes(searchTerm.toLowerCase()) || String((p as any).barcode ?? '').includes(searchTerm))).slice(0, 5).map(p => (
                    <button key={p.id} onClick={() => addToCart(p)} className="w-full px-4 py-3 flex flex-col items-stretch gap-1 hover:bg-slate-50 border-b text-right">
                      <span className="font-black text-slate-700 text-sm leading-snug break-words">{p.name}</span>
                      <span className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-slate-400">رصيد: {p.stock}</span>
                        <span className="font-black text-indigo-600 whitespace-nowrap text-sm"><Amount value={p.retailPrice}/></span>
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="md:hidden space-y-3">
             {cart.map(item => (
               <div key={item.productId} className="bg-white rounded-2xl border border-slate-100 p-3 space-y-2">
                 <div className="flex items-start justify-between gap-2"><p className="font-black text-sm leading-tight line-clamp-2">{item.name}</p><span className="text-[11px] text-slate-500 whitespace-nowrap"><Amount value={item.unitPrice}/> للقطعة</span></div>
                 <div className="flex items-center justify-between gap-2">
                   <button aria-label="تقليل" onClick={() => setCart(cart.map(it => it.productId === item.productId ? {...it, quantity: Math.max(1, it.quantity - 1), subtotal: (it.quantity - 1) * it.unitPrice} : it))} className="w-11 h-11 flex items-center justify-center bg-slate-100 rounded-xl"><Minus size={18}/></button>
                   <span className="w-7 text-center font-black tabular-nums">{item.quantity}</span>
                   <button aria-label="زيادة" onClick={() => setCart(cart.map(it => it.productId === item.productId ? {...it, quantity: it.quantity + 1, subtotal: (it.quantity + 1) * it.unitPrice} : it))} className="w-11 h-11 flex items-center justify-center bg-indigo-50 text-indigo-600 rounded-xl"><Plus size={18}/></button>
                   <span className="font-black text-indigo-600 min-w-[72px] text-left"><Amount value={item.subtotal}/></span>
                   <button aria-label="حذف" onClick={() => setCart(cart.filter(it => it.productId !== item.productId))} className="w-11 h-11 flex items-center justify-center text-rose-500"><Trash2 size={18}/></button>
                 </div>
               </div>
             ))}
             {cart.length === 0 && <p className="text-center text-slate-400 py-10 text-sm">السلة فارغة</p>}
           </div>
           <div className="hidden md:block bg-white rounded-[2.5rem] border border-slate-100 shadow-sm overflow-hidden min-h-[400px]">
             <table className="w-full text-right text-xs">
               <thead className="bg-slate-50 text-slate-400 font-black uppercase text-[9px] border-b"><tr><th className="px-6 py-4">الصنف</th><th className="px-6 py-4 text-center">الكمية</th><th className="px-6 py-4 text-left">الإجمالي</th><th className="px-6 py-4"></th></tr></thead>
               <tbody className="divide-y divide-slate-50 font-bold">
                 {cart.map(item => (
                   <tr key={item.productId} className="hover:bg-slate-50">
                     <td className="px-6 py-4 text-slate-800">{item.name}</td>
                     <td className="px-6 py-4 text-center">
                       <div className="flex items-center justify-center gap-2">
                         <button onClick={() => setCart(cart.map(it => it.productId === item.productId ? {...it, quantity: Math.max(1, it.quantity - 1), subtotal: (it.quantity - 1) * it.unitPrice} : it))} className="p-1 bg-slate-100 rounded text-slate-400"><Minus size={12}/></button>
                         <span className="w-8 text-center">{item.quantity}</span>
                         <button onClick={() => setCart(cart.map(it => it.productId === item.productId ? {...it, quantity: it.quantity + 1, subtotal: (it.quantity + 1) * it.unitPrice} : it))} className="p-1 bg-indigo-50 rounded text-indigo-600"><Plus size={12}/></button>
                       </div>
                     </td>
                     <td className="px-6 py-4 text-left text-indigo-600">{item.subtotal.toLocaleString()}</td>
                     <td className="px-6 py-4 text-left"><button onClick={() => setCart(cart.filter(it => it.productId !== item.productId))} className="text-slate-200 hover:text-rose-500"><Trash2 size={16}/></button></td>
                   </tr>
                 ))}
                 {cart.length === 0 && (<tr><td colSpan={4} className="py-32 text-center opacity-20 italic">السلة فارغة حالياً</td></tr>)}
               </tbody>
             </table>
          </div>
        </div>

        <div className="lg:col-span-4 space-y-6">
          <div className="bg-white p-4 md:p-8 rounded-[2rem] md:rounded-[3rem] border border-slate-100 shadow-xl space-y-4 md:space-y-6">
             <button onClick={() => setShowCustomer(v => !v)} className="md:hidden w-full py-2.5 bg-slate-50 rounded-xl text-[11px] font-black text-slate-600 flex items-center justify-center gap-2"><User size={14}/> {showCustomer ? 'إخفاء بيانات العميل والخصم' : 'بيانات العميل والخصم'}</button>
             <div className={`${showCustomer ? 'block' : 'hidden'} md:block space-y-6`}>
             <div className="space-y-2">
               <label className="text-[10px] font-black text-slate-400 uppercase">اسم العميل (اختياري)</label>
               <input type="text" className="w-full px-5 py-3 bg-slate-50 rounded-xl outline-none font-bold text-xs border border-transparent focus:border-indigo-100 transition-all" value={customerName} onChange={e => setCustomerName(e.target.value)} placeholder="اسم العميل..." />
             </div>

             <div className="space-y-2 relative">
               <div className="flex justify-between items-center mb-1">
                 <label className="text-[10px] font-black text-slate-400 uppercase">رقم الهاتف</label>
                 {isFrequentCustomer && (
                   <span className="flex items-center gap-1 text-[9px] font-black text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-lg animate-bounce">
                     <Star size={10} fill="currentColor"/> عميل مميز
                   </span>
                 )}
               </div>
               <div className="relative">
                 <Phone size={14} className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-300" />
                 <input type="text" className={`w-full pr-10 pl-4 py-3 bg-slate-50 rounded-xl outline-none font-bold text-xs border transition-all ${isFrequentCustomer ? 'border-emerald-200 ring-2 ring-emerald-500/5' : 'border-transparent focus:border-indigo-100'}`} value={customerPhone} onChange={e => setCustomerPhone(e.target.value)} placeholder="01XXXXXXXXX" />
               </div>
             </div>

             <div className="space-y-4 pt-4 border-t">
               <div className="flex justify-between items-center"><label className="text-[10px] font-black text-slate-400 uppercase">الخصم</label></div>
               <div className="grid grid-cols-2 gap-1 bg-slate-100 rounded-xl p-1" role="group" aria-label="نوع الخصم">
                 <button onClick={() => setDiscountType('percentage')} className={`py-2 rounded-lg text-[11px] font-black text-center transition-all ${discountType === 'percentage' ? 'bg-white shadow text-indigo-600' : 'text-slate-400'}`}>نسبة %</button>
                 <button onClick={() => setDiscountType('fixed')} className={`py-2 rounded-lg text-[11px] font-black text-center transition-all ${discountType === 'fixed' ? 'bg-white shadow text-indigo-600' : 'text-slate-400'}`}>مبلغ ج.م</button>
               </div>
               <input type="number" className="w-full px-5 py-3 bg-slate-50 rounded-xl outline-none font-black text-xs text-center" value={discountValue || ''} onChange={e => setDiscountValue(Number(e.target.value))} placeholder={`قيمة الخصم ${discountType === 'percentage' ? '%' : 'ج.م'}`} />
             </div>

             </div>
             <div className="flex justify-between items-center text-xs font-black text-slate-400 uppercase"><span>الإجمالي:</span><span className="text-slate-700">{cart.reduce((a, b) => a + b.subtotal, 0).toLocaleString()}</span></div>
             <div className="md:hidden fixed bottom-[118px] inset-x-3 z-40 bg-white rounded-2xl shadow-lg border border-slate-100 px-4 py-2.5 flex items-center justify-between gap-3">
               <div><p className="text-[9px] font-black text-slate-400">الصافي</p><p className="font-black text-lg"><Amount value={Math.max(0, cart.reduce((a, b) => a + b.subtotal, 0) - (discountType === 'percentage' ? cart.reduce((a, b) => a + b.subtotal, 0) * discountValue / 100 : discountValue))}/></p></div>
               <div className="flex-1 max-w-[230px]"><SlideToConfirm label="اسحب لإتمام البيع" busy={saving} disabled={!cart.length} onConfirm={() => handleCheckout(false)}/></div>
             </div>
             <div className="hidden md:block pt-6 border-t">
               <div className="text-center mb-6"><p className="text-[10px] font-black text-slate-400 uppercase">الصافي</p><h2 className="text-4xl font-black text-slate-800">{Math.max(0, cart.reduce((a, b) => a + b.subtotal, 0) - (discountType === 'percentage' ? (cart.reduce((a, b) => a + b.subtotal, 0) * discountValue / 100) : discountValue)).toLocaleString()} ج.م</h2></div>
               <div className="flex gap-2">
                 <button disabled={saving} onClick={() => handleCheckout(true)} className="flex-1 py-4 bg-slate-800 text-white font-black rounded-2xl text-[10px]">تعليق</button>
                 <button disabled={saving} onClick={() => handleCheckout(false)} className="flex-[2] py-4 bg-indigo-600 text-white font-black rounded-2xl text-[10px] shadow-lg">إتمام البيع</button>
               </div>
             </div>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-[2.5rem] border border-slate-100 shadow-sm overflow-hidden">
        <div className="p-6 border-b bg-slate-50/50 flex flex-col md:flex-row justify-between items-center gap-4">
           <div className="flex items-center gap-3">
              <div className="p-2 bg-indigo-50 text-indigo-600 rounded-xl"><Activity size={18}/></div>
              <h4 className="font-black text-sm">نشاط اليوم</h4>
           </div>
           <div className="relative w-full md:w-64">
              <Search className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-300" size={14}/>
              <input type="text" placeholder="بحث برقم الفاتورة..." className="w-full pr-9 pl-4 py-2 bg-white border rounded-xl outline-none text-[10px] font-bold" value={logSearch} onChange={e => setLogSearch(e.target.value)}/>
           </div>
        </div>
        <div className="overflow-x-auto min-w-0 max-w-full">
           <table className="w-full text-right text-[10px] font-bold">
              <thead className="bg-slate-50 text-slate-400 uppercase text-[8px] border-b">
                 <tr>
                    <th className="px-6 py-4">رقم الفاتورة</th>
                    <th className="px-6 py-4 cursor-pointer" onClick={() => setSortConfig({key: 'timestamp', direction: sortConfig?.direction === 'asc' ? 'desc' : 'asc'})}>التوقيت <ArrowUpDown size={8} className="inline"/></th>
                    <th className="px-6 py-4">العميل</th>
                    <th className="px-6 py-4 text-center">قبل الخصم</th>
                    <th className="px-6 py-4 text-center">قيمة الخصم</th>
                    <th className="px-6 py-4 text-center cursor-pointer" onClick={() => setSortConfig({key: 'netTotal', direction: sortConfig?.direction === 'asc' ? 'desc' : 'asc'})}>الصافي <ArrowUpDown size={8} className="inline"/></th>
                    <th className="px-6 py-4 text-left">معاينة</th>
                 </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                 {sortedTodayLog.map(inv => (
                    <tr key={inv.id} className="hover:bg-slate-50 transition-all">
                       <td className="px-6 py-3 text-indigo-600 cursor-pointer hover:underline" onClick={() => copyToClipboard(String(inv.docNo ?? ''), onShowToast)}>#{inv.docNo ?? '—'}</td>
                       <td className="px-6 py-3 text-slate-400">{inv.time}</td>
                       <td className="px-6 py-3">{inv.customerName || 'نقدي'}</td>
                       <td className="px-6 py-3 text-center text-slate-400">{inv.totalBeforeDiscount.toLocaleString()} ج.م</td>
                       <td className="px-6 py-3 text-center text-rose-500">
                          {(() => {
                            const money = Math.max(0, Math.round((inv.totalBeforeDiscount - inv.netTotal) * 100) / 100);
                            const pct = inv.totalBeforeDiscount > 0 ? (money / inv.totalBeforeDiscount) * 100 : 0;
                            return <><Amount value={money}/>{money > 0 && <span className="text-[8px] mr-1 opacity-70">({num(pct, 1)}%)</span>}</>;
                          })()}
                       </td>
                       <td className="px-6 py-3 text-center font-black">{inv.netTotal.toLocaleString()} ج.م</td>
                       <td className="px-6 py-3 text-left"><button onClick={() => setPreviewInvoice(inv)} className="p-1.5 bg-slate-100 text-slate-400 rounded-lg hover:bg-indigo-600 hover:text-white"><Eye size={12}/></button></td>
                    </tr>
                 ))}
                 {sortedTodayLog.length === 0 && (<tr><td colSpan={7} className="py-12 text-center text-slate-300 italic">لا يوجد عمليات مسجلة بعد</td></tr>)}
              </tbody>
           </table>
        </div>
      </div>

      {showOpenInvoices && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-[2000] flex items-center justify-center p-4">
          <div className="bg-white rounded-[2.5rem] w-full max-w-md shadow-2xl overflow-hidden">
            <div className="p-6 bg-slate-800 text-white flex justify-between items-center"><h3 className="font-black text-sm">المسودات المعلقة</h3><button onClick={() => setShowOpenInvoices(false)}><X/></button></div>
            <div className="p-6 max-h-[60vh] overflow-y-auto space-y-4">
               {openInvoices.map(inv => (
                 <div key={inv.id} className="p-4 bg-slate-50 rounded-2xl flex justify-between items-center border">
                    <div><p className="text-xs font-black">#{inv.docNo ?? '—'}</p><p className="text-[10px] text-slate-400">{inv.netTotal} ج.م</p></div>
                    <button onClick={() => recallInvoice(inv)} className="p-2 bg-indigo-600 text-white rounded-lg"><PlayCircle size={14}/></button>
                 </div>
               ))}
            </div>
          </div>
        </div>
      )}

      {previewInvoice && (
        <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-md z-[3000] flex items-center justify-center p-4">
          <div className="bg-white rounded-[2.5rem] w-full max-w-2xl max-h-[90vh] overflow-y-auto">
             <div className="p-6 border-b flex justify-between items-center">
                <h3 className="font-black text-sm">معاينة الفاتورة</h3>
                <button onClick={() => setPreviewInvoice(null)}><X/></button>
             </div>
             <div className="p-6"><InvoiceTemplate invoice={previewInvoice} settings={settings} /></div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Sales;
