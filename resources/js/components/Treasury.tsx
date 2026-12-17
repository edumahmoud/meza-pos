
import React, { useMemo, useState } from 'react';
import {
  Landmark, TrendingUp, TrendingDown, Wallet, Activity,
  ArrowUpCircle, ArrowDownCircle, Banknote, History, Receipt, CreditCard, X, Save
} from 'lucide-react';
import { Invoice, Expense, SupplierPayment, User as UserType } from '../types';

interface TreasuryProps {
  invoices: Invoice[];
  expenses: Expense[];
  supplierPayments: SupplierPayment[];
  onShowToast: (m: string, t: 'success' | 'error') => void;
  user: UserType;
}

const Treasury: React.FC<TreasuryProps> = ({ invoices, expenses, supplierPayments, onShowToast, user }) => {
  const [isPayOpen, setIsPayOpen] = useState(false);
  const [payAmount, setPayAmount] = useState(0);
  const [payNotes, setPayNotes] = useState('');

  const treasuryStats = useMemo(() => {
    const totalInflow = invoices.filter(i => !i.isDeleted).reduce((a, b) => a + b.netTotal, 0);
    const totalExpenses = expenses.reduce((a, b) => a + b.amount, 0);
    const totalSupplierPayments = (supplierPayments || []).reduce((a, b) => a + b.amount, 0);
    const totalOutflow = totalExpenses + totalSupplierPayments;
    const netLiquidity = totalInflow - totalOutflow;

    return { totalInflow, totalOutflow, netLiquidity, totalExpenses, totalSupplierPayments };
  }, [invoices, expenses, supplierPayments]);

  const recentTransactions = useMemo(() => {
    const invs = invoices.filter(i => !i.isDeleted).map(i => ({
      id: i.id,
      type: 'in' as const,
      label: i.customerName || 'عميل نقدي',
      amount: i.netTotal,
      time: i.time,
      date: i.date,
      timestamp: i.timestamp,
      icon: <ArrowUpCircle size={16} className="text-emerald-500" />
    }));

    const exps = expenses.map(e => ({
      id: e.id,
      type: 'out' as const,
      label: e.description,
      amount: e.amount,
      time: e.time,
      date: e.date,
      timestamp: e.timestamp,
      icon: <ArrowDownCircle size={16} className="text-rose-500" />
    }));

    return [...invs, ...exps].sort((a, b) => b.timestamp - a.timestamp).slice(0, 15);
  }, [invoices, expenses]);

  return (
    <div className="space-y-8 animate-in font-['Cairo'] pb-12 select-text" dir="rtl">
      {/* Treasury Dashboard Header */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-sm relative overflow-hidden group">
           <ArrowUpCircle size={120} className="absolute -bottom-10 -left-10 text-emerald-50 opacity-5 rotate-12 transition-transform group-hover:scale-110" />
           <div className="p-4 bg-emerald-50 text-emerald-600 rounded-2xl w-fit shadow-sm mb-4"><TrendingUp size={24}/></div>
           <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">إجمالي الوارد النقدي</p>
           <h3 className="text-3xl font-black text-emerald-600">{treasuryStats.totalInflow.toLocaleString()} <span className="text-sm">ج.م</span></h3>
        </div>

        <div className="bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-sm relative overflow-hidden group">
           <ArrowDownCircle size={120} className="absolute -bottom-10 -left-10 text-rose-50 opacity-5 rotate-12 transition-transform group-hover:scale-110" />
           <div className="p-4 bg-rose-50 text-rose-600 rounded-2xl w-fit shadow-sm mb-4"><TrendingDown size={24}/></div>
           <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">إجمالي المصروفات والنواقص</p>
           <h3 className="text-3xl font-black text-rose-600">{treasuryStats.totalOutflow.toLocaleString()} <span className="text-sm">ج.م</span></h3>
        </div>

        <div className="bg-slate-900 p-8 rounded-[2.5rem] shadow-2xl relative overflow-hidden group">
           <Landmark size={150} className="absolute -bottom-10 -left-10 text-white/5 rotate-12 transition-transform group-hover:scale-110" />
           <div className="p-4 bg-white/10 text-indigo-400 rounded-2xl w-fit mb-4 backdrop-blur-md border border-white/5"><Wallet size={24}/></div>
           <p className="text-[10px] font-black text-indigo-300/60 uppercase tracking-widest mb-1">صافي السيولة النقدية الحالية</p>
           <h3 className="text-4xl font-black text-white">{treasuryStats.netLiquidity.toLocaleString()} <span className="text-sm text-white/50">ج.م</span></h3>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
         {/* Detailed Outflow Breakdown */}
         <div className="bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-sm">
            <div className="flex items-center justify-between mb-8">
               <div className="flex items-center gap-4">
                  <div className="p-3 bg-slate-50 text-slate-600 rounded-2xl shadow-sm"><Activity size={20}/></div>
                  <div><h4 className="font-black text-slate-800 text-sm">تفاصيل المصروفات</h4><p className="text-[10px] text-slate-400 font-bold uppercase">توزيع السيولة الخارجة</p></div>
               </div>
            </div>
            <div className="space-y-6">
               <div className="flex items-center justify-between p-5 bg-slate-50 rounded-3xl group hover:bg-white border border-transparent hover:border-slate-100 transition-all">
                  <div className="flex items-center gap-4">
                     <div className="p-3 bg-white rounded-xl text-rose-500 shadow-sm"><Receipt size={20}/></div>
                     <div><p className="text-xs font-black text-slate-700">مصروفات تشغيل عامة</p><p className="text-[9px] text-slate-400 font-bold">كهرباء، إيجار، خدمات...</p></div>
                  </div>
                  <span className="text-lg font-black text-rose-600">{treasuryStats.totalExpenses.toLocaleString()} ج.م</span>
               </div>
               <div className="flex items-center justify-between p-5 bg-slate-50 rounded-3xl group hover:bg-white border border-transparent hover:border-slate-100 transition-all">
                  <div className="flex items-center gap-4">
                     <div className="p-3 bg-white rounded-xl text-indigo-600 shadow-sm"><CreditCard size={20}/></div>
                     <div><p className="text-xs font-black text-slate-700">سداد مديونيات الموردين</p><p className="text-[9px] text-slate-400 font-bold">دفعات كاش للموردين</p></div>
                  </div>
                  <span className="text-lg font-black text-indigo-600">{treasuryStats.totalSupplierPayments.toLocaleString()} ج.م</span>
               </div>
            </div>
         </div>

         {/* Transaction History */}
         <div className="bg-white rounded-[2.5rem] border border-slate-100 shadow-sm overflow-hidden flex flex-col h-[500px]">
            <div className="p-6 border-b bg-slate-50/50 flex items-center justify-between shrink-0">
               <div className="flex items-center gap-3"><div className="p-2 bg-indigo-50 text-indigo-600 rounded-xl shadow-sm"><History size={18}/></div><h4 className="font-black text-sm text-slate-800">سجل حركة الخزنة (تاريخي)</h4></div>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-3 scrollbar-hide">
               {recentTransactions.map(tx => (
                 <div key={tx.id} className="flex items-center justify-between p-4 bg-slate-50/50 rounded-2xl hover:bg-white border border-transparent hover:border-slate-100 transition-all">
                    <div className="flex items-center gap-4">
                       <div className="w-10 h-10 bg-white rounded-xl shadow-sm flex items-center justify-center">{tx.icon}</div>
                       <div><p className="text-xs font-black text-slate-800 truncate max-w-[150px]">{tx.label}</p><p className="text-[9px] text-slate-400 font-bold uppercase">{tx.date} | {tx.time}</p></div>
                    </div>
                    <div className="text-left"><p className={`text-sm font-black ${tx.type === 'in' ? 'text-emerald-600' : 'text-rose-600'}`}>{tx.type === 'in' ? '+' : '-'}{tx.amount.toLocaleString()} ج.م</p></div>
                 </div>
               ))}
               {recentTransactions.length === 0 && (
                 <div className="flex flex-col items-center justify-center h-full opacity-20"><Activity size={48} className="mb-4"/><p className="text-xs font-black">لا توجد حركات مسجلة حالياً</p></div>
               )}
            </div>
         </div>
      </div>

      {isPayOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-[1200] flex items-center justify-center p-4">
          <div className="bg-white rounded-[2.5rem] w-full max-w-sm shadow-2xl overflow-hidden animate-in">
             <div className="p-6 bg-slate-800 text-white flex justify-between items-center"><h3 className="font-black text-sm">سداد مديونية مورد</h3><button onClick={() => setIsPayOpen(false)}><X size={20}/></button></div>
             <div className="p-8 space-y-4">
                <div className="space-y-1.5"><label className="text-[10px] font-black text-slate-400 uppercase">المبلغ المسدد</label><input type="number" className="w-full px-5 py-3 bg-slate-50 border border-slate-200 rounded-xl outline-none font-bold text-sm" value={payAmount || ''} onChange={e=>setPayAmount(Number(e.target.value))}/></div>
                <div className="space-y-1.5"><label className="text-[10px] font-black text-slate-400 uppercase">ملاحظات السداد</label><textarea className="w-full px-5 py-3 bg-slate-50 border border-slate-200 rounded-xl outline-none font-bold text-xs h-24" placeholder="اكتب رقم الإيصال أو أي تفاصيل أخرى..." value={payNotes} onChange={e=>setPayNotes(e.target.value)}/></div>
             </div>
             <div className="p-6 bg-slate-50 flex gap-4"><button onClick={()=>setIsPayOpen(false)} className="flex-1 py-4 bg-white text-slate-500 font-black rounded-xl text-xs">إلغاء</button><button onClick={()=>{ onShowToast("تم تسجيل السداد بنجاح", "success"); setIsPayOpen(false); setPayAmount(0); setPayNotes(''); }} className="flex-[1.5] py-4 bg-indigo-600 text-white font-black rounded-xl text-xs">تأكيد السداد</button></div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Treasury;
