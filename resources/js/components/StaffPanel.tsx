import React,{useCallback,useEffect,useRef,useState} from 'react';
import {UserCog,Building2,Banknote} from 'lucide-react';
import {api} from '../api';
import {money, num} from '../format';

type Staff={id:string;full_name:string;username:string;phone_number:string|null;role:string;branch_id:string;salary:string;days_worked_accumulated:number};
type Payment={id:string;staff_id:string;amount:string;payment_type:string;payment_date:string;notes:string|null};
type Branch={id:string;name:string;location:string|null;phone:string|null;operational_number:string|null;staff_count?:number};
type Data={staff:Staff[];payments:Payment[];branches:Branch[];canManageBranches:boolean};
type Props={user:{id:string;role:string};notify:(m:string,t:'success'|'error')=>void};

const roles=['general_manager','branch_manager','supervisor','cashier','storekeeper','employee','worker','cleaner'];
const types=['راتب','حافز','سلفة','خصم'];
const roleName=(r:string)=>({general_manager:'مدير تنفيذي',branch_manager:'مدير فرع',supervisor:'مشرف',cashier:'كاشير',storekeeper:'أمين مخزن',employee:'موظف',worker:'عامل',cleaner:'خدمات'} as Record<string,string>)[r]||r;

export default function StaffPanel({user,notify}:Props){
 const [data,setData]=useState<Data>();const [error,setError]=useState('');const [busy,setBusy]=useState(false);
 const [form,setForm]=useState<{full_name:string;phone_number:string;role:string;branch_id:string;salary:string}|null>(null);
 const [branch,setBranch]=useState<{name:string;location:string;phone:string}|null>(null);
 const [paying,setPaying]=useState<Staff|null>(null);
 const [pay,setPay]=useState({amount:'',payment_type:'راتب',notes:''});
 const [credential,setCredential]=useState<{username:string;temporary_password:string}|null>(null);
 const pending=useRef<{signature:string;key:string}|null>(null);
 const load=useCallback(async()=>{setData(await api<Data>('staff'));setError('');},[]);
 useEffect(()=>{void load().catch(e=>setError(e.message));},[load]);
 const run=async(fn:()=>Promise<void>,success:string)=>{if(busy)return;setBusy(true);try{await fn();await load();notify(success,'success');}catch(err){notify(err instanceof Error?err.message:'تعذر تنفيذ العملية.','error');}finally{setBusy(false);}};
 if(!data)return <p role={error?'alert':'status'} className="p-8">{error||'جاري تحميل الكوادر…'}</p>;
 const branchName=(id:string)=>data.branches.find(b=>b.id===id)?.name||'—';
 const staffPayments=(id:string)=>data.payments.filter(p=>p.staff_id===id);
 return <main dir="rtl" className="space-y-6 select-text">
  <header className="bg-white border rounded-[2rem] p-6 flex flex-wrap justify-between gap-4 items-center">
   <h2 className="font-black text-xl flex items-center gap-3"><UserCog/> الكوادر والفروع</h2>
   <div className="flex gap-3">
    <button disabled={busy} className="bg-indigo-600 text-white rounded-xl px-4 py-3 font-black" onClick={()=>setForm({full_name:'',phone_number:'',role:'cashier',branch_id:data.branches[0]?.id??'',salary:''})}>إضافة موظف</button>
    {data.canManageBranches&&<button disabled={busy} className="border rounded-xl px-4 py-3 font-black flex items-center gap-2" onClick={()=>setBranch({name:'',location:'',phone:''})}><Building2 size={16}/> فرع جديد</button>}
   </div>
  </header>
  {credential&&<section className="bg-amber-50 border border-amber-200 rounded-[2rem] p-6">
   <h3 className="font-black">بيانات الدخول المؤقتة — تظهر مرة واحدة</h3>
   <p className="text-sm mt-2">اسم المستخدم: <strong dir="ltr">{credential.username}</strong></p>
   <p className="text-sm">كلمة المرور المؤقتة: <strong dir="ltr">{credential.temporary_password}</strong></p>
   <p className="text-xs text-amber-800 mt-2">سلّمها للموظف؛ سيجبر على تغييرها عند أول دخول.</p>
   <button className="mt-3 text-xs font-black underline" onClick={()=>setCredential(null)}>تم</button></section>}
  {form&&<form className="bg-white border rounded-[2rem] p-6 pb-40 md:pb-6 grid md:grid-cols-2 gap-4" onSubmit={e=>{e.preventDefault();void run(async()=>{
    const res=await api<{username:string;temporary_password:string}>('staff','POST',{...form,salary:Number(form.salary)});
    setCredential(res);setForm(null);},'تم إنشاء الموظف.');}}>
   <label>الاسم<input required className="block w-full border rounded-xl p-2" value={form.full_name} onChange={e=>setForm({...form,full_name:e.target.value})}/></label>
   <label>الهاتف<input className="block w-full border rounded-xl p-2" value={form.phone_number} onChange={e=>setForm({...form,phone_number:e.target.value})}/></label>
   <label>الدور<select className="block w-full border rounded-xl p-2" value={form.role} onChange={e=>setForm({...form,role:e.target.value})}>{roles.map(r=><option key={r} value={r}>{roleName(r)}</option>)}</select></label>
   <label>الفرع<select className="block w-full border rounded-xl p-2" value={form.branch_id} onChange={e=>setForm({...form,branch_id:e.target.value})}>{data.branches.map(b=><option key={b.id} value={b.id}>{b.name}</option>)}</select></label>
   <label>الراتب الأساسي<input required type="number" min="0" step="0.01" className="block w-full border rounded-xl p-2" value={form.salary} onChange={e=>setForm({...form,salary:e.target.value})}/></label>
   <label>رقم الموظف<input className="block w-full border rounded-xl p-2" dir="ltr" placeholder="EMP-001" value={form.employee_number??''} onChange={e=>setForm({...form,employee_number:e.target.value})}/></label>
   <label>البريد الإلكتروني<input type="email" dir="ltr" className="block w-full border rounded-xl p-2" placeholder="name@example.com" value={form.email??''} onChange={e=>setForm({...form,email:e.target.value})}/></label>
   <label>تاريخ التعيين<input type="date" className="block w-full border rounded-xl p-2" value={form.hiring_date??''} onChange={e=>setForm({...form,hiring_date:e.target.value})}/></label>
   <label>العنوان<input className="block w-full border rounded-xl p-2" value={form.address??''} onChange={e=>setForm({...form,address:e.target.value})}/></label>
   <label>ملاحظات<input className="block w-full border rounded-xl p-2" value={form.notes??''} onChange={e=>setForm({...form,notes:e.target.value})}/></label>
   <label className="flex items-center gap-3"><input type="checkbox" checked={form.is_active!==false} onChange={e=>setForm({...form,is_active:e.target.checked})}/> الحساب نشط</label>
   <div className="flex gap-3 items-end pt-2"><button disabled={busy} className="bg-indigo-600 text-white rounded-xl px-4 py-2">حفظ</button><button type="button" onClick={()=>setForm(null)}>إلغاء</button></div>
  </form>}
  {branch&&data.canManageBranches&&<form className="bg-white border rounded-[2rem] p-6 pb-40 md:pb-6 grid md:grid-cols-3 gap-4" onSubmit={e=>{e.preventDefault();void run(async()=>{await api('branches','POST',branch);setBranch(null);},'تم إنشاء الفرع.');}}>
   <label>اسم الفرع<input required className="block w-full border rounded-xl p-2" value={branch.name} onChange={e=>setBranch({...branch,name:e.target.value})}/></label>
   <label>الموقع<input className="block w-full border rounded-xl p-2" value={branch.location} onChange={e=>setBranch({...branch,location:e.target.value})}/></label>
   <label>الهاتف<input className="block w-full border rounded-xl p-2" dir="ltr" placeholder="01xxxxxxxxx" value={branch.phone} onChange={e=>setBranch({...branch,phone:e.target.value})}/></label>
   <label>كود الفرع<input className="block w-full border rounded-xl p-2" dir="ltr" placeholder="BR-01" value={branch.operational_number??''} onChange={e=>setBranch({...branch,operational_number:e.target.value})}/></label>
   <label>المسؤول<input className="block w-full border rounded-xl p-2" value={branch.manager_name??''} onChange={e=>setBranch({...branch,manager_name:e.target.value})}/></label>
   <label>العنوان<input className="block w-full border rounded-xl p-2" value={branch.address??''} onChange={e=>setBranch({...branch,address:e.target.value})}/></label>
   <div className="flex gap-3 pt-2"><button disabled={busy} className="bg-indigo-600 text-white rounded-xl px-4 py-2">حفظ الفرع</button><button type="button" onClick={()=>setBranch(null)}>إلغاء</button></div>
  </form>}
  <section className="bg-white border rounded-[2rem] overflow-x-auto min-w-0 max-w-full">
   <h3 className="font-black p-5 border-b">الموظفون</h3>
   <table className="w-full text-right min-w-[760px]"><thead className="bg-slate-50"><tr>{['الاسم','الدور','الفرع','الراتب','أيام مستحقة','الحركات'].map(h=><th key={h} className="p-3 text-xs">{h}</th>)}</tr></thead>
   <tbody>{data.staff.map(s=><tr key={s.id} className="border-t text-sm">
    <td className="p-3"><strong>{s.full_name}</strong><small className="block text-slate-500" dir="ltr">{s.username}</small></td>
    <td className="p-3">{roleName(s.role)}</td><td className="p-3">{branchName(s.branch_id)}</td>
    <td className="p-3">{money(s.salary)}</td><td className="p-3">{s.days_worked_accumulated}</td>
    <td className="p-3 flex gap-2 flex-wrap">
     <button className="rounded-lg border px-2 py-1 text-xs" onClick={()=>{setPaying(s);setPay({amount:'',payment_type:'راتب',notes:''});}}><Banknote size={14} className="inline"/> صرف</button>
     <button className="rounded-lg border px-2 py-1 text-xs" onClick={()=>{const salary=window.prompt('الراتب الأساسي',String(Number(s.salary)));if(salary===null)return;
       void run(async()=>{await api(`staff/${s.id}`,'PATCH',{salary:Number(salary)});},'تم تحديث الراتب.');}}>تعديل الراتب</button>
     {user.role==='admin'||user.role==='general_manager'?<button className="rounded-lg border px-2 py-1 text-xs text-rose-700" onClick={()=>{const reason=window.prompt('سبب تعطيل الحساب');if(!reason?.trim())return;
       void run(async()=>{await api(`staff/${s.id}`,'DELETE',{reason:reason.trim()});},'تم تعطيل الحساب.');}}>تعطيل</button>:null}
    </td></tr>)}</tbody></table>
   {!data.staff.length&&<p className="p-6 text-center text-slate-500">لا يوجد موظفون بعد.</p>}
  </section>
  <section className="bg-white border rounded-[2rem] p-6">
   <h3 className="font-black mb-3 flex items-center gap-2"><Building2 size={18}/> الفروع</h3>
   <div className="grid md:grid-cols-3 gap-4">{data.branches.map(b=><div key={b.id} className="border rounded-2xl p-4">
     <p className="font-black">{b.name}</p><p className="text-xs text-slate-500">{b.location||'—'}</p>
     <p className="text-xs mt-1">موظفون: {b.staff_count??0}</p>
     {data.canManageBranches&&<button className="text-xs text-rose-700 mt-2" onClick={()=>{const reason=window.prompt('سبب أرشفة الفرع');if(!reason?.trim())return;
       void run(async()=>{await api(`branches/${b.id}`,'DELETE',{reason:reason.trim()});},'تمت أرشفة الفرع.');}}>أرشفة</button>}
   </div>)}</div>
  </section>
  {paying&&<form className="fixed inset-0 z-[1400] bg-slate-900/60 flex items-center justify-center p-4" onSubmit={e=>{e.preventDefault();if(busy)return;
    const signature=JSON.stringify([paying.id,pay.amount,pay.payment_type,pay.notes]);
    if(pending.current?.signature!==signature)pending.current={signature,key:crypto.randomUUID()};
    void run(async()=>{await api(`staff/${paying.id}/payments`,'POST',{amount:Number(pay.amount),payment_type:pay.payment_type,notes:pay.notes,request_key:pending.current!.key});pending.current=null;setPaying(null);},'تم تسجيل الحركة.');}}>
   <div className="bg-white rounded-[2rem] w-full max-w-md p-6 space-y-4">
    <h3 className="font-black">حركة مالية — {paying.full_name}</h3>
    <label className="block text-sm">النوع<select className="block w-full border rounded-xl p-2" value={pay.payment_type} onChange={e=>setPay({...pay,payment_type:e.target.value})}>{types.map(t=><option key={t} value={t}>{t}</option>)}</select></label>
    <label className="block text-sm">المبلغ<input required type="number" min="0.01" step="0.01" className="block w-full border rounded-xl p-2" value={pay.amount} onChange={e=>setPay({...pay,amount:e.target.value})}/></label>
    <label className="block text-sm">ملاحظات<input className="block w-full border rounded-xl p-2" value={pay.notes} onChange={e=>setPay({...pay,notes:e.target.value})}/></label>
    <div className="flex gap-3"><button disabled={busy} className="bg-indigo-600 text-white rounded-xl px-4 py-2">تأكيد</button><button type="button" onClick={()=>setPaying(null)}>إلغاء</button></div>
    {!!staffPayments(paying.id).length&&<div className="text-xs text-slate-500 max-h-32 overflow-y-auto">{staffPayments(paying.id).map(p=><p key={p.id}>{p.payment_date} · {p.payment_type} · {money(p.amount)}</p>)}</div>}
   </div>
  </form>}
 </main>;
}
