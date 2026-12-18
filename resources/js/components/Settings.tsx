
import React, { useState, useRef } from 'react';
import {
  Settings as SettingsIcon,
  Trash2,
  RefreshCcw,
  AlertTriangle,
  Database,
  Smartphone,
  ShieldAlert,
  DownloadCloud,
  UploadCloud,
  FileJson
} from 'lucide-react';
import { api } from '../api';
import { SystemSettings } from '../types';

interface SettingsProps {
  onShowToast: (m: string, t: 'success' | 'error') => void;
  settings: SystemSettings;
  onSettings: (value:SystemSettings)=>void;
}

const Settings: React.FC<SettingsProps> = ({ onShowToast,settings,onSettings }) => {
  const [resetOptions, setResetOptions] = useState({
    localStorage: false,
    sales: false,
    inventory: false,
    purchases: false,
    fullDatabase: false
  });
  const [isConfirming, setIsConfirming] = useState(false);
  const [isDoubleConfirmed, setIsDoubleConfirmed] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const unavailable = () => onShowToast('النسخ والاستعادة والمسح غير مفعّلة في المرحلة الأولى.','error');
  const handleBackup=async()=>{
    setIsLoading(true);
    try{
      const res=await fetch('/api/export',{credentials:'same-origin',cache:'no-store',headers:{'Accept':'application/json'}});
      if(!res.ok) throw new Error(res.status===401?'انتهت الجلسة. سجّل الدخول من جديد.':'تعذر إنشاء النسخة الاحتياطية.');
      const blob=await res.blob();
      const url=URL.createObjectURL(blob);
      const a=document.createElement('a');
      a.href=url; a.download=`meeza-backup-${new Date().toISOString().slice(0,10)}.json`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(()=>URL.revokeObjectURL(url),4000);
      onShowToast('تم تنزيل النسخة الاحتياطية.','success');
    }catch(err){onShowToast(err instanceof Error?err.message:'تعذر إنشاء النسخة الاحتياطية.','error');}
    finally{setIsLoading(false);}
  };
  const handleRestore=(event:React.ChangeEvent<HTMLInputElement>)=>{event.currentTarget.value='';unavailable();};
  const handleReset=()=>{
    setIsConfirming(false); setIsDoubleConfirmed(false);
    onShowToast('التصفير الشامل غير متاح في النسخة الحالية. نزّل نسخة احتياطية قبل أي تغيير.','error');
  };
  const toggle=async(name:'allow_invoice_suspension'|'global_system_lock',value:boolean)=>{
    setIsLoading(true);
    try {const result=await api<{settings:SystemSettings}>('settings','PATCH',{[name]:value});onSettings(result.settings);onShowToast('تم حفظ الإعداد','success');}
    catch(err){onShowToast(err instanceof Error?err.message:'تعذر حفظ الإعداد','error');}
    finally{setIsLoading(false);}
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8 animate-in font-['Cairo'] pb-12 select-text" dir="rtl">
      <section className="bg-white border rounded-3xl p-6 space-y-4">
        <h2 className="text-slate-800 font-black">إعدادات المرحلة الأولى</h2>
        <label className="flex gap-3"><input type="checkbox" checked={settings.allowInvoiceSuspension} disabled={isLoading} onChange={e=>void toggle('allow_invoice_suspension',e.target.checked)}/> تعليق الفواتير</label>
        <label className="flex gap-3"><input type="checkbox" checked={settings.globalSystemLock} disabled={isLoading} onChange={e=>void toggle('global_system_lock',e.target.checked)}/> إغلاق العمليات</label>
      </section>
      <div className="bg-white p-6 rounded-[2.5rem] border border-slate-200 shadow-sm flex items-center gap-4">
        <div className="w-12 h-12 bg-slate-800 text-white rounded-2xl flex items-center justify-center shadow-lg"><SettingsIcon size={24} /></div>
        <div><h3 className="font-black text-slate-800 text-lg">إدارة السجلات والتهيئة</h3><p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">تحكم في أرشيف البيانات وذاكرة النظام</p></div>
      </div>

      {/* Backup & Recovery Section */}
      <div className="bg-white rounded-[3rem] border border-slate-100 shadow-sm overflow-hidden">
        <div className="p-8 border-b bg-indigo-50/30 flex items-center gap-3">
          <Database className="text-indigo-600" size={20} />
          <h4 className="font-black text-sm text-slate-800">النسخ الاحتياطي والاستعادة الشاملة</h4>
        </div>
        <div className="p-8">
           <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="p-6 bg-slate-50 border border-slate-100 rounded-[2rem] space-y-4">
                 <div className="flex items-center gap-4">
                    <div className="w-12 h-12 bg-white rounded-2xl flex items-center justify-center text-indigo-600 shadow-sm">
                       <DownloadCloud size={24}/>
                    </div>
                    <div>
                       <p className="font-black text-xs text-slate-800">تصدير نسخة احتياطية</p>
                       <p className="text-[9px] font-bold text-slate-400 uppercase">Backup To Local File (JSON)</p>
                    </div>
                 </div>
                 <p className="text-[10px] text-slate-500 font-bold leading-relaxed">قم بتحميل ملف يحتوي على كافة بيانات النظام (المنتجات، الفواتير، الموردين، الكوادر) لحفظها خارجياً.</p>
                 <button
                  onClick={handleBackup}
                  disabled={isLoading}
                  className="w-full py-3.5 bg-indigo-600 text-white font-black rounded-xl shadow-lg hover:bg-indigo-700 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                 >
                    {isLoading ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div> : <FileJson size={18}/>}
                    بدء تصدير البيانات
                 </button>
              </div>

              <div className="p-6 bg-slate-50 border border-slate-100 rounded-[2rem] space-y-4">
                 <div className="flex items-center gap-4">
                    <div className="w-12 h-12 bg-white rounded-2xl flex items-center justify-center text-emerald-600 shadow-sm">
                       <UploadCloud size={24}/>
                    </div>
                    <div>
                       <p className="font-black text-xs text-slate-800">استعادة من ملف</p>
                       <p className="text-[9px] font-bold text-slate-400 uppercase">Restore System Data</p>
                    </div>
                 </div>
                 <p className="text-[10px] text-slate-500 font-bold leading-relaxed">اختر ملف نسخة احتياطية سابق (JSON) لاستعادة النظام لحالته السابقة. سيتم حذف البيانات الحالية.</p>
                 <input
                  type="file"
                  accept=".json"
                  ref={fileInputRef}
                  onChange={handleRestore}
                  className="hidden"
                 />
                 <button
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isLoading}
                  className="w-full py-3.5 bg-emerald-600 text-white font-black rounded-xl shadow-lg hover:bg-emerald-700 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                 >
                    {isLoading ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div> : <RefreshCcw size={18}/>}
                    رفع ملف الاستعادة
                 </button>
              </div>
           </div>
        </div>
      </div>

      <div className="bg-white rounded-[3rem] border border-slate-100 shadow-sm overflow-hidden">
        <div className="p-8 border-b bg-rose-50/30 flex items-center gap-3">
          <ShieldAlert className="text-rose-600" size={20} />
          <h4 className="font-black text-sm text-slate-800">إجراءات سيادية: تصفير النظام</h4>
        </div>
        <div className="p-8 space-y-8">
          <div className="bg-amber-50 p-6 rounded-3xl border border-amber-100 flex items-start gap-4">
             <AlertTriangle className="text-amber-500 shrink-0 mt-1" size={20} />
             <div className="text-xs font-bold text-amber-800 leading-relaxed uppercase">تنبيه سيادي: العمليات أدناه ستقوم بمسح البيانات نهائياً من السحابة. لا يمكن التراجع عن هذه الخطوة.</div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <button onClick={() => setResetOptions({...resetOptions, localStorage: !resetOptions.localStorage})} className={`p-6 rounded-[2rem] border-2 transition-all flex items-center gap-4 text-right ${resetOptions.localStorage ? 'border-indigo-600 bg-indigo-50/50' : 'border-slate-100 bg-slate-50 hover:border-slate-200'}`}><Smartphone className={resetOptions.localStorage ? 'text-indigo-600' : 'text-slate-400'} size={24} /><div><p className="font-black text-xs text-slate-800">مسح الذاكرة المحلية</p><p className="text-[9px] font-bold text-slate-400 uppercase">Cache & Session Data</p></div></button>
            <button onClick={() => setResetOptions({...resetOptions, fullDatabase: !resetOptions.fullDatabase})} className={`p-6 rounded-[2rem] border-2 transition-all flex items-center gap-4 text-right ${resetOptions.fullDatabase ? 'border-rose-700 bg-rose-100/50' : 'border-slate-100 bg-slate-50 hover:border-slate-200'}`}><Trash2 className={resetOptions.fullDatabase ? 'text-rose-700' : 'text-slate-400'} size={24} /><div><p className="font-black text-xs text-rose-800 uppercase tracking-tighter">Factory Reset (Full Cloud Wipe)</p><p className="text-[9px] font-bold text-rose-400 uppercase">مسح شامل لكافة السجلات</p></div></button>
          </div>
        </div>
        <div className="p-8 bg-slate-50 flex justify-center border-t border-slate-100"><button title={!Object.values(resetOptions).some(v => v)?'اختر قسم واحد على الأقل من فوق':''} disabled={!Object.values(resetOptions).some(v => v)} onClick={() => setIsConfirming(true)} className="px-12 py-4 bg-rose-600 text-white font-black rounded-2xl shadow-xl hover:bg-rose-700 transition-all active:scale-95 flex items-center gap-3 disabled:opacity-50"><RefreshCcw size={18} /> تصفير الأقسام المختارة</button></div>
      </div>

      {isConfirming && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-[1100] flex items-center justify-center p-4">
          <div className="bg-white rounded-[2.5rem] w-full max-w-sm shadow-2xl overflow-hidden animate-in">
             <div className="p-8 text-center bg-rose-50">
                <AlertTriangle className="mx-auto mb-4 text-rose-600" size={48} />
                <h3 className="text-xl font-black mb-2">{isDoubleConfirmed ? 'تحذير أخير!' : 'هل أنت متأكد؟'}</h3>
                <p className="text-slate-500 text-xs font-bold leading-relaxed uppercase">{isDoubleConfirmed ? 'أنت على وشك تدمير قاعدة البيانات السحابية. اضغط تأكيد نهائي للمتابعة.' : 'سيتم مسح البيانات المختارة ولا يمكن استعادتها.'}</p>
             </div>
             <div className="p-6 bg-white border-t flex gap-4">
                <button onClick={() => {setIsConfirming(false); setIsDoubleConfirmed(false);}} className="flex-1 py-4 bg-slate-100 text-slate-500 font-black rounded-xl text-xs uppercase">تراجع</button>
                <button onClick={handleReset} disabled={isLoading} className={`flex-[1.5] py-4 text-white font-black rounded-xl shadow-xl text-xs flex items-center justify-center gap-2 ${isDoubleConfirmed ? 'bg-black animate-pulse' : 'bg-rose-600'}`}>{isLoading ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div> : (isDoubleConfirmed ? "تأكيد نهائي ومسح" : "نعم، متأكد")}</button>
             </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Settings;
