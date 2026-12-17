
import React, { useMemo } from 'react';
import {
  TrendingUp, TrendingDown, Package, Gem, RotateCcw, Landmark, AlertTriangle, ShoppingCart, Users, Award, ZapOff, ChevronUp, ChevronDown
} from 'lucide-react';
import { Invoice, ReturnRecord, Expense, Product, SupplierPayment, User as UserType, StaffPayment, PurchaseRecord, Supplier } from '../types';

// Updated DashboardProps to include additional properties being passed from App.tsx
interface DashboardProps {
  invoices: Invoice[];
  returns: ReturnRecord[];
  expenses: Expense[];
  products: Product[];
  staffPayments: StaffPayment[];
  user: UserType;
  purchases?: PurchaseRecord[];
  payments?: SupplierPayment[];
  suppliers?: Supplier[];
  onProductClick?: (product: Product) => void;
}

const Dashboard: React.FC<DashboardProps> = ({ invoices, returns, expenses, products, staffPayments, user }) => {
  const isAdmin = user.role === 'admin' || user.role === 'it_support' || user.role === 'general_manager';

  const stats = useMemo(() => {
    const activeInvoices = invoices.filter(i => i.status === 'completed' && !i.isDeleted);
    const activeReturns = returns.filter(r => !r.isDeleted);

    const revenue = activeInvoices.reduce((a, b) => a + b.netTotal, 0);
    const totalExps = expenses.reduce((a, b) => a + b.amount, 0);
    const totalSalaries = (staffPayments || []).filter(p => p.paymentType !== 'خصم').reduce((a, b) => a + b.amount, 0);
    const totalDiscounts = (staffPayments || []).filter(p => p.paymentType === 'خصم').reduce((a, b) => a + b.amount, 0);
    const returnsValue = activeReturns.reduce((a, b) => a + b.totalRefund, 0);

    const salesCOGS = activeInvoices.reduce((acc, inv) => acc + inv.items.reduce((sum, item) => sum + (item.quantity * (item.wholesalePriceAtSale || 0)), 0), 0);
    const returnsCOGS = activeReturns.reduce((acc, ret) => acc + ret.items.reduce((sum, item) => sum + (item.quantity * (item.wholesalePriceAtSale || 0)), 0), 0);
    const netCOGS = salesCOGS - returnsCOGS;

    const netProfit = revenue - netCOGS - totalExps - totalSalaries - returnsValue + totalDiscounts;
    const cashInHand = revenue - totalExps - totalSalaries - returnsValue;

    // المنتجات الأكثر والأقل مبيعاً
    const perf: Record<string, { name: string, qty: number }> = {};
    activeInvoices.forEach(inv => inv.items.forEach(it => {
      perf[it.productId] = { name: it.name, qty: (perf[it.productId]?.qty || 0) + it.quantity };
    }));
    activeReturns.forEach(ret => ret.items.forEach(it => {
      if (perf[it.productId]) perf[it.productId].qty -= it.quantity;
    }));

    const sortedPerf = Object.entries(perf).map(([id, d]) => ({ id, ...d })).sort((a,b) => b.qty - a.qty);

    return {
      revenue, totalExps, netProfit, cashInHand,
      invValue: products.reduce((acc, p) => acc + (p.stock * p.wholesalePrice), 0),
      returnsValue, totalSalaries,
      lowStockItems: products.filter(p => !p.isDeleted && p.stock <= p.lowStockThreshold),
      topSellers: sortedPerf.slice(0, 5),
      bottomSellers: sortedPerf.filter(p => p.qty > 0).reverse().slice(0, 5)
    };
  }, [products, invoices, expenses, staffPayments, returns]);

  return (
    <div className="space-y-8 animate-in font-['Cairo'] select-text pb-10" dir="rtl">
      {/* بطاقة القمة */}
      {isAdmin && (
        <div className="bg-slate-900 p-8 rounded-[3rem] shadow-2xl relative overflow-hidden border border-white/5">
           <div className="absolute top-0 left-0 w-full h-full bg-[radial-gradient(circle_at_top_right,_var(--tw-gradient-stops))] from-indigo-500/10 via-transparent to-transparent"></div>
           <div className="relative z-10 flex flex-col md:flex-row justify-between items-center gap-8">
              <div>
                 <p className="text-[10px] font-black text-indigo-400 uppercase tracking-[0.2em] mb-2 flex items-center gap-2">
                    <Gem size={14}/> صافي الربح التشغيلي الإجمالي
                 </p>
                 <h2 className="text-4xl md:text-5xl font-black text-white leading-tight">
                    {stats.netProfit.toLocaleString()} <span className="text-xl font-bold text-white/30">ج.م</span>
                 </h2>
                 <p className="text-[11px] text-white/40 font-bold mt-4 border-r-2 border-indigo-500 pr-3 uppercase">السيولة المتاحة: {stats.cashInHand.toLocaleString()} ج.م</p>
              </div>
              <div className="flex gap-4 w-full md:w-auto">
                 <div className="flex-1 bg-white/5 backdrop-blur-md p-5 rounded-3xl border border-white/10 text-center">
                    <p className="text-[9px] font-black text-white/40 uppercase mb-2">قيمة المخزون</p>
                    <p className="text-lg font-black text-indigo-400">{stats.invValue.toLocaleString()}</p>
                 </div>
              </div>
           </div>
        </div>
      )}

      {/* Grid Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <div className="bg-white p-5 rounded-[2rem] border border-slate-100 shadow-sm">
          <div className="p-3 bg-emerald-50 text-emerald-600 rounded-xl w-fit mb-3"><ShoppingCart size={20} /></div>
          <p className="text-slate-400 text-[9px] font-black uppercase mb-1">المبيعات</p>
          <h3 className="text-lg font-black text-slate-800">{stats.revenue.toLocaleString()}</h3>
        </div>
        <div className="bg-white p-5 rounded-[2rem] border border-slate-100 shadow-sm">
          <div className="p-3 bg-rose-50 text-rose-600 rounded-xl w-fit mb-3"><RotateCcw size={20} /></div>
          <p className="text-slate-400 text-[9px] font-black uppercase mb-1">المرتجعات</p>
          <h3 className="text-lg font-black text-rose-600">{stats.returnsValue.toLocaleString()}</h3>
        </div>
        <div className="bg-white p-5 rounded-[2rem] border border-slate-100 shadow-sm">
          <div className="p-3 bg-orange-50 text-orange-600 rounded-xl w-fit mb-3"><TrendingDown size={20} /></div>
          <p className="text-slate-400 text-[9px] font-black uppercase mb-1">المصاريف</p>
          <h3 className="text-lg font-black text-slate-800">{stats.totalExps.toLocaleString()}</h3>
        </div>
        <div className="bg-white p-5 rounded-[2rem] border border-slate-100 shadow-sm">
          <div className="p-3 bg-indigo-50 text-indigo-600 rounded-xl w-fit mb-3"><Users size={20} /></div>
          <p className="text-slate-400 text-[9px] font-black uppercase mb-1">الرواتب</p>
          <h3 className="text-lg font-black text-slate-800">{stats.totalSalaries.toLocaleString()}</h3>
        </div>
        <div className="bg-white p-5 rounded-[2rem] border border-slate-100 shadow-sm">
          <div className="p-3 bg-slate-50 text-slate-600 rounded-xl w-fit mb-3"><Package size={20} /></div>
          <p className="text-slate-400 text-[9px] font-black uppercase mb-1">المخزن</p>
          <h3 className="text-lg font-black text-slate-800">{products.filter(p => !p.isDeleted).length}</h3>
        </div>
        <div className="bg-white p-5 rounded-[2rem] border border-slate-100 shadow-sm">
          <div className="p-3 bg-rose-50 text-rose-500 rounded-xl w-fit mb-3"><AlertTriangle size={20} /></div>
          <p className="text-slate-400 text-[9px] font-black uppercase mb-1">النواقص</p>
          <h3 className="text-lg font-black text-rose-600">{stats.lowStockItems.length}</h3>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
         {/* تحذير المخزون */}
         <div className="bg-white p-6 rounded-[2.5rem] border border-slate-100 shadow-sm flex flex-col h-[400px]">
            <div className="flex items-center gap-3 mb-6">
               <div className="p-2 bg-rose-50 text-rose-600 rounded-xl"><AlertTriangle size={20}/></div>
               <div>
                 <h4 className="font-black text-sm text-slate-800">تحذير المخزون</h4>
                 <p className="text-[9px] text-slate-400 font-bold uppercase">أصناف وصلت لحد الطلب</p>
               </div>
            </div>
            <div className="flex-1 overflow-y-auto space-y-3 scrollbar-hide">
               {stats.lowStockItems.map(p => (
                  <div key={p.id} className="flex items-center justify-between p-4 bg-rose-50/50 rounded-2xl border border-rose-100">
                     <div>
                        <p className="text-xs font-black text-slate-700">{p.name}</p>
                        <p className="text-[8px] text-slate-400 font-bold uppercase">كود: {p.code}</p>
                     </div>
                     <span className="px-3 py-1 bg-white text-rose-600 text-[10px] font-black rounded-lg border border-rose-100">{p.stock} قطعة</span>
                  </div>
               ))}
               {stats.lowStockItems.length === 0 && <p className="text-center py-20 text-[10px] font-bold text-slate-300 italic">المخزون في وضع آمن</p>}
            </div>
         </div>

         {/* الأكثر مبيعاً */}
         <div className="bg-white p-6 rounded-[2.5rem] border border-slate-100 shadow-sm flex flex-col h-[400px]">
            <div className="flex items-center gap-3 mb-6">
               <div className="p-2 bg-indigo-50 text-indigo-600 rounded-xl"><Award size={20}/></div>
               <div>
                 <h4 className="font-black text-sm text-slate-800">الأكثر مبيعاً</h4>
                 <p className="text-[9px] text-slate-400 font-bold uppercase">تحليل حركة الأصناف</p>
               </div>
            </div>
            <div className="flex-1 overflow-y-auto space-y-3 scrollbar-hide">
               {stats.topSellers.map((it, idx) => (
                  <div key={it.id} className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl group hover:bg-indigo-50 transition-all">
                     <div className="flex items-center gap-3">
                        <span className="w-6 h-6 flex items-center justify-center bg-white rounded-lg text-[10px] font-black text-indigo-600 shadow-sm">#{idx+1}</span>
                        <p className="text-xs font-black text-slate-700">{it.name}</p>
                     </div>
                     <div className="flex items-center gap-1 text-emerald-600 font-black text-xs">
                        <ChevronUp size={12}/> {it.qty}
                     </div>
                  </div>
               ))}
            </div>
         </div>

         {/* الأقل مبيعاً */}
         <div className="bg-white p-6 rounded-[2.5rem] border border-slate-100 shadow-sm flex flex-col h-[400px]">
            <div className="flex items-center gap-3 mb-6">
               <div className="p-2 bg-slate-100 text-slate-500 rounded-xl"><ZapOff size={20}/></div>
               <div>
                 <h4 className="font-black text-sm text-slate-800">الأقل مبيعاً</h4>
                 <p className="text-[9px] text-slate-400 font-bold uppercase">أصناف تحتاج لترويج</p>
               </div>
            </div>
            <div className="flex-1 overflow-y-auto space-y-3 scrollbar-hide">
               {stats.bottomSellers.map((it, idx) => (
                  <div key={it.id} className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl group hover:bg-rose-50 transition-all">
                     <p className="text-xs font-black text-slate-700">{it.name}</p>
                     <div className="flex items-center gap-1 text-rose-400 font-black text-xs">
                        <ChevronDown size={12}/> {it.qty}
                     </div>
                  </div>
               ))}
            </div>
         </div>
      </div>
    </div>
  );
};

export default Dashboard;
