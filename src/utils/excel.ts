import * as XLSX from 'xlsx';
import {
  POStatus,
  PO_STATUS_OPTIONS,
  PRODUCTION_LINE_OPTIONS,
  ParsedExcelResult,
  ParsedVendorExcelResult,
  ProductionLine,
  PurchaseOrder,
  VendorContact,
  VendorKPI,
} from '../types/supply';
import { createSampleOrders } from '../data/sampleOrders';
import { buildVendorDocKey } from '../services/vendorsService';
import { findMatchingVendor, parseSapVendor } from './vendorMatching';
import {
  MonthlyKPIs,
  MonthlyVendorSummary,
  getEffectiveCurrency,
  getEffectiveDocumentDate,
  getEffectiveNetValue,
} from './monthlyReport';

const TEMPLATE_HEADERS = [
  'PO_Number',
  'Vendor_Name',
  'Vendor_Phone',
  'Material_Code',
  'Material_Desc',
  'Production_Line',
  'Ordered_Qty',
  'Delivered_Qty',
  'Delivery_Date',
  'Status',
  'Notes',
] as const;

/**
 * Normalizes column headers case-insensitively while stripping extra whitespace,
 * line breaks (\r, \n), tabs, non-breaking spaces, parentheses, dots, slashes,
 * underscores, and hyphens.
 */
function normalizeHeaderKey(raw: string): string {
  return raw
    .replace(/[\u00a0\r\n\t]+/g, ' ')
    .trim()
    .toLowerCase()
    .replace(/[\s_\-\/\.\(\)]+/g, '');
}

function getValueByAliases(
  normalizedRow: Map<string, unknown>,
  aliases: string[]
): unknown {
  for (const alias of aliases) {
    if (normalizedRow.has(alias)) {
      const val = normalizedRow.get(alias);
      if (val !== undefined && val !== null && String(val).trim() !== '') {
        return val;
      }
    }
  }
  return undefined;
}

function getRawText(normalizedRow: Map<string, unknown>, aliases: string[]): string {
  const val = getValueByAliases(normalizedRow, aliases);
  if (val === undefined || val === null) return '';
  return String(val).replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim();
}

function hasAnyAlias(normalizedRow: Map<string, unknown>, aliases: string[]): boolean {
  return aliases.some((alias) => normalizedRow.has(alias));
}

function parseExcelDate(value: unknown): string {
  if (value === undefined || value === null || value === '') {
    return '';
  }

  // Excel serial number (e.g., 46383)
  if (typeof value === 'number' && Number.isFinite(value)) {
    const parsed = XLSX.SSF.parse_date_code(value);
    if (parsed && parsed.y && parsed.m && parsed.d) {
      const y = String(parsed.y).padStart(4, '0');
      const m = String(parsed.m).padStart(2, '0');
      const d = String(parsed.d).padStart(2, '0');
      return `${y}-${m}-${d}`;
    }
  }

  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    const y = value.getFullYear();
    const m = String(value.getMonth() + 1).padStart(2, '0');
    const d = String(value.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  const str = String(value).replace(/[\r\n\t]+/g, ' ').trim();
  if (!str) return '';

  // Pure numeric string representing Excel serial date
  if (/^\d{5}(\.\d+)?$/.test(str)) {
    const serial = Number(str);
    const parsed = XLSX.SSF.parse_date_code(serial);
    if (parsed && parsed.y && parsed.m && parsed.d) {
      const y = String(parsed.y).padStart(4, '0');
      const m = String(parsed.m).padStart(2, '0');
      const d = String(parsed.d).padStart(2, '0');
      return `${y}-${m}-${d}`;
    }
  }

  // Match YYYY-MM-DD or YYYY/MM/DD or YYYY.MM.DD
  const isoMatch = str.match(/^(\d{4})[-\/\.](\d{1,2})[-\/\.](\d{1,2})/);
  if (isoMatch) {
    return `${isoMatch[1]}-${isoMatch[2].padStart(2, '0')}-${isoMatch[3].padStart(2, '0')}`;
  }

  // Match DD.MM.YYYY or DD/MM/YYYY or DD-MM-YYYY (standard SAP export formats)
  const dmyMatch = str.match(/^(\d{1,2})[-\/\.](\d{1,2})[-\/\.](\d{4})/);
  if (dmyMatch) {
    return `${dmyMatch[3]}-${dmyMatch[2].padStart(2, '0')}-${dmyMatch[1].padStart(2, '0')}`;
  }

  const fallback = new Date(str);
  if (!Number.isNaN(fallback.getTime())) {
    const y = fallback.getFullYear();
    const m = String(fallback.getMonth() + 1).padStart(2, '0');
    const d = String(fallback.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  return str;
}

/**
 * Parses numeric value returning `null` if the cell is genuinely empty/missing,
 * so we can distinguish between an explicit 0 and a blank cell.
 */
function parseOptionalNumber(value: unknown): number | null {
  if (value === undefined || value === null) return null;
  if (typeof value === 'number') {
    return Number.isFinite(value) ? Math.max(0, value) : null;
  }
  const str = String(value).replace(/[\u00a0\s]/g, '').trim();
  if (!str) return null;

  // Handle European format like "1.250,50" vs US format "1,250.50"
  let normalized = str;
  const lastComma = str.lastIndexOf(',');
  const lastDot = str.lastIndexOf('.');
  if (lastComma > -1 && lastDot > -1) {
    if (lastComma > lastDot) {
      normalized = str.replace(/\./g, '').replace(',', '.');
    } else {
      normalized = str.replace(/,/g, '');
    }
  } else if (lastComma > -1) {
    const decimals = str.length - lastComma - 1;
    normalized = decimals === 3 ? str.replace(/,/g, '') : str.replace(',', '.');
  }

  const num = Number(normalized);
  return Number.isFinite(num) ? Math.max(0, num) : null;
}

function normalizeStatus(raw: unknown): POStatus {
  const str = String(raw ?? '').trim();
  if (!str) return 'تم إصدار PO';
  const exact = PO_STATUS_OPTIONS.find((s) => s === str);
  if (exact) return exact;

  const lower = str.toLowerCase();
  if (
    lower.includes('مقبول') ||
    lower.includes('مكتمل') ||
    lower.includes('complete') ||
    lower.includes('accepted')
  ) {
    return 'مقبول / مكتمل';
  }
  if (lower.includes('مرفوض') || lower.includes('reject')) {
    return 'مرفوض';
  }
  if (
    lower.includes('فحص') ||
    lower.includes('جودة') ||
    lower.includes('qc') ||
    lower.includes('inspect')
  ) {
    return 'تحت فحص الجودة';
  }
  if (
    lower.includes('بوابة') ||
    lower.includes('مخزن') ||
    lower.includes('gate') ||
    lower.includes('received') ||
    lower.includes('وصل')
  ) {
    return 'وصل البوابة / المخزن';
  }
  if (
    lower.includes('شحن') ||
    lower.includes('ready') ||
    lower.includes('ship') ||
    lower.includes('جاهز')
  ) {
    return 'جاهز للشحن';
  }
  return 'تم إصدار PO';
}

function normalizeProductionLine(raw: string): ProductionLine {
  const str = raw.trim();
  if (!str) return 'عام';

  const exact = PRODUCTION_LINE_OPTIONS.find((l) => l === str);
  if (exact) return exact;

  const lower = str.toLowerCase();
  if (lower.includes('بوتاجاز') || lower.includes('cooker') || lower.includes('stove')) {
    return 'البوتاجازات';
  }
  if (lower.includes('ميكروويف') || lower.includes('microwave')) {
    return 'الميكروويف';
  }
  if (
    lower.includes('فرن') ||
    lower.includes('أفران') ||
    lower.includes('افران') ||
    lower.includes('oven')
  ) {
    return 'الأفران الكهربائية';
  }

  // Preserve exact SAP Plant code/name when imported directly from SAP S/4HANA
  return str;
}

const SAP_ALIASES = {
  deletionIndicator: ['deletionindicator', 'delind', 'deletionflag', 'loekz'],
  poNumber: [
    'purchasingdocument',
    'ponumber',
    'po',
    'ebeln',
    'رقمأمرالشراء',
    'رقمالأمر',
    'امرالشراء',
  ],
  item: ['item', 'poitem', 'itemno', 'itemnumber', 'ebelp', 'البند', 'بند'],
  vendorName: [
    'suppliersupplyingplant',
    'nameofsupplier',
    'vendorname',
    'vendor',
    'supplier',
    'suppliername',
    'اسمالمورد',
    'المورد',
  ],
  vendorNameFallback: ['nameofsupplier', 'suppliername'],
  vendorPhone: [
    'vendorphone',
    'phone',
    'mobile',
    'tel',
    'whatsapp',
    'هاتفالمورد',
    'رقمالهاتف',
    'واتساب',
  ],
  materialCode: [
    'material',
    'materialcode',
    'sku',
    'itemcode',
    'matnr',
    'كودالخامة',
    'كودالصنف',
    'الخامة',
  ],
  materialDesc: [
    'shorttext',
    'materialdesc',
    'materialdescription',
    'description',
    'txz01',
    'وصفالصنف',
    'الصنف',
    'الوصف',
  ],
  productionLine: [
    'plant',
    'productionline',
    'line',
    'plantline',
    'werks',
    'خطالإنتاج',
    'خطالانتاج',
    'الخط',
  ],
  storageLocation: ['storagelocation', 'sloc', 'lgort', 'موقعالتخزين', 'المخزن'],
  materialGroup: ['materialgroup', 'matlgroup', 'matkl', 'مجموعةالخامة', 'مجموعةالمواد'],
  orderedQty: [
    'orderquantity',
    'orderedqty',
    'poqty',
    'qty',
    'quantity',
    'menge',
    'الكميةالمطلوبة',
    'الكمية',
  ],
  deliveredQty: [
    'quantityreceived',
    'deliveredqty',
    'deliveredquantity',
    'receivedqty',
    'grqty',
    'الكميةالموردة',
    'الموردة',
    'المستلم',
  ],
  remainingQty: [
    'stilltobedeliveredqty',
    'stilltobedelivered',
    'remainingqty',
    'openqty',
    'المتبقي',
  ],
  deliveryDate: [
    'deliverydate',
    'duedate',
    'scheduledate',
    'eindt',
    'تاريخالتسليم',
    'تاريخالاستحقاق',
  ],
  documentDate: ['documentdate', 'podate', 'bedat', 'تاريخالمستند'],
  orderUnit: ['orderunit', 'uom', 'unit', 'meins', 'وحدةالقياس', 'الوحدة'],
  purchaseRequisition: ['purchaserequisition', 'pr', 'banfn', 'طلبالشراء'],
  netOrderValue: ['netordervalue', 'netvalue', 'netprice', 'netwr', 'قيمةالأمر'],
  currency: ['currency', 'curr', 'waers', 'العملة'],
  status: ['status', 'postatus', 'الحالة', 'حالةالطلب'],
  notes: ['notes', 'remarks', 'comment', 'comments', 'ملاحظات'],
};

function computeAutoStatus(
  orderedQty: number,
  deliveredQty: number,
  remainingQty: number
): POStatus {
  if (remainingQty <= 0 && orderedQty > 0) {
    return 'مقبول / مكتمل';
  }
  if (deliveredQty > 0 && remainingQty > 0) {
    return 'تحت فحص الجودة';
  }
  return 'تم إصدار PO';
}

function formatCompactNotes(parts: {
  explicitNotes: string;
  orderUnit: string;
  itemNumber: string;
  purchaseRequisition: string;
  netOrderValue: number | null;
  currency: string;
}): string {
  const segments: string[] = [];

  if (parts.itemNumber) {
    segments.push(`بند: ${parts.itemNumber}`);
  }
  if (parts.orderUnit) {
    segments.push(`وحدة: ${parts.orderUnit}`);
  }
  if (parts.purchaseRequisition) {
    segments.push(`PR: ${parts.purchaseRequisition}`);
  }
  if (parts.netOrderValue !== null) {
    const formattedValue = parts.netOrderValue.toLocaleString('en-US', {
      maximumFractionDigits: 2,
    });
    segments.push(
      parts.currency ? `القيمة: ${formattedValue} ${parts.currency}` : `القيمة: ${formattedValue}`
    );
  }
  if (parts.explicitNotes) {
    segments.push(parts.explicitNotes);
  }

  return segments.join(' · ');
}

export async function parseSAPExcelFile(file: File): Promise<ParsedExcelResult> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array', cellDates: false });
  const firstSheetName = workbook.SheetNames[0];

  if (!firstSheetName) {
    throw new Error('الملف لا يحتوي على أي ورقة عمل صالحة.');
  }

  const sheet = workbook.Sheets[firstSheetName];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: '',
    raw: true,
  });

  if (!rawRows.length) {
    throw new Error('ورقة العمل فارغة ولا توجد صفوف بيانات للاستيراد.');
  }

  const warnings: string[] = [];
  const orders: PurchaseOrder[] = [];
  let skippedDeletedCount = 0;
  const nowIso = new Date().toISOString();

  rawRows.forEach((row, index) => {
    const normalizedRow = new Map<string, unknown>();
    Object.entries(row).forEach(([key, val]) => {
      const normalizedKey = normalizeHeaderKey(key);
      if (normalizedKey) {
        normalizedRow.set(normalizedKey, val);
      }
    });

    // 1. Skip deleted lines (Deletion Indicator non-empty)
    const deletionIndicator = getRawText(normalizedRow, SAP_ALIASES.deletionIndicator);
    if (deletionIndicator !== '') {
      skippedDeletedCount += 1;
      return;
    }

    // 2. PO Number & Item
    const poNumber = getRawText(normalizedRow, SAP_ALIASES.poNumber);
    const itemNumber = getRawText(normalizedRow, SAP_ALIASES.item);

    // 3. Vendor Name (priority: Supplier/Supplying Plant -> fallback Name of Supplier -> template Vendor_Name)
    let rawVendorName = getRawText(normalizedRow, SAP_ALIASES.vendorName);
    if (!rawVendorName) {
      rawVendorName = getRawText(normalizedRow, SAP_ALIASES.vendorNameFallback);
    }

    // Skip empty trailing rows
    if (!poNumber && !rawVendorName) {
      return;
    }

    const parsedVendor = parseSapVendor(rawVendorName);
    const vendorCode = parsedVendor.code;
    const vendorName = parsedVendor.name;

    if (!poNumber) {
      warnings.push(`صف ${index + 2}: رقم أمر الشراء مفقود، تم تعيين رقم مؤقت.`);
    }

    // 4 & 5. Material Code & Short Text
    const materialCode = getRawText(normalizedRow, SAP_ALIASES.materialCode) || '—';
    const materialDesc = getRawText(normalizedRow, SAP_ALIASES.materialDesc) || 'صنف غير موصف';

    // 6. Production Line / Plant + metadata
    const rawPlant = getRawText(normalizedRow, SAP_ALIASES.productionLine);
    const productionLine = normalizeProductionLine(rawPlant);
    const storageLocation = getRawText(normalizedRow, SAP_ALIASES.storageLocation);
    const materialGroup = getRawText(normalizedRow, SAP_ALIASES.materialGroup);

    // 7, 8, 9. Quantities
    const orderedQty = parseOptionalNumber(getValueByAliases(normalizedRow, SAP_ALIASES.orderedQty)) ?? 0;
    const rawDeliveredQty = parseOptionalNumber(
      getValueByAliases(normalizedRow, SAP_ALIASES.deliveredQty)
    );
    const rawRemainingQty = parseOptionalNumber(
      getValueByAliases(normalizedRow, SAP_ALIASES.remainingQty)
    );

    let deliveredQty: number;
    let remainingQty: number;

    if (rawDeliveredQty !== null && rawRemainingQty !== null) {
      deliveredQty = rawDeliveredQty;
      remainingQty = rawRemainingQty;
    } else if (rawDeliveredQty === null && rawRemainingQty !== null) {
      remainingQty = rawRemainingQty;
      deliveredQty = Math.max(0, orderedQty - remainingQty);
    } else if (rawDeliveredQty !== null && rawRemainingQty === null) {
      deliveredQty = rawDeliveredQty;
      remainingQty = Math.max(0, orderedQty - deliveredQty);
    } else {
      deliveredQty = 0;
      remainingQty = orderedQty;
    }

    // 10. Document Date & Delivery Date (fallback to Document Date only if Delivery date is empty)
    const rawDocDate = getValueByAliases(normalizedRow, SAP_ALIASES.documentDate);
    const parsedDocDate = parseExcelDate(rawDocDate);
    const rawDeliveryDate = getValueByAliases(normalizedRow, SAP_ALIASES.deliveryDate);
    let deliveryDate = parseExcelDate(rawDeliveryDate);
    if (!deliveryDate) {
      deliveryDate = parsedDocDate;
    }
    if (!deliveryDate) {
      warnings.push(`صف ${index + 2}: تاريخ التسليم غير محدد لأمر الشراء ${poNumber || index + 1}.`);
    }
    const finalDeliveryDate = deliveryDate || new Date().toISOString().slice(0, 10);
    const finalDocumentDate = parsedDocDate || finalDeliveryDate;

    // 11. Status (respect explicit Status column for template compatibility; otherwise auto-compute)
    const hasExplicitStatusCol = hasAnyAlias(normalizedRow, SAP_ALIASES.status);
    const explicitStatusRaw = hasExplicitStatusCol
      ? getValueByAliases(normalizedRow, SAP_ALIASES.status)
      : undefined;

    const status: POStatus =
      explicitStatusRaw !== undefined && String(explicitStatusRaw).trim() !== ''
        ? normalizeStatus(explicitStatusRaw)
        : computeAutoStatus(orderedQty, deliveredQty, remainingQty);

    // 12. Auto-generate compact summary Notes + capture structured net value & currency
    const explicitNotes = getRawText(normalizedRow, SAP_ALIASES.notes);
    const orderUnit = getRawText(normalizedRow, SAP_ALIASES.orderUnit);
    const purchaseRequisition = getRawText(normalizedRow, SAP_ALIASES.purchaseRequisition);
    const netOrderValue = parseOptionalNumber(
      getValueByAliases(normalizedRow, SAP_ALIASES.netOrderValue)
    );
    const currency = getRawText(normalizedRow, SAP_ALIASES.currency).toUpperCase();

    const notes = formatCompactNotes({
      explicitNotes,
      orderUnit,
      itemNumber,
      purchaseRequisition,
      netOrderValue,
      currency: currency || (netOrderValue !== null ? 'EGP' : ''),
    });

    const uniqueSuffix = itemNumber ? `${poNumber}-${itemNumber}` : `${poNumber}-${index}`;

    orders.push({
      id: `po-import-${Date.now()}-${uniqueSuffix}-${index}`,
      poNumber: poNumber || `TMP-${index + 1}`,
      itemNumber: itemNumber || undefined,
      vendorName: vendorName || 'مورد غير محدد',
      vendorCode: vendorCode || undefined,
      vendorPhone: getRawText(normalizedRow, SAP_ALIASES.vendorPhone),
      materialCode,
      materialDesc,
      productionLine,
      storageLocation: storageLocation || undefined,
      materialGroup: materialGroup || undefined,
      orderedQty,
      deliveredQty,
      remainingQty,
      deliveryDate: finalDeliveryDate,
      documentDate: finalDocumentDate,
      netValue: netOrderValue !== null ? netOrderValue : undefined,
      currency: currency || 'EGP',
      status,
      notes,
      updatedAt: nowIso,
    });
  });

  if (!orders.length && skippedDeletedCount === 0) {
    throw new Error(
      'لم يتم العثور على أعمدة مطابقة. تأكد من رفع تقرير SAP S/4HANA أو النموذج القياسي (PO_Number, Vendor_Name, ...).'
    );
  }

  return {
    orders,
    warnings,
    skippedDeletedCount,
    fileName: file.name,
  };
}

export function downloadSampleExcelTemplate(): void {
  const sampleOrders = createSampleOrders();
  const rows = sampleOrders.map((o) => ({
    PO_Number: o.poNumber,
    Vendor_Name: o.vendorName,
    Vendor_Phone: o.vendorPhone,
    Material_Code: o.materialCode,
    Material_Desc: o.materialDesc,
    Production_Line: o.productionLine,
    Ordered_Qty: o.orderedQty,
    Delivered_Qty: o.deliveredQty,
    Delivery_Date: o.deliveryDate,
    Status: o.status,
    Notes: o.notes,
  }));

  const worksheet = XLSX.utils.json_to_sheet(rows, { header: [...TEMPLATE_HEADERS] });
  worksheet['!cols'] = [
    { wch: 15 },
    { wch: 32 },
    { wch: 16 },
    { wch: 18 },
    { wch: 38 },
    { wch: 18 },
    { wch: 14 },
    { wch: 14 },
    { wch: 15 },
    { wch: 20 },
    { wch: 42 },
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'SAP_Local_POs');
  XLSX.writeFile(workbook, 'SAP_Local_Supply_Template.xlsx');
}

export function exportOrdersToExcel(orders: PurchaseOrder[]): void {
  const rows = orders.map((o) => ({
    PO_Number: o.poNumber,
    Vendor_Name: o.vendorName,
    Vendor_Phone: o.vendorPhone,
    Material_Code: o.materialCode,
    Material_Desc: o.materialDesc,
    Production_Line: o.productionLine,
    Ordered_Qty: o.orderedQty,
    Delivered_Qty: o.deliveredQty,
    Delivery_Date: o.deliveryDate,
    Status: o.status,
    Notes: o.notes,
  }));

  const worksheet = XLSX.utils.json_to_sheet(rows, { header: [...TEMPLATE_HEADERS] });
  worksheet['!cols'] = [
    { wch: 15 },
    { wch: 32 },
    { wch: 16 },
    { wch: 18 },
    { wch: 38 },
    { wch: 18 },
    { wch: 14 },
    { wch: 14 },
    { wch: 15 },
    { wch: 20 },
    { wch: 42 },
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Filtered_POs');
  const today = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(workbook, `Local_Supply_Report_${today}.xlsx`);
}

const VENDOR_TEMPLATE_HEADERS = [
  'Vendor_Name',
  'Vendor_Phone',
  'Vendor_Email',
  'Contact_Person',
] as const;

const VENDOR_DIR_ALIASES = {
  vendorName: [
    'vendorname',
    'vendor',
    'supplier',
    'suppliername',
    'suppliersupplyingplant',
    'nameofsupplier',
    'اسمالمورد',
    'المورد',
  ],
  vendorKey: ['vendorkey', 'vendorcode', 'suppliercode', 'code', 'كودالمورد', 'الكود'],
  vendorPhone: [
    'vendorphone',
    'whatsappphone',
    'whatsapp',
    'phone',
    'mobile',
    'tel',
    'هاتفالمورد',
    'رقمالهاتف',
    'واتساب',
    'رقمالواتساب',
  ],
  vendorEmail: [
    'vendoremail',
    'email',
    'mail',
    'البريدالإلكتروني',
    'البريدالالكتروني',
    'الايميل',
    'إيميل',
  ],
  contactPerson: [
    'contactperson',
    'contact',
    'contactname',
    'person',
    'شخصالتواصل',
    'المسؤول',
    'اسمالمسؤول',
  ],
};

export async function parseVendorDirectoryFile(
  file: File
): Promise<ParsedVendorExcelResult> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const firstSheetName = workbook.SheetNames[0];

  if (!firstSheetName) {
    throw new Error('الملف لا يحتوي على أي ورقة عمل صالحة.');
  }

  const sheet = workbook.Sheets[firstSheetName];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: '',
    raw: false,
  });

  if (!rawRows.length) {
    throw new Error('ورقة العمل فارغة ولا توجد بيانات موردين للاستيراد.');
  }

  const warnings: string[] = [];
  const vendors: VendorContact[] = [];
  const nowIso = new Date().toISOString();

  rawRows.forEach((row, index) => {
    const normalizedRow = new Map<string, unknown>();
    Object.entries(row).forEach(([key, val]) => {
      const nk = normalizeHeaderKey(key);
      if (nk) normalizedRow.set(nk, val);
    });

    const vendorName = getRawText(normalizedRow, VENDOR_DIR_ALIASES.vendorName);
    const explicitKey = getRawText(normalizedRow, VENDOR_DIR_ALIASES.vendorKey);
    const whatsappPhone = getRawText(normalizedRow, VENDOR_DIR_ALIASES.vendorPhone);
    const email = getRawText(normalizedRow, VENDOR_DIR_ALIASES.vendorEmail);
    const contactPerson = getRawText(normalizedRow, VENDOR_DIR_ALIASES.contactPerson);

    if (!vendorName && !explicitKey) {
      return;
    }

    if (!whatsappPhone && !email) {
      warnings.push(
        `صف ${index + 2}: المورد "${vendorName || explicitKey}" بدون رقم هاتف أو بريد إلكتروني.`
      );
    }

    const finalName = vendorName || explicitKey;
    const key = buildVendorDocKey(explicitKey || finalName);

    vendors.push({
      id: key,
      vendorKey: key,
      vendorName: finalName,
      whatsappPhone,
      email,
      contactPerson,
      updatedAt: nowIso,
    });
  });

  if (!vendors.length) {
    throw new Error(
      'لم يتم العثور على أعمدة مطابقة. استخدم النموذج القياسي (Vendor_Name, Vendor_Phone, Vendor_Email, Contact_Person).'
    );
  }

  return {
    vendors,
    warnings,
    fileName: file.name,
  };
}

export function downloadVendorTemplateExcel(): void {
  const sampleRows = [
    {
      Vendor_Name: 'شركة الدلتا لتشكيل الصاج والمعادن',
      Vendor_Phone: '201001234567',
      Vendor_Email: 'orders@delta-steel.example',
      Contact_Person: 'م/ أحمد محمود',
    },
    {
      Vendor_Name: 'المصرية للزجاج الحراري المقسى',
      Vendor_Phone: '201112345678',
      Vendor_Email: 'sales@egyglass.example',
      Contact_Person: 'أ/ سامح علي',
    },
    {
      Vendor_Name: '2000299683 - النيل للصناعات النحاسية الدقيقة',
      Vendor_Phone: '201223456789',
      Vendor_Email: 'supply@nile-brass.example',
      Contact_Person: 'م/ خالد حسن',
    },
  ];

  const worksheet = XLSX.utils.json_to_sheet(sampleRows, {
    header: [...VENDOR_TEMPLATE_HEADERS],
  });
  worksheet['!cols'] = [{ wch: 36 }, { wch: 18 }, { wch: 28 }, { wch: 22 }];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Vendor_Directory');
  XLSX.writeFile(workbook, 'Vendor_Directory_Template.xlsx');
}

export function exportMonthlyReportToExcel(
  yearMonth: string,
  monthLabel: string,
  orders: PurchaseOrder[],
  kpis: MonthlyKPIs,
  vendorSummaries: MonthlyVendorSummary[],
  filterLabel: string
): void {
  const workbook = XLSX.utils.book_new();

  // Sheet 1: Management Summary + Vendor Breakdown
  const summaryRows: Array<Record<string, string | number>> = [
    { البند: 'تقرير أوامر الشراء الشهرية', القيمة: monthLabel },
    { البند: 'نطاق الفلترة', القيمة: filterLabel },
    { البند: 'عدد أوامر الشراء (Unique POs)', القيمة: kpis.uniquePOCount },
    { البند: 'إجمالي البنود (Line Items)', القيمة: kpis.totalLines },
    { البند: 'إجمالي قيمة الأوامر (EGP)', القيمة: Math.round(kpis.totalValueEGP * 100) / 100 },
    { البند: 'متوسط قيمة الأمر (EGP)', القيمة: Math.round(kpis.averagePOValueEGP * 100) / 100 },
    { البند: 'البنود المكتملة / المغلقة', القيمة: kpis.closedLinesCount },
    { البند: 'نسبة إغلاق البنود (%)', القيمة: kpis.closedLinesPercent },
    { البند: 'نسبة التوريد من الكمية (%)', القيمة: kpis.deliveredQtyPercent },
  ];

  const summarySheet = XLSX.utils.json_to_sheet(summaryRows);
  summarySheet['!cols'] = [{ wch: 32 }, { wch: 28 }];
  XLSX.utils.book_append_sheet(workbook, summarySheet, 'Summary');

  const vendorRows = vendorSummaries.map((v) => ({
    Vendor_Name: v.vendorName,
    Unique_POs: v.uniquePOCount,
    Lines_Count: v.linesCount,
    Ordered_Qty: v.totalOrderedQty,
    Delivered_Qty: v.totalDeliveredQty,
    Delivery_Percent: v.deliveryPercent,
    Closed_Lines: v.closedLinesCount,
    Total_Value_EGP: Math.round(v.totalValueEGP * 100) / 100,
    Other_Currencies: v.otherCurrencies
      .map((c) => `${c.total.toLocaleString('en-US', { maximumFractionDigits: 2 })} ${c.currency}`)
      .join(' | '),
  }));
  const vendorSheet = XLSX.utils.json_to_sheet(vendorRows);
  vendorSheet['!cols'] = [
    { wch: 34 },
    { wch: 12 },
    { wch: 12 },
    { wch: 14 },
    { wch: 14 },
    { wch: 16 },
    { wch: 13 },
    { wch: 18 },
    { wch: 22 },
  ];
  XLSX.utils.book_append_sheet(workbook, vendorSheet, 'By_Vendor');

  // Sheet 3: Full PO Lines
  const lineRows = orders.map((o) => {
    const val = getEffectiveNetValue(o);
    const curr = getEffectiveCurrency(o);
    const remaining =
      typeof o.remainingQty === 'number'
        ? o.remainingQty
        : Math.max(0, o.orderedQty - o.deliveredQty);
    return {
      PO_Number: o.poNumber,
      Item: o.itemNumber ?? '',
      Document_Date: getEffectiveDocumentDate(o),
      Delivery_Date: o.deliveryDate,
      Vendor_Name: o.vendorName,
      Plant: o.productionLine,
      Material_Code: o.materialCode,
      Material_Desc: o.materialDesc,
      Ordered_Qty: o.orderedQty,
      Delivered_Qty: o.deliveredQty,
      Remaining_Qty: remaining,
      Net_Value: val !== null ? Math.round(val * 100) / 100 : '',
      Currency: curr,
      Status: o.status,
      Notes: o.notes,
    };
  });
  const linesSheet = XLSX.utils.json_to_sheet(lineRows);
  linesSheet['!cols'] = [
    { wch: 15 },
    { wch: 8 },
    { wch: 14 },
    { wch: 14 },
    { wch: 32 },
    { wch: 16 },
    { wch: 18 },
    { wch: 36 },
    { wch: 13 },
    { wch: 13 },
    { wch: 13 },
    { wch: 15 },
    { wch: 10 },
    { wch: 18 },
    { wch: 40 },
  ];
  XLSX.utils.book_append_sheet(workbook, linesSheet, 'PO_Lines');

  XLSX.writeFile(workbook, `Monthly_PO_Report_${yearMonth}.xlsx`);
}

export function exportVendorKPIsToExcel(
  vendorKPIs: VendorKPI[],
  directory: VendorContact[]
): void {
  const rows = vendorKPIs.map((v) => {
    const matched = findMatchingVendor(v.vendorName, directory);
    const resolvedPhone = v.vendorPhone || matched?.whatsappPhone || '';
    const qtyRate =
      v.totalOrderedQty > 0
        ? Math.min(100, Math.round((v.totalDeliveredQty / v.totalOrderedQty) * 100))
        : 0;
    const rating =
      v.otifPercent >= 85
        ? 'ملتزم'
        : v.otifPercent >= 65
        ? 'يحتاج متابعة'
        : 'حرج';

    return {
      'اسم المورد': v.vendorName,
      'رقم الهاتف': resolvedPhone,
      'إجمالي الأوامر': v.totalPOs,
      'أوامر مفتوحة': v.openPOs,
      'في الموعد / مكتمل': v.onTimePOs,
      متأخر: v.delayedPOs,
      'مرفوض / مشاكل جودة': v.qcIssuesCount,
      'الكمية المطلوبة': v.totalOrderedQty,
      'الكمية الموردة': v.totalDeliveredQty,
      'معدل التسليم %': qtyRate,
      'مؤشر OTIF %': v.otifPercent,
      الحالة: rating,
    };
  });

  const headers = [
    'اسم المورد',
    'رقم الهاتف',
    'إجمالي الأوامر',
    'أوامر مفتوحة',
    'في الموعد / مكتمل',
    'متأخر',
    'مرفوض / مشاكل جودة',
    'الكمية المطلوبة',
    'الكمية الموردة',
    'معدل التسليم %',
    'مؤشر OTIF %',
    'الحالة',
  ];

  const worksheet = XLSX.utils.json_to_sheet(rows, { header: headers });
  worksheet['!cols'] = [
    { wch: 34 },
    { wch: 16 },
    { wch: 14 },
    { wch: 13 },
    { wch: 18 },
    { wch: 10 },
    { wch: 20 },
    { wch: 15 },
    { wch: 15 },
    { wch: 15 },
    { wch: 13 },
    { wch: 14 },
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Vendor_OTIF_Analysis');

  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  XLSX.writeFile(workbook, `تقرير_تحليل_الموردين_${y}-${m}-${d}.xlsx`);
}


