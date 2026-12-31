import {
  ActivityLogEntry,
  ClosedPOItem,
  ImportSummary,
  PurchaseOrder,
} from '../types/supply';
import { getDaysDifferenceFromToday, isOrderDeliveredInFull } from './supplyMetrics';

export interface MonthlyKPIs {
  uniquePOCount: number;
  totalLines: number;
  totalValueEGP: number;
  averagePOValueEGP: number;
  closedLinesCount: number;
  closedLinesPercent: number;
  deliveredQtyPercent: number;
  totalOrderedQty: number;
  totalDeliveredQty: number;
  otherCurrencies: Array<{ currency: string; total: number; linesCount: number }>;
  missingValueLinesCount: number;
}

export interface MonthlyVendorSummary {
  vendorName: string;
  uniquePOCount: number;
  linesCount: number;
  totalOrderedQty: number;
  totalDeliveredQty: number;
  closedLinesCount: number;
  totalValueEGP: number;
  otherCurrencies: Array<{ currency: string; total: number }>;
  deliveryPercent: number;
}

export interface MonthlyTrendPoint {
  yearMonth: string;
  label: string;
  shortLabel: string;
  uniquePOCount: number;
  totalLines: number;
  totalValueEGP: number;
  otifPercent: number;
}

export function getCurrentYearMonth(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function formatMonthLabelArabic(yearMonth: string): string {
  const match = yearMonth.match(/^(\d{4})-(\d{2})$/);
  if (!match) return yearMonth;
  const year = Number(match[1]);
  const monthIdx = Number(match[2]) - 1;
  const date = new Date(year, monthIdx, 1);
  try {
    return new Intl.DateTimeFormat('ar-EG', {
      month: 'long',
      year: 'numeric',
    }).format(date);
  } catch {
    return yearMonth;
  }
}

export function shiftYearMonth(yearMonth: string, deltaMonths: number): string {
  const match = yearMonth.match(/^(\d{4})-(\d{2})$/);
  if (!match) return getCurrentYearMonth();
  const date = new Date(Number(match[1]), Number(match[2]) - 1 + deltaMonths, 1);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

function parseNumericToken(token: string): number | null {
  const cleaned = token.replace(/[\u00a0\s]/g, '').trim();
  if (!cleaned) return null;

  let normalized = cleaned;
  const lastComma = cleaned.lastIndexOf(',');
  const lastDot = cleaned.lastIndexOf('.');
  if (lastComma > -1 && lastDot > -1) {
    if (lastComma > lastDot) {
      normalized = cleaned.replace(/\./g, '').replace(',', '.');
    } else {
      normalized = cleaned.replace(/,/g, '');
    }
  } else if (lastComma > -1) {
    const decimals = cleaned.length - lastComma - 1;
    normalized = decimals === 3 ? cleaned.replace(/,/g, '') : cleaned.replace(',', '.');
  }

  const num = Number(normalized);
  return Number.isFinite(num) && num >= 0 ? num : null;
}

/**
 * Extracts numeric value and optional 3-letter currency from legacy notes text
 * such as "بند: 10 · القيمة: 1,750 EGP" or "القيمة: 25,400.50 ج.م".
 */
export function extractValueFromNotes(notes: string): {
  value: number | null;
  currency: string | null;
} {
  if (!notes) return { value: null, currency: null };
  const match = notes.match(
    /(?:القيمة|قيمة(?:\s+الأمر)?)\s*[:\-]?\s*([0-9][0-9.,]*)\s*([A-Za-z]{3})?/i
  );
  if (!match) return { value: null, currency: null };
  return {
    value: parseNumericToken(match[1]),
    currency: match[2] ? match[2].toUpperCase() : null,
  };
}

export function getEffectiveDocumentDate(order: PurchaseOrder): string {
  if (order.documentDate && /^\d{4}-\d{2}-\d{2}/.test(order.documentDate)) {
    return order.documentDate.slice(0, 10);
  }
  return order.deliveryDate ? order.deliveryDate.slice(0, 10) : '';
}

export function getEffectiveNetValue(order: PurchaseOrder): number | null {
  if (typeof order.netValue === 'number' && Number.isFinite(order.netValue)) {
    return order.netValue;
  }
  return extractValueFromNotes(order.notes).value;
}

export function getEffectiveCurrency(order: PurchaseOrder): string {
  if (order.currency && order.currency.trim() !== '') {
    const upper = order.currency.trim().toUpperCase();
    if (upper === 'LE' || upper === 'L.E' || upper === 'L.E.' || upper === 'ج.م' || upper === 'جنيه') {
      return 'EGP';
    }
    return upper;
  }
  const fromNotes = extractValueFromNotes(order.notes).currency;
  if (fromNotes) {
    return fromNotes;
  }
  return 'EGP';
}

export function isOrderClosed(order: PurchaseOrder): boolean {
  const remaining =
    typeof order.remainingQty === 'number'
      ? order.remainingQty
      : Math.max(0, order.orderedQty - order.deliveredQty);
  return order.status === 'مقبول / مكتمل' || (order.orderedQty > 0 && remaining <= 0);
}

export function getOrdersForMonth(
  orders: PurchaseOrder[],
  yearMonth: string
): PurchaseOrder[] {
  return orders.filter((order) => {
    const docDate = getEffectiveDocumentDate(order);
    return docDate.startsWith(yearMonth);
  });
}

export function calculateMonthlyKPIs(orders: PurchaseOrder[]): MonthlyKPIs {
  const uniquePOs = new Set<string>();
  const egpPOs = new Set<string>();
  let totalValueEGP = 0;
  let closedLinesCount = 0;
  let totalOrderedQty = 0;
  let totalDeliveredQty = 0;
  let missingValueLinesCount = 0;

  const otherCurrencyMap = new Map<string, { total: number; linesCount: number }>();

  orders.forEach((order) => {
    const poKey = order.poNumber.trim();
    if (poKey) uniquePOs.add(poKey);

    totalOrderedQty += order.orderedQty || 0;
    totalDeliveredQty += order.deliveredQty || 0;

    if (isOrderClosed(order)) {
      closedLinesCount += 1;
    }

    const value = getEffectiveNetValue(order);
    const currency = getEffectiveCurrency(order);

    if (value === null) {
      missingValueLinesCount += 1;
    } else if (currency === 'EGP') {
      totalValueEGP += value;
      if (poKey) egpPOs.add(poKey);
    } else {
      const prev = otherCurrencyMap.get(currency) ?? { total: 0, linesCount: 0 };
      otherCurrencyMap.set(currency, {
        total: prev.total + value,
        linesCount: prev.linesCount + 1,
      });
    }
  });

  const totalLines = orders.length;
  const closedLinesPercent =
    totalLines > 0 ? Math.round((closedLinesCount / totalLines) * 100) : 0;
  const deliveredQtyPercent =
    totalOrderedQty > 0
      ? Math.min(100, Math.round((totalDeliveredQty / totalOrderedQty) * 100))
      : 0;
  const averagePOValueEGP =
    egpPOs.size > 0
      ? totalValueEGP / egpPOs.size
      : uniquePOs.size > 0
      ? totalValueEGP / uniquePOs.size
      : 0;

  return {
    uniquePOCount: uniquePOs.size,
    totalLines,
    totalValueEGP,
    averagePOValueEGP,
    closedLinesCount,
    closedLinesPercent,
    deliveredQtyPercent,
    totalOrderedQty,
    totalDeliveredQty,
    otherCurrencies: Array.from(otherCurrencyMap.entries()).map(([currency, info]) => ({
      currency,
      total: info.total,
      linesCount: info.linesCount,
    })),
    missingValueLinesCount,
  };
}

export function groupMonthlyOrdersByVendor(
  orders: PurchaseOrder[]
): MonthlyVendorSummary[] {
  const map = new Map<
    string,
    {
      vendorName: string;
      poSet: Set<string>;
      linesCount: number;
      totalOrderedQty: number;
      totalDeliveredQty: number;
      closedLinesCount: number;
      totalValueEGP: number;
      otherCurr: Map<string, number>;
    }
  >();

  orders.forEach((order) => {
    const key = order.vendorName || 'مورد غير محدد';
    let entry = map.get(key);
    if (!entry) {
      entry = {
        vendorName: key,
        poSet: new Set<string>(),
        linesCount: 0,
        totalOrderedQty: 0,
        totalDeliveredQty: 0,
        closedLinesCount: 0,
        totalValueEGP: 0,
        otherCurr: new Map<string, number>(),
      };
      map.set(key, entry);
    }

    if (order.poNumber) entry.poSet.add(order.poNumber.trim());
    entry.linesCount += 1;
    entry.totalOrderedQty += order.orderedQty || 0;
    entry.totalDeliveredQty += order.deliveredQty || 0;
    if (isOrderClosed(order)) entry.closedLinesCount += 1;

    const value = getEffectiveNetValue(order);
    const currency = getEffectiveCurrency(order);
    if (value !== null) {
      if (currency === 'EGP') {
        entry.totalValueEGP += value;
      } else {
        entry.otherCurr.set(currency, (entry.otherCurr.get(currency) ?? 0) + value);
      }
    }
  });

  return Array.from(map.values())
    .map((entry) => ({
      vendorName: entry.vendorName,
      uniquePOCount: entry.poSet.size,
      linesCount: entry.linesCount,
      totalOrderedQty: entry.totalOrderedQty,
      totalDeliveredQty: entry.totalDeliveredQty,
      closedLinesCount: entry.closedLinesCount,
      totalValueEGP: entry.totalValueEGP,
      otherCurrencies: Array.from(entry.otherCurr.entries()).map(([currency, total]) => ({
        currency,
        total,
      })),
      deliveryPercent:
        entry.totalOrderedQty > 0
          ? Math.min(100, Math.round((entry.totalDeliveredQty / entry.totalOrderedQty) * 100))
          : 0,
    }))
    .sort((a, b) => b.totalValueEGP - a.totalValueEGP || b.uniquePOCount - a.uniquePOCount);
}

const SAP_AUTO_NOTE_PREFIXES = ['بند:', 'وحدة:', 'PR:', 'القيمة:'];

function extractManualNoteSegments(notes: string): string[] {
  if (!notes || !notes.trim()) return [];
  return notes
    .split('·')
    .map((s) => s.trim())
    .filter(
      (segment) =>
        segment.length > 0 &&
        !SAP_AUTO_NOTE_PREFIXES.some((prefix) => segment.startsWith(prefix))
    );
}

/**
 * Compares incoming SAP PO rows against existing Firestore orders, preserves manual notes
 * and vendor phone/email contact fields, and builds the post-import summary diff.
 */
export function reconcileIncomingOrders(
  existingOrders: PurchaseOrder[],
  incomingOrders: PurchaseOrder[],
  fileName: string,
  mode: 'merge' | 'replace',
  skippedDeletedCount: number
): { mergedOrders: PurchaseOrder[]; summary: ImportSummary } {
  const existingMap = new Map<string, PurchaseOrder>();
  existingOrders.forEach((o) => existingMap.set(o.id, o));

  let closedCount = 0;
  let updatedCount = 0;
  let newCount = 0;
  let unchangedCount = 0;
  let preservedDetailsCount = 0;
  const closedOrders: ClosedPOItem[] = [];

  const mergedOrders: PurchaseOrder[] = incomingOrders.map((incoming) => {
    const existing = existingMap.get(incoming.id);
    if (!existing) {
      newCount += 1;
      return incoming;
    }

    // Preserve user-entered phone/email & manual notes when incoming row doesn't specify them
    let preservedAny = false;
    const incomingPhone = incoming.vendorPhone?.trim() || '';
    const finalPhone = incomingPhone || existing.vendorPhone || '';
    if (!incomingPhone && existing.vendorPhone) {
      preservedAny = true;
    }

    const incomingEmail = incoming.vendorEmail?.trim() || '';
    const finalEmail = incomingEmail || existing.vendorEmail || undefined;
    if (!incomingEmail && existing.vendorEmail) {
      preservedAny = true;
    }

    const manualSegments = extractManualNoteSegments(existing.notes);
    let finalNotes = incoming.notes || '';
    if (manualSegments.length > 0) {
      const missingManual = manualSegments.filter(
        (seg) => !finalNotes.includes(seg)
      );
      if (missingManual.length > 0) {
        finalNotes = finalNotes
          ? `${finalNotes} · ${missingManual.join(' · ')}`
          : missingManual.join(' · ');
        preservedAny = true;
      }
    } else if (!finalNotes && existing.notes) {
      finalNotes = existing.notes;
      preservedAny = true;
    }

    if (preservedAny) {
      preservedDetailsCount += 1;
    }

    // Preserve existing structured fields if incoming row lacks them
    const finalDocumentDate = incoming.documentDate || existing.documentDate;
    const finalNetValue =
      typeof incoming.netValue === 'number' ? incoming.netValue : existing.netValue;
    const finalCurrency = incoming.currency || existing.currency;

    const existingRemaining =
      typeof existing.remainingQty === 'number'
        ? existing.remainingQty
        : Math.max(0, existing.orderedQty - existing.deliveredQty);
    const incomingRemaining =
      typeof incoming.remainingQty === 'number'
        ? incoming.remainingQty
        : Math.max(0, incoming.orderedQty - incoming.deliveredQty);

    const wasOpen =
      existing.status !== 'مقبول / مكتمل' &&
      !(existing.orderedQty > 0 && existingRemaining <= 0);
    const isNowClosed =
      incoming.status === 'مقبول / مكتمل' ||
      (incoming.orderedQty > 0 && incomingRemaining <= 0);

    const qtyOrDateChanged =
      incoming.deliveredQty !== existing.deliveredQty ||
      incomingRemaining !== existingRemaining ||
      incoming.deliveryDate !== existing.deliveryDate;

    const preservedLog: ActivityLogEntry[] = Array.isArray(existing.activityLog)
      ? [...existing.activityLog]
      : [];

    if (wasOpen && isNowClosed) {
      closedCount += 1;
      closedOrders.push({
        id: incoming.id,
        poNumber: incoming.poNumber,
        itemNumber: incoming.itemNumber,
        vendorName: incoming.vendorName,
        materialDesc: incoming.materialDesc,
        orderedQty: incoming.orderedQty,
        deliveredQty: incoming.deliveredQty,
      });
      preservedLog.unshift({
        id: `sap_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        text: `تم إغلاق البند بالكامل عبر تحديث SAP (${incoming.deliveredQty.toLocaleString('en-US')} / ${incoming.orderedQty.toLocaleString('en-US')})`,
        type: 'تحديث SAP',
        createdAt: new Date().toISOString(),
        author: 'استيراد SAP',
      });
    } else if (qtyOrDateChanged) {
      updatedCount += 1;
      const changes: string[] = [];
      if (incoming.deliveredQty !== existing.deliveredQty) {
        changes.push(
          `المورد: ${existing.deliveredQty.toLocaleString('en-US')} ← ${incoming.deliveredQty.toLocaleString('en-US')}`
        );
      }
      if (incoming.deliveryDate !== existing.deliveryDate) {
        changes.push(
          `التسليم: ${existing.deliveryDate || '—'} ← ${incoming.deliveryDate || '—'}`
        );
      }
      preservedLog.unshift({
        id: `sap_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        text: `تحديث من شيت SAP${changes.length > 0 ? ` (${changes.join(' · ')})` : ''}`,
        type: 'تحديث SAP',
        createdAt: new Date().toISOString(),
        author: 'استيراد SAP',
      });
    } else {
      unchangedCount += 1;
    }

    return {
      ...incoming,
      vendorCode: incoming.vendorCode || existing.vendorCode,
      vendorPhone: finalPhone,
      vendorEmail: finalEmail,
      notes: finalNotes,
      documentDate: finalDocumentDate,
      netValue: finalNetValue,
      currency: finalCurrency,
      activityLog: preservedLog.slice(0, 100),
    };
  });

  return {
    mergedOrders,
    summary: {
      fileName,
      mode,
      closedCount,
      updatedCount,
      newCount,
      skippedDeletedCount,
      unchangedCount,
      preservedDetailsCount,
      closedOrders,
    },
  };
}

function formatShortMonthLabelArabic(yearMonth: string): string {
  const match = yearMonth.match(/^(\d{4})-(\d{2})$/);
  if (!match) return yearMonth;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, 1);
  try {
    return new Intl.DateTimeFormat('ar-EG', {
      month: 'short',
      year: '2-digit',
    }).format(date);
  } catch {
    return yearMonth;
  }
}

/**
 * Computes Month-over-Month trend points for the last N months present in the user's POs.
 * Returned chronologically (oldest -> newest) for clean chart progression.
 */
export function calculateMonthlyTrends(
  orders: PurchaseOrder[],
  maxMonths: number = 6
): MonthlyTrendPoint[] {
  const monthBuckets = new Map<string, PurchaseOrder[]>();

  for (const order of orders) {
    const d = getEffectiveDocumentDate(order);
    if (!d || !/^\d{4}-\d{2}/.test(d)) continue;
    const ym = d.slice(0, 7);
    const list = monthBuckets.get(ym) ?? [];
    list.push(order);
    monthBuckets.set(ym, list);
  }

  const lastMonths = Array.from(monthBuckets.keys())
    .sort((a, b) => b.localeCompare(a))
    .slice(0, maxMonths)
    .reverse();

  return lastMonths.map((yearMonth) => {
    const bucket = monthBuckets.get(yearMonth) ?? [];
    const kpis = calculateMonthlyKPIs(bucket);

    // Monthly OTIF%: evaluated over closed, rejected, or past-due PO lines
    const evaluated = bucket.filter((o) => {
      const diff = getDaysDifferenceFromToday(o.deliveryDate);
      return (
        o.status === 'مقبول / مكتمل' ||
        o.status === 'مرفوض' ||
        (diff !== null && diff < 0)
      );
    });

    let otifPercent = 100;
    if (evaluated.length > 0) {
      const compliant = evaluated.filter(
        (o) => o.status === 'مقبول / مكتمل' && isOrderDeliveredInFull(o)
      ).length;
      otifPercent = Math.round((compliant / evaluated.length) * 100);
    } else if (bucket.length === 0) {
      otifPercent = 0;
    }

    return {
      yearMonth,
      label: formatMonthLabelArabic(yearMonth),
      shortLabel: formatShortMonthLabelArabic(yearMonth),
      uniquePOCount: kpis.uniquePOCount,
      totalLines: kpis.totalLines,
      totalValueEGP: Math.round(kpis.totalValueEGP),
      otifPercent,
    };
  });
}
