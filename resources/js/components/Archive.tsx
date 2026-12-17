
import React, { useState, useMemo } from 'react';
import { Search, Eye, Hash, X, DownloadCloud, Copy, Check, Trash2, Calendar, User, ArrowUpDown } from 'lucide-react';
import { Invoice, User as UserType } from '../types';

const copyToClipboard = (text: string, onShowToast?: any) => {
  navigator.clipboard.writeText(text);
  onShowToast?.(`تم نسخ الكود: ${text}`, "success");
};

interface ArchiveProps {
  invoices: Invoice[];
  onDeleteInvoice: (id: string, reason: string, user: UserType) => void;
  onShowToast?: (message: string, type: 'success' | 'error') => void;
  user: UserType;
  canDelete: boolean;
}

const Archive: React.FC<ArchiveProps> = ({ invoices, onDeleteInvoice, onShowToast, user, canDelete }) => {
  const [search, setSearch] = useState('');
  const [confirmDelete, setConfirmDelete] = useState<{id: string, reason: string} | null>(null);
  const [sortConfig, setSortConfig] = useState<{ key: string, direction: 'asc' | 'desc' } | null>({ key: 'timestamp', direction: 'desc' });

  const filtered = useMemo(() => {
    let list = invoices.filter(inv => !inv.isDeleted && (inv.id.toLowerCase().includes(search.toLowerCase()) || inv.customerName?.toLowerCase().includes(search.toLowerCase())));

    if (sortConfig !== null) {
      list.sort((a: any, b: any) => {
        if (a[sortConfig.key] < b[sortConfig.key]) return sortConfig.direction === 'asc' ? -1 : 1;
        if (a[sortConfig.key] > b[sortConfig.key]) return sortConfig.direction === 'asc' ? 1 : -1;
        return 0;
      });
    }
    return list;
  }, [invoices, search, sortConfig]);

  const handleSort = (key: string) => {
    let direction: 'asc' | 'desc' = 'asc';
    if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  const handleDeleteSubmit = () => {
    if (!confirmDelete || !confirmDelete.reason.trim()) return;
    onDeleteInvoice(confirmDelete.id, confirmDelete.reason, user);
    onShowToast?.("تمت أرشفة وإلغاء الفاتورة نهائياً", "success");
    setConfirmDelete(null);
  };

  return (
    <div className="space-y-8 animate-in font-['Cairo'] select-text" dir="rtl">
      <div className="bg-white p-6 rounded-[2.5rem] border border-slate-200 flex flex-col md:flex-row gap-6 items-center justify-between no-print">
        <div className="relative flex-1 w-full"><Search className="absolute right-5 top-1/2 -translate-y-1/2 text-slate-400" size={18} /><input type="text" placeholder="ابحث في الأرشيف..." className="w-full pr-14 pl-4 py-3 bg-slate-50 rounded-xl outline-none font-bold text-sm" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
        <div className="px-6 py-3 bg-indigo-50 text-indigo-700 rounded-xl text-[10px] font-black border border-indigo-100">السجلات المتاحة: {invoices.filter(i => !i.isDeleted).length}</div>
      </div>

      <div className="bg-white rounded-[2.5rem] border border-slate-100 shadow-sm overflow-hidden min-h-[400px]">
        <div className="overflow-x-auto">
          <table className="w-full text-right text-[10px] min-w-[900px]">
            <thead className="bg-slate-50 text-slate-500 font-black uppercase text-[8px] border-b">
              <tr>
                <th className="px-6 py-5 cursor-pointer hover:text-indigo-600" onClick={() => handleSort('id')}>رقم السند <ArrowUpDown size={10} className="inline ml-1" /></th>
                <th className="px-6 py-5 cursor-pointer hover:text-indigo-600" onClick={() => handleSort('timestamp')}>التوقيت <ArrowUpDown size={10} className="inline ml-1" /></th>
                <th className="px-6 py-5 cursor-pointer hover:text-indigo-600" onClick={() => handleSort('customerName')}>العميل <ArrowUpDown size={10} className="inline ml-1" /></th>
                <th className="px-6 py-5 text-center cursor-pointer hover:text-indigo-600" onClick={() => handleSort('netTotal')}>الصافي <ArrowUpDown size={10} className="inline ml-1" /></th>
                <th className="px-8 py-5 text-left">إجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50 font-bold">
              {filtered.map(inv => (
                  <tr key={inv.id} className="hover:bg-slate-50/50 transition-all group">
                    <td className="px-6 py-4 font-black text-indigo-600 cursor-pointer hover:underline" onClick={() => copyToClipboard(inv.id, onShowToast)}>#{inv.id}</td>
                    <td className="px-6 py-4 text-slate-400">{inv.date} | {inv.time}</td>
                    <td className="px-6 py-4 text-slate-800">{inv.customerName || 'نقدي'}</td>
                    <td className="px-6 py-4 text-center font-black text-slate-900">{inv.netTotal.toLocaleString()} ج.م</td>
                    <td className="px-6 py-4 text-left"><div className="flex gap-2 justify-end opacity-0 group-hover:opacity-100 transition-opacity">
                        <button className="p-2 bg-slate-100 text-slate-400 rounded-lg hover:bg-indigo-600 hover:text-white transition-all"><Eye size={16} /></button>
                        {canDelete && (<button onClick={() => setConfirmDelete({id: inv.id, reason: ''})} className="p-2 bg-rose-50 text-rose-400 rounded-lg hover:bg-rose-600 hover:text-white transition-all"><Trash2 size={16} /></button>)}
                    </div></td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {confirmDelete && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-[2000] flex items-center justify-center p-4">
          <div className="bg-white rounded-[2.5rem] w-full max-w-sm shadow-2xl overflow-hidden animate-in">
             <div className="p-8 text-center bg-rose-50">
                <div className="w-16 h-16 bg-rose-600 text-white rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg"><Trash2 size={32}/></div>
                <h3 className="text-xl font-black text-rose-900">إلغاء فاتورة مؤرشفة؟</h3>
                <p className="text-slate-500 text-[10px] font-bold mt-2 leading-relaxed uppercase">سيتم أرشفة البيانات المسحوبة للأغراض الرقابية.</p>
             </div>
             <div className="p-8 space-y-4">
                <textarea autoFocus className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl outline-none font-bold text-xs h-28" placeholder="سبب الإلغاء..." value={confirmDelete.reason} onChange={e => setConfirmDelete({...confirmDelete, reason: e.target.value})} />
                <div className="flex gap-3"><button onClick={() => setConfirmDelete(null)} className="flex-1 py-4 bg-slate-100 text-slate-500 font-black rounded-xl text-xs uppercase">تراجع</button><button onClick={handleDeleteSubmit} disabled={!confirmDelete.reason.trim()} className="flex-[2] py-4 bg-rose-600 text-white font-black rounded-xl shadow-xl text-xs disabled:opacity-50">تأكيد الإلغاء</button></div>
             </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Archive;
