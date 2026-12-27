import {
  DashboardKPIs,
  PurchaseOrder,
  VendorContact,
  VendorKPI,
} from '../types/supply';
import {
  getDaysDifferenceFromToday,
  isOrderOverdue,
} from './supplyMetrics';
import { getEffectiveCurrency, getEffectiveNetValue } from './monthlyReport';
import { resolveOrderContact } from './vendorMatching';

export interface ProcurementContextSnapshot {
  generatedAt: string;
  summary: {
    totalLineItems: number;
    uniquePOs: number;
    openPOs: number;
    overdueCount: number;
    dueSoonCount: number;
    underQCCount: number;
    rejectedCount: number;
    completedCount: number;
    overallOTIFPercent: number;
  };
  topOverduePOs: Array<{
    poNumber: string;
    itemNumber?: string;
    vendorName: string;
    vendorPhone?: string;
    materialCode: string;
    materialDesc: string;
    productionLine: string;
    remainingQty: number;
    deliveryDate: string;
    daysOverdue: number;
    status: string;
    netValueEGP: number | null;
    currency: string;
  }>;
  topDelayedVendors: Array<{
    vendorName: string;
    vendorPhone?: string;
    totalPOs: number;
    openPOs: number;
    delayedPOs: number;
    qcIssuesCount: number;
    onTimePOs: number;
    otifPercent: number;
  }>;
}

/**
 * Builds a concise live JSON snapshot from the authenticated user's current
 * Firestore POs and Vendor Directory to ground the procurement AI assistant.
 */
export function buildProcurementContextSnapshot(
  orders: PurchaseOrder[],
  vendors: VendorContact[],
  kpis: DashboardKPIs,
  vendorKPIs: VendorKPI[]
): ProcurementContextSnapshot {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');

  const uniquePOSet = new Set<string>();
  orders.forEach((o) => {
    if (o.poNumber) uniquePOSet.add(o.poNumber.trim());
  });

  const overdueList = orders
    .filter(isOrderOverdue)
    .map((order) => {
      const diff = getDaysDifferenceFromToday(order.deliveryDate) ?? 0;
      const daysOverdue = Math.max(1, Math.abs(diff));
      const remainingQty =
        typeof order.remainingQty === 'number'
          ? order.remainingQty
          : Math.max(0, order.orderedQty - order.deliveredQty);
      const contact = resolveOrderContact(order, vendors);
      const val = getEffectiveNetValue(order);
      const curr = getEffectiveCurrency(order);

      return {
        poNumber: order.poNumber,
        itemNumber: order.itemNumber,
        vendorName: order.vendorName,
        vendorPhone: contact.phone || undefined,
        materialCode: order.materialCode,
        materialDesc: order.materialDesc.slice(0, 120),
        productionLine: order.productionLine,
        remainingQty,
        deliveryDate: order.deliveryDate,
        daysOverdue,
        status: order.status,
        netValueEGP: val !== null ? Math.round(val * 100) / 100 : null,
        currency: curr,
      };
    })
    .sort((a, b) => b.daysOverdue - a.daysOverdue || b.remainingQty - a.remainingQty)
    .slice(0, 15);

  // vendorKPIs is already sorted by delays/QC issues desc and OTIF asc
  const topDelayedVendors = vendorKPIs.slice(0, 10).map((v) => {
    const contact = resolveOrderContact(
      {
        id: '',
        poNumber: '',
        vendorName: v.vendorName,
        vendorPhone: v.vendorPhone,
        materialCode: '',
        materialDesc: '',
        productionLine: '',
        orderedQty: 0,
        deliveredQty: 0,
        deliveryDate: '',
        status: 'تم إصدار PO',
        notes: '',
        updatedAt: '',
      },
      vendors
    );

    return {
      vendorName: v.vendorName,
      vendorPhone: contact.phone || undefined,
      totalPOs: v.totalPOs,
      openPOs: v.openPOs,
      delayedPOs: v.delayedPOs,
      qcIssuesCount: v.qcIssuesCount,
      onTimePOs: v.onTimePOs,
      otifPercent: v.otifPercent,
    };
  });

  return {
    generatedAt: `${y}-${m}-${d}`,
    summary: {
      totalLineItems: kpis.totalPOs,
      uniquePOs: uniquePOSet.size,
      openPOs: kpis.openPOs,
      overdueCount: kpis.overdueCount,
      dueSoonCount: kpis.dueSoonCount,
      underQCCount: kpis.underQCCount,
      rejectedCount: kpis.rejectedCount,
      completedCount: kpis.completedCount,
      overallOTIFPercent: kpis.overallOTIF,
    },
    topOverduePOs: overdueList,
    topDelayedVendors,
  };
}
