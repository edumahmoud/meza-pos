
import React, { useState, useMemo } from 'react';
import {
  UserCircle, Lock, Phone, TrendingUp, ShieldCheck,
  Save, History, Banknote, Calendar, UserCheck, Receipt,
  ChevronLeft, Award, Activity, Clock, Settings
} from 'lucide-react';
import { User, StaffPayment, Invoice } from '../types';
import { api } from '../api';

interface UserProfileProps {
  user: User;
  staffPayments: StaffPayment[];
  invoices: Invoice[];
  onShowToast: (m: string, t: 'success' | 'error') => void;
  onUpdateCurrentUser: (updates: Partial<User>) => void;
}

const UserProfile: React.FC<UserProfileProps> = ({ user, staffPayments, invoices, onShowToast, onUpdateCurrentUser }) => {
  const [formData, setFormData] = useState({ phone: user.phoneNumber || '', password: '', confirmPassword: '', currentPassword: '' });
  const [isUpdating, setIsUpdating] = useState(false);
  const [activeTab, setActiveTab] = useState<'performance' | 'settings'>('performance');
  const MENU: Array<{id: string; label: string}> = [
    {id:'dashboard',label:'الرئيسية'},{id:'sales',label:'المبيعات'},{id:'returns',label:'المرتجعات'},{id:'inventory',label:'المخزن'},
    {id:'purchases',label:'التوريدات'},{id:'treasury',label:'الخزنة'},{id:'staff',label:'الكوادر'},{id:'reports',label:'التقارير'},
    {id:'messages',label:'المراسلات'},{id:'leaves',label:'الإجازات'},{id:'archive',label:'الأرشيف'},
  ];
  const prefs = ((user as any).uiPrefs || {}) as {hidden?:string[];order?:string[];bottom?:string[]};
  const [hidden, setHidden] = useState<string[]>(prefs.hidden || []);
  const [order, setOrder] = useState<string[]>(prefs.order && prefs.order.length ? prefs.order : MENU.map(m => m.id));
  const [bottom, setBottom] = useState<string[]>(prefs.bottom || []);
  const [savingPrefs, setSavingPrefs] = useState(false);
  const dirty = JSON.stringify({hidden, order, bottom: bottom.slice(0,4)}) !== JSON.stringify({hidden: prefs.hidden || [], order: prefs.order && prefs.order.length ? prefs.order : MENU.map(m=>m.id), bottom: (prefs.bottom || []).slice(0,4)});
  const move = (id: string, dir: -1 | 1) => {
    const i = order.indexOf(id); if (i === -1) return;
    const j = i + dir; if (j < 0 || j >= order.length) return;
    const next = [...order]; [next[i], next[j]] = [next[j], next[i]]; setOrder(next);
  };
  const savePrefs = async () => {
    setSavingPrefs(true);
    try {
      await api('preferences','PATCH',{hidden, order, bottom: bottom.slice(0,4)});
      onUpdateCurrentUser({ uiPrefs: { hidden, order, bottom: bottom.slice(0,4) } } as any);
      onShowToast('تم حفظ تخصيص الواجهة.','success');
    } catch (e) { onShowToast(e instanceof Error ? e.message : 'تعذر حفظ التخصيص.','error'); }
    finally { setSavingPrefs(false); }
  };

  const stats = useMemo(() => {
    const userInvs = invoices.filter(i => i.createdBy === user.id && !i.isDeleted);
    const userPays = staffPayments.filter(p => p.staffId === user.id);

    const hiring = user.hiringDate ? new Date(user.hiringDate) : new Date();
    const diffDays = Math.ceil(Math.abs(new Date().getTime() - hiring.getTime()) / (1000 * 60 * 60 * 24));
    const tenure = diffDays < 30 ? `${diffDays} يوم` : `${Math.floor(diffDays/30)} شهر و ${diffDays%30} يوم`;

    return {
      totalSales: userInvs.reduce((a, b) => a + b.netTotal, 0),
      salesCount: userInvs.length,
      totalIncome: userPays.filter(p=>p.paymentType!=='خصم').reduce((a, b) => a + b.amount, 0),
      totalDiscounts: userPays.filter(p=>p.paymentType==='خصم').reduce((a, b) => a + b.amount, 0),
      tenure,
      daysWorked: user.daysWorkedAccumulated || 0,
      totalDays: user.totalDaysWorked || 0
    };
  }, [invoices, staffPayments, user]);

  const handleUpdate = async () => {
    if (formData.password && formData.password !== formData.confirmPassword) {
      return onShowToast("كلمات المرور غير متطابقة", "error");
    }

    setIsUpdating(true);
    try {
      const result = await api<{user:User}>('profile','PATCH',{phone_number:formData.phone || null,
        ...(formData.password ? {password:formData.password,current_password:formData.currentPassword} : {})});
      onUpdateCurrentUser(result.user);
      onShowToast('تم تحديث بياناتك بنجاح', 'success');
      setFormData(p=>({...p,password:'',confirmPassword:'',currentPassword:''}));
    } catch(err) { onShowToast(err instanceof Error ? err.message : 'حدث خطأ أثناء التحديث','error'); }
    finally { setIsUpdating(false); }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-8 animate-in font-['Cairo'] pb-12 select-text" dir="rtl">
       <div className="bg-white rounded-[3rem] border border-slate-100 shadow-sm overflow-hidden relative">
          <div className="h-32 bg-indigo-600 relative overflow-hidden">
             <div className="absolute inset-0 opacity-10 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-white via-transparent to-transparent"></div>
          </div>
          <div className="px-8 pb-8 flex flex-col md:flex-row items-end gap-6 -mt-12">
             <div className="w-32 h-32 bg-white rounded-[2.5rem] p-1.5 shadow-xl relative z-10">
                <div className="w-full h-full bg-indigo-50 rounded-[2.2rem] flex items-center justify-center text-indigo-600 text-5xl font-black border-4 border-white">
                   {user.fullName[0]}
                </div>
             </div>
             <div className="flex-1 pb-2">
                <h3 className="text-3xl font-black text-slate-800">{user.fullName}</h3>
                <div className="flex flex-wrap gap-4 mt-2">
                   <span className="flex items-center gap-1.5 text-slate-400 font-bold text-[10px] uppercase tracking-widest"><ShieldCheck size={14} className="text-indigo-600"/> كود الدخول: {user.username}</span>
                   <span className="flex items-center gap-1.5 text-slate-400 font-bold text-[10px] uppercase tracking-widest"><Calendar size={14} className="text-rose-500"/> تاريخ التعيين: {user.hiringDate ? new Date(user.hiringDate).toLocaleDateString('ar-EG') : '---'}</span>
                </div>
             </div>
             <div className="pb-2 flex bg-slate-100 p-1 rounded-xl">
                <button onClick={()=>setActiveTab('performance')} className={`px-6 py-2 rounded-lg text-[10px] font-black transition-all ${activeTab==='performance'?'bg-white shadow text-indigo-600':'text-slate-500'}`}>الأداء المالي</button>
                <button onClick={()=>setActiveTab('settings')} className={`px-6 py-2 rounded-lg text-[10px] font-black transition-all ${activeTab==='settings'?'bg-white shadow text-indigo-600':'text-slate-500'}`}>إعدادات الحساب</button>
             </div>
          </div>
       </div>

       {activeTab === 'settings' && (
         <section className="bg-white rounded-[2rem] border border-slate-100 shadow-sm p-5 md:p-6 mb-6 space-y-4">
           <div className="flex items-center justify-between gap-3">
             <h3 className="font-black text-sm flex items-center gap-2"><Settings size={16}/> تخصيص القائمة والواجهة</h3>
             <div className="flex items-center gap-2">
               {dirty&&<span className="text-[10px] font-black text-amber-600">فيه تغييرات مش محفوظة</span>}
               <button onClick={()=>void savePrefs()} disabled={savingPrefs||!dirty} className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-[11px] font-black disabled:opacity-50">{savingPrefs?'جارٍ الحفظ…':'حفظ التخصيص'}</button>
             </div>
           </div>
           <p className="text-[10px] font-bold text-slate-400">رتّب الأقسام، أخفِ اللي مش محتاجه، واختار 4 عناصر للقائمة السفلية. الإعداد بيتحفظ على حسابك ويفضل بعد إعادة الدخول.</p>
           <ul className="divide-y">
             {order.map((id, idx) => {
               const item = MENU.find(m => m.id === id); if (!item) return null;
               const isHidden = hidden.includes(id);
               const inBottom = bottom.includes(id);
               return (
                 <li key={id} className="flex items-center gap-2 py-2">
                   <button aria-label={`تحريك ${item.label} لأعلى`} onClick={()=>move(id,-1)} disabled={idx===0} className="p-1.5 rounded-lg bg-slate-100 text-slate-500 disabled:opacity-30">▲</button>
                   <button aria-label={`تحريك ${item.label} لأسفل`} onClick={()=>move(id,1)} disabled={idx===order.length-1} className="p-1.5 rounded-lg bg-slate-100 text-slate-500 disabled:opacity-30">▼</button>
                   <span className={`flex-1 text-xs font-black ${isHidden?'text-slate-300 line-through':'text-slate-700'}`}>{item.label}</span>
                   <label className="flex items-center gap-1 text-[10px] font-bold text-slate-500"><input type="checkbox" checked={inBottom} onChange={e=>setBottom(e.target.checked ? [...bottom, id].slice(0,4) : bottom.filter(b=>b!==id))}/> أسفل</label>
                   <label className="flex items-center gap-1 text-[10px] font-bold text-slate-500"><input type="checkbox" checked={!isHidden} onChange={e=>setHidden(e.target.checked ? hidden.filter(h=>h!==id) : [...hidden, id])}/> ظاهر</label>
                 </li>
               );
             })}
           </ul>
           <p className="text-[10px] font-bold text-slate-400">القائمة السفلية: {bottom.length ? bottom.map(id=>MENU.find(m=>m.id===id)?.label).join(' · ') : 'الافتراضي'}</p>
         </section>
       )}

       {activeTab === 'performance' ? (
         <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
            <div className="lg:col-span-1 space-y-6">
               <div className="bg-slate-900 p-8 rounded-[2.5rem] text-white shadow-xl relative overflow-hidden">
                  <p className="text-[10px] font-black opacity-60 uppercase mb-1">إجمالي مبيعاتك</p>
                  <h3 className="text-2xl font-black">{stats.totalSales.toLocaleString()} <span className="text-xs text-white/40">ج.م</span></h3>
                  <div className="mt-6 flex items-center gap-2 text-indigo-400 font-black text-[10px] uppercase tracking-tighter">
                     <Award size={14}/> {stats.salesCount} فاتورة مسددة
                  </div>
               </div>

               <div className="bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-sm space-y-6">
                  <div><p className="text-[9px] font-black text-slate-400 uppercase">يومية العمل الحالية</p><h4 className="text-xl font-black text-slate-800">{stats.daysWorked} <span className="text-[10px]">يوم</span></h4></div>
                  <div className="pt-4 border-t border-slate-50 flex justify-between items-center text-[10px] font-black uppercase">
                     <span className="text-slate-400">إجمالي الحضور</span>
                     <span className="text-indigo-600">{stats.totalDays} يوم عمل</span>
                  </div>
                  <div className="pt-4 border-t border-slate-50 flex justify-between items-center text-[10px] font-black uppercase">
                     <span className="text-slate-400">الراتب الأساسي</span>
                     <span className="text-indigo-600">{user.salary?.toLocaleString()} ج.م</span>
                  </div>
               </div>
            </div>

            <div className="lg:col-span-3">
               <div className="bg-white rounded-[2.5rem] border border-slate-100 shadow-sm overflow-hidden h-[500px] flex flex-col">
                  <div className="p-8 border-b bg-slate-50/50 flex items-center gap-3">
                     <History size={18} className="text-indigo-600"/>
                     <h4 className="font-black text-sm text-slate-800">أرشيف مدفوعاتك المالية</h4>
                  </div>
                  <div className="p-8 space-y-4 flex-1 overflow-y-auto scrollbar-hide">
                     {staffPayments.filter(p => p.staffId === user.id).map(p => (
                       <div key={p.id} className="flex items-center justify-between p-5 bg-slate-50 rounded-[2rem] border border-slate-100">
                          <div className="flex items-center gap-4">
                             <div className={`w-12 h-12 bg-white rounded-2xl flex items-center justify-center shadow-sm ${p.paymentType==='خصم'?'text-rose-500':'text-indigo-500'}`}><Banknote size={20}/></div>
                             <div>
                                <p className="text-xs font-black text-slate-800">{p.paymentType}</p>
                                <p className="text-[9px] text-slate-400 font-bold">{new Date(p.paymentDate).toLocaleDateString('ar-EG')}</p>
                             </div>
                          </div>
                          <p className={`text-sm font-black ${p.paymentType==='خصم'?'text-rose-600':'text-indigo-600'}`}>{p.paymentType==='خصم'?'-':'+'}{p.amount.toLocaleString()} ج.م</p>
                       </div>
                    ))}
                  </div>
               </div>
            </div>
         </div>
       ) : (
         <div className="bg-white rounded-[3rem] border border-slate-100 shadow-sm p-12 max-w-2xl mx-auto">
            <h4 className="text-lg font-black text-slate-800 mb-8 flex items-center gap-3"><Settings size={24} className="text-indigo-600"/> تعديل بيانات الحساب</h4>
            <div className="space-y-6">
               <div className="space-y-2">
                 <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mr-1">رقم الموبايل</label>
                 <div className="relative">
                   <Phone className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-300" size={18}/>
                   <input type="text" className="w-full pr-12 pl-4 py-4 bg-slate-50 border-none rounded-2xl outline-none font-bold text-sm" value={formData.phone} onChange={e=>setFormData({...formData, phone: e.target.value})}/>
                 </div>
               </div>
               <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                 <div className="space-y-2">
                   <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mr-1">كلمة السر الجديدة</label>
                   <input aria-label="كلمة المرور الحالية" autoComplete="current-password" type="password" placeholder="كلمة المرور الحالية" className="mb-2 w-full px-5 py-4 bg-slate-50 rounded-2xl outline-none font-bold text-sm" value={formData.currentPassword} onChange={e=>setFormData({...formData,currentPassword:e.target.value})} />
                   <input type="password" placeholder="••••••••" className="w-full px-5 py-4 bg-slate-50 border-none rounded-2xl outline-none font-bold text-sm" value={formData.password} onChange={e=>setFormData({...formData, password: e.target.value})}/>
                 </div>
                 <div className="space-y-2">
                   <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mr-1">تأكيد كلمة السر</label>
                   <input type="password" placeholder="••••••••" className="w-full px-5 py-4 bg-slate-50 border-none rounded-2xl outline-none font-bold text-sm" value={formData.confirmPassword} onChange={e=>setFormData({...formData, confirmPassword: e.target.value})}/>
                 </div>
               </div>
               <button onClick={handleUpdate} disabled={isUpdating} className="w-full py-5 bg-indigo-600 text-white font-black rounded-2xl shadow-xl flex items-center justify-center gap-3 hover:bg-indigo-700 transition-all disabled:opacity-50">
                  {isUpdating ? <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div> : <Save size={20}/>}
                  حفظ التعديلات والبيانات
               </button>
            </div>
         </div>
       )}
    </div>
  );
};

export default UserProfile;
