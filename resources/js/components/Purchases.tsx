
import React, { useState, useMemo, useRef } from 'react';
import {
  Search, Truck, Plus, Trash2, Save, Hash, Calendar, X, Eye, User,
  UserPlus, PackagePlus, Tag, Check, ArrowRight, FileText, ShoppingBag,
  Minus, Calculator, Package, Landmark, Banknote, CreditCard, History, Info, ArrowLeft, Barcode as BarcodeIcon
} from 'lucide-react';
import { Product, PurchaseRecord, PurchaseItem, Supplier, User as UserType, SupplierPayment } from '../types';
import {money} from '../format';
import Amount from './Amount';

const copyToClipboard = (text: string, onShowToast?: any) => {
  navigator.clipboard.writeText(text);
  onShowToast?.(`تم نسخ الكود: ${text}`, "success");
};

interface PurchasesProps {
  products: Product[];
  suppliers: Supplier[];
  purchases: PurchaseRecord[];
  payments?: SupplierPayment[];
  onAddSupplier: (name: string, phone?: string, tax?: string) => Promise<any>;
  onAddPurchase: (record: PurchaseRecord, key:string) => Promise<void>;
  onAddProduct: (n: string, d: string, w: number, r: number, s: number) => Promise<any>;
  onAddSupplierPayment: (sId:string,amt:number,pId:string,notes:string,key:string)=>Promise<void>;
  canManageSuppliers:boolean;
  canPay:boolean;
  onEditSupplier:(id:string,name:string,phone:string,tax:string)=>Promise<void>;
  onArchiveSupplier:(id:string,reason:string)=>Promise<void>;
  onPurchaseReturn?:(purchase:PurchaseRecord)=>void;
  onShowToast: (m: string, t: 'success' | 'error') => void;
  user: UserType;
}

const Purchases: React.FC<PurchasesProps> = ({
  products, suppliers, purchases, payments = [],
  onAddSupplier, onAddPurchase, onAddProduct, onAddSupplierPayment, onShowToast, user,canManageSuppliers,canPay,onEditSupplier,onArchiveSupplier,onPurchaseReturn
}) => {
  const [activeView, setActiveView] = useState<'purchases' | 'suppliers'>('purchases');
  const [viewingSupplierId, setViewingSupplierId] = useState<string | null>(null);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isSupOpen, setIsSupOpen] = useState(false);
  const [isPayOpen, setIsPayOpen] = useState(false);
  const [isNewProdOpen, setIsNewProdOpen] = useState(false);

  // Supplier Form
  const [supName, setSupName] = useState('');
  const [supPhone, setSupPhone] = useState('');
  const [supTax, setSupTax] = useState('');

  // New Product Form (Quick Add)
  const [newProd, setNewProd] = useState({ name: '', wholesale: 0, retail: 0, desc: '' });

  // Payment Form
  const [payAmount, setPayAmount] = useState(0);
  const [payNotes, setPayNotes] = useState('');
  const [payPurchase,setPayPurchase]=useState('');
  const [editingSupplier,setEditingSupplier]=useState<string|null>(null);
  const [saving,setSaving]=useState(false);
  const pending=useRef<{signature:string;key:string}|null>(null);
  const requestKey=(operation:string,payload:unknown)=>{const signature=JSON.stringify([operation,payload]);if(pending.current?.signature!==signature)pending.current={signature,key:crypto.randomUUID()};return pending.current.key;};

  // Purchase Form
  const [supplierInvoiceNumber, setSupplierInvoiceNumber] = useState('');
  const [purchaseNotes, setPurchaseNotes] = useState('');
  const [paymentStatus, setPaymentStatus] = useState<'cash' | 'credit'>(canPay?'cash':'credit');
  const [paidAmountInPurchase, setPaidAmountInPurchase] = useState(0);

  const [cart, setCart] = useState<PurchaseItem[]>([]);
  const [selectedSupId, setSelectedSupId] = useState('');
  const [supSearch, setSupSearch] = useState('');
  const [showSupDrop, setShowSupDrop] = useState(false);
  const [prodSearch, setProdSearch] = useState('');

  const filteredProducts = useMemo(() => {
    if (!prodSearch.trim()) return [];
    return products.filter(p => !p.isDeleted && (p.name.toLowerCase().includes(prodSearch.toLowerCase()) || p.code.includes(prodSearch))).slice(0, 5);
  }, [products, prodSearch]);

  const addToCart = (product: Product) => {
    const existing = cart.find(item => item.productId === product.id);
    if (existing) {
      setCart(cart.map(item => item.productId === product.id ? { ...item, quantity: item.quantity + 1, subtotal: (item.quantity + 1) * item.costPrice } : item));
    } else {
      setCart([...cart, { productId: product.id, name: product.name, quantity: 1, costPrice: product.wholesalePrice, retailPrice: product.retailPrice, subtotal: product.wholesalePrice }]);
    }
    setProdSearch('');
  };

  const handleQuickAddProduct = async () => {
    if (!newProd.name.trim() || !newProd.wholesale || !newProd.retail) {
      return onShowToast("بيانات الصنف غير مكتملة", "error");
    }
    try {
      const added = await onAddProduct(newProd.name, newProd.desc, newProd.wholesale, newProd.retail, 0);
      const mappedProduct: Product = {
        id: added.id,
        code: added.code,
        name: added.name,
        description: added.description,
        wholesalePrice: newProd.wholesale,
        retailPrice: Number(added.retail_price),
        stock: Number(added.stock),
        lowStockThreshold: 3
      };
      addToCart(mappedProduct);
      setIsNewProdOpen(false);
      setNewProd({ name: '', wholesale: 0, retail: 0, desc: '' });
      onShowToast("تم إنشاء الصنف وإضافته للسند", "success");
    } catch (e) {
      onShowToast("فشل إنشاء الصنف", "error");
    }
  };

  const totalAmount = cart.reduce((acc, i) => acc + i.subtotal, 0);

  const handleSavePurchase = async () => {
    if (saving) return;
    if (!selectedSupId) return onShowToast('يرجى اختيار المورد أولاً', 'error');
    if (!cart.length) return onShowToast('السلة فارغة', 'error');
    const paid=canPay?(paymentStatus==='cash'?totalAmount:paidAmountInPurchase):0;
    if (paid<0 || paid>totalAmount) return onShowToast('الدفعة لا تتجاوز قيمة الفاتورة.','error');
    const record:PurchaseRecord={id:'',supplierId:selectedSupId,supplierName:suppliers.find(s=>s.id===selectedSupId)?.name??'',
      items:cart,totalAmount,paidAmount:paid,remainingAmount:totalAmount-paid,paymentStatus,timestamp:0,date:'',time:'',createdBy:user.id,
      supplierInvoiceNumber:supplierInvoiceNumber.trim()||undefined,notes:purchaseNotes.trim()||undefined};
    setSaving(true);
    try {
      await onAddPurchase(record,requestKey('purchase',record));pending.current=null;
      onShowToast('تم تسجيل التوريد وتحديث رصيد الفرع.','success');setIsAddOpen(false);setCart([]);setSelectedSupId('');setSupSearch('');
      setSupplierInvoiceNumber('');setPurchaseNotes('');setPaidAmountInPurchase(0);setPaymentStatus(canPay?'cash':'credit');
    }catch(err){onShowToast(err instanceof Error?err.message:'تعذر حفظ التوريد.','error');}
    finally{setSaving(false);}
  };
  const handlePaymentSubmit = async () => {
    if(saving || !viewingSupplierId || !payPurchase || payAmount<=0) return;
    setSaving(true);
    try{
      await onAddSupplierPayment(viewingSupplierId,payAmount,payPurchase,payNotes,requestKey('payment',[viewingSupplierId,payAmount,payPurchase,payNotes]));
      pending.current=null; onShowToast('تم تسجيل الدفعة وتحديث رصيد المورد.','success');setIsPayOpen(false);setPayPurchase('');setPayAmount(0);setPayNotes('');
    } catch(err){onShowToast(err instanceof Error?err.message:'تعذر تسجيل الدفعة.','error');}
    finally{setSaving(false);}
  };
  const saveSupplier=async()=>{
    if(saving||!supName.trim())return;
    setSaving(true);
    try{
      if(editingSupplier)await onEditSupplier(editingSupplier,supName.trim(),supPhone.trim(),supTax.trim());
      else {
        const created=await onAddSupplier(supName.trim(),supPhone.trim()||undefined,supTax.trim()||undefined);
        const newId=created?.supplier?.id ?? created?.id;
        if(newId) setSelectedSupId(newId);
      }
      setIsSupOpen(false);setEditingSupplier(null);setSupName('');setSupPhone('');setSupTax('');onShowToast('تم حفظ المورد.','success');
    }catch(err){onShowToast(err instanceof Error?err.message:'لم يتم حفظ المورد.','error');}
    finally{setSaving(false);}
  };
  const currentSupplier = useMemo(() => suppliers.find(s => s.id === viewingSupplierId), [suppliers, viewingSupplierId]);
  const supplierPurchases = useMemo(() => purchases.filter(p => p.supplierId === viewingSupplierId && !p.isDeleted), [purchases, viewingSupplierId]);
  const supplierPaymentsHistory = useMemo(() => payments.filter(p => p.supplierId === viewingSupplierId), [payments, viewingSupplierId]);

  return (
    <div className="space-y-8 animate-in font-['Cairo'] pb-12 select-text" dir="rtl">
      {!viewingSupplierId && (
        <div className="flex flex-col lg:flex-row justify-between items-center gap-6 bg-white p-6 rounded-[2.5rem] border border-slate-200 shadow-sm">
          <div className="flex bg-slate-100 p-1.5 rounded-2xl w-full lg:w-auto">
            <button onClick={() => setActiveView('purchases')} className={`flex-1 min-w-[120px] py-3 px-6 rounded-xl text-[10px] font-black transition-all ${activeView === 'purchases' ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-500'}`}>سجل التوريد</button>
            <button onClick={() => setActiveView('suppliers')} className={`flex-1 min-w-[120px] py-3 px-6 rounded-xl text-[10px] font-black transition-all ${activeView === 'suppliers' ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-500'}`}>الموردين</button>
          </div>
          <div className="flex gap-3">
            {canManageSuppliers&&<button onClick={() => {setEditingSupplier(null);setSupName('');setSupPhone('');setSupTax('');setIsSupOpen(true);}} className="px-6 py-3 bg-slate-800 text-white font-black rounded-xl text-[10px] flex items-center gap-2 cursor-pointer"><UserPlus size={16}/> مورد جديد</button>}
            <button onClick={() => setIsAddOpen(true)} className="px-8 py-3 bg-indigo-600 text-white font-black rounded-xl text-[10px] flex items-center gap-2 shadow-lg cursor-pointer"><Truck size={16}/> توريد بضاعة</button>
          </div>
        </div>
      )}

      {viewingSupplierId ? (
        <div className="space-y-8 animate-in">
           <button onClick={() => setViewingSupplierId(null)} className="flex items-center gap-2 text-indigo-600 font-black text-xs hover:gap-3 transition-all">
              <ArrowRight size={18}/> العودة لقائمة الموردين
           </button>

           <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="bg-white p-8 rounded-[3rem] border border-slate-100 shadow-sm text-center">
                 <p className="text-[10px] font-black text-slate-400 uppercase mb-2">إجمالي المسحوبات</p>
                 <h3 className="text-2xl font-black text-slate-800">{currentSupplier?.totalSupplied.toLocaleString()} <span className="text-xs">ج.م</span></h3>
              </div>
              <div className="bg-white p-8 rounded-[3rem] border border-slate-100 shadow-sm text-center">
                 <p className="text-[10px] font-black text-slate-400 uppercase mb-2">إجمالي المسدد</p>
                 <h3 className="text-2xl font-black text-emerald-600">{currentSupplier?.totalPaid.toLocaleString()} <span className="text-xs">ج.م</span></h3>
              </div>
              <div className="bg-rose-900 p-8 rounded-[3rem] shadow-xl text-center text-white relative overflow-hidden">
                 <Landmark size={120} className="absolute -bottom-10 -left-10 opacity-10 rotate-12" />
                 <p className="text-[10px] font-black text-rose-200 uppercase mb-2">المديونية الحالية</p>
                 <h3 className="text-3xl font-black">{currentSupplier?.totalDebt.toLocaleString()} <span className="text-xs">ج.م</span></h3>
                 {!!currentSupplier?.creditBalance&&<p className="text-[10px] font-black text-emerald-200 mt-2">رصيد دائن: {currentSupplier.creditBalance.toLocaleString()} ج.م</p>}
              </div>
           </div>

           <div className="flex justify-between items-center px-4">
              <div>
                 <h3 className="text-xl font-black text-slate-800">{currentSupplier?.name}</h3>
                 <p className="text-[10px] text-slate-400 font-bold uppercase mt-1">كشف حساب تفصيلي للفواتير والمدفوعات</p>
              </div>
              <div className="flex gap-2 flex-wrap">{canManageSuppliers&&currentSupplier&&<><button onClick={()=>{setEditingSupplier(currentSupplier.id);setSupName(currentSupplier.name);setSupPhone(currentSupplier.phone??'');setSupTax(currentSupplier.taxNumber??'');setIsSupOpen(true);}} className="rounded-xl border px-4">تعديل المورد</button><button className="rounded-xl border px-4 text-rose-700" onClick={async()=>{const reason=window.prompt('سبب أرشفة المورد');if(!reason?.trim())return;try{await onArchiveSupplier(currentSupplier.id,reason.trim());setViewingSupplierId(null);onShowToast('تمت أرشفة المورد.','success');}catch(err){onShowToast(err instanceof Error?err.message:'تعذرت الأرشفة.','error');}}}>أرشفة المورد</button></>}{canPay&&<button onClick={() => setIsPayOpen(true)} className="px-8 py-3 bg-indigo-600 text-white font-black rounded-xl text-xs flex items-center gap-2 shadow-lg cursor-pointer">
                 <Banknote size={16}/> تسجيل سداد مالي
              </button>}</div>
           </div>

           <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              <div className="bg-white rounded-[2.5rem] border border-slate-100 shadow-sm overflow-hidden flex flex-col h-[500px]">
                 <div className="p-6 border-b bg-slate-50/50 flex items-center gap-3">
                    <History size={18} className="text-indigo-600"/>
                    <h4 className="font-black text-sm">سجل فواتير التوريد</h4>
                 </div>
                 <div className="flex-1 overflow-y-auto p-4 space-y-3">
                    {supplierPurchases.map(p => (
                       <div key={p.id} className="p-4 bg-slate-50 rounded-2xl border border-transparent hover:border-indigo-100 transition-all">
                          <div className="flex justify-between items-start mb-2">
                             <div>
                                <p className="text-[11px] font-black text-indigo-600">#{p.docNo ?? '—'}</p>
                                <p className="text-[9px] text-slate-400 font-bold uppercase">{p.date} | {p.time}</p>
                             </div>
                             <span className={`px-3 py-1 rounded-lg text-[9px] font-black whitespace-nowrap ${p.paymentStatus === 'cash' || p.paymentStatus === 'settled' ? 'bg-emerald-50 text-emerald-600' : p.paymentStatus === 'partial' ? 'bg-amber-50 text-amber-600' : 'bg-rose-50 text-rose-600'}`}>
                                {p.paymentStatus === 'cash' ? 'نقدي' : p.paymentStatus === 'partial' ? 'سداد جزئي' : p.paymentStatus === 'settled' ? 'مُسدد' : 'آجل'}
                             </span>
                          </div>
                          <div className="flex justify-between items-end pt-2 border-t border-slate-200/50 mt-2">
                             <p className="text-xs font-black text-slate-700">{p.totalAmount.toLocaleString()} ج.م</p>
                             {onPurchaseReturn&&<button title="تسجيل مرتجع توريد لهذا السند" aria-label="مرتجع توريد" className="rounded-lg border px-2 py-1" onClick={()=>onPurchaseReturn(p)}>مرتجع توريد</button>}
                             {p.notes && <p className="text-[9px] text-slate-400 truncate max-w-[150px]">"{p.notes}"</p>}
                          </div>
                       </div>
                    ))}
                    {supplierPurchases.length === 0 && <p className="text-center py-20 text-[10px] font-bold text-slate-300 italic">لا توجد فواتير توريد مسجلة</p>}
                 </div>
              </div>

              <div className="bg-white rounded-[2.5rem] border border-slate-100 shadow-sm overflow-hidden flex flex-col h-[500px]">
                 <div className="p-6 border-b bg-slate-50/50 flex items-center gap-3">
                    <CreditCard size={18} className="text-emerald-600"/>
                    <h4 className="font-black text-sm">سجل المدفوعات المسددة</h4>
                 </div>
                 <div className="flex-1 overflow-y-auto p-4 space-y-3">
                    {supplierPaymentsHistory.map(py => (
                       <div key={py.id} className="p-4 bg-emerald-50/30 rounded-2xl border border-transparent hover:border-emerald-100 transition-all flex items-center justify-between">
                          <div className="flex items-center gap-4">
                             <div className="w-10 h-10 bg-white rounded-xl shadow-sm flex items-center justify-center text-emerald-600">
                                <Banknote size={18}/>
                             </div>
                             <div>
                                <p className="text-xs font-black text-slate-800">{money(py.amount)}</p>
                                <p className="text-[9px] text-slate-400 font-bold uppercase">{py.date} | {py.time}</p>
                             </div>
                          </div>
                          {py.notes && <p className="text-[9px] text-slate-400 max-w-[120px] truncate">"{py.notes}"</p>}
                       </div>
                    ))}
                    {supplierPaymentsHistory.length === 0 && <p className="text-center py-20 text-[10px] font-bold text-slate-300 italic">لا توجد دفعات مسددة مسجلة</p>}
                 </div>
              </div>
           </div>
        </div>
      ) : activeView === 'purchases' ? (
        <div className="bg-white rounded-[2.5rem] border border-slate-100 shadow-sm overflow-hidden min-h-[400px]">
           <div className="p-6 border-b bg-slate-50/50 flex items-center gap-3"><Truck size={20} className="text-indigo-600"/><h3 className="font-black text-sm">سجل عمليات التوريد</h3></div>
           <div className="md:hidden space-y-3">
           {purchases.filter(p=>!p.isDeleted).map(p => (
             <div key={p.id} className="bg-white rounded-2xl border border-slate-100 p-4 space-y-2">
               <div className="flex justify-between items-center">
                 <span className="font-black text-indigo-600">#{p.docNo ?? '—'}</span>
                 <span className={`px-2 py-0.5 rounded text-[10px] font-black ${p.paymentStatus === 'cash' || p.paymentStatus === 'settled' ? 'bg-emerald-50 text-emerald-600' : p.paymentStatus === 'partial' ? 'bg-amber-50 text-amber-600' : 'bg-rose-50 text-rose-600'}`}>{p.paymentStatus === 'cash' ? 'نقدي' : p.paymentStatus === 'partial' ? 'سداد جزئي' : p.paymentStatus === 'settled' ? 'مُسدد' : 'آجل'}</span>
               </div>
               <p className="font-black text-sm">{p.supplierName}</p>
               <div className="flex justify-between text-xs text-slate-500"><span>{p.date}</span><span className="font-black text-slate-800"><Amount value={p.totalAmount}/></span></div>
             </div>
           ))}
           {!purchases.filter(p=>!p.isDeleted).length && <p className="text-center text-slate-400 py-10 text-sm">لا توجد سندات توريد</p>}
         </div>
         <div className="hidden md:block overflow-x-auto"><table className="w-full text-right text-[11px]">
                <thead className="bg-slate-50 text-slate-500 font-black uppercase text-[8px] border-b"><tr><th className="px-8 py-5">رقم السند</th><th className="px-8 py-5">المورد</th><th className="px-8 py-5 text-center">الإجمالي</th><th className="px-8 py-5 text-center">الحالة</th><th className="px-8 py-5 text-center">التاريخ</th></tr></thead>
                <tbody className="divide-y divide-slate-50 font-bold">{purchases.filter(p=>!p.isDeleted).map(p => (
                    <tr key={p.id} className="hover:bg-slate-50/50 transition-all">
                      <td className="px-8 py-4">
                        <button title="فتح المورد وسنداته ومرتجعات التوريد" aria-label={`فتح المورد لسند ${p.docNo ?? ''}`} onClick={() => setViewingSupplierId(p.supplierId)} className="text-indigo-600 font-black underline decoration-dotted underline-offset-4">#{p.docNo ?? '—'}</button>
                      </td>
                      <td className="px-8 py-4">{p.supplierName}</td>
                      <td className="px-8 py-4 text-center font-black">{p.totalAmount.toLocaleString()} ج.م</td>
                      <td className="px-8 py-4 text-center">
                         <span className={`px-2 py-0.5 rounded text-[8px] font-black whitespace-nowrap ${p.paymentStatus === 'cash' || p.paymentStatus === 'settled' ? 'bg-emerald-50 text-emerald-600' : p.paymentStatus === 'partial' ? 'bg-amber-50 text-amber-600' : 'bg-rose-50 text-rose-600'}`}>
                            {p.paymentStatus === 'cash' ? 'نقدي' : p.paymentStatus === 'partial' ? 'سداد جزئي' : p.paymentStatus === 'settled' ? 'مُسدد' : 'آجل'}
                         </span>
                      </td>
                      <td className="px-8 py-4 text-center text-slate-400">{p.date}</td>
                    </tr>
                  ))}</tbody></table></div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
          {suppliers.map(s => (
            <div key={s.id} onClick={() => setViewingSupplierId(s.id)} className="bg-white p-6 rounded-[2.5rem] border border-slate-100 shadow-sm flex flex-col items-center text-center cursor-pointer hover:border-indigo-300 hover:-translate-y-1 transition-all group">
               <div className="w-16 h-16 bg-indigo-50 text-indigo-600 rounded-3xl flex items-center justify-center font-black text-xl mb-4 group-hover:bg-indigo-600 group-hover:text-white transition-all">{s.name[0]}</div>
               <h4 className="font-black text-slate-800 text-sm">{s.name}</h4>
               <p className="text-[10px] text-slate-400 font-bold mb-1">{s.phone || 'بدون هاتف'}</p>
               {s.taxNumber && <p className="text-[8px] font-black text-indigo-400 mb-2 uppercase">ضريبي: {s.taxNumber}</p>}
               <div className="w-full bg-slate-50 p-4 rounded-2xl mt-2">
                  <p className="text-[8px] font-black text-slate-400 mb-1 uppercase">المديونية الحالية</p>
                  <p className={`text-sm font-black ${s.totalDebt > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>{s.totalDebt.toLocaleString()} ج.م</p>
               </div>
            </div>
          ))}
          {suppliers.length === 0 && <div className="col-span-full py-32 text-center opacity-30 italic font-black">لا يوجد موردين مسجلين</div>}
        </div>
      )}

      {isAddOpen && (
        <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-md z-[1100] flex items-center justify-center p-4">
          <div className="bg-white rounded-[2rem] w-full max-w-4xl max-h-[90vh] shadow-2xl overflow-hidden flex flex-col border border-indigo-100 animate-in">
             <div className="px-6 py-4 bg-slate-900 text-white flex justify-between items-center shrink-0">
                <h3 className="font-black text-sm flex items-center gap-3"><Truck size={18}/> تسجيل سند توريد</h3>
                <button onClick={() => setIsAddOpen(false)} className="p-1 hover:bg-white/10 rounded-lg transition-all"><X size={20}/></button>
             </div>

             <div className="flex-1 overflow-y-auto p-5 space-y-6 bg-slate-50/50">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                   <div className="relative">
                      <label className="text-[9px] font-black text-slate-400 uppercase mb-1 block">المورد</label>
                      <div className="relative">
                        <input type="text" placeholder="ابحث أو أضف مورد..." className="w-full pr-10 pl-3 py-2.5 bg-white border border-slate-200 rounded-xl outline-none font-bold text-xs" value={supSearch} onChange={e => {setSupSearch(e.target.value); setShowSupDrop(true);}} />
                        <User size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-300"/>
                        {showSupDrop && (
                          <div className="absolute top-full left-0 right-0 mt-1 bg-white rounded-xl shadow-xl border border-slate-100 z-[100] overflow-hidden max-h-40 overflow-y-auto">
                             {suppliers.filter(s => s.name.toLowerCase().includes(supSearch.toLowerCase())).slice(0, 3).map(s => (
                               <button key={s.id} onClick={() => {setSelectedSupId(s.id); setSupSearch(s.name); setShowSupDrop(false);}} className="w-full p-2.5 text-right hover:bg-indigo-50 text-[10px] font-black border-b">{s.name}</button>
                             ))}
                             {canManageSuppliers && supSearch && !suppliers.some(s=>s.name === supSearch) && (<button onClick={() => { setIsSupOpen(true); setSupName(supSearch); setShowSupDrop(false); }} className="w-full p-2.5 text-indigo-600 font-black text-[10px] hover:bg-indigo-50 flex items-center justify-center gap-2"><UserPlus size={12}/> إضافة كمورد جديد</button>)}
                          </div>
                        )}
                      </div>
                   </div>

                   <div className="space-y-1">
                      <label className="text-[9px] font-black text-slate-400 uppercase mb-1 block">رقم الفاتورة المورد</label>
                      <div className="relative">
                        <input type="text" className="w-full pr-10 pl-3 py-2.5 bg-white border border-slate-200 rounded-xl outline-none font-bold text-xs" placeholder="اختياري..." value={supplierInvoiceNumber} onChange={e => setSupplierInvoiceNumber(e.target.value)} />
                        <FileText size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-300"/>
                      </div>
                   </div>

                   <div className="space-y-1">
                      <label className="text-[9px] font-black text-slate-400 uppercase mb-1 block">طريقة الدفع</label>
                      <div className="flex bg-white p-1 rounded-xl border border-slate-200 gap-1 h-[42px]">
                         <button onClick={() => setPaymentStatus('cash')} className={`flex-1 text-[9px] font-black rounded-lg transition-all ${paymentStatus === 'cash' ? 'bg-indigo-600 text-white' : 'text-slate-400'}`}>نقدي</button>
                         <button onClick={() => setPaymentStatus('credit')} className={`flex-1 text-[9px] font-black rounded-lg transition-all ${paymentStatus === 'credit' ? 'bg-rose-600 text-white' : 'text-slate-400'}`}>آجل</button>
                      </div>
                   </div>
                </div>

                <div className="relative">
                  <div className="relative flex gap-2">
                    <div className="relative flex-1">
                      <input type="text" placeholder="ابحث عن منتج لإضافته للسند..." className="w-full pr-11 pl-4 py-3 bg-white border-2 border-indigo-100 rounded-2xl outline-none font-bold text-xs shadow-sm focus:border-indigo-400 transition-all" value={prodSearch} onChange={e => setProdSearch(e.target.value)} />
                      <Search className="absolute right-4 top-1/2 -translate-y-1/2 text-indigo-400" size={18}/>
                    </div>
                    <button onClick={() => setIsNewProdOpen(true)} className="px-5 py-3 bg-emerald-600 text-white font-black rounded-2xl text-[10px] flex items-center gap-2 shadow-lg"><PackagePlus size={16}/> صنف جديد</button>
                  </div>
                  {filteredProducts.length > 0 && (
                    <div className="absolute top-full left-0 right-0 mt-1 bg-white rounded-xl shadow-2xl border border-slate-100 z-[110] overflow-hidden">
                       {filteredProducts.map(p => (
                         <button key={p.id} onClick={() => addToCart(p)} className="w-full p-3 text-right hover:bg-indigo-50 border-b flex justify-between items-center group">
                            <div>
                               <p className="text-[11px] font-black text-slate-700">{p.name}</p>
                               <p className="text-[8px] text-slate-400 font-bold uppercase">رصيد الحالي: {p.stock}</p>
                            </div>
                            <span className="text-[10px] font-black text-indigo-600 bg-indigo-50 px-2 py-1 rounded-lg group-hover:bg-indigo-600 group-hover:text-white transition-all">إضافة للسند</span>
                         </button>
                       ))}
                    </div>
                  )}
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
                   <div className="max-h-[300px] overflow-y-auto">
                    <table className="w-full text-right text-xs">
                        <thead className="bg-slate-50 text-slate-400 font-black uppercase text-[8px] sticky top-0 z-10 border-b">
                           <tr>
                             <th className="px-4 py-3">الصنف</th>
                             <th className="px-4 py-3 text-center">بيانات التوريد (الكمية والأسعار)</th>
                             <th className="px-4 py-3 text-left">الإجمالي</th>
                             <th className="px-4 py-3"></th>
                           </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-50">
                           {cart.map(item => (
                              <tr key={item.productId} className="hover:bg-slate-50/50">
                                 <td className="px-4 py-3 font-black text-slate-800">{item.name}</td>
                                 <td className="px-4 py-3">
                                    <div className="flex items-center justify-center gap-3 bg-slate-50 p-2 rounded-xl border border-slate-100">
                                       <div className="flex flex-col items-center gap-1">
                                          <label className="text-[7px] font-black text-slate-400 uppercase">الكمية</label>
                                          <div className="flex items-center gap-1 bg-white rounded-lg border p-1">
                                             <button onClick={() => setCart(cart.map(it => it.productId === item.productId ? {...it, quantity: Math.max(1, it.quantity - 1), subtotal: (it.quantity - 1) * it.costPrice} : it))} className="p-0.5 bg-slate-100 rounded text-slate-400"><Minus size={10}/></button>
                                             <input type="number" value={item.quantity} onChange={e => {
                                                const qty = Number(e.target.value);
                                                setCart(cart.map(it => it.productId === item.productId ? {...it, quantity: qty, subtotal: qty * item.costPrice} : it));
                                             }} className="w-10 text-center py-0.5 bg-transparent border-none font-black text-[10px] outline-none"/>
                                             <button onClick={() => setCart(cart.map(it => it.productId === item.productId ? {...it, quantity: it.quantity + 1, subtotal: (it.quantity + 1) * it.costPrice} : it))} className="p-0.5 bg-indigo-50 rounded text-indigo-600"><Plus size={10}/></button>
                                          </div>
                                       </div>
                                       <div className="flex flex-col items-center gap-1">
                                          <label className="text-[7px] font-black text-slate-400 uppercase">تكلفة الوحدة</label>
                                          <input type="number" value={item.costPrice} onChange={e => {
                                             const cost = Number(e.target.value);
                                             setCart(cart.map(it => it.productId === item.productId ? {...it, costPrice: cost, subtotal: cost * it.quantity} : it));
                                          }} className="w-16 text-center py-1.5 bg-white border rounded-lg font-black text-[10px] outline-none"/>
                                       </div>
                                       <div className="flex flex-col items-center gap-1">
                                          <label className="text-[7px] font-black text-slate-400 uppercase">سعر البيع</label>
                                          <input type="number" value={item.retailPrice} onChange={e => {
                                             const retail = Number(e.target.value);
                                             setCart(cart.map(it => it.productId === item.productId ? {...it, retailPrice: retail} : it));
                                          }} className="w-16 text-center py-1.5 bg-white border border-emerald-100 rounded-lg font-black text-[10px] text-emerald-600 outline-none"/>
                                       </div>
                                    </div>
                                 </td>
                                 <td className="px-4 py-3 text-left font-black text-slate-900">{item.subtotal.toLocaleString()}</td>
                                 <td className="px-4 py-3 text-left"><button onClick={() => setCart(cart.filter(i => i.productId !== item.productId))} className="text-slate-300 hover:text-rose-500 transition-colors"><Trash2 size={14}/></button></td>
                              </tr>
                           ))}
                           {cart.length === 0 && (
                             <tr><td colSpan={4} className="py-12 text-center opacity-30 font-bold italic text-[10px]">لم يتم إضافة أصناف بعد</td></tr>
                           )}
                        </tbody>
                    </table>
                   </div>
                </div>

                {paymentStatus === 'credit' && (
                  <div className="bg-rose-50 px-4 py-3 rounded-xl border border-rose-100 flex items-center justify-between">
                     <label className="text-[9px] font-black text-rose-600 uppercase">المبلغ المدفوع تحت الحساب:</label>
                     <input type="number" className="w-32 px-3 py-1.5 bg-white border border-rose-200 rounded-lg outline-none font-black text-xs text-center" value={paidAmountInPurchase || ''} onChange={e => setPaidAmountInPurchase(Number(e.target.value))} placeholder="0.00" />
                  </div>
                )}

                <div className="space-y-1">
                  <label className="text-[9px] font-black text-slate-400 uppercase block mr-1">ملاحظات إضافية</label>
                  <input type="text" className="w-full px-4 py-2 bg-white border border-slate-200 rounded-xl outline-none font-bold text-[10px]" placeholder="أي تفاصيل تخص السند..." value={purchaseNotes} onChange={e => setPurchaseNotes(e.target.value)} />
                </div>
             </div>

             <div className="px-6 py-5 bg-white border-t flex flex-col md:flex-row justify-between items-center gap-4 shrink-0">
                <div className="flex gap-8">
                   <div className="text-center md:text-right">
                      <p className="text-[8px] font-black text-slate-400 uppercase mb-0.5">إجمالي القيمة</p>
                      <h4 className="text-xl font-black text-slate-900">{totalAmount.toLocaleString()} <span className="text-[10px]">ج.م</span></h4>
                   </div>
                   <div className="text-center md:text-right">
                      <p className="text-[8px] font-black text-slate-400 uppercase mb-0.5">عدد الأصناف</p>
                      <h4 className="text-xl font-black text-slate-900">{cart.length} <span className="text-[10px]">صنف</span></h4>
                   </div>
                </div>
                <button onClick={handleSavePurchase} title={!selectedSupId?'اختر المورد أولاً':cart.length===0?'أضف صنفاً للسلة':''} disabled={saving || cart.length === 0 || !selectedSupId} className="w-full md:w-auto px-10 py-3.5 bg-indigo-600 text-white font-black rounded-xl shadow-lg flex items-center justify-center gap-3 hover:bg-indigo-700 transition-all disabled:opacity-50 active:scale-95">
                  <Save size={18}/> اعتماد السند
                </button>
             </div>
          </div>
        </div>
      )}

      {isNewProdOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-[2000] flex items-center justify-center p-4">
          <div className="bg-white rounded-[2.5rem] w-full max-w-md shadow-2xl overflow-hidden animate-in">
            <div className="p-6 bg-emerald-600 text-white flex justify-between items-center shrink-0">
              <h3 className="font-black text-sm flex items-center gap-2"><PackagePlus size={20}/> تعريف صنف جديد للسند</h3>
              <button onClick={() => setIsNewProdOpen(false)}><X/></button>
            </div>
            <div className="p-8 space-y-4">
               <div className="space-y-1.5"><label className="text-[10px] font-black text-slate-400">اسم الصنف</label><input type="text" className="w-full px-5 py-3 bg-slate-50 border rounded-xl outline-none font-bold text-xs" value={newProd.name} onChange={e=>setNewProd({...newProd, name: e.target.value})}/></div>
               <div className="grid grid-cols-2 gap-4">
                 <div className="space-y-1.5"><label className="text-[10px] font-black text-slate-400">تكلفة الجملة</label><input type="number" className="w-full px-5 py-3 bg-slate-50 border rounded-xl outline-none font-bold text-xs" value={newProd.wholesale || ''} onChange={e=>setNewProd({...newProd, wholesale: Number(e.target.value)})}/></div>
                 <div className="space-y-1.5"><label className="text-[10px] font-black text-slate-400">سعر القطاعي</label><input type="number" className="w-full px-5 py-3 bg-slate-50 border rounded-xl outline-none font-bold text-xs" value={newProd.retail || ''} onChange={e=>setNewProd({...newProd, retail: Number(e.target.value)})}/></div>
               </div>
               <div className="space-y-1.5"><label className="text-[10px] font-black text-slate-400">الوصف (اختياري)</label><textarea className="w-full px-5 py-3 bg-slate-50 border rounded-xl outline-none font-bold text-xs h-20" value={newProd.desc} onChange={e=>setNewProd({...newProd, desc: e.target.value})}/></div>
            </div>
            <div className="p-6 bg-slate-50 border-t flex gap-4">
               <button onClick={() => setIsNewProdOpen(false)} className="flex-1 py-4 bg-white text-slate-500 font-black rounded-xl text-xs">إلغاء</button>
               <button onClick={handleQuickAddProduct} className="flex-[2] py-4 bg-emerald-600 text-white font-black rounded-xl shadow-lg text-xs">إنشاء وإضافة للسند</button>
            </div>
          </div>
        </div>
      )}

      {isPayOpen && viewingSupplierId && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-[2000] flex items-center justify-center p-4">
           <div className="bg-white rounded-[2.5rem] w-full max-w-sm shadow-2xl overflow-hidden animate-in">
              <div className="p-6 bg-slate-900 text-white flex justify-between items-center">
                 <h3 className="font-black text-sm flex items-center gap-2"><Banknote size={18}/> سداد مديونية مورد</h3>
                 <button onClick={() => setIsPayOpen(false)}><X/></button>
              </div>
              <div className="p-8 space-y-4">
                 <label className="space-y-1.5 block">فاتورة التوريد<select className="w-full rounded-xl border p-2" aria-label="فاتورة السداد" value={payPurchase} onChange={e=>setPayPurchase(e.target.value)}><option value="">اختار فاتورة</option>{supplierPurchases.filter(p=>p.remainingAmount>0).map(p=><option key={p.id} value={p.id}>توريد #{p.docNo ?? '—'} · متبقي {p.remainingAmount} ج.م</option>)}</select></label>
                 <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-slate-400 uppercase">المبلغ المسدد</label>
                    <input type="number" autoFocus className="w-full px-5 py-3 bg-slate-50 border border-slate-200 rounded-xl outline-none font-black text-sm" value={payAmount || ''} onChange={e => setPayAmount(Number(e.target.value))} />
                 </div>
                 <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-slate-400 uppercase">ملاحظات السداد</label>
                    <textarea className="w-full px-5 py-3 bg-slate-50 border border-slate-200 rounded-xl outline-none font-bold text-xs h-24" placeholder="رقم التحويل أو الوصل..." value={payNotes} onChange={e => setPayNotes(e.target.value)} />
                 </div>
              </div>
              <div className="p-6 bg-slate-50 border-t flex gap-4">
                 <button onClick={() => setIsPayOpen(false)} className="flex-1 py-4 bg-white text-slate-500 font-black rounded-xl text-xs">إلغاء</button>
                 <button title={!payPurchase?'اختر فاتورة توريد أولاً':''} disabled={saving||!payPurchase} onClick={handlePaymentSubmit} className="flex-[1.5] py-4 bg-indigo-600 text-white font-black rounded-xl text-xs">تأكيد الدفع</button>
              </div>
           </div>
        </div>
      )}

      {isSupOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-[1300] flex items-center justify-center p-4">
          <div className="bg-white rounded-[2.5rem] w-full max-w-sm shadow-2xl overflow-hidden border border-slate-100">
            <div className="p-6 bg-slate-800 text-white flex justify-between items-center shrink-0"><h3 className="font-black text-sm flex items-center gap-2"><UserPlus size={20}/> {editingSupplier?'تعديل المورد':'تسجيل مورد جديد'}</h3><button onClick={() => setIsSupOpen(false)} className="p-2 hover:bg-white/10 rounded-xl"><X size={24}/></button></div>
            <div className="p-8 space-y-4">
               <div className="space-y-1.5"><label className="text-[10px] font-black text-slate-400 uppercase mr-1">اسم المورد / الشركة</label><input type="text" className="w-full px-5 py-3 bg-slate-50 border border-slate-200 rounded-xl outline-none font-bold text-xs" value={supName} onChange={e=>setSupName(e.target.value)}/></div>
               <div className="space-y-1.5"><label htmlFor="sup-phone" className="text-[10px] font-black text-slate-400 uppercase mr-1">رقم الهاتف (11 رقم)</label><input id="sup-phone" inputMode="tel" dir="ltr" placeholder="01xxxxxxxxx" type="tel" className="w-full px-5 py-3 bg-slate-50 border border-slate-200 rounded-xl outline-none font-bold text-xs text-right" value={supPhone} onChange={e=>setSupPhone(e.target.value)}/></div>
               <div className="space-y-1.5"><label htmlFor="sup-tax" className="text-[10px] font-black text-slate-400 uppercase mr-1">الرقم الضريبي (اختياري)</label><input id="sup-tax" dir="ltr" inputMode="numeric" className="w-full px-5 py-3 bg-slate-50 border border-slate-200 rounded-xl outline-none font-bold text-xs text-right" value={supTax} onChange={e=>setSupTax(e.target.value)} placeholder="123-456-789"/></div>
            </div>
            <div className="p-6 bg-slate-50 border-t flex gap-4 shrink-0"><button onClick={()=>setIsSupOpen(false)} className="flex-1 py-4 bg-white border border-slate-200 text-slate-500 font-black rounded-xl text-xs">إلغاء</button><button disabled={saving} onClick={saveSupplier} className="flex-[2] py-4 bg-indigo-600 text-white rounded-xl text-xs font-black">حفظ المورد</button></div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Purchases;
