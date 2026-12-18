
export interface Product {
  id: string;
  code: string;
  name: string;
  description?: string;
  wholesalePrice: number;
  retailPrice: number;
  stock: number;
  lowStockThreshold: number;
  isDeleted?: boolean;
  deletionReason?: string;
  deletionTimestamp?: number;
  deletedBy?: string;
}

export type UserRole = string;

export interface ArchiveRecord {
  id: string;
  itemType: 'product' | 'invoice' | 'return' | 'purchase' | 'supplier';
  itemId: string;
  originalData: any;
  deletedBy: string;
  deleterName: string;
  reason: string;
  timestamp: number;
}

export interface ActivityLog {
  id: string;
  type: 'sale' | 'expense' | 'return' | 'payment' | 'purchase';
  user: string;
  details: string;
  amount: number;
  timestamp: number;
  time: string;
  date: string;
}

export interface SystemSettings {
  appName: string;
  logoUrl: string;
  currency: string;
  allowInvoiceSuspension: boolean;
  globalSystemLock: boolean;
  roleHiddenSections?: Record<string, string[]>;
}

export interface PermissionOverride {
  id: string;
  targetType: 'role' | 'user';
  targetId: string;
  action: 'delete' | 'add' | 'return' | 'sell' | 'view_reports';
  isAllowed: boolean;
  notes?: string;
}

export interface User {
  id: string;
  username: string;
  fullName: string;
  phoneNumber?: string;
  role: UserRole;
  salary: number;
  branchId?: string;
  hiringDate?: string;
  hasPerformanceTracking: boolean;
  createdAt: number;
  isDeleted?: boolean;
  deletionReason?: string;
  deletionTimestamp?: number;
  deletedBy?: string;
  daysWorkedAccumulated?: number;
  totalDaysWorked?: number;
  uiPrefs?: { hidden?: string[]; order?: string[]; bottom?: string[] } | null;
  discountsAccumulated?: number;
  tenureAtDeletion?: string;
}

export type StaffPaymentType = 'راتب' | 'حافز' | 'سلفة' | 'مكافأة' | 'يومية_عمل' | 'خصم';

export interface StaffPayment {
  id: string;
  staffId: string;
  amount: number;
  paymentType: StaffPaymentType;
  paymentDate: string;
  notes?: string;
  createdBy?: string;
}

export type ViewType =
  | 'dashboard' | 'sales' | 'inventory' | 'returns' | 'expenses' | 'reports' | 'archive'
  | 'messages' | 'leaves' | 'recycleBin' | 'customers' | 'purchases' | 'staff' | 'settings' | 'userProfile' | 'treasury' | 'itControl' | 'dailyLogs';

export interface SaleItem {
  productId: string;
  name: string;
  quantity: number;
  unitPrice: number;
  wholesalePriceAtSale: number;
  subtotal: number;
}

export interface Invoice {
  docNo?: number;
  id: string;
  items: SaleItem[];
  totalBeforeDiscount: number;
  discountValue: number;
  discountType: 'percentage' | 'fixed';
  netTotal: number;
  date: string;
  time: string;
  timestamp: number;
  customerName?: string;
  customerPhone?: string;
  notes?: string;
  status: 'completed' | 'pending' | 'cancelled' | 'open';
  createdBy: string;
  creatorUsername?: string;
  branchId?: string;
  isDeleted?: boolean;
  deletionReason?: string;
  deletionTimestamp?: number;
  deletedBy?: string;
}

export interface Branch {
  id: string;
  name: string;
  location?: string;
  phone?: string;
  operationalNumber: string;
  createdAt: number;
  isDeleted?: boolean;
  deletionReason?: string;
}

export interface Expense {
  id: string;
  description: string;
  amount: number;
  category: string;
  date: string;
  time: string;
  timestamp: number;
  createdBy?: string;
  branchId?: string;
  notes?: string;
}

export interface ReturnRecord {
  id: string;
  docNo?: number;
  invoiceDocNo?: number;
  invoiceId: string;
  items: ReturnItem[];
  totalRefund: number;
  date: string;
  time: string;
  timestamp: number;
  createdBy: string;
  deleterName?: string;
  branchId?: string;
  isDeleted?: boolean;
  deletionReason?: string;
  deletionTimestamp?: number;
  deletedBy?: string;
}

export interface ReturnItem {
  productId: string;
  name: string;
  quantity: number;
  refundAmount: number;
  wholesalePriceAtSale: number;
}

export interface SupplierPayment {
  id: string;
  supplierId: string;
  purchaseId: string;
  amount: number;
  notes?: string;
  date: string;
  time: string;
  timestamp: number;
}

export interface Supplier {
  id: string;
  name: string;
  phone?: string;
  totalDebt: number;
  totalPaid: number;
  totalSupplied: number;
  creditBalance?: number;
  taxNumber?: string;
  isDeleted?: boolean;
}

export interface PurchaseItem {
  productId: string;
  name: string;
  quantity: number;
  costPrice: number;
  retailPrice: number;
  subtotal: number;
  notes?: string;
}

export interface PurchaseRecord {
  id: string;
  docNo?: number;
  supplierId: string;
  supplierName: string;
  items: PurchaseItem[];
  totalAmount: number;
  paidAmount: number;
  remainingAmount: number;
  timestamp: number;
  isDeleted?: boolean;
  taxNumber?: string;
  supplierInvoiceNumber?: string;
  paymentStatus?: 'cash' | 'credit' | 'partial';
  returnedAmount?: number;
  date: string;
  time: string;
  createdBy: string;
  branchId?: string;
  deletionReason?: string;
  deletionTimestamp?: number;
  notes?: string;
}
