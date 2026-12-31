import React, { useState } from 'react';
import {
  Search,
  Download,
  FileSpreadsheet,
  Plus,
  RotateCcw,
  MessageCircle,
  Mail,
  Check,
  Pencil,
  Trash2,
  X,
  AlertTriangle,
  Printer,
  Layers,
  MessageSquareText,
  TrendingUp,
} from 'lucide-react';
import {
  POStatus,
  PO_STATUS_OPTIONS,
  ProductionLine,
  PurchaseOrder,
  VendorContact,
} from '../types/supply';
import {
  buildMailtoUrl,
  buildWhatsAppUrl,
  cleanPhoneForWhatsApp,
  formatDueBadgeText,
  getCompletionPercent,
  isOrderOverdue,
} from '../utils/supplyMetrics';
import { parseSapVendor, resolveOrderContact } from '../utils/vendorMatching';
import { PriceVarianceInfo, formatUnitPrice } from '../utils/priceVariance';

interface TrackingTableProps {
  orders: PurchaseOrder[];
  vendors: VendorContact[];
  totalCount: number;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  statusFilter: string;
  onStatusFilterChange: (value: string) => void;
  lineFilter: string;
  onLineFilterChange: (value: string) => void;
  availableLines: string[];
  vendorFilter: string;
  onClearVendorFilter: () => void;
  openOnly: boolean;
  onOpenOnlyChange: (value: boolean) => void;
  overdueOnly: boolean;
  onOverdueOnlyChange: (value: boolean) => void;
  dueSoonOnly: boolean;
  onDueSoonOnlyChange: (value: boolean) => void;
  priceIncreaseOnly: boolean;
  onPriceIncreaseOnlyChange: (value: boolean) => void;
  priceVariances: Map<string, PriceVarianceInfo>;
  prioritySortActive: boolean;
  onClearPrioritySort: () => void;
  onResetFilters: () => void;
  onInlineStatusChange: (id: string, status: POStatus) => void;
  onEditOrder: (order: PurchaseOrder) => void;
  onDeleteOrder: (order: PurchaseOrder) => void;
  onOpenAddModal: () => void;
  onDownloadTemplate: () => void;
  onExportFiltered: () => void;
  onExportPDF: () => void;
  onOpenResetDialog: () => void;
  onLoadSampleOrders: () => void;
  onLogFollowUp: (order: PurchaseOrder, channel: 'whatsapp' | 'email') => void;
  onOpenFollowUpModal: (
    order: PurchaseOrder,
    mode: 'whatsapp' | 'email',
    contact: { phone: string; email: string; contactPerson?: string }
  ) => void;
}

const STATUS_SELECT_STYLES: Record<POStatus, string> = {
  'تم إصدار PO': 'border-slate-200/80 bg-slate-50 text-slate-700',
  'جاهز للشحن': 'border-sky-200/70 bg-sky-50 text-sky-700',
  'وصل البوابة / المخزن': 'border-indigo-200/70 bg-indigo-50 text-indigo-700',
  'تحت فحص الجودة': 'border-amber-200/70 bg-amber-50 text-amber-700',
  'مقبول / مكتمل': 'border-emerald-200/70 bg-emerald-50 text-emerald-700',
  مرفوض: 'border-rose-200/70 bg-rose-50 text-rose-700',
};

export const TrackingTable: React.FC<TrackingTableProps> = ({
  orders,
  vendors,
  totalCount,
  searchQuery,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  lineFilter,
  onLineFilterChange,
  availableLines,
  vendorFilter,
  onClearVendorFilter,
  openOnly,
  onOpenOnlyChange,
  overdueOnly,
  onOverdueOnlyChange,
  dueSoonOnly,
  onDueSoonOnlyChange,
  priceIncreaseOnly,
  onPriceIncreaseOnlyChange,
  priceVariances,
  prioritySortActive,
  onClearPrioritySort,
  onResetFilters,
  onInlineStatusChange,
  onEditOrder,
  onDeleteOrder,
  onOpenAddModal,
  onDownloadTemplate,
  onExportFiltered,
  onExportPDF,
  onOpenResetDialog,
  onLoadSampleOrders,
  onLogFollowUp,
  onOpenFollowUpModal,
}) => {
  const [sentEmailId, setSentEmailId] = useState<string | null>(null);

  const priceIncreaseCount = priceVariances.size;

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    statusFilter !== 'all' ||
    lineFilter !== 'all' ||
    vendorFilter !== '' ||
    openOnly ||
    overdueOnly ||
    dueSoonOnly ||
    priceIncreaseOnly ||
    prioritySortActive;

  const markEmailSentFeedback = (orderId: string) => {
    setSentEmailId(orderId);
    window.setTimeout(() => {
      setSentEmailId((prev) => (prev === orderId ? null : prev));
    }, 1800);
  };

  return (
    <div className="space-y-4">
      {/* Cohesive Rounded Search & Filter Toolbar Card */}
      <section
        aria-label="أدوات البحث والتصفية"
        className="rounded-2xl border border-slate-200/70 bg-white p-3.5 shadow-sm"
      >
        <div className="flex flex-col gap-2.5 xl:flex-row xl:items-center">
          {/* Search Bar */}
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="بحث برقم PO، اسم المورد، كود أو وصف الخامة..."
              className="h-10 w-full rounded-xl border border-slate-200/80 bg-slate-50/70 pr-10 pl-3 text-[13px] text-slate-900 placeholder:text-slate-400 transition-colors focus:border-indigo-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/15"
            />
          </div>

          {/* Dropdowns & Quick Filter Pills */}
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="تصفية حسب الحالة"
              value={statusFilter}
              onChange={(e) => onStatusFilterChange(e.target.value)}
              className="h-10 cursor-pointer rounded-xl border border-slate-200/80 bg-white px-3 text-xs font-semibold text-slate-700 transition-colors hover:border-slate-300 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/15"
            >
              <option value="all">جميع الحالات</option>
              {PO_STATUS_OPTIONS.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>

            <select
              aria-label="تصفية حسب خط الإنتاج"
              value={lineFilter}
              onChange={(e) => onLineFilterChange(e.target.value)}
              className="h-10 cursor-pointer rounded-xl border border-slate-200/80 bg-white px-3 text-xs font-semibold text-slate-700 transition-colors hover:border-slate-300 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/15"
            >
              <option value="all">جميع خطوط الإنتاج</option>
              {availableLines.map((line: ProductionLine) => (
                <option key={line} value={line}>
                  {line}
                </option>
              ))}
            </select>

            <div className="h-5 w-px bg-slate-200 hidden sm:block" aria-hidden="true" />

            {/* Quick Filter Pill: Open Only */}
            <button
              type="button"
              onClick={() => onOpenOnlyChange(!openOnly)}
              aria-pressed={openOnly}
              className={`inline-flex h-10 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl border px-3 text-xs font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/25 ${
                openOnly
                  ? 'border-indigo-600 bg-indigo-600 text-white shadow-xs hover:bg-indigo-700'
                  : 'border-slate-200/80 bg-slate-50/70 text-slate-700 hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700'
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              <span>المفتوحة فقط</span>
            </button>

            {/* Quick Filter Pill: Overdue Only */}
            <button
              type="button"
              onClick={() => onOverdueOnlyChange(!overdueOnly)}
              aria-pressed={overdueOnly}
              className={`inline-flex h-10 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl border px-3 text-xs font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/25 ${
                overdueOnly
                  ? 'border-rose-600 bg-rose-600 text-white shadow-xs hover:bg-rose-700'
                  : 'border-slate-200/80 bg-slate-50/70 text-slate-700 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700'
              }`}
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              <span>المتأخرة فقط</span>
            </button>

            {/* Quick Filter Pill: Price Increase Radar */}
            <button
              type="button"
              onClick={() => onPriceIncreaseOnlyChange(!priceIncreaseOnly)}
              aria-pressed={priceIncreaseOnly}
              title="عرض أوامر الشراء التي شهدت زيادة سعر بنسبة 5% أو أكثر عن الأمر السابق لنفس الخامة"
              className={`inline-flex h-10 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl border px-3 text-xs font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/25 ${
                priceIncreaseOnly
                  ? 'border-amber-500 bg-amber-500 text-white shadow-xs hover:bg-amber-600'
                  : 'border-slate-200/80 bg-slate-50/70 text-slate-700 hover:border-amber-300 hover:bg-amber-50 hover:text-amber-800'
              }`}
            >
              <TrendingUp className="h-3.5 w-3.5" />
              <span>زيادة سعر</span>
              {priceIncreaseCount > 0 && (
                <span
                  className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold leading-none tabular-nums ${
                    priceIncreaseOnly
                      ? 'bg-white/25 text-white'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {priceIncreaseCount}
                </span>
              )}
            </button>

            {dueSoonOnly && (
              <button
                type="button"
                onClick={() => onDueSoonOnlyChange(false)}
                className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl border border-amber-300 bg-amber-50 px-3 text-xs font-semibold text-amber-800 transition-colors hover:bg-amber-100"
              >
                <span>خلال 48 ساعة</span>
                <X className="h-3.5 w-3.5" />
              </button>
            )}

            {prioritySortActive && (
              <button
                type="button"
                onClick={onClearPrioritySort}
                title="مرتب حسب الأعلى تأخيراً وقيمة"
                className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl border border-indigo-200 bg-indigo-50 px-3 text-xs font-semibold text-indigo-700 transition-colors hover:bg-indigo-100"
              >
                <span>أولوية التأخير</span>
                <X className="h-3.5 w-3.5" />
              </button>
            )}

            {hasActiveFilters && (
              <button
                type="button"
                onClick={onResetFilters}
                className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-xl px-2.5 text-xs font-semibold text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
              >
                <span>مسح الكل</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Main PO Tracking Table Card */}
      <section
        id="tracking-table-section"
        aria-label="جدول متابعة أوامر الشراء المحلية"
        className="scroll-mt-20 overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-sm"
      >
        {/* Clean Table Header */}
        <div className="flex flex-col gap-3 border-b border-slate-200/70 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-[15px] font-bold text-slate-900">
              سجل أوامر الشراء
            </h2>
            <span className="text-slate-300" aria-hidden="true">
              ·
            </span>
            <span className="text-xs font-medium text-slate-500 tabular-nums">
              عرض {orders.length} من {totalCount} أمر
            </span>
            {vendorFilter && (
              <button
                type="button"
                onClick={onClearVendorFilter}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700 transition-colors hover:bg-indigo-100"
              >
                <span>المورد: {vendorFilter}</span>
                <X className="h-3 w-3" />
              </button>
            )}
          </div>

          {/* Primary dark Add button + Clean Ghost/Outline Icon Buttons */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={onOpenAddModal}
              className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl bg-slate-900 px-3.5 text-xs font-semibold text-white shadow-xs transition-all hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/30"
            >
              <Plus className="h-4 w-4" />
              <span>إضافة أمر شراء</span>
            </button>

            <div className="mx-1 hidden h-5 w-px bg-slate-200 sm:block" aria-hidden="true" />

            <button
              type="button"
              onClick={onExportFiltered}
              disabled={orders.length === 0}
              title="تصدير التقرير إلى Excel"
              aria-label="تصدير التقرير إلى Excel"
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200/80 bg-white px-2.5 text-xs font-semibold text-slate-600 transition-colors hover:border-emerald-200 hover:bg-emerald-50 hover:text-emerald-700 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Download className="h-4 w-4" />
              <span className="hidden md:inline">Excel</span>
            </button>

            <button
              type="button"
              onClick={onExportPDF}
              disabled={orders.length === 0}
              title="تصدير التقرير إلى PDF"
              aria-label="تصدير التقرير إلى PDF"
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200/80 bg-white px-2.5 text-xs font-semibold text-slate-600 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Printer className="h-4 w-4" />
              <span className="hidden md:inline">PDF</span>
            </button>

            <button
              type="button"
              onClick={onDownloadTemplate}
              title="تحميل نموذج Excel تجريبي"
              aria-label="تحميل نموذج Excel تجريبي"
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200/80 bg-white px-2.5 text-xs font-semibold text-slate-600 transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
            >
              <FileSpreadsheet className="h-4 w-4" />
              <span className="hidden xl:inline">نموذج</span>
            </button>

            <button
              type="button"
              onClick={onOpenResetDialog}
              title="إدارة البيانات وإعادة التعيين"
              aria-label="إدارة البيانات وإعادة التعيين"
              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-transparent text-slate-400 transition-colors hover:border-slate-200 hover:bg-slate-50 hover:text-slate-700"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Data Table */}
        {orders.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <p className="text-sm font-semibold text-slate-700">
              {totalCount === 0
                ? 'لا توجد أوامر شراء مسجلة حالياً'
                : 'لا توجد نتائج مطابقة لمعايير البحث أو التصفية'}
            </p>
            <p className="mt-1.5 max-w-md text-xs text-slate-500">
              {totalCount === 0
                ? 'قم باستيراد ملف SAP (Excel/CSV) أو أضف أمر شراء يدوياً لبدء المتابعة.'
                : 'جرب تعديل كلمات البحث أو مسح الفلاتر النشطة لعرض جميع السجلات.'}
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={onResetFilters}
                  className="cursor-pointer rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
                >
                  مسح الفلاتر
                </button>
              )}
              {totalCount === 0 && (
                <button
                  type="button"
                  onClick={onLoadSampleOrders}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>تحميل 8 أوامر شراء تجريبية</span>
                </button>
              )}
              <button
                type="button"
                onClick={onOpenAddModal}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800"
              >
                <Plus className="h-4 w-4" />
                <span>إضافة أمر شراء</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="table-scroll overflow-x-auto scroll-smooth">
            <table className="w-full min-w-[960px] border-collapse text-right">
              <thead>
                <tr className="border-b border-slate-200/80 bg-slate-50/80 text-[11.5px] font-semibold text-slate-500">
                  <th className="px-3.5 py-3 whitespace-nowrap">رقم PO</th>
                  <th className="px-3 py-3 whitespace-nowrap">المورد وخط الإنتاج</th>
                  <th className="px-3 py-3 whitespace-nowrap">الخامة / الصنف</th>
                  <th className="px-3 py-3 whitespace-nowrap">نسبة التوريد</th>
                  <th className="px-3 py-3 whitespace-nowrap">تاريخ التسليم</th>
                  <th className="px-2.5 py-3 whitespace-nowrap">الحالة</th>
                  <th className="px-2.5 py-3 text-center whitespace-nowrap">تواصل</th>
                  <th className="px-2.5 py-3 text-center whitespace-nowrap">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-[13px]">
                {orders.map((order) => {
                  const overdue = isOrderOverdue(order);
                  const percent = getCompletionPercent(order);
                  const dueMeta = formatDueBadgeText(order);
                  const isEmailMarked = sentEmailId === order.id;
                  const contact = resolveOrderContact(order, vendors);
                  const hasPhone = Boolean(cleanPhoneForWhatsApp(contact.phone));
                  const hasEmail = Boolean(contact.email.trim());
                  const logCount = order.activityLog?.length ?? 0;
                  const priceVariance = priceVariances.get(order.id);

                  const progressBarColor =
                    order.status === 'مرفوض'
                      ? 'bg-rose-500'
                      : percent >= 100
                      ? 'bg-emerald-500'
                      : overdue
                      ? 'bg-rose-500'
                      : 'bg-indigo-600';

                  const dueTextColor =
                    dueMeta.tone === 'overdue'
                      ? 'text-rose-700 font-semibold'
                      : dueMeta.tone === 'today' || dueMeta.tone === 'soon'
                      ? 'text-amber-700 font-semibold'
                      : dueMeta.tone === 'done'
                      ? 'text-emerald-700 font-medium'
                      : 'text-slate-500';

                  return (
                    <tr
                      key={order.id}
                      className={`transition-colors duration-150 ${
                        overdue
                          ? 'bg-rose-50/30 hover:bg-rose-50/60'
                          : 'odd:bg-white even:bg-slate-50/35 hover:bg-slate-50/90'
                      }`}
                    >
                      {/* PO Number + Item Badge + Phone */}
                      <td className="px-3.5 py-3 align-middle whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[13px] font-bold text-slate-900 tabular-nums">
                            {order.poNumber}
                          </span>
                          {order.itemNumber && (
                            <span
                              title={`بند أمر الشراء: ${order.itemNumber}`}
                              className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold leading-none text-slate-600 tabular-nums"
                            >
                              {order.itemNumber}
                            </span>
                          )}
                        </div>
                        <div
                          className={`mt-1 text-[11px] leading-none tabular-nums ${
                            contact.phone ? 'text-slate-500' : 'text-slate-400'
                          }`}
                          title={
                            contact.matchedVendor && contact.phone
                              ? `مطابق من دليل الموردين${contact.contactPerson ? ` · ${contact.contactPerson}` : ''}`
                              : contact.phone || 'غير مسجل في الدليل'
                          }
                        >
                          <span dir="ltr" className="inline-block">
                            {contact.phone || 'بدون هاتف'}
                          </span>
                        </div>
                      </td>

                      {/* Vendor & Production Line */}
                      <td className="min-w-[180px] max-w-[240px] px-3 py-3 align-middle">
                        <div
                          className="truncate text-[13px] font-semibold text-slate-900"
                          title={parseSapVendor(order.vendorName).name}
                        >
                          {parseSapVendor(order.vendorName).name}
                        </div>
                        <div
                          className="mt-0.5 truncate text-[11px] text-slate-500"
                          title={[
                            `خط / مصنع: ${order.productionLine}`,
                            order.storageLocation ? `مخزن: ${order.storageLocation}` : '',
                            order.materialGroup ? `مجموعة: ${order.materialGroup}` : '',
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        >
                          خط: {order.productionLine}
                          {order.storageLocation && ` · ${order.storageLocation}`}
                          {order.materialGroup && ` · ${order.materialGroup}`}
                        </div>
                      </td>

                      {/* Material Description + Pill Code Badge */}
                      <td className="min-w-[205px] max-w-[290px] px-3 py-3 align-middle">
                        <div
                          className="truncate text-[13px] font-medium text-slate-800"
                          title={order.materialDesc}
                        >
                          {order.materialDesc}
                        </div>
                        <div className="mt-1 flex items-center gap-1.5 overflow-hidden">
                          <span
                            title={`كود الخامة: ${order.materialCode}`}
                            className="inline-block shrink-0 whitespace-nowrap rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium leading-none text-slate-700 tabular-nums"
                          >
                            {order.materialCode}
                          </span>
                          {priceVariance && (
                            <span
                              title={`السعر السابق: ${formatUnitPrice(priceVariance.previousUnitPrice)} ${priceVariance.currency} ← السعر الحالي: ${formatUnitPrice(priceVariance.currentUnitPrice)} ${priceVariance.currency} (أمر سابق: ${priceVariance.previousPoNumber})`}
                              className="inline-flex shrink-0 cursor-help items-center gap-0.5 whitespace-nowrap rounded-md border border-amber-200/90 bg-amber-50 px-1.5 py-0.5 text-[10.5px] font-bold leading-none text-amber-800 tabular-nums"
                            >
                              <span aria-hidden="true">▲</span>
                              <span>+{priceVariance.increasePercent}%</span>
                            </span>
                          )}
                          {order.notes && (
                            <span
                              className="min-w-0 truncate text-[11px] text-slate-500"
                              title={order.notes}
                            >
                              {order.notes}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Delivered / Ordered Progress Bar */}
                      <td className="w-[132px] px-3 py-3 align-middle whitespace-nowrap">
                        <div className="flex items-baseline justify-between gap-2 text-[11.5px]">
                          <span className="font-semibold text-slate-800 tabular-nums">
                            {order.deliveredQty.toLocaleString('en-US')} /{' '}
                            {order.orderedQty.toLocaleString('en-US')}
                          </span>
                          <span className="text-[11px] font-medium text-slate-500 tabular-nums">
                            {percent}%
                          </span>
                        </div>
                        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${progressBarColor}`}
                            style={{ width: `${percent}%` }}
                          />
                        </div>
                      </td>

                      {/* Delivery Date */}
                      <td className="px-3 py-3 align-middle whitespace-nowrap">
                        <div
                          className={`text-[12px] font-semibold tabular-nums ${
                            overdue ? 'text-rose-700' : 'text-slate-800'
                          }`}
                        >
                          {order.deliveryDate}
                        </div>
                        <div className={`mt-0.5 text-[11px] ${dueTextColor}`}>
                          {dueMeta.label}
                        </div>
                      </td>

                      {/* Inline Status Dropdown */}
                      <td className="px-2.5 py-3 align-middle whitespace-nowrap">
                        <select
                          aria-label={`تحديث حالة أمر الشراء ${order.poNumber}`}
                          value={order.status}
                          onChange={(e) =>
                            onInlineStatusChange(order.id, e.target.value as POStatus)
                          }
                          className={`h-8 max-w-[148px] cursor-pointer rounded-lg border px-2 text-[11.5px] font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-500/20 ${STATUS_SELECT_STYLES[order.status]}`}
                        >
                          {PO_STATUS_OPTIONS.map((status) => (
                            <option
                              key={status}
                              value={status}
                              className="bg-white text-slate-900"
                            >
                              {status}
                            </option>
                          ))}
                        </select>
                      </td>

                      {/* Compact Circular Smart Follow-Up Icon Buttons (WhatsApp & Email) */}
                      <td className="px-2.5 py-3 align-middle whitespace-nowrap">
                        <div className="flex items-center justify-center gap-1.5">
                          {hasPhone ? (
                            <a
                              href={buildWhatsAppUrl(order, contact.phone, contact.contactPerson)}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={() => onLogFollowUp(order, 'whatsapp')}
                              aria-label="متابعة عبر واتساب برسالة ذكية"
                              title={`إرسال رسالة واتساب ذكية (${contact.phone})`}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-emerald-200/70 bg-emerald-50 text-emerald-700 transition-all hover:border-emerald-600 hover:bg-emerald-600 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/30"
                            >
                              <MessageCircle className="h-3.5 w-3.5" />
                            </a>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                onOpenFollowUpModal(order, 'whatsapp', {
                                  phone: contact.phone,
                                  email: contact.email,
                                  contactPerson: contact.contactPerson,
                                })
                              }
                              aria-label="عرض ونسخ رسالة واتساب الذكية"
                              title="بدون رقم مسجل — اضغط لعرض ونسخ رسالة واتساب الجاهزة"
                              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-dashed border-emerald-300 bg-emerald-50/70 text-emerald-700 transition-all hover:border-emerald-600 hover:bg-emerald-600 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/30"
                            >
                              <MessageCircle className="h-3.5 w-3.5" />
                            </button>
                          )}

                          {hasEmail ? (
                            <a
                              href={buildMailtoUrl(order, contact.email, contact.contactPerson)}
                              onClick={() => {
                                onLogFollowUp(order, 'email');
                                markEmailSentFeedback(order.id);
                              }}
                              aria-label="إرسال بريد متابعة ذكي"
                              title={`إرسال بريد إلكتروني ذكي (${contact.email})`}
                              className={`inline-flex h-8 w-8 items-center justify-center rounded-full border transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/30 ${
                                isEmailMarked
                                  ? 'border-emerald-600 bg-emerald-600 text-white'
                                  : 'border-indigo-200/70 bg-indigo-50 text-indigo-700 hover:border-indigo-600 hover:bg-indigo-600 hover:text-white'
                              }`}
                            >
                              {isEmailMarked ? (
                                <Check className="h-3.5 w-3.5" />
                              ) : (
                                <Mail className="h-3.5 w-3.5" />
                              )}
                            </a>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                onOpenFollowUpModal(order, 'email', {
                                  phone: contact.phone,
                                  email: contact.email,
                                  contactPerson: contact.contactPerson,
                                })
                              }
                              aria-label="عرض ونسخ رسالة بريد المتابعة الذكية"
                              title="بدون بريد مسجل — اضغط لعرض ونسخ رسالة البريد الجاهزة"
                              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-dashed border-indigo-300 bg-indigo-50/70 text-indigo-700 transition-all hover:border-indigo-600 hover:bg-indigo-600 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/30"
                            >
                              <Mail className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </td>

                      {/* Edit / Timeline Indicator / Delete */}
                      <td className="px-2.5 py-3 align-middle whitespace-nowrap">
                        <div className="flex items-center justify-center gap-0.5">
                          {logCount > 0 && (
                            <button
                              type="button"
                              onClick={() => onEditOrder(order)}
                              title={`سجل المتابعة: ${logCount} ${logCount === 1 ? 'ملاحظة' : logCount === 2 ? 'ملاحظتان' : 'ملاحظات'} — اضغط للعرض`}
                              aria-label={`عرض سجل المتابعة (${logCount})`}
                              className="inline-flex h-7 cursor-pointer items-center gap-0.5 rounded-md border border-indigo-200/70 bg-indigo-50 px-1.5 text-[10.5px] font-bold text-indigo-700 transition-colors hover:bg-indigo-100 tabular-nums"
                            >
                              <MessageSquareText className="h-3 w-3 shrink-0" />
                              <span>{logCount}</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onEditOrder(order)}
                            title="تعديل أمر الشراء وعرض سجل المتابعة"
                            aria-label={`تعديل أمر الشراء ${order.poNumber}`}
                            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/20"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteOrder(order)}
                            title="حذف أمر الشراء"
                            aria-label={`حذف أمر الشراء ${order.poNumber}`}
                            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/20"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
