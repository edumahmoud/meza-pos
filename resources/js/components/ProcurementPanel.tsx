import React,{useCallback,useEffect,useState} from 'react';
import Purchases from './Purchases';
import PurchaseReturnPanel from './PurchaseReturnPanel';
import {api,hydrateDates} from '../api';
import {Product,PurchaseRecord,Supplier,SupplierPayment,User} from '../types';

type Notify=(message:string,type:'success'|'error')=>void;
type Props={products:Product[];user:User;notify:Notify;onInventoryChanged:()=>Promise<void>;onPurchaseReturn?:(purchase:PurchaseRecord)=>void};
export default function ProcurementPanel({products,user,notify,onInventoryChanged,onPurchaseReturn}:Props){
 const [suppliers,setSuppliers]=useState<Supplier[]>([]);const [purchases,setPurchases]=useState<PurchaseRecord[]>([]);const [payments,setPayments]=useState<SupplierPayment[]>([]);
 const [canPay,setCanPay]=useState(false);const [canManageSuppliers,setCanManage]=useState(false);const [ready,setReady]=useState(false);
 const [page,setPage]=useState(1);const [lastPage,setLastPage]=useState(1);const [loadError,setLoadError]=useState('');
 const [returning,setReturning]=useState<PurchaseRecord|null>(null);const [returns,setReturns]=useState<Record<string,Record<string,number>>>({});
 const reload=useCallback(async()=>{
  const getSuppliers=(index:number)=>api<{suppliers:any[];canManage:boolean;lastPage:number}>(`suppliers?page=${index}`);
  const [first,docs]=await Promise.all([getSuppliers(1),api<{purchases:any[];payments:any[];returns:any[];canPay:boolean;lastPage:number}>(`purchases?page=${page}`)]);
  const remaining=[];for(let i=2;i<=Math.min(first.lastPage,10);i++)remaining.push(...(await getSuppliers(i)).suppliers);
  setSuppliers([...first.suppliers,...remaining].map(x=>({id:x.id,name:x.name,phone:x.phone,taxNumber:x.tax_number,totalDebt:Number(x.total_debt),totalPaid:Number(x.total_paid),totalSupplied:Number(x.total_supplied),creditBalance:Number(x.credit_balance)})));
  setPurchases(docs.purchases.map(x=>hydrateDates({id:x.id,docNo:Number(x.doc_no??0),supplierId:x.supplier_id,supplierName:x.supplier_name,items:x.items,
    totalAmount:Number(x.total_amount),paidAmount:Number(x.paid_amount),returnedAmount:Number(x.returned_amount),remainingAmount:Number(x.remaining_amount),
    paymentStatus:x.payment_status,timestamp:Number(x.timestamp),createdBy:x.created_by,notes:x.notes,supplierInvoiceNumber:x.supplier_reference,branchId:x.branch_id})));
  setPayments(docs.payments.map(x=>hydrateDates({id:x.id,docNo:Number(x.doc_no??0),supplierId:x.supplier_id,purchaseId:x.purchase_id,amount:Number(x.amount),notes:x.notes,timestamp:Number(x.timestamp)})));
  const grouped:Record<string,Record<string,number>>={};
  for(const r of docs.returns??[])for(const item of r.items){grouped[r.purchase_id]=grouped[r.purchase_id]??{};grouped[r.purchase_id][item.productId]=(grouped[r.purchase_id][item.productId]??0)+item.quantity;}
  setReturns(grouped);setCanPay(docs.canPay);setCanManage(first.canManage);setLastPage(docs.lastPage);setReady(true);setLoadError('');
 },[page]);
 useEffect(()=>{void reload().catch(err=>setLoadError(err.message));},[reload]);
 const reloadAfter=async(inventory=false)=>{
   try{await Promise.all([reload(),inventory?onInventoryChanged():Promise.resolve()]);}
   catch{notify('اتحفظت العملية، لكن تحديث الشاشة فشل. أعد تحميل الصفحة قبل أي إعادة.','error');}
 };
 if(!ready)return <p className="p-8 font-bold" role={loadError?'alert':'status'}>{loadError||'جاري تحميل سجلات التوريد…'}</p>;
 return <><Purchases products={products} user={user} suppliers={suppliers} purchases={purchases} payments={payments} onShowToast={notify}
  canManageSuppliers={canManageSuppliers} canPay={canPay} onPurchaseReturn={p=>setReturning(p)}
  onAddSupplier={async(name,phone,tax)=>{const res=await api('suppliers','POST',{name,phone,tax_number:tax});await reloadAfter();return res;}}
  onEditSupplier={async(id,name,phone,tax)=>{await api(`suppliers/${id}`,'PATCH',{name,phone:phone||null,tax_number:tax||null});await reloadAfter();}}
  onArchiveSupplier={async(id,reason)=>{await api(`suppliers/${id}`,'DELETE',{reason});await reloadAfter();}}
  onAddProduct={async(name,description,_cost,retail_price)=>{const code=`SKU-${crypto.randomUUID().slice(0,12).toUpperCase()}`;
    const res=await api<{id:string}>('products','POST',{name,description,retail_price,code});await reloadAfter(true);
    return {...res,code,name,description,retail_price,stock:0};}}
  onAddPurchase={async(record,key)=>{await api('purchases','POST',{supplier_id:record.supplierId,items:record.items.map(({productId,quantity,costPrice})=>({productId,quantity,costPrice})),
    paid:Math.round(record.paidAmount*100)/100,notes:record.notes,supplier_reference:record.supplierInvoiceNumber,request_key:key});await reloadAfter(true);}}
  onAddSupplierPayment={async(supplier_id,amount,purchase,notes,key)=>{await api(`purchases/${purchase}/payments`,'POST',{supplier_id,amount,notes,request_key:key});await reloadAfter();}}/>
 {returning&&<PurchaseReturnPanel purchase={returning} alreadyReturned={returns[returning.id]??{}} onClose={()=>setReturning(null)} notify={notify}
   onSubmit={async(items,notes,key)=>{await api(`purchases/${returning.id}/returns`,'POST',{items,notes,request_key:key});notify('تم تسجيل مرتجع التوريد كرصيد دائن عند المورد.','success');await reloadAfter(true);}}/>}
 {lastPage>1&&<nav aria-label="صفحات فواتير التوريد" className="flex gap-3 items-center"><button disabled={page<=1} onClick={()=>setPage(page-1)}>السابق</button><span>{page} / {lastPage}</span><button disabled={page>=lastPage} onClick={()=>setPage(page+1)}>التالي</button></nav>}
 </>;
}
