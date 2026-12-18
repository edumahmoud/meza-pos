import JsBarcode from "jsbarcode";

import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  Plus, Search, Eye, X, Package, Boxes, Edit3, Trash2,
  ArrowUpDown, Landmark, Gem, Layers, PackageX, TrendingUp, AlertTriangle, Barcode as BarcodeIcon, Printer, Save, Hash
} from 'lucide-react';
import { Product, User as UserType } from '../types';
import {money, num} from '../format';
import Amount from './Amount';


const copyToClipboard = (text: string, onShowToast?: any) => {
  navigator.clipboard.writeText(text);
  onShowToast?.(`تم نسخ الكود: ${text}`, "success");
};

const BarcodePreview: React.FC<{ code: string, name: string, price: number, onClose: () => void }> = ({ code, name, price, onClose }) => {
  const barcodeRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (barcodeRef.current) {
      JsBarcode(barcodeRef.current, code, {
        format: "CODE128",
        lineColor: "#000",
        width: 2,
        height: 80,
        displayValue: true,
        fontOptions: "bold",
        fontSize: 16,
        textMargin: 4
      });
    }
  }, [code]);

  const handlePrint = () => {
    const printArea = document.getElementById('barcode-print-area');
    if (!printArea) return;

    const container = document.createElement('div');
    container.className = 'barcode-sticker-mode';
    const nameLabel = document.createElement('div');
    nameLabel.style.cssText = 'font-size:10px;font-weight:bold;margin-bottom:2px';
    nameLabel.textContent = name;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.id = 'print-barcode-svg';
    const priceLabel = document.createElement('div');
    priceLabel.style.cssText = 'font-size:12px;font-weight:900;margin-top:2px';
    priceLabel.textContent = `السعر: ${price} ج.م`;
    container.append(nameLabel, svg, priceLabel);
    printArea.replaceChildren(container);

    JsBarcode(svg, code, {
      format: "CODE128",
      width: 1.5,
      height: 40,
      displayValue: true,
      fontSize: 10
    });

    window.print();
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-[2500] flex items-center justify-center p-4">
      <div className="bg-white rounded-[2.5rem] w-full max-w-sm shadow-2xl overflow-hidden animate-in border border-slate-100">
        <div className="p-6 border-b bg-slate-50 flex justify-between items-center">
          <h3 className="font-black text-sm flex items-center gap-2"><BarcodeIcon size={18}/> معاينة الباركود</h3>
          <button onClick={onClose}><X size={20}/></button>
        </div>
        <div className="p-10 flex flex-col items-center gap-6">
          <div className="text-center">
            <h4 className="font-black text-slate-800 text-lg mb-1">{name}</h4>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">سعر البيع: {price} ج.م</p>
          </div>
          <div className="bg-slate-50 p-6 rounded-3xl border border-slate-100">
            <svg ref={barcodeRef}></svg>
          </div>
        </div>
        <div className="p-6 bg-slate-50 border-t flex gap-4">
           <button onClick={onClose} className="flex-1 py-4 bg-white border border-slate-200 text-slate-500 font-black rounded-xl text-xs">إلغاء</button>
           <button onClick={handlePrint} className="flex-[2] py-4 bg-indigo-600 text-white font-black rounded-xl shadow-xl text-xs flex items-center justify-center gap-3">
             <Printer size={18}/> طباعة استيكر
           </button>
        </div>
      </div>
    </div>
  );
};

export const ProductDetailsModal: React.FC<{ product: Product, onClose: () => void, user: UserType, onShowToast?: any }> = ({ product, onClose, user, onShowToast }) => {
  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-[2000] flex items-center justify-center p-4" dir="rtl">
      <div className="bg-white rounded-[2.5rem] w-full max-w-lg shadow-2xl overflow-hidden animate-in">
        <div className="p-6 bg-indigo-600 text-white flex justify-between items-center shrink-0">
          <div className="flex items-center gap-4">
            <div className="p-2.5 bg-white/20 rounded-xl"><Package size={20}/></div>
            <div>
              <h3 className="font-black text-sm">تفاصيل المنتج</h3>
              <p className="text-[10px] font-bold opacity-70 mt-0.5 uppercase cursor-pointer" onClick={() => copyToClipboard(product.code, onShowToast)}>كود: #{product.code}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-3 hover:bg-white/10 rounded-2xl transition-all"><X size={24}/></button>
        </div>
        <div className="p-8 space-y-6">
           <div className="grid grid-cols-2 gap-4">
              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                 <p className="text-[9px] font-black text-slate-400 uppercase mb-1">الاسم</p>
                 <p className="text-sm font-black text-slate-800">{product.name}</p>
              </div>
              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                 <p className="text-[9px] font-black text-slate-400 uppercase mb-1">الرصيد الحالي</p>
                 <p className="text-sm font-black text-slate-800">{product.stock} قطعة</p>
              </div>
           </div>
           {product.description && (
             <div className="p-6 bg-slate-50 border border-slate-100 rounded-2xl">
                <p className="text-[10px] font-black text-slate-400 uppercase mb-2">الوصف</p>
                <p className="text-sm font-bold text-slate-600 leading-relaxed">{product.description}</p>
             </div>
           )}
           <div className="grid grid-cols-2 gap-4">
              <div className="p-4 bg-emerald-50 rounded-2xl border border-emerald-100">
                 <p className="text-[9px] font-black text-emerald-600 uppercase mb-1">سعر البيع</p>
                 <p className="text-lg font-black text-emerald-700">{product.retailPrice.toLocaleString()} ج.م</p>
              </div>
              <div className="p-4 bg-indigo-50 rounded-2xl border border-indigo-100">
                 <p className="text-[9px] font-black text-indigo-600 uppercase mb-1">سعر الجملة (التكلفة)</p>
                 <p className="text-lg font-black text-indigo-700">{product.wholesalePrice.toLocaleString()} ج.م</p>
              </div>
           </div>
        </div>
        <div className="p-6 bg-slate-50 border-t flex justify-end">
           <button onClick={onClose} className="px-10 py-3 bg-white border border-slate-200 text-slate-500 font-black rounded-xl text-xs hover:bg-slate-100 transition-all">إغلاق</button>
        </div>
      </div>
    </div>
  );
};

export const ProductEditModal: React.FC<{ product: Product, onClose: () => void, onSave: (id: string, updates: Partial<Product>) => Promise<void>, onShowToast: any }> = ({ product, onClose, onSave, onShowToast }) => {
  const [name, setName] = useState(product.name);
  const [retailPrice, setRetailPrice] = useState(product.retailPrice);
  const [description, setDescription] = useState(product.description || '');
  const [isSaving, setIsSaving] = useState(false);

  const handleSave = async () => {
    if (!name.trim()) return onShowToast("الاسم مطلوب", "error");
    setIsSaving(true);
    try {
      await onSave(product.id, { name, retailPrice, description });
      onShowToast("تم تحديث البيانات بنجاح", "success");
      onClose();
    } catch (e) {
      onShowToast("فشل تحديث البيانات", "error");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-[2000] flex items-center justify-center p-4" dir="rtl">
      <div className="bg-white rounded-[2.5rem] w-full max-w-md shadow-2xl overflow-hidden animate-in">
        <div className="p-6 bg-indigo-600 text-white flex justify-between items-center">
          <div className="flex items-center gap-3">
            <Edit3 size={20}/>
            <h3 className="font-black text-sm">تعديل بيانات الصنف</h3>
          </div>
          <button onClick={onClose}><X size={24}/></button>
        </div>
        <div className="p-8 space-y-6">
           <div className="space-y-1.5">
             <label className="text-[10px] font-black text-slate-400 uppercase mr-1">اسم الصنف</label>
             <input type="text" className="w-full px-5 py-3 bg-slate-50 border border-slate-100 rounded-xl outline-none font-bold text-xs" value={name} onChange={e => setName(e.target.value)} />
           </div>
           <div className="space-y-1.5">
             <label className="text-[10px] font-black text-slate-400 uppercase mr-1">سعر البيع (ج.م)</label>
             <input type="number" className="w-full px-5 py-3 bg-slate-50 border border-slate-100 rounded-xl outline-none font-black text-sm" value={retailPrice || ''} onChange={e => setRetailPrice(Number(e.target.value))} />
           </div>
           <div className="space-y-1.5">
             <label className="text-[10px] font-black text-slate-400 uppercase mr-1">تفاصيل إضافية / وصف</label>
             <textarea className="w-full px-5 py-3 bg-slate-50 border border-slate-100 rounded-xl outline-none font-bold text-xs h-24" value={description} onChange={e => setDescription(e.target.value)} placeholder="مواصفات الصنف..." />
           </div>
        </div>
        <div className="p-6 bg-slate-50 border-t flex gap-4">
           <button onClick={onClose} className="flex-1 py-4 bg-white border border-slate-200 text-slate-500 font-black rounded-xl text-xs">إلغاء</button>
           <button onClick={handleSave} disabled={isSaving} className="flex-[2] py-4 bg-indigo-600 text-white font-black rounded-xl shadow-xl text-xs flex items-center justify-center gap-2">
             {isSaving ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div> : <Save size={16}/>}
             حفظ التغييرات
           </button>
        </div>
      </div>
    </div>
  );
};

interface InventoryProps {
  products: Product[];
  onUpdateProduct: (id: string, updates: Partial<Product>) => Promise<void>;
  onDeleteProduct: (id: string, reason: string, user: UserType) => Promise<void>;
  onCreateProduct?:(data:{name:string;code:string;description:string;retail_price:number})=>Promise<void>;
  onProductClick?: (product: Product) => void;
  onShowToast?: (message: string, type: 'success' | 'error') => void;
  user: UserType;
  canDelete: boolean;
  readOnly?: boolean;
}

const Inventory: React.FC<InventoryProps> = ({ products, onUpdateProduct, onDeleteProduct, onShowToast, user, canDelete, onProductClick, readOnly,onCreateProduct }) => {
  const isAdmin = user.role === 'admin' || user.role === 'it_support' || user.role === 'general_manager';
  const [searchTerm, setSearchTerm] = useState('');
  const [confirmDelete, setConfirmDelete] = useState<{id: string, reason: string} | null>(null);
  const [sortConfig, setSortConfig] = useState<{ key: string, direction: 'asc' | 'desc' } | null>(null);
  const [selectedBarcodeProduct, setSelectedBarcodeProduct] = useState<Product | null>(null);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  const stats = useMemo(() => {
    const active = products.filter(p => !p.isDeleted);
    const totalValue = active.reduce((sum, p) => sum + (p.stock * p.wholesalePrice), 0);
    const totalPotential = active.reduce((sum, p) => sum + (p.stock * p.retailPrice), 0);
    const lowStock = active.filter(p => p.stock <= p.lowStockThreshold).length;
    const totalPieces = active.reduce((sum, p) => sum + p.stock, 0);
    return { totalValue, totalPotential, lowStock, count: active.length, totalPieces };
  }, [products]);

  const sortedProducts = useMemo(() => {
    let items = products.filter(p => !p.isDeleted && (p.name.toLowerCase().includes(searchTerm.toLowerCase()) || p.code.includes(searchTerm)));
    if (sortConfig !== null) {
      items.sort((a: any, b: any) => {
        if (a[sortConfig.key] < b[sortConfig.key]) return sortConfig.direction === 'asc' ? -1 : 1;
        if (a[sortConfig.key] > b[sortConfig.key]) return sortConfig.direction === 'asc' ? 1 : -1;
        return 0;
      });
    }
    return items;
  }, [products, searchTerm, sortConfig]);

  const handleSort = (key: string) => {
    let direction: 'asc' | 'desc' = 'asc';
    if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') direction = 'desc';
    setSortConfig({ key, direction });
  };

  const [busy,setBusy]=useState(false);
  const [newProduct,setNewProduct]=useState<{name:string;code:string;description:string;retail_price:number}|null>(null);
  const handleDeleteSubmit=async()=>{
    if(busy||!confirmDelete||!confirmDelete.reason.trim())return;
    setBusy(true);try{await onDeleteProduct(confirmDelete.id,confirmDelete.reason.trim(),user);onShowToast?.('تمت أرشفة الصنف.','success');setConfirmDelete(null);}
    catch(err){onShowToast?.(err instanceof Error?err.message:'تعذرت الأرشفة.','error');}finally{setBusy(false);}
  };
  return (
    <div className="space-y-8 animate-in font-['Cairo'] pb-12 select-text" dir="rtl">
      {onCreateProduct&&<div><button className="bg-indigo-600 text-white rounded-xl p-3 font-black" onClick={()=>setNewProduct({name:'',code:'',description:'',retail_price:0})}>إضافة صنف</button></div>}
      {newProduct&&onCreateProduct&&<form className="bg-white border rounded-3xl p-5 grid grid-cols-1 md:grid-cols-2 gap-3" onSubmit={async e=>{
        e.preventDefault();setBusy(true);try{await onCreateProduct(newProduct);setNewProduct(null);onShowToast?.('تم إضافة الصنف. سجّل توريدًا لإضافة المخزون.','success');}
        catch(err){onShowToast?.(err instanceof Error?err.message:'تعذر إضافة الصنف.','error');}finally{setBusy(false);}
      }}><label>اسم الصنف<input className="block border rounded-xl p-2 w-full" required aria-label="اسم الصنف الجديد" value={newProduct.name} onChange={e=>setNewProduct({...newProduct,name:e.target.value})}/></label>
      <label>الكود / الباركود<input className="block border rounded-xl p-2 w-full" required dir="ltr" value={newProduct.code} onChange={e=>setNewProduct({...newProduct,code:e.target.value})}/></label>
      <label>سعر البيع<input className="block border rounded-xl p-2 w-full" required type="number" step="0.01" min="0" value={newProduct.retail_price} onChange={e=>setNewProduct({...newProduct,retail_price:Number(e.target.value)})}/></label>
      <label>وصف<input className="block border rounded-xl p-2 w-full" value={newProduct.description} onChange={e=>setNewProduct({...newProduct,description:e.target.value})}/></label>
      <div className="flex gap-3"><button disabled={busy} className="bg-indigo-600 text-white px-4 py-2 rounded-xl">حفظ الصنف</button><button type="button" onClick={()=>setNewProduct(null)}>إلغاء</button></div></form>}
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-7 gap-3 md:gap-4">
        <div className="bg-white p-6 rounded-[2.5rem] border border-slate-100 shadow-sm col-span-1 md:col-span-2">
          <div className="p-2 md:p-3 bg-indigo-50 text-indigo-600 rounded-lg md:rounded-xl w-fit mb-2 md:mb-4"><Landmark size={20}/></div>
          <p className="text-[10px] font-black text-slate-400 uppercase mb-1">قيمة المخزون (جملة)</p>
          <h3 className="text-base md:text-xl font-black text-slate-800">{stats.totalValue.toLocaleString()} ج.م</h3>
        </div>

        <div className="bg-white p-3 md:p-6 rounded-2xl md:rounded-[2.5rem] border border-slate-100 shadow-sm">
          <div className="p-2 md:p-3 bg-indigo-50 text-indigo-600 rounded-lg md:rounded-xl w-fit mb-2 md:mb-4"><Hash size={20}/></div>
          <p className="text-[10px] font-black text-slate-400 uppercase mb-1">عدد الأصناف</p>
          <h3 className="text-base md:text-xl font-black text-slate-800">{stats.count} صنف</h3>
        </div>

        <div className="bg-white p-3 md:p-6 rounded-2xl md:rounded-[2.5rem] border border-slate-100 shadow-sm">
          <div className="p-3 bg-emerald-50 text-emerald-600 rounded-xl w-fit mb-4"><Boxes size={20}/></div>
          <p className="text-[10px] font-black text-slate-400 uppercase mb-1">إجمالي القطع</p>
          <h3 className="text-base md:text-xl font-black text-emerald-600">{stats.totalPieces.toLocaleString()} ق</h3>
        </div>

        <div className="bg-white p-3 md:p-6 rounded-2xl md:rounded-[2.5rem] border border-slate-100 shadow-sm">
          <div className="p-3 bg-rose-50 text-rose-600 rounded-xl w-fit mb-4"><AlertTriangle size={20}/></div>
          <p className="text-[10px] font-black text-slate-400 uppercase mb-1">نواقص حرجة</p>
          <h3 className="text-base md:text-xl font-black text-rose-600">{stats.lowStock} صنف</h3>
        </div>

        <div className="bg-white p-3 md:p-6 rounded-2xl md:rounded-[2.5rem] border border-slate-100 shadow-sm">
          <div className="p-3 bg-orange-50 text-orange-600 rounded-xl w-fit mb-4"><PackageX size={20}/></div>
          <p className="text-[10px] font-black text-slate-400 uppercase mb-1 leading-tight min-h-[2.2em]">بضاعة أوشكت على النفاذ</p>
          <h3 className="text-base md:text-xl font-black text-orange-600">{stats.lowStock} صنف</h3>
        </div>

        <div className="bg-white p-3 md:p-6 rounded-2xl md:rounded-[2.5rem] border border-slate-100 shadow-sm">
          <div className="p-3 bg-emerald-50 text-emerald-600 rounded-xl w-fit mb-4"><TrendingUp size={20}/></div>
          <p className="text-[10px] font-black text-slate-400 uppercase mb-1">البيع المتوقع</p>
          <h3 className="text-xs font-black text-emerald-600 leading-relaxed">{stats.totalPotential.toLocaleString()} ج.م</h3>
        </div>
      </div>

      <div className="bg-white p-6 rounded-[2.5rem] border border-slate-200 shadow-sm flex flex-col md:flex-row items-center gap-6">
        <div className="relative flex-1 w-full">
          <Search className="absolute right-5 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
          <input type="text" placeholder="بحث في المخزن..." className="w-full pr-14 pl-4 py-3 bg-slate-50 border-none rounded-xl outline-none font-bold text-sm" value={searchTerm} onChange={e => setSearchTerm(e.target.value)} />
        </div>
      </div>

      <div className="bg-white rounded-[2.5rem] border border-slate-100 shadow-sm overflow-hidden min-h-[400px]">
        <div className="md:hidden space-y-3">
        {sortedProducts.map(p => (
          <div key={p.id} className="bg-white rounded-2xl border border-slate-100 p-4 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="font-black text-sm truncate">{p.name}</p>
              <p className="text-[11px] text-slate-500" dir="ltr">#{p.code}</p>
            </div>
            <div className="text-left shrink-0">
              <p className={`text-xs font-black ${p.stock <= p.lowStockThreshold ? 'text-rose-600' : 'text-slate-700'}`}>{num(p.stock)} قطعة</p>
              <p className="text-[11px] font-black text-emerald-600"><Amount value={p.retailPrice}/></p>
            </div>
            <div className="flex gap-1 shrink-0">
              <button aria-label="تعديل" disabled={readOnly} onClick={() => setEditingProduct(p)} className="p-2 bg-slate-100 rounded-lg"><Edit3 size={14}/></button>
              {canDelete && <button aria-label="أرشفة" onClick={() => setConfirmDelete({id: p.id, reason: ''})} className="p-2 bg-rose-50 text-rose-500 rounded-lg"><Trash2 size={14}/></button>}
            </div>
          </div>
        ))}
        {!sortedProducts.length && <p className="text-center text-slate-400 py-10 text-sm">لا توجد أصناف</p>}
      </div>
      <div className="overflow-x-auto">
          <table className="hidden md:table w-full text-right text-[11px] min-w-[900px]">
            <thead className="bg-slate-50 text-slate-500 font-black uppercase text-[8px] border-b">
              <tr>
                <th className="px-8 py-5">الصنف</th>
                <th className="px-8 py-5">الكود</th>
                <th className="px-8 py-5 text-center cursor-pointer hover:text-indigo-600" onClick={() => handleSort('stock')}>الرصيد <ArrowUpDown size={10} className="inline"/></th>
                {isAdmin && <th className="px-8 py-5 text-center cursor-pointer hover:text-indigo-600" onClick={() => handleSort('wholesalePrice')}>سعر التكلفة <ArrowUpDown size={10} className="inline"/></th>}
                <th className="px-8 py-5 text-center cursor-pointer hover:text-indigo-600" onClick={() => handleSort('retailPrice')}>سعر البيع <ArrowUpDown size={10} className="inline"/></th>
                <th className="px-8 py-5 text-left">إجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50 font-bold text-slate-700">
              {sortedProducts.map(p => (
                <tr key={p.id} className="hover:bg-slate-50/50 transition-all group">
                  <td className="px-8 py-4"><p className="text-slate-800 font-black text-sm">{p.name}</p></td>
                  <td className="px-8 py-4 text-indigo-600 font-mono cursor-pointer hover:underline" onClick={() => copyToClipboard(p.code, onShowToast)}>#{p.code}</td>
                  <td className="px-8 py-4 text-center">
                    <span className={`px-3 py-1 rounded-lg text-[10px] font-black ${p.stock <= p.lowStockThreshold ? 'bg-rose-50 text-rose-600' : 'bg-slate-50 text-slate-600'}`}>
                      {p.stock} قطعة
                    </span>
                  </td>
                  {isAdmin && <td className="px-8 py-4 text-center text-slate-400">{p.wholesalePrice.toLocaleString()} ج.م</td>}
                  <td className="px-8 py-4 text-center text-emerald-600 font-black">{p.retailPrice.toLocaleString()} ج.م</td>
                  <td className="px-8 py-4 text-left">
                    <div className="flex gap-2 justify-end">
                        <button onClick={() => onProductClick?.(p)} className="p-2 bg-slate-100 text-slate-400 rounded-lg hover:bg-slate-800 hover:text-white transition-all shadow-sm"><Eye size={14}/></button>
                        <button onClick={() => setSelectedBarcodeProduct(p)} className="p-2 bg-slate-100 text-slate-400 rounded-lg hover:bg-emerald-600 hover:text-white transition-all shadow-sm"><BarcodeIcon size={14}/></button>
                        <button disabled={readOnly} onClick={() => setEditingProduct(p)} className="p-2 bg-slate-100 text-slate-400 rounded-lg hover:bg-indigo-600 hover:text-white"><Edit3 size={14}/></button>
                        {canDelete && (<button onClick={() => setConfirmDelete({id: p.id, reason: ''})} className="p-2 bg-rose-50 text-rose-400 rounded-lg hover:bg-rose-600 hover:text-white"><Trash2 size={14}/></button>)}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {selectedBarcodeProduct && (
        <BarcodePreview
          code={selectedBarcodeProduct.code}
          name={selectedBarcodeProduct.name}
          price={selectedBarcodeProduct.retailPrice}
          onClose={() => setSelectedBarcodeProduct(null)}
        />
      )}

      {editingProduct && (
        <ProductEditModal
          product={editingProduct}
          onClose={() => setEditingProduct(null)}
          onSave={onUpdateProduct}
          onShowToast={onShowToast}
        />
      )}

      {confirmDelete && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-[2000] flex items-center justify-center p-4">
          <div className="bg-white rounded-[2.5rem] w-full max-w-sm shadow-2xl overflow-hidden animate-in">
             <div className="p-8 text-center bg-rose-50">
                <div className="w-16 h-16 bg-rose-600 text-white rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg"><Trash2 size={32}/></div>
                <h3 className="text-base md:text-xl font-black text-rose-900">حذف الصنف؟</h3>
                <p className="text-slate-500 text-[10px] font-bold mt-2">سيتم تسجيل العملية في الأرشيف الموحد.</p>
             </div>
             <div className="p-8 space-y-4">
                <textarea autoFocus className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl outline-none font-bold text-xs h-28" placeholder="سبب الحذف..." value={confirmDelete.reason} onChange={e => setConfirmDelete({...confirmDelete, reason: e.target.value})} />
                <div className="flex gap-3">
                  <button onClick={() => setConfirmDelete(null)} className="flex-1 py-4 bg-slate-100 text-slate-500 font-black rounded-xl text-xs">تراجع</button>
                  <button onClick={handleDeleteSubmit} disabled={busy||!confirmDelete.reason.trim()} className="flex-[2] py-4 bg-rose-600 text-white font-black rounded-xl shadow-xl text-xs disabled:opacity-50">أرشفة وحذف</button>
                </div>
             </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Inventory;
