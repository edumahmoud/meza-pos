
import React, { useState, useMemo } from 'react';
import { Search, Users, UserPlus, TrendingUp, Star, Receipt, UserCheck, Activity } from 'lucide-react';
import { Invoice } from '../types';

interface CustomersProps {
  invoices: Invoice[];
  onShowToast: (message: string, type: 'success' | 'error') => void;
}

const Customers: React.FC<CustomersProps> = ({ invoices, onShowToast }) => {
  const [searchTerm, setSearchTerm] = useState('');

  const customerList = useMemo(() => {
    const map = new Map<string, { phone: string, name: string, totalSpending: number, lastVisit: string, invoiceCount: number }>();
    invoices.filter(inv => !inv.isDeleted && inv.customerPhone).forEach(inv => {
      const phone = inv.customerPhone!;
      const current = map.get(phone) || { phone, name: inv.customerName || 'بدون اسم', totalSpending: 0, lastVisit: inv.date, invoiceCount: 0 };
      current.totalSpending += inv.netTotal;
      current.invoiceCount += 1;
      if (new Date(inv.timestamp) > new Date(current.lastVisit)) current.lastVisit = inv.date;
      map.set(phone, current);
    });
    return Array.from(map.values()).filter(c =>
      c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.phone.includes(searchTerm)
    ).sort((a,b) => b.totalSpending - a.totalSpending);
  }, [invoices, searchTerm]);

  const stats = useMemo(() => ({
    total: customerList.length,
    frequent: customerList.filter(c => c.invoiceCount >= 2).length,
    totalOps: invoices.filter(i => !i.isDeleted).length
  }), [customerList, invoices]);

  return (
    <div className="space-y-8 animate-in font-['Cairo'] pb-12 select-text" dir="rtl">
      {/* Enhanced Statistics Header */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-[2.5rem] border border-slate-100 shadow-sm flex items-center gap-5">
           <div className="p-4 bg-indigo-50 text-indigo-600 rounded-2xl shadow-sm"><Users size={28}/></div>
           <div><p className="text-[10px] font-black text-slate-400 uppercase mb-1">إجمالي قاعدة العملاء</p><h3 className="text-2xl font-black text-slate-800">{stats.total} عميل</h3></div>
        </div>
        <div className="bg-white p-6 rounded-[2.5rem] border border-slate-100 shadow-sm flex items-center gap-5">
           <div className="p-4 bg-amber-50 text-amber-600 rounded-2xl shadow-sm"><UserCheck size={28}/></div>
           <div><p className="text-[10px] font-black text-slate-400 uppercase mb-1">العملاء المميزين (2+ زيارات)</p><h3 className="text-2xl font-black text-slate-800">{stats.frequent} عميل مميز</h3></div>
        </div>
        <div className="bg-white p-6 rounded-[2.5rem] border border-slate-100 shadow-sm flex items-center gap-5">
           <div className="p-4 bg-emerald-50 text-emerald-600 rounded-2xl shadow-sm"><Activity size={28}/></div>
           <div><p className="text-[10px] font-black text-slate-400 uppercase mb-1">إجمالي عمليات البيع</p><h3 className="text-2xl font-black text-slate-800">{stats.totalOps} فاتورة مسددة</h3></div>
        </div>
      </div>

      <div className="bg-white p-6 rounded-[2.5rem] border border-slate-200 shadow-sm flex flex-col md:flex-row gap-4 items-center justify-between">
        <div className="relative flex-1 w-full">
          <Search className="absolute right-5 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
          <input type="text" placeholder="بحث باسم العميل أو رقم الموبايل..." className="w-full pr-14 pl-4 py-3 bg-slate-50 border border-slate-100 rounded-2xl outline-none font-bold text-sm" value={searchTerm} onChange={e => setSearchTerm(e.target.value)} />
        </div>
        <button onClick={() => onShowToast("يتم تسجيل العميل آلياً عند إجراء عملية بيع", "success")} className="px-8 py-3 bg-indigo-600 text-white font-black rounded-xl text-xs flex items-center gap-3 shadow-lg shrink-0">
          <UserPlus size={18}/> إضافة عميل جديد
        </button>
      </div>

      <div className="bg-white rounded-[2.5rem] border border-slate-100 shadow-sm overflow-hidden min-h-[400px]">
        <div className="overflow-x-auto"><table className="w-full text-right"><thead className="bg-slate-50 text-[10px] text-slate-400 font-black uppercase border-b">
              <tr><th className="px-8 py-5">العميل</th><th className="px-8 py-5">رقم الهاتف</th><th className="px-8 py-5 text-center">الزيارات</th><th className="px-8 py-5 text-center">إجمالي المشتريات</th><th className="px-8 py-5">آخر زيارة</th></tr></thead>
            <tbody className="divide-y divide-slate-50 font-bold">
              {customerList.map((c, i) => (
                <tr key={i} className="hover:bg-indigo-50/30 transition-all">
                  <td className="px-8 py-5"><div className="flex items-center gap-3"><div className="w-10 h-10 bg-indigo-100 text-indigo-600 rounded-xl flex items-center justify-center font-black">{c.name[0]}</div><span className="font-black text-slate-800 text-xs">{c.name}</span></div></td>
                  <td className="px-8 py-5 font-mono text-slate-500 text-xs">{c.phone}</td>
                  <td className="px-8 py-5 text-center"><span className={`px-3 py-1 rounded-full text-[10px] font-black ${c.invoiceCount >= 2 ? 'bg-indigo-100 text-indigo-600' : 'bg-slate-100 text-slate-600'}`}>{c.invoiceCount}</span></td>
                  <td className="px-8 py-5 text-center font-black text-emerald-600">{c.totalSpending.toLocaleString()} ج.م</td>
                  <td className="px-8 py-5 text-slate-400 text-[10px] font-bold">{c.lastVisit}</td>
                </tr>
              ))}
            </tbody>
          </table></div>
      </div>
    </div>
  );
};

export default Customers;
