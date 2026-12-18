import React,{useState,useEffect,useCallback} from 'react';
import { Loader2, ShieldCheck } from 'lucide-react';
import Login from './components/Login';
import Layout from './components/Layout';
import Sales from './components/Sales';
import Returns from './components/Returns';
import Inventory,{ProductDetailsModal} from './components/Inventory';
import Settings from './components/Settings';
import UserProfile from './components/UserProfile';
import ProcurementPanel from './components/ProcurementPanel';
import LedgerPanel from './components/LedgerPanel';
import StaffPanel from './components/StaffPanel';
import ReportsPanel from './components/ReportsPanel';
import DashboardPanel from './components/DashboardPanel';
import ArchivePanel from './components/ArchivePanel';
import MessagesPanel from './components/MessagesPanel';
import LeavesPanel from './components/LeavesPanel';
import {api,hydrateDates} from './api';
import {User,ViewType,Product,Invoice,ReturnRecord,SystemSettings} from './types';

type Session={user:User|null;resetRequired?:boolean};
type Pos={products:Product[];invoices:Invoice[];returns:ReturnRecord[];settings:SystemSettings;views:ViewType[];canSell:boolean;canReturn:boolean};
function Reset({onComplete,onCancel}:{onComplete:(u:User)=>void;onCancel:()=>void}){
  const [p,setP]=useState(''); const [error,setError]=useState(''); const [busy,setBusy]=useState(false);
  return <form dir="rtl" className="max-w-lg mx-auto my-20 p-8 bg-white shadow rounded-3xl space-y-5" onSubmit={async e=>{
    e.preventDefault(); setBusy(true); setError('');
    try{const data=await api<Session>('session/reset','POST',{password:p}); if(data.user)onComplete(data.user);}
    catch(err){setError(err instanceof Error?err.message:'تعذر تغيير كلمة المرور.');}
    finally{setBusy(false);}
  }}><ShieldCheck/><h1 className="text-2xl font-black">غيّر كلمة المرور المؤقتة</h1><label className="block">كلمة مرور جديدة (١٢ حرفًا على الأقل)
    <input type="password" autoComplete="new-password" className="border rounded-2xl p-3 w-full mt-2" required minLength={12} value={p} onChange={e=>setP(e.target.value)}/></label>
    {error&&<p role="alert" className="text-rose-700">{error}</p>}
    <button disabled={busy} className="bg-indigo-600 text-white rounded-2xl py-3 px-6">حفظ</button>
    <button type="button" onClick={onCancel} className="mx-4">خروج</button></form>;
}

export default function App(){
  const [user,setUser]=useState<User|null>(null);const [reset,setReset]=useState(false);const [boot,setBoot]=useState(true);
  const [pos,setPos]=useState<Pos|null>(null);const [currentView,setView]=useState<ViewType>('sales');const [startupError,setStartupError]=useState('');
  const [selected,setSelected]=useState<Product|null>(null);const [toast,setToast]=useState<{message:string;type:'success'|'error'}|null>(null);
  const notify=useCallback((message:string,type:'success'|'error'='success')=>setToast({message,type}),[]);
  const refresh=useCallback(async()=>{
    const raw=await api<Pos>('pos');
    const data={...raw,invoices:raw.invoices.map(hydrateDates),returns:raw.returns.map(hydrateDates)};
    setPos(data); setView(v=>data.views.includes(v)?v:(data.views.includes('sales')?'sales':'userProfile'));
  },[]);
  useEffect(()=>{api<Session>('session').then(r=>{setReset(!!r.resetRequired);setUser(r.user);}).catch(e=>setStartupError(e.message)).finally(()=>setBoot(false));},[]);
  useEffect(()=>{if(user) void refresh().catch(e=>setStartupError(e.message));},[user?.id,refresh]);
  const login=(next:User)=>{setStartupError('');setReset(false);setUser(next);};
  useEffect(()=>{
    const onUnauthorized=()=>{ setUser(null); setPos(null); setSelected(null); setReset(false); setStartupError(''); setSessionNotice('انتهت الجلسة. سجّل الدخول من جديد.'); };
    window.addEventListener('meeza:unauthorized', onUnauthorized);
    return ()=>window.removeEventListener('meeza:unauthorized', onUnauthorized);
  },[]);
  const [sessionNotice,setSessionNotice]=useState('');
  useEffect(()=>{
    const onTap=(e:PointerEvent)=>{
      const el=document.elementFromPoint(e.clientX,e.clientY) as HTMLElement|null;
      const btn=el?.closest('button') as HTMLButtonElement|null;
      if(!btn || !btn.disabled) return;
      const why=btn.getAttribute('title') || btn.getAttribute('data-why') || 'الزر غير متاح الآن — كمّل البيانات المطلوبة أولاً.';
      window.dispatchEvent(new CustomEvent('meeza:disabled-tap',{detail:{why}}));
    };
    const onWhy=(e:Event)=>{ const why=(e as CustomEvent).detail?.why; if(why) notify(why,'error'); };
    document.addEventListener('pointerdown',onTap,true);
    window.addEventListener('meeza:disabled-tap',onWhy);
    return ()=>{ document.removeEventListener('pointerdown',onTap,true); window.removeEventListener('meeza:disabled-tap',onWhy); };
  },[]);
  const logout=async()=>{
    setUser(null);setReset(false);setPos(null);setSelected(null);setStartupError('');
    try{await api('session','DELETE');}catch{/* local state is already cleared; the server session expires on its own */}
    try{window.history.replaceState(null,'','/');}catch{/* ignore */}
  };
  if(startupError)return <div dir="rtl" role="alert" className="p-8 text-rose-700">{startupError} <button onClick={()=>location.reload()} className="underline">أعد التحميل</button></div>;
  if(boot || (user&&!pos))return <div className="min-h-screen grid place-items-center"><Loader2 className="animate-spin text-indigo-600" size={46}/></div>;
  if(reset)return <Reset onComplete={login} onCancel={()=>void logout()}/>;
  if(!user || !pos)return <Login onLogin={login} onResetRequired={()=>setReset(true)} notice={sessionNotice}/>;
  const canManageCatalog=['admin','general_manager'].includes(user.role);
  const changeView=(view:ViewType)=>{if(pos.views.includes(view))setView(view);else notify('القسم غير متاح في المرحلة الأولى.','error');};
  const sale=async(invoice:Invoice,key:string,draftId?:string)=>{
    await api('sales','POST',{...invoice,request_key:key,draft_id:draftId,items:invoice.items.map(({productId,quantity})=>({productId,quantity}))});
    try{await refresh();}catch{setStartupError('اتحفظت الفاتورة لكن تعذر تحديث الشاشة. أعد التحميل.');}
  };
  const refund=async(record:ReturnRecord,key:string)=>{
    await api('returns','POST',{invoiceId:record.invoiceId,request_key:key,items:record.items.map(({productId,quantity})=>({productId,quantity}))});
    try{await refresh();}catch{setStartupError('اتحفظ المرتجع لكن تعذر تحديث الشاشة. أعد التحميل.');}
  };
  return <Layout currentView={currentView} setView={changeView} products={pos.products} onReset={()=>changeView('settings')} onRestore={()=>notify('الاستعادة غير متاحة.','error')}
    onProductClick={setSelected} toast={toast} onCloseToast={()=>setToast(null)} user={user} onLogout={()=>void logout()} settings={pos.settings} enabledViews={pos.views}>
    {currentView==='sales'&&<Sales products={pos.products} invoices={pos.invoices} onSaveInvoice={sale} onGoToView={changeView} onShowToast={notify} user={user} settings={pos.settings} canSell={pos.canSell}/>}
    {currentView==='returns'&&<Returns invoices={pos.invoices} returns={pos.returns} onAddReturn={refund} onDeleteReturn={()=>notify('حذف المرتجعات غير متاح.','error')} onShowToast={notify} user={user} canReturn={pos.canReturn}/>}
    {currentView==='treasury'&&<LedgerPanel notify={notify}/>}
    {currentView==='staff'&&<StaffPanel user={user} notify={notify}/>}
    {currentView==='dashboard'&&<DashboardPanel/>}
    {currentView==='reports'&&<ReportsPanel/>}
    {currentView==='archive'&&<ArchivePanel/>}
    {currentView==='messages'&&<MessagesPanel notify={notify}/>}
    {currentView==='leaves'&&<LeavesPanel notify={notify}/>}
    {currentView==='purchases'&&<ProcurementPanel products={pos.products} user={user} notify={notify} onInventoryChanged={refresh}/>}
    {currentView==='inventory'&&<Inventory products={pos.products}
      onCreateProduct={canManageCatalog?async(data)=>{await api('products','POST',data);await refresh();}:undefined}
      onUpdateProduct={async(id,updates)=>{await api(`products/${id}`,'PATCH',{name:updates.name,description:updates.description,retail_price:updates.retailPrice});await refresh();}}
      onDeleteProduct={async(id,reason)=>{
        await api(`products/${id}`,'DELETE',{reason});
        await refresh();
        const still=await api<{products:Array<{id:string}>}>('pos').then(r=>r.products.some(p=>p.id===id)).catch(()=>false);
        if(still) throw new Error('الصنف ما اتشالش: عليه رصيد أو حركات. صفّر رصيده أو اعمل مرتجع قبل الحذف.');
      }}
      onShowToast={notify} user={user} canDelete={canManageCatalog} onProductClick={setSelected} readOnly={!canManageCatalog}/>}
    {currentView==='settings'&&<Settings onShowToast={notify} settings={pos.settings} onSettings={settings=>{setPos({...pos,settings});void refresh().catch(e=>notify(e.message,'error'));}}/>}
    {currentView==='userProfile'&&<UserProfile user={user} staffPayments={[]} invoices={pos.invoices} onShowToast={notify} onUpdateCurrentUser={x=>setUser({...user,...x})}/>}
    {selected&&<ProductDetailsModal product={selected} onClose={()=>setSelected(null)} user={user}/>}
  </Layout>;
}
