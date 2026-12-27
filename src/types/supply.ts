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

export interface PurchaseOrder {
  id: string;
  poNumber: string;
  itemNumber?: string;
  vendorName: string;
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
  status: POStatus;
  notes: string;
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

export type ActiveTab = 'tracking' | 'vendors' | 'directory';

export interface ParsedExcelResult {
  orders: PurchaseOrder[];
  warnings: string[];
  skippedDeletedCount: number;
  fileName: string;
}

export interface ParsedVendorExcelResult {
  vendors: VendorContact[];
  warnings: string[];
  fileName: string;
}
