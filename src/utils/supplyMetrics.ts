import { DashboardKPIs, PurchaseOrder, VendorKPI } from '../types/supply';

export function getTodayMidnight(): Date {
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  return now;
}

export function parseISODateMidnight(dateStr: string): Date | null {
  if (!dateStr) return null;
  const match = dateStr.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]) - 1;
    const day = Number(match[3]);
    const parsed = new Date(year, month, day);
    if (!Number.isNaN(parsed.getTime())) {
      parsed.setHours(0, 0, 0, 0);
      return parsed;
    }
  }
  const fallback = new Date(dateStr);
  if (Number.isNaN(fallback.getTime())) return null;
  fallback.setHours(0, 0, 0, 0);
  return fallback;
}

/**
 * Positive = days remaining, 0 = due today, Negative = days overdue
 */
export function getDaysDifferenceFromToday(dateStr: string): number | null {
  const target = parseISODateMidnight(dateStr);
  if (!target) return null;
  const today = getTodayMidnight();
  const diffMs = target.getTime() - today.getTime();
  return Math.round(diffMs / (1000 * 60 * 60 * 24));
}

export function isOrderOverdue(order: PurchaseOrder): boolean {
  if (order.status === 'مقبول / مكتمل' || order.status === 'مرفوض') {
    return false;
  }
  const diffDays = getDaysDifferenceFromToday(order.deliveryDate);
  return diffDays !== null && diffDays < 0;
}

export function isOrderDueSoon(order: PurchaseOrder): boolean {
  if (order.status === 'مقبول / مكتمل' || order.status === 'مرفوض') {
    return false;
  }
  const diffDays = getDaysDifferenceFromToday(order.deliveryDate);
  return diffDays !== null && diffDays >= 0 && diffDays <= 2;
}

export function isOrderDeliveredInFull(order: PurchaseOrder): boolean {
  return order.orderedQty > 0 && order.deliveredQty >= order.orderedQty;
}

export function getCompletionPercent(order: PurchaseOrder): number {
  if (!order.orderedQty || order.orderedQty <= 0) return 0;
  return Math.min(100, Math.round((order.deliveredQty / order.orderedQty) * 100));
}

export function calculateDashboardKPIs(orders: PurchaseOrder[]): DashboardKPIs {
  const totalPOs = orders.length;
  const openOrders = orders.filter((o) => o.status !== 'مقبول / مكتمل');
  const overdueCount = orders.filter(isOrderOverdue).length;
  const dueSoonCount = orders.filter(isOrderDueSoon).length;
  const underQCCount = orders.filter((o) => o.status === 'تحت فحص الجودة').length;
  const completedCount = orders.filter((o) => o.status === 'مقبول / مكتمل').length;
  const rejectedCount = orders.filter((o) => o.status === 'مرفوض').length;

  // Overall OTIF calculation:
  // Evaluated over orders that are completed OR already overdue OR rejected (due/actionable commitments)
  const evaluatedOrders = orders.filter((o) => {
    const diff = getDaysDifferenceFromToday(o.deliveryDate);
    return (
      o.status === 'مقبول / مكتمل' ||
      o.status === 'مرفوض' ||
      (diff !== null && diff < 0)
    );
  });

  const otifMetCount = evaluatedOrders.filter(
    (o) => o.status === 'مقبول / مكتمل' && isOrderDeliveredInFull(o)
  ).length;

  const overallOTIF =
    evaluatedOrders.length > 0
      ? Math.round((otifMetCount / evaluatedOrders.length) * 100)
      : orders.length > 0
      ? 100
      : 0;

  return {
    totalPOs,
    openPOs: openOrders.length,
    overdueCount,
    dueSoonCount,
    underQCCount,
    completedCount,
    rejectedCount,
    overallOTIF,
  };
}

export function calculateVendorKPIs(orders: PurchaseOrder[]): VendorKPI[] {
  const map = new Map<string, PurchaseOrder[]>();

  for (const order of orders) {
    const key = order.vendorName.trim() || 'مورد غير محدد';
    const existing = map.get(key) ?? [];
    existing.push(order);
    map.set(key, existing);
  }

  const results: VendorKPI[] = [];

  for (const [vendorName, vendorOrders] of map.entries()) {
    const totalPOs = vendorOrders.length;
    const openPOs = vendorOrders.filter((o) => o.status !== 'مقبول / مكتمل').length;
    const qcIssuesCount = vendorOrders.filter((o) => o.status === 'مرفوض').length;
    const delayedPOs = vendorOrders.filter(isOrderOverdue).length;

    const onTimePOs = vendorOrders.filter((o) => {
      if (o.status === 'مقبول / مكتمل') return true;
      if (o.status === 'مرفوض') return false;
      const diff = getDaysDifferenceFromToday(o.deliveryDate);
      return diff !== null && diff >= 0;
    }).length;

    const totalOrderedQty = vendorOrders.reduce((acc, o) => acc + (o.orderedQty || 0), 0);
    const totalDeliveredQty = vendorOrders.reduce((acc, o) => acc + (o.deliveredQty || 0), 0);

    // Vendor OTIF: on-time & full across completed, overdue, or rejected orders
    // If all orders are still upcoming/in-progress, measure based on non-delayed status
    const evaluated = vendorOrders.filter((o) => {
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
    }

    const phone = vendorOrders.find((o) => o.vendorPhone)?.vendorPhone ?? '';

    results.push({
      vendorName,
      vendorPhone: phone,
      totalPOs,
      openPOs,
      onTimePOs,
      delayedPOs,
      qcIssuesCount,
      totalOrderedQty,
      totalDeliveredQty,
      otifPercent,
    });
  }

  // Sort by delayed POs descending, then OTIF ascending (highlight attention-needed vendors first)
  return results.sort((a, b) => {
    if (b.delayedPOs !== a.delayedPOs) return b.delayedPOs - a.delayedPOs;
    if (a.otifPercent !== b.otifPercent) return a.otifPercent - b.otifPercent;
    return b.totalPOs - a.totalPOs;
  });
}

export function cleanPhoneForWhatsApp(phone: string): string {
  const digits = phone.replace(/[^\d]/g, '');
  if (!digits) return '';
  if (digits.startsWith('00')) return digits.slice(2);
  if (digits.startsWith('0') && digits.length === 11) {
    // Default Egyptian mobile format normalization when leading 0 is typed
    return `2${digits}`;
  }
  return digits;
}

export interface SmartFollowUpPayload {
  subject: string;
  body: string;
  shortMessage: string;
  tone: 'overdue' | 'soon' | 'normal';
  daysOverdue: number;
  remainingQty: number;
}

export function buildSmartFollowUpMessage(
  order: PurchaseOrder,
  contactPerson?: string
): SmartFollowUpPayload {
  const remainingQty =
    typeof order.remainingQty === 'number' && Number.isFinite(order.remainingQty)
      ? Math.max(0, order.remainingQty)
      : Math.max(0, order.orderedQty - order.deliveredQty);

  const diffDays = getDaysDifferenceFromToday(order.deliveryDate);
  const overdue = isOrderOverdue(order);
  const dueSoon = isOrderDueSoon(order);
  const daysOverdue = overdue && diffDays !== null ? Math.abs(diffDays) : 0;
  const tone: 'overdue' | 'soon' | 'normal' = overdue
    ? 'overdue'
    : dueSoon
    ? 'soon'
    : 'normal';

  const itemPart = order.itemNumber ? ` (بند ${order.itemNumber})` : '';
  const greeting = contactPerson
    ? `السادة / ${order.vendorName} — عناية أ/ ${contactPerson} المحترمين،`
    : `السادة / ${order.vendorName} المحترمين،`;

  const daysText =
    daysOverdue === 1
      ? 'يوم واحد'
      : daysOverdue === 2
      ? 'يومين'
      : `${daysOverdue} أيام`;

  const openingLine =
    tone === 'overdue'
      ? `تحية طيبة، نرجو إفادتنا عاجلاً بموقف توريد أمر الشراء رقم ${order.poNumber}${itemPart} المتأخر منذ ${daysText} عن موعد التسليم المقرر (${order.deliveryDate})، والمتبقي منه كمية ${remainingQty.toLocaleString('en-US')} وحدة، نظراً لأهميته القصوى لخطة الإنتاج.`
      : tone === 'soon'
      ? `تحية طيبة، نود التذكير الودي بقرب موعد تسليم أمر الشراء رقم ${order.poNumber}${itemPart} المقرر بتاريخ ${order.deliveryDate}، وتأكيد جاهزية شحن الكمية المتبقية (${remainingQty.toLocaleString('en-US')} وحدة) وفقاً للجدول المتفق عليه.`
      : `تحية طيبة، نرجو إفادتنا بآخر مستجدات موقف توريد أمر الشراء رقم ${order.poNumber}${itemPart} المقرر تسليمه بتاريخ ${order.deliveryDate}، وتأكيد التزامكم بالموعد للكمية المتبقية (${remainingQty.toLocaleString('en-US')} وحدة).`;

  const closingLine =
    tone === 'overdue'
      ? `نرجو تأكيد موعد الشحن أو وصول السيارة للمصنع في أقرب وقت لتجنب أي تأثير على خط إنتاج (${order.productionLine}).`
      : tone === 'soon'
      ? `نرجو تأكيد موعد الوصول المتوقع لبوابة الاستلام لإتمام ترتيبات الاستلام والفحص (${order.productionLine}).`
      : `شاكرين حسن تعاونكم ودعمكم المستمر لخطة إنتاج (${order.productionLine}).`;

  const detailsLines = [
    `• رقم أمر الشراء (PO): ${order.poNumber}${itemPart}`,
    `• الصنف: ${order.materialDesc} (${order.materialCode})`,
    `• الكمية المتبقية: ${remainingQty.toLocaleString('en-US')} من أصل ${order.orderedQty.toLocaleString('en-US')} وحدة`,
    `• تاريخ التسليم المقرر: ${order.deliveryDate}${tone === 'overdue' ? ` (متأخر ${daysText})` : ''}`,
    `• الحالة الحالية لدينا: ${order.status}`,
  ];

  const subjectPrefix =
    tone === 'overdue'
      ? `[عاجل - متأخر ${daysText}] `
      : tone === 'soon'
      ? `[تذكير استحقاق قريب] `
      : '';
  const subject = `${subjectPrefix}متابعة توريد أمر شراء رقم ${order.poNumber}${itemPart} - ${order.materialDesc}`;

  const body = [
    greeting,
    openingLine,
    ``,
    ...detailsLines,
    ``,
    closingLine,
    `وتفضلوا بقبول فائق الاحترام والتقدير،`,
    `إدارة المشتريات المحلية وسلاسل الإمداد`,
  ].join('\n');

  const shortMessage = [
    `السلام عليكم ورحمة الله وبركاته،`,
    greeting,
    ``,
    openingLine,
    ``,
    ...detailsLines,
    ``,
    closingLine,
    `شاكرين حسن تعاونكم.`,
  ].join('\n');

  return { subject, body, shortMessage, tone, daysOverdue, remainingQty };
}

export function buildWhatsAppUrl(
  order: PurchaseOrder,
  phoneOverride?: string,
  contactPerson?: string
): string {
  const phone = cleanPhoneForWhatsApp(phoneOverride || order.vendorPhone);
  const { shortMessage } = buildSmartFollowUpMessage(order, contactPerson);
  const encoded = encodeURIComponent(shortMessage);
  return phone ? `https://wa.me/${phone}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}

export function buildMailtoUrl(
  order: PurchaseOrder,
  emailOverride?: string,
  contactPerson?: string
): string {
  const recipientEmail = (emailOverride || order.vendorEmail || '').trim();
  const { subject, body } = buildSmartFollowUpMessage(order, contactPerson);
  return `mailto:${recipientEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export function buildEmailFollowUpTemplate(
  order: PurchaseOrder,
  emailOverride?: string,
  contactPerson?: string
): string {
  const recipientEmail = (emailOverride || order.vendorEmail || '').trim();
  const { subject, body } = buildSmartFollowUpMessage(order, contactPerson);

  return [
    ...(recipientEmail ? [`إلى: ${recipientEmail}`] : []),
    `الموضوع: ${subject}`,
    ``,
    body,
  ].join('\n');
}

export function formatArabicDateLabel(dateStr: string): string {
  const parsed = parseISODateMidnight(dateStr);
  if (!parsed) return dateStr || '—';
  const year = parsed.getFullYear();
  const month = String(parsed.getMonth() + 1).padStart(2, '0');
  const day = String(parsed.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatDueBadgeText(order: PurchaseOrder): {
  label: string;
  tone: 'overdue' | 'today' | 'soon' | 'normal' | 'done';
} {
  if (order.status === 'مقبول / مكتمل') {
    return { label: 'مكتمل', tone: 'done' };
  }
  if (order.status === 'مرفوض') {
    return { label: 'مطلوب استبدال', tone: 'overdue' };
  }
  const diff = getDaysDifferenceFromToday(order.deliveryDate);
  if (diff === null) return { label: 'بدون تاريخ', tone: 'normal' };
  if (diff < 0) {
    const abs = Math.abs(diff);
    return {
      label: abs === 1 ? 'متأخر يوم' : abs === 2 ? 'متأخر يومين' : `متأخر ${abs} أيام`,
      tone: 'overdue',
    };
  }
  if (diff === 0) return { label: 'مستحق اليوم', tone: 'today' };
  if (diff === 1) return { label: 'مستحق غداً', tone: 'soon' };
  if (diff === 2) return { label: 'خلال يومين', tone: 'soon' };
  return { label: `متبقي ${diff} أيام`, tone: 'normal' };
}
