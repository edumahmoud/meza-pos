
import React, { useState, useMemo } from 'react';
import { History, Search, ArrowUpCircle, ArrowDownCircle, Banknote, RefreshCw, ShoppingBag, Receipt, RotateCcw, Clock, Calendar } from 'lucide-react';
import { ActivityLog } from '../types';

interface DailyLogsProps {
  logs: ActivityLog[];
  onRefresh: () => void;
}

const DailyLogs: React.FC<DailyLogsProps> = ({ logs, onRefresh }) => {
  const [searchTerm, setSearchTerm] = useState('');

  const filteredLogs = useMemo(() => {
    return logs.filter(l =>
      l.details.toLowerCase().includes(searchTerm.toLowerCase()) ||
      l.user.toLowerCase().includes(searchTerm.toLowerCase()) ||
      l.id.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [logs, searchTerm]);

  const typeConfig: Record<string, { icon: any, color: string, label: string }> = {
    'sale': { icon: <ShoppingBag size={14}/>, color: 'text-emerald-600 bg-emerald-50', label: 'مبيعات' },
    'expense': { icon: <Receipt size={14}/>, color: 'text-rose-600 bg-rose-50', label: 'مصروفات' },
    'return': { icon: <RotateCcw size={14}/>, color: 'text-orange-600 bg-orange-50', label: 'مرتجع' },
    'payment': { icon: <Banknote size={14}/>, color: 'text-indigo-600 bg-indigo-50', label: 'رواتب' },
    'purchase': { icon: <ArrowUpCircle size={14}/>, color: 'text-blue-600 bg-blue-50', label: 'توريد' }
  };

  return (
    <div className="space-y-8 animate-in font-['Cairo'] pb-12 select-text" dir="rtl">
      <div className="bg-white p-6 rounded-[2.5rem] border border-slate-200 shadow-sm flex flex-col md:flex-row gap-4 items-center justify-between">
        <div className="flex items-center gap-4">
           <div className="p-3 bg-slate-800 text-white rounded-2xl shadow-lg"><History size={24}/></div>
           <div><h3 className="font-black text-slate-800 text-lg">سجل العمليات اليومي</h3><p className="text-[10px] text-slate-400 font-bold uppercase">تتبع تفصيلي لكافة الحركات المالية</p></div>
        </div>
        <div className="flex gap-2 w-full md:w-auto">
           <div className="relative flex-1 md:w-64">
             <Search className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400" size={16}/>
             <input type="text" placeholder="بحث في السجلات..." className="w-full pr-10 pl-4 py-3 bg-slate-50 border-none rounded-xl text-[11px] font-bold outline-none" value={searchTerm} onChange={e=>setSearchTerm(e.target.value)}/>
           </div>
           <button onClick={onRefresh} className="p-3 bg-indigo-50 text-indigo-600 rounded-xl hover:bg-indigo-600 hover:text-white transition-all"><RefreshCw size={18}/></button>
        </div>
      </div>

      <div className="bg-white rounded-[2.5rem] border border-slate-100 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
           <table className="w-full text-right text-[11px] font-bold">
              <thead className="bg-slate-50 text-slate-400 uppercase text-[8px] border-b">
                 <tr>
                    <th className="px-8 py-5">النوع</th>
                    <th className="px-8 py-5">البيان والعملية</th>
                    <th className="px-8 py-5">الموظف</th>
                    <th className="px-8 py-5 text-center">التوقيت</th>
                    <th className="px-8 py-5 text-left">المبلغ</th>
                 </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                 {filteredLogs.map(log => (
                    <tr key={`${log.type}-${log.id}`} className="hover:bg-slate-50/50 transition-all">
                       <td className="px-8 py-4">
                          <div className={`flex items-center gap-2 px-3 py-1 rounded-lg w-fit ${typeConfig[log.type].color}`}>
                             {typeConfig[log.type].icon}
                             <span className="text-[9px] uppercase font-black">{typeConfig[log.type].label}</span>
                          </div>
                       </td>
                       <td className="px-8 py-4"><p className="text-slate-800 text-xs">{log.details}</p></td>
                       <td className="px-8 py-4 text-slate-500">{log.user}</td>
                       <td className="px-8 py-4 text-center">
                          <div className="flex flex-col items-center">
                             <span className="text-slate-700">{log.time}</span>
                             <span className="text-[8px] text-slate-300">{log.date}</span>
                          </div>
                       </td>
                       <td className="px-8 py-4 text-left">
                          <p className={`text-sm font-black ${log.type==='sale'?'text-emerald-600':'text-rose-600'}`}>
                             {log.type==='sale' ? '+' : '-'}{log.amount.toLocaleString()} <span className="text-[8px] opacity-40">ج.م</span>
                          </p>
                       </td>
                    </tr>
                 ))}
                 {filteredLogs.length === 0 && (
                   <tr><td colSpan={5} className="py-20 text-center opacity-20 font-black italic">لا يوجد سجلات تطابق البحث</td></tr>
                 )}
              </tbody>
           </table>
        </div>
      </div>
    </div>
  );
};

export default DailyLogs;
