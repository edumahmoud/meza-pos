
import React, { useState } from 'react';
import {
  Terminal, ShieldAlert, Globe, ShieldCheck, Save, Trash2, Plus, Briefcase, Zap, ChevronUp, RefreshCw, Lock, AlertTriangle, Eye, EyeOff, UserCheck, ShieldPlus
} from 'lucide-react';
import { SystemSettings, PermissionOverride, ViewType } from '../types';
import { AppRole } from '../hooks/useSystemSettings';

const copyToClipboard = (text: string, onShowToast?: any) => {
  navigator.clipboard.writeText(text);
  onShowToast?.(`تم نسخ الكود: ${text}`, "success");
};

interface ITControlProps {
  settings: SystemSettings;
  overrides: PermissionOverride[];
  roles: AppRole[];
  onUpdateSettings: (s: Partial<SystemSettings>) => Promise<void>;
  onAddOverride: (o: Omit<PermissionOverride, 'id'>) => Promise<void>;
  onRemoveOverride: (id: string) => Promise<void>;
  onAddRole: (key: string, name: string, seniority: number) => Promise<void>;
  onDeleteRole: (key: string) => Promise<void>;
  onShowToast: (m: string, t: 'success' | 'error') => void;
}

const ITControl: React.FC<ITControlProps> = ({
  settings, overrides, roles,
  onUpdateSettings, onAddOverride, onRemoveOverride, onAddRole, onDeleteRole, onShowToast
}) => {
  const [formData, setFormData] = useState<SystemSettings>({...settings});
  const [selectedRoleForGAC, setSelectedRoleForGAC] = useState<string>('');
  const [isSavingMatrix, setIsSavingMatrix] = useState(false);

  // States for Adding New Role
  const [newRoleData, setNewRoleData] = useState({ key: '', name: '', seniority: 10 });

  const [newOverride, setNewOverride] = useState<Omit<PermissionOverride, 'id'>>({
    targetType: 'role',
    targetId: '',
    action: 'delete',
    isAllowed: false,
    notes: ''
  });

  const sectionOptions: Array<{ id: ViewType; label: string }> = [
    { id: 'dashboard', label: 'الرئيسية' },
    { id: 'sales', label: 'المبيعات' },
    { id: 'purchases', label: 'التوريدات' },
    { id: 'inventory', label: 'المخزن' },
    { id: 'treasury', label: 'الخزنة' },
    { id: 'returns', label: 'المرتجعات' },
    { id: 'staff', label: 'الكوادر والفروع' },
    { id: 'expenses', label: 'المصاريف' },
    { id: 'reports', label: 'التقارير' },
    { id: 'archive', label: 'أرشيف الفواتير' },
    { id: 'recycleBin', label: 'المحذوفات' },
    { id: 'settings', label: 'الإعدادات' },
  ];

  const handleToggleSectionForRole = (sectionId: string) => {
    if (!selectedRoleForGAC) {
      onShowToast("يرجى اختيار الوظيفة أولاً", "error");
      return;
    }
    const currentRoleHidden = formData.roleHiddenSections?.[selectedRoleForGAC] || [];
    const newRoleHidden = currentRoleHidden.includes(sectionId)
      ? currentRoleHidden.filter(id => id !== sectionId)
      : [...currentRoleHidden, sectionId];

    setFormData({
      ...formData,
      roleHiddenSections: {
        ...(formData.roleHiddenSections || {}),
        [selectedRoleForGAC]: newRoleHidden
      }
    });
  };

  const handleSaveMatrix = async () => {
    setIsSavingMatrix(true);
    try {
      await onUpdateSettings({ roleHiddenSections: formData.roleHiddenSections });
      onShowToast("تم حفظ مصفوفة الظهور بنجاح", "success");
    } catch (e) {
      onShowToast("فشل حفظ التعديلات في مصفوفة الظهور", "error");
    } finally {
      setIsSavingMatrix(false);
    }
  };

  const handleAddNewRoleAction = async () => {
    if (!newRoleData.key.trim() || !newRoleData.name.trim()) {
      onShowToast("يرجى إكمال بيانات الوظيفة الجديدة", "error");
      return;
    }
    try {
      const cleanKey = newRoleData.key.toLowerCase().trim().replace(/\s+/g, '_');
      await onAddRole(cleanKey, newRoleData.name.trim(), Number(newRoleData.seniority));
      onShowToast("تمت إضافة الوظيفة الجديدة بنجاح", "success");
      setNewRoleData({ key: '', name: '', seniority: 10 });
    } catch (err: any) {
      onShowToast(err.message || "فشل إضافة الوظيفة", "error");
    }
  };

  const handleDeleteRoleAction = async (roleKey: string) => {
    if (window.confirm(`هل أنت متأكد من حذف الوظيفة "${roleKey}"؟ سيتم تحويل الموظفين التابعين لها لرتبة "موظف".`)) {
      try {
        await onDeleteRole(roleKey);
        onShowToast("تم حذف الوظيفة وتحديث تبعية الموظفين", "success");
      } catch (err: any) {
        onShowToast(err.message || "فشل حذف الوظيفة", "error");
      }
    }
  };

  const handleResetSettings = async () => {
    const defaultSettings: Partial<SystemSettings> = {
      appName: 'Meeza POS',
      logoUrl: '',
      currency: 'ج.م',
      allowInvoiceSuspension: true,
      globalSystemLock: false,
      roleHiddenSections: {}
    };
    try {
      await onUpdateSettings(defaultSettings);
      setFormData({...formData, ...defaultSettings});
      onShowToast("تمت استعادة إعدادات المصنع", "success");
    } catch (e) { onShowToast("فشل تصفير الإعدادات", "error"); }
  };

  const handleAddOverride = async () => {
    if (!newOverride.targetId) return onShowToast("يرجى إدخال الهدف", "error");
    try {
      await onAddOverride(newOverride);
      onShowToast("تم إضافة التقييد بنجاح", "success");
      setNewOverride({ targetType: 'role', targetId: '', action: 'delete', isAllowed: false, notes: '' });
    } catch (e) { onShowToast("فشل إضافة التقييد", "error"); }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-12 animate-in font-['Cairo'] pb-24 select-text" dir="rtl">
      {/* App Identity Section */}
      <div className="bg-white rounded-[3rem] border border-slate-100 shadow-sm overflow-hidden">
        <div className="p-8 border-b bg-indigo-50/50 flex items-center justify-between">
           <div className="flex items-center gap-4">
              <div className="p-3 bg-indigo-600 text-white rounded-2xl shadow-lg"><Globe size={24}/></div>
              <div><h3 className="font-black text-slate-800 text-lg">الهوية المؤسسية (Identity Core)</h3><p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">تغيير الاسم، الشعار، والعملة للنظام</p></div>
           </div>
           <button onClick={handleResetSettings} className="px-6 py-2 bg-slate-100 text-slate-600 font-black rounded-xl text-[10px] flex items-center gap-2 hover:bg-rose-50 hover:text-rose-600 transition-all">
             <RefreshCw size={14}/> إعادة ضبط الإعدادات
           </button>
        </div>
        <div className="p-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
           <div className="space-y-2"><label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mr-1">اسم التطبيق</label><input type="text" className="w-full px-5 py-4 bg-slate-50 border border-slate-100 rounded-2xl outline-none font-black text-sm" value={formData.appName} onChange={e=>setFormData({...formData, appName: e.target.value})}/></div>
           <div className="space-y-2"><label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mr-1">رابط الشعار</label><input type="text" className="w-full px-5 py-4 bg-slate-50 border border-slate-100 rounded-2xl outline-none font-black text-sm" value={formData.logoUrl} onChange={e=>setFormData({...formData, logoUrl: e.target.value})}/></div>
           <div className="space-y-2"><label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mr-1">العملة</label><input type="text" className="w-full px-5 py-4 bg-slate-50 border border-slate-100 rounded-2xl outline-none font-black text-sm text-center" value={formData.currency} onChange={e=>setFormData({...formData, currency: e.target.value})}/></div>
        </div>
        <div className="p-8 bg-slate-50 flex justify-end shrink-0"><button onClick={() => onUpdateSettings(formData)} className="px-12 py-4 bg-indigo-600 text-white font-black rounded-2xl shadow-xl flex items-center gap-3 active:scale-95 transition-all"><Save size={20}/> حفظ التغييرات</button></div>
      </div>

      {/* Role Management (ADD/DELETE) */}
      <div className="bg-white rounded-[3rem] border border-slate-100 shadow-sm overflow-hidden">
        <div className="p-8 border-b bg-amber-50/50 flex items-center gap-4 text-amber-600">
           <div className="p-3 bg-amber-600 text-white rounded-2xl shadow-lg"><Briefcase size={24}/></div>
           <div><h3 className="font-black text-slate-800 text-lg uppercase tracking-tight">إدارة الهيكل الوظيفي</h3><p className="text-[10px] text-slate-400 font-bold uppercase">إضافة أو حذف وظائف من قاعدة البيانات</p></div>
        </div>

        <div className="p-8 bg-slate-50 border-b border-slate-100 grid grid-cols-1 md:grid-cols-4 gap-6 items-end">
           <div className="space-y-1.5"><label className="text-[9px] font-black text-slate-400 uppercase mr-1">كود الوظيفة (إنجليزي)</label><input type="text" placeholder="مثلاً: tech_manager" className="w-full p-3.5 bg-white border border-slate-200 rounded-xl outline-none font-bold text-[10px]" value={newRoleData.key} onChange={e=>setNewRoleData({...newRoleData, key: e.target.value})}/></div>
           <div className="space-y-1.5"><label className="text-[9px] font-black text-slate-400 uppercase mr-1">المسمى الوظيفي (عربي)</label><input type="text" placeholder="مثلاً: مدير تقني" className="w-full p-3.5 bg-white border border-slate-200 rounded-xl outline-none font-bold text-[10px]" value={newRoleData.name} onChange={e=>setNewRoleData({...newRoleData, name: e.target.value})}/></div>
           <div className="space-y-1.5"><label className="text-[9px] font-black text-slate-400 uppercase mr-1">مستوى الأقدمية</label><input type="number" placeholder="10 - 100" className="w-full p-3.5 bg-white border border-slate-200 rounded-xl outline-none font-bold text-[10px]" value={newRoleData.seniority} onChange={e=>setNewRoleData({...newRoleData, seniority: Number(e.target.value)})}/></div>
           <button onClick={handleAddNewRoleAction} className="px-6 py-3.5 bg-amber-600 text-white font-black rounded-xl shadow-lg text-[10px] flex items-center justify-center gap-2 hover:bg-amber-700 transition-all"><ShieldPlus size={16}/> إضافة وظيفة</button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-right text-[11px]">
            <thead className="bg-white text-slate-400 border-b">
              <tr>
                <th className="px-8 py-5">المفتاح (Key)</th>
                <th className="px-8 py-5">المسمى الوظيفي</th>
                <th className="px-8 py-5 text-center">مستوى الأقدمية</th>
                <th className="px-8 py-5 text-left">الإجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50 font-bold">
              {roles.map(role => (
                <tr key={role.id} className="hover:bg-amber-50/20 group">
                  <td className="px-8 py-4"><span className="px-3 py-1 bg-slate-100 text-slate-600 rounded-lg text-[9px] font-black uppercase">{role.role_key}</span></td>
                  <td className="px-8 py-4 text-slate-700">{role.role_name}</td>
                  <td className="px-8 py-4 text-center text-slate-400">{role.seniority}</td>
                  <td className="px-8 py-4 text-left">
                    {!role.is_system && (
                      <button onClick={() => handleDeleteRoleAction(role.role_key)} className="p-2 text-slate-200 hover:text-rose-600 transition-all" title="حذف الوظيفة">
                        <Trash2 size={16}/>
                      </button>
                    )}
                    {role.is_system && <span className="text-[8px] text-slate-300 px-2 uppercase italic font-bold">رتبة نظام محمية</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Role Visibility Matrix */}
      <div className="bg-white rounded-[3rem] border border-slate-100 shadow-sm overflow-hidden">
        <div className="p-8 border-b bg-emerald-50/50 flex items-center gap-4 text-emerald-600">
           <div className="p-3 bg-emerald-600 text-white rounded-2xl shadow-lg"><UserCheck size={24}/></div>
           <div><h3 className="font-black text-slate-800 text-lg uppercase tracking-tight">مصفوفة ظهور الأقسام</h3><p className="text-[10px] text-slate-400 font-bold uppercase">إخفاء أو إظهار أقسام النظام لكل وظيفة</p></div>
        </div>

        <div className="p-8 bg-slate-50 border-b border-slate-100 grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
           <div className="space-y-1.5 md:col-span-1">
             <label className="text-[9px] font-black text-slate-400 uppercase mr-1">1. اختر الوظيفة للتعديل</label>
             <select className="w-full p-3.5 bg-white border border-slate-200 rounded-xl outline-none font-bold text-[10px]" value={selectedRoleForGAC} onChange={e=>setSelectedRoleForGAC(e.target.value)}>
                <option value="">اختر الوظيفة...</option>
                {roles.map(r => <option key={r.role_key} value={r.role_key}>{r.role_name}</option>)}
             </select>
           </div>
           <div className="md:col-span-3">
              {selectedRoleForGAC && (
                <div className="animate-in space-y-4">
                  <h4 className="text-[10px] font-black text-indigo-600 uppercase tracking-widest flex items-center gap-2 mb-2"><Eye size={14}/> تحديد الأقسام المرئية لـ ({roles.find(r=>r.role_key===selectedRoleForGAC)?.role_name})</h4>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                    {sectionOptions.map(opt => {
                      const isHidden = (formData.roleHiddenSections?.[selectedRoleForGAC] || []).includes(opt.id);
                      return (
                        <button
                          key={opt.id}
                          onClick={() => handleToggleSectionForRole(opt.id)}
                          className={`flex items-center justify-between p-3 rounded-xl border text-[9px] font-black transition-all ${isHidden ? 'bg-rose-50 border-rose-100 text-rose-600 opacity-60' : 'bg-emerald-50 border-emerald-100 text-emerald-600'}`}
                        >
                          <span>{opt.label}</span>
                          {isHidden ? <EyeOff size={14}/> : <Eye size={14}/>}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
           </div>
        </div>

        <div className="p-8 bg-slate-50 border-t border-slate-100 flex justify-end">
           <button onClick={handleSaveMatrix} disabled={isSavingMatrix} className="px-8 py-3 bg-indigo-600 text-white font-black rounded-xl shadow-lg text-[10px] flex items-center gap-2 hover:bg-indigo-700 transition-all">
             {isSavingMatrix ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div> : <Save size={16}/>}
             حفظ مصفوفة الظهور
           </button>
        </div>
      </div>

      {/* Advanced Permission Overrides (GAC) */}
      <div className="bg-white rounded-[3rem] border border-slate-100 shadow-sm overflow-hidden">
        <div className="p-8 border-b bg-rose-50/50 flex items-center gap-4 text-rose-600">
           <div className="p-3 bg-rose-600 text-white rounded-2xl shadow-lg"><ShieldAlert size={24}/></div>
           <div><h3 className="font-black text-slate-800 text-lg uppercase tracking-tight">التحكم الدقيق في الإجراءات (GAC)</h3><p className="text-[10px] text-slate-400 font-bold uppercase">قفل إجراءات بعينها بناءً على الكود أو الوظيفة</p></div>
        </div>
        <div className="p-8 bg-slate-50 border-b border-slate-100 grid grid-cols-1 md:grid-cols-5 gap-4 items-end">
           <div className="space-y-1.5 md:col-span-1"><label className="text-[9px] font-black text-slate-400 uppercase mr-1">النوع</label><select className="w-full p-3.5 bg-white border border-slate-200 rounded-xl outline-none font-bold text-[10px]" value={newOverride.targetType} onChange={e=>setNewOverride({...newOverride, targetType: e.target.value as any})}><option value="role">بالوظيفة</option><option value="user">بكود الموظف</option></select></div>
           <div className="space-y-1.5 md:col-span-1">
             <label className="text-[9px] font-black text-slate-400 uppercase mr-1">الهدف</label>
             {newOverride.targetType === 'role' ? (
                <select className="w-full p-3.5 bg-white border border-slate-200 rounded-xl outline-none font-bold text-[10px]" value={newOverride.targetId} onChange={e=>setNewOverride({...newOverride, targetId: e.target.value})}>
                  <option value="">اختر الوظيفة...</option>
                  {roles.map(r => <option key={r.role_key} value={r.role_key}>{r.role_name}</option>)}
                </select>
             ) : (
                <input type="text" placeholder="كود الموظف..." className="w-full p-3.5 bg-white border border-slate-200 rounded-xl outline-none font-bold text-[10px]" value={newOverride.targetId} onChange={e=>setNewOverride({...newOverride, targetId: e.target.value})}/>
             )}
           </div>
           <div className="space-y-1.5 md:col-span-1"><label className="text-[9px] font-black text-slate-400 uppercase mr-1">الإجراء</label><select className="w-full p-3.5 bg-white border border-slate-200 rounded-xl outline-none font-bold text-[10px]" value={newOverride.action} onChange={e=>setNewOverride({...newOverride, action: e.target.value as any})}><option value="delete">الحذف</option><option value="add">الإضافة</option><option value="return">المرتجعات</option><option value="sell">البيع</option><option value="view_reports">التقارير</option></select></div>
           <div className="space-y-1.5 md:col-span-1"><label className="text-[9px] font-black text-slate-400 uppercase mr-1">الحالة</label><select className="w-full p-3.5 bg-white border border-slate-200 rounded-xl outline-none font-bold text-[10px]" value={newOverride.isAllowed ? 'yes' : 'no'} onChange={e=>setNewOverride({...newOverride, isAllowed: e.target.value === 'yes'})}><option value="no">محظور</option><option value="yes">مسموح</option></select></div>
           <button onClick={handleAddOverride} className="px-6 py-3.5 bg-rose-600 text-white font-black rounded-xl shadow-lg text-[10px] uppercase cursor-pointer flex items-center justify-center gap-2"><Plus size={16}/> تنفيذ القيد</button>
        </div>
        <div className="overflow-x-auto"><table className="w-full text-right text-[11px]"><thead className="bg-white text-slate-400 border-b"><tr><th className="px-8 py-5">المستهدف</th><th className="px-8 py-5">الإجراء</th><th className="px-8 py-5">الحالة</th><th className="px-8 py-5 text-left">التفاصيل</th></tr></thead><tbody className="divide-y divide-slate-50 font-bold">{overrides.map(ov => (<tr key={ov.id} className="hover:bg-rose-50/20 group">
                       <td className="px-8 py-4"><span className={`px-3 py-1 rounded-lg text-[9px] font-black uppercase cursor-pointer ${ov.targetType === 'user' ? 'bg-indigo-50 text-indigo-600' : 'bg-amber-50 text-amber-600'}`} onClick={() => copyToClipboard(ov.targetId, onShowToast)}>{ov.targetType}: {ov.targetId}</span></td>
                       <td className="px-8 py-4 text-slate-700">{ov.action}</td>
                       <td className="px-8 py-4"><span className={`px-3 py-1 rounded-lg text-[9px] font-black ${ov.isAllowed ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-600'}`}>{ov.isAllowed ? 'مسموح' : 'محظور'}</span></td>
                       <td className="px-8 py-4 text-left"><button onClick={()=>onRemoveOverride(ov.id)} className="p-2 text-slate-200 hover:text-rose-600 cursor-pointer"><Trash2 size={16}/></button></td></tr>))}</tbody></table></div>
      </div>
    </div>
  );
};

export default ITControl;
