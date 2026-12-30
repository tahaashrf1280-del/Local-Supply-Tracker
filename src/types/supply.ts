export type POStatus =
  | 'تم إصدار PO'
  | 'جاهز للشحن'
  | 'وصل البوابة / المخزن'
  | 'تحت فحص الجودة'
  | 'مقبول / مكتمل'
  | 'مرفوض';

export type ProductionLine = string;

export const PO_STATUS_OPTIONS: POStatus[] = [
  'تم إصدار PO',
  'جاهز للشحن',
  'وصل البوابة / المخزن',
  'تحت فحص الجودة',
  'مقبول / مكتمل',
  'مرفوض',
];

export const PRODUCTION_LINE_OPTIONS: string[] = [
  'البوتاجازات',
  'الميكروويف',
  'الأفران الكهربائية',
  'عام',
];

export type ActivityLogType =
  | 'اتصال'
  | 'واتساب'
  | 'إيميل'
  | 'ملاحظة'
  | 'تحديث SAP';

export const ACTIVITY_LOG_TYPES: ActivityLogType[] = [
  'ملاحظة',
  'اتصال',
  'واتساب',
  'إيميل',
  'تحديث SAP',
];

export interface ActivityLogEntry {
  id: string;
  text: string;
  type: ActivityLogType;
  createdAt: string; // ISO date string
  author: string; // logged-in user email or system label
}

export interface PurchaseOrder {
  id: string;
  poNumber: string;
  itemNumber?: string;
  vendorName: string;
  vendorCode?: string;
  vendorPhone: string;
  vendorEmail?: string;
  materialCode: string;
  materialDesc: string;
  productionLine: ProductionLine;
  storageLocation?: string;
  materialGroup?: string;
  orderedQty: number;
  deliveredQty: number;
  remainingQty?: number;
  deliveryDate: string; // YYYY-MM-DD
  documentDate?: string; // YYYY-MM-DD (SAP Document Date)
  netValue?: number; // SAP Net Order Value
  currency?: string; // Default EGP
  status: POStatus;
  notes: string;
  activityLog?: ActivityLogEntry[];
  updatedAt: string;
}

export interface VendorContact {
  id: string; // Firestore doc ID (normalized vendorKey)
  vendorKey: string;
  vendorName: string;
  whatsappPhone: string;
  email: string;
  contactPerson: string;
  updatedAt: string;
}

export interface VendorKPI {
  vendorName: string;
  vendorPhone: string;
  totalPOs: number;
  openPOs: number;
  onTimePOs: number;
  delayedPOs: number;
  qcIssuesCount: number;
  totalOrderedQty: number;
  totalDeliveredQty: number;
  otifPercent: number;
}

export interface DashboardKPIs {
  totalPOs: number;
  openPOs: number;
  overdueCount: number;
  dueSoonCount: number;
  underQCCount: number;
  completedCount: number;
  rejectedCount: number;
  overallOTIF: number;
}

export type ActiveTab = 'tracking' | 'vendors' | 'directory' | 'monthly';

export interface ParsedExcelResult {
  orders: PurchaseOrder[];
  warnings: string[];
  skippedDeletedCount: number;
  fileName: string;
}

export interface ClosedPOItem {
  id: string;
  poNumber: string;
  itemNumber?: string;
  vendorName: string;
  materialDesc: string;
  orderedQty: number;
  deliveredQty: number;
}

export interface ImportSummary {
  fileName: string;
  mode: 'merge' | 'replace';
  closedCount: number;
  updatedCount: number;
  newCount: number;
  skippedDeletedCount: number;
  unchangedCount: number;
  preservedDetailsCount: number;
  closedOrders: ClosedPOItem[];
}

export interface ParsedVendorExcelResult {
  vendors: VendorContact[];
  warnings: string[];
  fileName: string;
}
