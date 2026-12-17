
import React, { useState, useMemo } from 'react';
import {
  UserCog, UserPlus, Building2, X, Trash2, UserPlus2, Shield, Search, Edit3, Plus, Phone, MapPin, Banknote, Calendar, Receipt, ChevronLeft, Users, Save, TrendingUp, Landmark, Award, ZapOff, Activity, Clock, History as HistoryIcon, UserCheck, DollarSign, Gift, Coins
} from 'lucide-react';
import { User, Branch, StaffPayment, UserRole, Invoice, StaffPaymentType } from '../types';
import { AppRole } from '../hooks/useSystemSettings';

const copyToClipboard = (text: string, onShowToast?: any) => {
  navigator.clipboard.writeText(text);
  onShowToast?.(`تم نسخ الكود: ${text}`, "success");
};

interface StaffProps {
  currentUser: User;
  users: User[];
  branches: Branch[];
  staffPayments: StaffPayment[];
  invoices: Invoice[];
  roles: AppRole[];
  onAddUser: (role: UserRole, fullName: string, phone: string, salary: number, branchId: string, hasPerformance: boolean) => Promise<any>;
  onAddBranch: (name: string, location?: string, phone?: string) => Promise<any>;
  onUpdateBranch: (id: string, updates: Partial<Branch>) => void;
  onDeleteUser: (id: string, reason: string) => void;
  onDeleteBranch: (id: string, reason: string) => void;
  onUpdateUserRole: (id: string, role: UserRole) => void;
  onAddStaffPayment: (staffId: string, amount: number, type: StaffPaymentType, notes?: string, creatorId?: string) => void;
  onShowToast: (m: string, t: 'success' | 'error') => void;
}

const Staff: React.FC<StaffProps> = ({
  currentUser, users, branches, roles, staffPayments, invoices,
  onAddUser, onAddBranch, onUpdateBranch, onDeleteUser, onDeleteBranch, onUpdateUserRole, onAddStaffPayment, onShowToast
}) => {
  const [activeTab, setActiveTab] = useState<'users' | 'branches'>('users');
  const [selectedBranchId, setSelectedBranchId] = useState<string | null>(null);
  const [selectedStaffId, setSelectedStaffId] = useState<string | null>(null);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isBranchOpen, setIsBranchOpen] = useState(false);
  const [isPayOpen, setIsPayOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  const [newStaff, setNewStaff] = useState({ fullName: '', phone: '', salary: 0, branchId: '', role: 'employee', performance: false });
  const [newBranch, setNewBranch] = useState({ name: '', location: '', phone: '' });
  const [paymentData, setPaymentData] = useState<{ amount: number, type: StaffPaymentType, notes: string, staffId?: string }>({ amount: 0, type: 'راتب', notes: '' });

  const isBoss = currentUser.role === 'admin' || currentUser.role === 'general_manager' || currentUser.role === 'it_support';
  const isSupervisor = currentUser.role === 'supervisor' || currentUser.role === 'branch_manager';

  const visibleUsers = useMemo(() => {
    let list = users.filter(u => !u.isDeleted);
    if (!isBoss) {
      if (isSupervisor) list = list.filter(u => u.branchId === currentUser.branchId);
      else list = list.filter(u => u.id === currentUser.id);
    }
    if (searchTerm) {
      list = list.filter(u => u.fullName.toLowerCase().includes(searchTerm.toLowerCase()) || u.username.toLowerCase().includes(searchTerm.toLowerCase()));
    }
    return list;
  }, [users, isBoss, isSupervisor, currentUser, searchTerm]);

  const visibleBranches = useMemo(() => {
    let list = branches.filter(b => !b.isDeleted);
    if (!isBoss) list = list.filter(b => b.id === currentUser.branchId);
    return list;
  }, [branches, isBoss, currentUser]);

  const getUserStats = (userId: string) => {
    const userInvs = invoices.filter(i => i.createdBy === userId && !i.isDeleted);
    return { count: userInvs.length, total: userInvs.reduce((a, b) => a + b.netTotal, 0) };
  };

  const handlePayBonus = (u: User) => {
    setPaymentData({
      staffId: u.id,
      amount: 0,
      type: 'حافز',
      notes: ''
    });
    setIsPayOpen(true);
  };

  const handleUnifiedSalary = () => {
    if (!window.confirm("هل أنت متأكد من صرف الرواتب المستحقة لكافة الموظفين دفعة واحدة؟ سيتم احتساب الراتب بناءً على أيام العمل المتراكمة لكل موظف.")) return;

    let count = 0;
    visibleUsers.forEach(u => {
      if (u.daysWorkedAccumulated && u.daysWorkedAccumulated > 0 && u.salary > 0) {
        const calculated = Math.round((u.salary / 30) * u.daysWorkedAccumulated);
        if (calculated > 0) {
          onAddStaffPayment(u.id, calculated, 'راتب', `راتب موحد عن ${u.daysWorkedAccumulated} يوم عمل`, currentUser.id);
          count++;
        }
      }
    });

    if (count > 0) onShowToast(`تمت عملية الصرف الموحد لعدد ${count} موظف`, "success");
    else onShowToast("لا يوجد موظفين لديهم أيام عمل مستحقة للصرف حالياً", "error");
  };

  const handleAddSubmit = async () => {
    if (!newStaff.fullName.trim() || !newStaff.branchId || !newStaff.role) return onShowToast("بيانات ناقصة", "error");
    try {
      await onAddUser(newStaff.role, newStaff.fullName, newStaff.phone, newStaff.salary, newStaff.branchId, newStaff.performance);
      onShowToast("تمت إضافة الموظف بنجاح", "success");
      setIsAddOpen(false);
      setNewStaff({ fullName: '', phone: '', salary: 0, branchId: '', role: 'employee', performance: false });
    } catch (e: any) { onShowToast("فشل إضافة الموظف", "error"); }
  };

  const handleBranchSubmit = async () => {
    if (!newBranch.name.trim()) return onShowToast("يرجى إدخال اسم الفرع", "error");
    try {
      await onAddBranch(newBranch.name, newBranch.location, newBranch.phone);
      onShowToast("تم إنشاء الفرع بنجاح", "success");
      setIsBranchOpen(false);
      setNewBranch({ name: '', location: '', phone: '' });
    } catch (e) { onShowToast("فشل إضافة الفرع", "error"); }
  };

  const selectedStaff = useMemo(() => users.find(u => u.id === selectedStaffId), [users, selectedStaffId]);
  const selectedBranch = useMemo(() => branches.find(b => b.id === selectedBranchId), [branches, selectedBranchId]);

  return (
    <div className="space-y-8 animate-in font-['Cairo'] pb-12 select-text" dir="rtl">
      {!selectedBranchId && !selectedStaffId && (
        <div className="flex flex-col lg:flex-row justify-between items-center gap-6 bg-white p-6 rounded-[2.5rem] shadow-sm border border-slate-100">
          <div className="flex bg-slate-100 p-1.5 rounded-2xl w-full lg:w-auto">
            <button onClick={() => setActiveTab('users')} className={`flex-1 min-w-[120px] py-3 px-6 rounded-xl text-[10px] font-black transition-all ${activeTab === 'users' ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-500'}`}>الموظفين</button>
            <button onClick={() => setActiveTab('branches')} className={`flex-1 min-w-[120px] py-3 px-6 rounded-xl text-[10px] font-black transition-all ${activeTab === 'branches' ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-500'}`}>الفروع</button>
          </div>
          <div className="flex gap-2 w-full lg:w-auto">
             <div className="relative flex-1">
               <Search className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400" size={16}/>
               <input type="text" placeholder="بحث سريع..." className="w-full pr-10 pl-4 py-3 bg-slate-50 border-none rounded-xl text-[11px] font-bold outline-none" value={searchTerm} onChange={e=>setSearchTerm(e.target.value)}/>
             </div>
             {isBoss && (
               <div className="flex gap-2">
                 <button onClick={handleUnifiedSalary} className="px-5 py-3 bg-emerald-600 text-white font-black rounded-xl text-[10px] flex items-center gap-2 shadow-lg cursor-pointer hover:bg-emerald-700 transition-all"><Coins size={16}/> صرف الرواتب الموحد</button>
                 <button onClick={() => setIsBranchOpen(true)} className="px-4 py-3 bg-slate-800 text-white font-black rounded-xl text-[10px] flex items-center gap-2 shadow-lg cursor-pointer hover:bg-slate-700"><Building2 size={16}/></button>
                 <button onClick={() => setIsAddOpen(true)} className="px-6 py-3 bg-indigo-600 text-white font-black rounded-xl text-[10px] flex items-center gap-2 shadow-lg cursor-pointer hover:bg-indigo-700"><UserPlus size={16}/> موظف</button>
               </div>
             )}
          </div>
        </div>
      )}

      {selectedStaffId && selectedStaff ? (
        <div className="space-y-8 animate-in">
           <button onClick={() => setSelectedStaffId(null)} className="flex items-center gap-2 text-indigo-600 font-black text-xs hover:gap-3 transition-all"><ChevronLeft className="rotate-180" size={18}/> العودة للقائمة</button>

           <div className="bg-white rounded-[3rem] border border-slate-100 shadow-sm overflow-hidden">
              <div className="h-32 bg-slate-900 relative">
                 <div className="absolute inset-0 opacity-20 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-indigo-500 via-transparent to-transparent"></div>
              </div>
              <div className="px-10 pb-10 flex flex-col md:flex-row items-end gap-8 -mt-12">
                 <div className="w-32 h-32 bg-white rounded-[2.5rem] p-1.5 shadow-xl">
                    <div className="w-full h-full bg-indigo-50 rounded-[2.2rem] flex items-center justify-center text-indigo-600 text-5xl font-black border-4 border-white">
                       {selectedStaff.fullName[0]}
                    </div>
                 </div>
                 <div className="flex-1 pb-2">
                    <h3 className="text-3xl font-black text-slate-800">{selectedStaff.fullName}</h3>
                    <div className="flex flex-wrap gap-4 mt-2">
                       <span className="flex items-center gap-1.5 text-slate-400 font-bold text-[10px] uppercase tracking-widest"><Shield size={14} className="text-indigo-600"/> كود الحساب: {selectedStaff.username}</span>
                       <span className="flex items-center gap-1.5 text-slate-400 font-bold text-[10px] uppercase tracking-widest"><Building2 size={14} className="text-rose-500"/> الفرع: {branches.find(b=>b.id===selectedStaff.branchId)?.name}</span>
                       <span className="flex items-center gap-1.5 text-slate-400 font-bold text-[10px] uppercase tracking-widest"><Calendar size={14} className="text-emerald-500"/> التعيين: {selectedStaff.hiringDate ? new Date(selectedStaff.hiringDate).toLocaleDateString('ar-EG') : '---'}</span>
                    </div>
                 </div>
                 {isBoss && (
                   <div className="flex gap-2 pb-2">
                      <button onClick={() => handlePayBonus(selectedStaff)} className="px-6 py-3 bg-emerald-600 text-white font-black rounded-2xl text-[10px] shadow-lg flex items-center gap-2"><Gift size={16}/> صرف مكافأة/حافز</button>
                      <button onClick={() => {if(window.confirm('أرشفة حساب الموظف؟')) onDeleteUser(selectedStaff.id, 'حذف إداري')}} className="p-3 bg-rose-50 text-rose-500 rounded-2xl hover:bg-rose-600 hover:text-white transition-all"><Trash2 size={18}/></button>
                   </div>
                 )}
              </div>
           </div>

           <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
              <div className="bg-white p-6 rounded-[2.5rem] border border-slate-100 shadow-sm">
                 <p className="text-[10px] font-black text-slate-400 uppercase mb-2">إجمالي مبيعاته</p>
                 <h4 className="text-xl font-black text-emerald-600">{getUserStats(selectedStaff.id).total.toLocaleString()} ج.م</h4>
              </div>
              <div className="bg-white p-6 rounded-[2.5rem] border border-slate-100 shadow-sm">
                 <p className="text-[10px] font-black text-slate-400 uppercase mb-2">أيام العمل (تراكمي)</p>
                 <h4 className="text-xl font-black text-slate-800">{selectedStaff.daysWorkedAccumulated} <span className="text-[10px]">يوم</span></h4>
              </div>
              <div className="bg-white p-6 rounded-[2.5rem] border border-slate-100 shadow-sm">
                 <p className="text-[10px] font-black text-slate-400 uppercase mb-2">الراتب الأساسي</p>
                 <h4 className="text-xl font-black text-indigo-600">{selectedStaff.salary?.toLocaleString()} ج.م</h4>
              </div>
              <div className="bg-white p-6 rounded-[2.5rem] border border-slate-100 shadow-sm">
                 <p className="text-[10px] font-black text-slate-400 uppercase mb-2">الخصومات الحالية</p>
                 <h4 className="text-xl font-black text-rose-600">{selectedStaff.discountsAccumulated?.toLocaleString()} ج.م</h4>
              </div>
           </div>

           <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              <div className="bg-white rounded-[2.5rem] border border-slate-100 shadow-sm overflow-hidden h-[400px] flex flex-col">
                 <div className="p-6 border-b bg-slate-50/50 flex items-center gap-3"><HistoryIcon size={20} className="text-indigo-600"/><h4 className="font-black text-sm">سجل العمليات المالية للموظف</h4></div>
                 <div className="flex-1 overflow-y-auto p-4 space-y-3">
                    {staffPayments.filter(p=>p.staffId===selectedStaffId).map(p => (
                       <div key={p.id} className="p-4 bg-slate-50 rounded-2xl flex items-center justify-between group">
                          <div className="flex items-center gap-4">
                             <div className="w-10 h-10 bg-white rounded-xl shadow-sm flex items-center justify-center text-slate-400 group-hover:bg-indigo-600 group-hover:text-white transition-all"><Receipt size={18}/></div>
                             <div>
                                <p className="text-xs font-black text-slate-700">{p.paymentType}</p>
                                <p className="text-[9px] text-slate-400 font-bold uppercase">{new Date(p.paymentDate).toLocaleDateString('ar-EG')}</p>
                             </div>
                          </div>
                          <p className={`text-sm font-black ${p.paymentType==='خصم'?'text-rose-600':'text-indigo-600'}`}>{p.paymentType==='خصم'?'-':'+'}{p.amount.toLocaleString()} ج.م</p>
                       </div>
                    ))}
                 </div>
              </div>

              <div className="bg-white rounded-[2.5rem] border border-slate-100 shadow-sm overflow-hidden h-[400px] flex flex-col">
                 <div className="p-6 border-b bg-slate-50/50 flex items-center gap-3"><Activity size={20} className="text-emerald-600"/><h4 className="font-black text-sm">آخر نشاط مبيعات</h4></div>
                 <div className="flex-1 overflow-y-auto p-4 space-y-3">
                    {invoices.filter(i=>i.createdBy===selectedStaffId && !i.isDeleted).slice(0, 10).map(inv => (
                       <div key={inv.id} className="p-4 bg-emerald-50/30 rounded-2xl flex items-center justify-between">
                          <div>
                             <p className="text-xs font-black text-slate-700">#{inv.id}</p>
                             <p className="text-[9px] text-slate-400 font-bold uppercase">{inv.date} | {inv.time}</p>
                          </div>
                          <p className="text-sm font-black text-emerald-600">{inv.netTotal.toLocaleString()} ج.م</p>
                       </div>
                    ))}
                 </div>
              </div>
           </div>
        </div>
      ) : selectedBranchId && selectedBranch ? (
        <div className="space-y-8 animate-in">
           <button onClick={() => setSelectedBranchId(null)} className="flex items-center gap-2 text-indigo-600 font-black text-xs hover:gap-3 transition-all"><ChevronLeft className="rotate-180" size={18}/> العودة للقائمة</button>
           <div className="bg-white p-8 rounded-[3rem] border border-slate-100 shadow-sm flex flex-col md:flex-row justify-between items-center gap-6">
              <div className="flex items-center gap-6">
                 <div className="w-20 h-20 bg-indigo-50 text-indigo-600 rounded-[2rem] flex items-center justify-center shadow-inner"><Building2 size={40}/></div>
                 <div>
                    <h3 className="text-2xl font-black text-slate-800">{selectedBranch.name}</h3>
                    <p className="text-slate-400 text-xs font-bold flex items-center gap-2 mt-1 uppercase tracking-widest"><MapPin size={14} className="text-rose-500"/> {selectedBranch.location || 'غير محدد'}</p>
                 </div>
              </div>
              <div className="px-8 py-4 bg-slate-900 rounded-[2rem] text-center text-white">
                 <p className="text-[9px] font-black text-indigo-300 uppercase mb-1">الكود التشغيلي</p>
                 <p className="text-xl font-black">{selectedBranch.operationalNumber}</p>
              </div>
           </div>

           <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              <div className="bg-white p-6 rounded-[2.5rem] border border-slate-100 shadow-sm text-center">
                 <p className="text-[10px] font-black text-slate-400 uppercase mb-2">إجمالي مبيعات الفرع</p>
                 <h4 className="text-xl font-black text-emerald-600">{invoices.filter(i => i.branchId === selectedBranchId && !i.isDeleted).reduce((a,b)=>a+b.netTotal, 0).toLocaleString()} <span className="text-[10px]">ج.م</span></h4>
              </div>
              <div className="bg-white p-6 rounded-[2.5rem] border border-slate-100 shadow-sm text-center">
                 <p className="text-[10px] font-black text-slate-400 uppercase mb-2">عدد العمليات</p>
                 <h4 className="text-xl font-black text-slate-800">{invoices.filter(i => i.branchId === selectedBranchId && !i.isDeleted).length} <span className="text-[10px]">عملية</span></h4>
              </div>
              <div className="bg-white p-6 rounded-[2.5rem] border border-slate-100 shadow-sm text-center">
                 <p className="text-[10px] font-black text-slate-400 uppercase mb-2">فريق العمل</p>
                 <h4 className="text-xl font-black text-indigo-600">{users.filter(u => u.branchId === selectedBranchId && !u.isDeleted).length} <span className="text-[10px]">موظف</span></h4>
              </div>
              <div className="bg-white p-6 rounded-[2.5rem] border border-slate-100 shadow-sm text-center">
                 <p className="text-[10px] font-black text-slate-400 uppercase mb-2">الحالة التشغيلية</p>
                 <h4 className="text-sm font-black text-emerald-500 uppercase flex items-center justify-center gap-2"><Activity size={16}/> نشط الآن</h4>
              </div>
           </div>

           <div className="bg-white rounded-[2.5rem] border border-slate-100 shadow-sm overflow-hidden">
              <div className="p-6 border-b bg-slate-50/50 flex items-center gap-3"><Users size={20} className="text-indigo-600"/><h4 className="font-black text-sm">طاقم عمل الفرع</h4></div>
              <div className="overflow-x-auto">
                 <table className="w-full text-right text-[11px] font-bold">
                    <thead className="bg-slate-50 text-slate-400 uppercase text-[8px] border-b"><tr><th className="px-8 py-5">الموظف</th><th className="px-8 py-5">الوظيفة</th><th className="px-8 py-5">تواصل</th><th className="px-8 py-5">لوحة الأداء</th></tr></thead>
                    <tbody className="divide-y divide-slate-50">
                       {users.filter(u => u.branchId === selectedBranchId && !u.isDeleted).map(u => (
                         <tr key={u.id} className="hover:bg-slate-50/50">
                            <td className="px-8 py-4"><div className="flex items-center gap-3"><div className="w-8 h-8 bg-indigo-50 text-indigo-600 rounded-lg flex items-center justify-center text-[10px]">{u.fullName[0]}</div><p className="text-slate-800">{u.fullName}</p></div></td>
                            <td className="px-8 py-4"><span className="px-2 py-0.5 bg-slate-100 rounded text-[9px] uppercase">{roles.find(r=>r.role_key===u.role)?.role_name}</span></td>
                            <td className="px-8 py-4 text-slate-400">{u.phoneNumber || '---'}</td>
                            <td className="px-8 py-4"><button onClick={() => setSelectedStaffId(u.id)} className="p-2 bg-indigo-50 text-indigo-600 rounded-lg hover:bg-indigo-600 hover:text-white transition-all"><TrendingUp size={14}/></button></td>
                         </tr>
                       ))}
                    </tbody>
                 </table>
              </div>
           </div>
        </div>
      ) : activeTab === 'users' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
           {visibleUsers.map(u => {
             const { count, total } = getUserStats(u.id);
             return (
               <div key={u.id} className="bg-white p-6 rounded-[2.5rem] border border-slate-100 shadow-sm relative overflow-hidden group hover:border-indigo-300 transition-all">
                  <div className="flex justify-between items-start mb-4">
                     <div className="w-14 h-14 bg-indigo-50 text-indigo-600 rounded-2xl flex items-center justify-center font-black text-xl group-hover:bg-indigo-600 group-hover:text-white transition-all shadow-inner">{u.fullName[0]}</div>
                     <div className="flex gap-1">
                        <button onClick={() => setSelectedStaffId(u.id)} className="p-2 bg-slate-50 text-slate-400 rounded-xl hover:bg-slate-800 hover:text-white transition-all"><ChevronLeft size={16}/></button>
                        {isBoss && <button onClick={() => handlePayBonus(u)} className="p-2 bg-emerald-50 text-emerald-600 rounded-xl hover:bg-emerald-600 hover:text-white transition-all"><Gift size={16}/></button>}
                     </div>
                  </div>
                  <h4 className="font-black text-slate-800 text-sm truncate">{u.fullName}</h4>
                  <p className="text-[9px] text-slate-400 font-bold uppercase mt-1">المبيعات: <span className="text-indigo-600">{total.toLocaleString()}</span> | فواتير: <span className="text-emerald-600">{count}</span></p>
                  <div className="mt-4 pt-4 border-t border-slate-50 flex items-center justify-between">
                     <span className="px-2 py-0.5 bg-indigo-50 text-indigo-600 rounded text-[8px] font-black uppercase">{roles.find(r=>r.role_key===u.role)?.role_name}</span>
                     <p className="text-[10px] font-black text-slate-700">{u.salary?.toLocaleString()} <span className="text-[8px] opacity-40">ج.م</span></p>
                  </div>
               </div>
             );
           })}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
           {visibleBranches.map(branch => (
             <div key={branch.id} className="bg-white rounded-[2.5rem] border border-slate-100 shadow-sm overflow-hidden flex flex-col group hover:border-indigo-300 transition-all">
                <div className="p-8 border-b bg-slate-50/50 flex justify-between items-start">
                   <div className="flex items-center gap-5">
                      <div className="w-14 h-14 bg-white rounded-2xl shadow-sm flex items-center justify-center text-indigo-600 border border-slate-100 group-hover:bg-indigo-600 group-hover:text-white transition-all"><Building2 size={28}/></div>
                      <div>
                        <h4 className="font-black text-slate-800 text-lg">{branch.name}</h4>
                        <p className="text-slate-400 font-bold text-[10px] flex items-center gap-1 mt-1 uppercase"><MapPin size={12} className="text-rose-500"/> {branch.location || 'غير محدد'}</p>
                      </div>
                   </div>
                   <button onClick={() => setSelectedBranchId(branch.id)} className="p-2 bg-white rounded-xl border border-slate-100 text-slate-400 hover:text-indigo-600 transition-all"><ChevronLeft size={18}/></button>
                </div>
                <div className="p-8 space-y-4">
                   <div className="flex justify-between items-center text-[10px] font-black uppercase"><span className="text-slate-400">إجمالي المبيعات</span><span className="text-emerald-600">{invoices.filter(i=>i.branchId===branch.id && !i.isDeleted).reduce((a,b)=>a+b.netTotal,0).toLocaleString()} ج.م</span></div>
                   <div className="flex justify-between items-center text-[10px] font-black uppercase"><span className="text-slate-400">فريق العمل</span><span className="text-indigo-600">{users.filter(u=>u.branchId===branch.id && !u.isDeleted).length} موظف</span></div>
                </div>
                <div className="p-6 bg-slate-50 flex items-center justify-between border-t text-[8px] font-black text-slate-300 uppercase tracking-widest"><span>تأسس: {new Date(branch.createdAt).toLocaleDateString('ar-EG')}</span><span>{branch.operationalNumber}</span></div>
             </div>
           ))}
        </div>
      )}

      {isBranchOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-[2000] flex items-center justify-center p-4">
          <div className="bg-white rounded-[2.5rem] w-full max-w-sm shadow-2xl overflow-hidden animate-in">
             <div className="p-6 bg-slate-800 text-white flex justify-between items-center shrink-0">
                <h3 className="font-black text-sm flex items-center gap-2"><Building2 size={20}/> إضافة فرع جديد</h3>
                <button onClick={() => setIsBranchOpen(false)}><X size={24}/></button>
             </div>
             <div className="p-8 space-y-4">
                <div className="space-y-1.5"><label className="text-[10px] font-black text-slate-400 uppercase">اسم الفرع</label><input type="text" className="w-full px-5 py-3 bg-slate-50 border border-slate-100 rounded-xl outline-none font-bold text-xs" value={newBranch.name} onChange={e => setNewBranch({...newBranch, name: e.target.value})}/></div>
                <div className="space-y-1.5"><label className="text-[10px] font-black text-slate-400 uppercase">الموقع</label><input type="text" className="w-full px-5 py-3 bg-slate-50 border border-slate-100 rounded-xl outline-none font-bold text-xs" value={newBranch.location} onChange={e => setNewBranch({...newBranch, location: e.target.value})}/></div>
                <div className="space-y-1.5"><label className="text-[10px] font-black text-slate-400 uppercase">رقم الهاتف</label><input type="text" className="w-full px-5 py-3 bg-slate-50 border border-slate-100 rounded-xl outline-none font-bold text-xs" value={newBranch.phone} onChange={e => setNewBranch({...newBranch, phone: e.target.value})}/></div>
             </div>
             <div className="p-6 bg-slate-50 border-t flex gap-4"><button onClick={()=>setIsBranchOpen(false)} className="flex-1 py-4 bg-white border border-slate-200 text-slate-500 font-black rounded-xl text-xs">إلغاء</button><button onClick={handleBranchSubmit} className="flex-[2] py-4 bg-indigo-600 text-white font-black rounded-xl text-xs">إنشاء الفرع</button></div>
          </div>
        </div>
      )}

      {isAddOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-[2000] flex items-center justify-center p-4">
          <div className="bg-white rounded-[2.5rem] w-full max-w-md shadow-2xl overflow-hidden animate-in">
            <div className="p-6 bg-indigo-600 text-white flex justify-between items-center shrink-0">
              <h3 className="font-black text-sm flex items-center gap-2"><UserPlus2 size={20}/> إضافة موظف جديد</h3>
              <button onClick={() => setIsAddOpen(false)}><X size={24}/></button>
            </div>
            <div className="p-8 space-y-4">
              <div className="space-y-1.5"><label className="text-[10px] font-black text-slate-400 uppercase">الاسم الرباعي</label><input type="text" placeholder="أدخل الاسم..." className="w-full px-5 py-3 bg-slate-50 border border-slate-100 rounded-xl outline-none font-bold text-xs" value={newStaff.fullName} onChange={e => setNewStaff({...newStaff, fullName: e.target.value})} /></div>
              <div className="space-y-1.5"><label className="text-[10px] font-black text-slate-400 uppercase">رقم التواصل</label><input type="text" placeholder="01XXXXXXXXX" className="w-full px-5 py-3 bg-slate-50 border border-slate-100 rounded-xl outline-none font-bold text-xs" value={newStaff.phone} onChange={e => setNewStaff({...newStaff, phone: e.target.value})} /></div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5"><label className="text-[10px] font-black text-slate-400 uppercase">الوظيفة</label><select className="w-full px-5 py-3 bg-slate-50 border border-slate-100 rounded-xl outline-none font-bold text-xs" value={newStaff.role} onChange={e => setNewStaff({...newStaff, role: e.target.value})}>
                  {roles.map(r => <option key={r.role_key} value={r.role_key}>{r.role_name}</option>)}
                </select></div>
                <div className="space-y-1.5"><label className="text-[10px] font-black text-slate-400 uppercase">الفرع</label><select className="w-full px-5 py-3 bg-slate-50 border border-slate-100 rounded-xl outline-none font-bold text-xs" value={newStaff.branchId} onChange={e => setNewStaff({...newStaff, branchId: e.target.value})}>
                  <option value="">اختر الفرع...</option>
                  {branches.filter(b => !b.isDeleted).map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select></div>
              </div>
              <div className="space-y-1.5"><label className="text-[10px] font-black text-slate-400 uppercase">الراتب الأساسي</label><input type="number" placeholder="0.00" className="w-full px-5 py-3 bg-slate-50 border border-slate-100 rounded-xl outline-none font-black text-sm" value={newStaff.salary || ''} onChange={e => setNewStaff({...newStaff, salary: Number(e.target.value)})} /></div>
            </div>
            <div className="p-6 bg-slate-50 border-t flex gap-4">
              <button onClick={() => setIsAddOpen(false)} className="flex-1 py-4 bg-white text-slate-500 font-black rounded-xl text-xs">إلغاء</button>
              <button onClick={handleAddSubmit} className="flex-[2] py-4 bg-indigo-600 text-white font-black rounded-xl text-xs">تثبيت الموظف</button>
            </div>
          </div>
        </div>
      )}

      {isPayOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-[2000] flex items-center justify-center p-4">
          <div className="bg-white rounded-[2.5rem] w-full max-w-sm shadow-2xl overflow-hidden animate-in">
             <div className="p-6 bg-slate-800 text-white flex justify-between items-center">
                <h3 className="font-black text-sm flex items-center gap-2"><DollarSign size={18}/> {paymentData.type === 'راتب' ? 'صرف راتب مستحق' : 'عملية مالية للموظف'}</h3>
                <button onClick={() => setIsPayOpen(false)}><X size={24}/></button>
             </div>
             <div className="p-8 space-y-4">
                <div className="space-y-1.5">
                   <label className="text-[10px] font-black text-slate-400 uppercase">نوع العملية</label>
                   <select className="w-full px-5 py-3 bg-slate-50 border border-slate-100 rounded-xl outline-none font-bold text-xs" value={paymentData.type} onChange={e => setPaymentData({...paymentData, type: e.target.value as StaffPaymentType})}>
                      <option value="راتب">راتب مستحق</option>
                      <option value="حافز">حافز إضافي</option>
                      <option value="سلفة">سلفة</option>
                      <option value="خصم">خصم إداري</option>
                      <option value="مكافأة">مكافأة تميز</option>
                   </select>
                </div>
                <div className="space-y-1.5">
                   <label className="text-[10px] font-black text-slate-400 uppercase">المبلغ الصافي</label>
                   <input type="number" className="w-full px-5 py-3 bg-slate-50 border border-slate-100 rounded-xl outline-none font-black text-sm" value={paymentData.amount || ''} onChange={e => setPaymentData({...paymentData, amount: Number(e.target.value)})} />
                </div>
                <div className="space-y-1.5">
                   <label className="text-[10px] font-black text-slate-400 uppercase">ملاحظات</label>
                   <textarea className="w-full px-5 py-3 bg-slate-50 border border-slate-100 rounded-xl outline-none font-bold text-xs h-24" value={paymentData.notes} onChange={e => setPaymentData({...paymentData, notes: e.target.value})} placeholder="تفاصيل إضافية..." />
                </div>
             </div>
             <div className="p-6 bg-slate-50 border-t flex gap-4">
                <button onClick={() => setIsPayOpen(false)} className="flex-1 py-4 bg-white border border-slate-200 text-slate-500 font-black rounded-xl text-xs">إلغاء</button>
                <button onClick={() => { if(paymentData.staffId) { onAddStaffPayment(paymentData.staffId, paymentData.amount, paymentData.type, paymentData.notes, currentUser.id); setIsPayOpen(false); } }} className="flex-[2] py-4 bg-indigo-600 text-white font-black rounded-xl text-xs">تأكيد العملية</button>
             </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Staff;
