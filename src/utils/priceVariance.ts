import { PurchaseOrder } from '../types/supply';
import {
  getEffectiveCurrency,
  getEffectiveDocumentDate,
  getEffectiveNetValue,
} from './monthlyReport';

export interface PriceVarianceInfo {
  orderId: string;
  materialCode: string;
  currentUnitPrice: number;
  previousUnitPrice: number;
  increasePercent: number;
  currency: string;
  previousPoNumber: string;
  previousDate: string;
}

const MIN_INCREASE_PERCENT = 5;

function normalizeMaterialKey(code: string): string {
  const cleaned = String(code || '').trim().toUpperCase();
  if (!cleaned || cleaned === '—' || cleaned === '-') return '';
  return cleaned;
}

export function getOrderUnitPrice(order: PurchaseOrder): {
  unitPrice: number;
  currency: string;
} | null {
  if (!Number.isFinite(order.orderedQty) || order.orderedQty <= 0) {
    return null;
  }
  const netValue = getEffectiveNetValue(order);
  if (netValue === null || !Number.isFinite(netValue) || netValue <= 0) {
    return null;
  }
  const unitPrice = netValue / order.orderedQty;
  if (!Number.isFinite(unitPrice) || unitPrice <= 0) {
    return null;
  }
  return {
    unitPrice,
    currency: getEffectiveCurrency(order),
  };
}

/**
 * Compares each PO line's unit price against the previous historical unit price
 * for the exact same Material code & currency (chronologically by documentDate,
 * falling back to deliveryDate, then PO number / item number).
 * Returns a map of order.id -> PriceVarianceInfo for increases >= 5%.
 */
export function calculatePriceVariances(
  orders: PurchaseOrder[],
  thresholdPercent: number = MIN_INCREASE_PERCENT
): Map<string, PriceVarianceInfo> {
  const variances = new Map<string, PriceVarianceInfo>();
  const groups = new Map<
    string,
    Array<{
      order: PurchaseOrder;
      docDate: string;
      unitPrice: number;
      currency: string;
    }>
  >();

  for (const order of orders) {
    const matKey = normalizeMaterialKey(order.materialCode);
    if (!matKey) continue;

    const priceData = getOrderUnitPrice(order);
    if (!priceData) continue;

    const groupKey = `${matKey}__${priceData.currency}`;
    const list = groups.get(groupKey) ?? [];
    list.push({
      order,
      docDate: getEffectiveDocumentDate(order),
      unitPrice: priceData.unitPrice,
      currency: priceData.currency,
    });
    groups.set(groupKey, list);
  }

  for (const entries of groups.values()) {
    if (entries.length < 2) continue;

    // Sort oldest -> newest so each record compares against its prior historical order
    entries.sort((a, b) => {
      const dateCmp = (a.docDate || '9999-99-99').localeCompare(b.docDate || '9999-99-99');
      if (dateCmp !== 0) return dateCmp;
      const poCmp = (a.order.poNumber || '').localeCompare(b.order.poNumber || '', 'en', {
        numeric: true,
      });
      if (poCmp !== 0) return poCmp;
      const itemCmp = (a.order.itemNumber || '').localeCompare(b.order.itemNumber || '', 'en', {
        numeric: true,
      });
      if (itemCmp !== 0) return itemCmp;
      return (a.order.updatedAt || '').localeCompare(b.order.updatedAt || '');
    });

    for (let i = 1; i < entries.length; i += 1) {
      const current = entries[i];
      const previous = entries[i - 1];

      if (previous.unitPrice <= 0) continue;

      const increasePercent =
        ((current.unitPrice - previous.unitPrice) / previous.unitPrice) * 100;

      if (increasePercent >= thresholdPercent) {
        variances.set(current.order.id, {
          orderId: current.order.id,
          materialCode: current.order.materialCode,
          currentUnitPrice: current.unitPrice,
          previousUnitPrice: previous.unitPrice,
          increasePercent: Math.round(increasePercent * 10) / 10,
          currency: current.currency,
          previousPoNumber: previous.order.poNumber,
          previousDate: previous.docDate,
        });
      }
    }
  }

  return variances;
}

export function formatUnitPrice(value: number): string {
  if (!Number.isFinite(value)) return '0';
  if (value >= 100) {
    return value.toLocaleString('en-US', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    });
  }
  return value.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 3,
  });
}
