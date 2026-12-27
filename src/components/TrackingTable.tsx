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
  SlidersHorizontal,
  Printer,
} from 'lucide-react';
import {
  POStatus,
  PO_STATUS_OPTIONS,
  ProductionLine,
  PurchaseOrder,
  VendorContact,
} from '../types/supply';
import {
  buildEmailFollowUpTemplate,
  buildWhatsAppUrl,
  formatDueBadgeText,
  getCompletionPercent,
  isOrderOverdue,
} from '../utils/supplyMetrics';
import { resolveOrderContact } from '../utils/vendorMatching';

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
  onCopySuccess: (message: string) => void;
}

const STATUS_SELECT_STYLES: Record<POStatus, string> = {
  'تم إصدار PO': 'border-slate-200 bg-slate-50 text-slate-700',
  'جاهز للشحن': 'border-sky-200 bg-sky-50 text-sky-800',
  'وصل البوابة / المخزن': 'border-indigo-200 bg-indigo-50 text-indigo-800',
  'تحت فحص الجودة': 'border-amber-200 bg-amber-50 text-amber-800',
  'مقبول / مكتمل': 'border-emerald-200 bg-emerald-50 text-emerald-800',
  مرفوض: 'border-rose-200 bg-rose-50 text-rose-800',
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
  onCopySuccess,
}) => {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    statusFilter !== 'all' ||
    lineFilter !== 'all' ||
    vendorFilter !== '' ||
    openOnly ||
    overdueOnly ||
    dueSoonOnly;

  const handleCopyEmail = async (
    order: PurchaseOrder,
    resolvedEmail: string,
    contactPerson: string
  ) => {
    const text = buildEmailFollowUpTemplate(order, resolvedEmail, contactPerson);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopiedId(order.id);
    onCopySuccess(
      resolvedEmail
        ? `تم نسخ نموذج البريد (${resolvedEmail}) لأمر الشراء ${order.poNumber}`
        : `تم نسخ نموذج البريد لأمر الشراء ${order.poNumber}`
    );
    window.setTimeout(() => {
      setCopiedId((prev) => (prev === order.id ? null : prev));
    }, 2000);
  };

  return (
    <section
      aria-label="جدول متابعة أوامر الشراء المحلية"
      className="overflow-hidden rounded-xl border border-slate-200 bg-white"
    >
      {/* Workspace Toolbar */}
      <div className="flex flex-col gap-3 border-b border-slate-200 p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-base font-bold text-slate-900">
            سجل أوامر الشراء
          </h2>
          <span className="text-xs text-slate-400" aria-hidden="true">
            ·
          </span>
          <span className="text-xs font-medium text-slate-500 tabular-nums">
            عرض {orders.length} من {totalCount} أمر شراء
          </span>
          {vendorFilter && (
            <button
              type="button"
              onClick={onClearVendorFilter}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-200"
            >
              <span>المورد: {vendorFilter}</span>
              <X className="h-3 w-3" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onDownloadTemplate}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/20"
          >
            <FileSpreadsheet className="h-4 w-4 text-emerald-700" />
            <span>تحميل نموذج Excel تجريبي</span>
          </button>

          <button
            type="button"
            onClick={onExportFiltered}
            disabled={orders.length === 0}
            className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/20"
          >
            <Download className="h-4 w-4 text-slate-600" />
            <span>تصدير التقرير</span>
          </button>

          <button
            type="button"
            onClick={onExportPDF}
            disabled={orders.length === 0}
            title="طباعة أو حفظ التقرير المصفّى كملف PDF"
            className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-rose-200 bg-rose-50/70 px-3 py-2 text-xs font-semibold text-rose-800 transition-colors hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/20"
          >
            <Printer className="h-4 w-4 text-rose-700" />
            <span>تصدير PDF</span>
          </button>

          <button
            type="button"
            onClick={onOpenAddModal}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-900 bg-white px-3 py-2 text-xs font-semibold text-slate-900 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/20"
          >
            <Plus className="h-4 w-4" />
            <span>إضافة أمر شراء</span>
          </button>

          <button
            type="button"
            onClick={onOpenResetDialog}
            title="إدارة البيانات وإعادة التعيين"
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/20"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">إعادة تعيين</span>
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col gap-3 border-b border-slate-100 bg-slate-50/70 p-4 lg:flex-row lg:items-center">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="بحث برقم PO، اسم المورد، كود أو وصف الخامة..."
            className="h-10 w-full rounded-lg border border-slate-200 bg-white pr-9 pl-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
            <SlidersHorizontal className="h-3.5 w-3.5 hidden sm:inline" />
          </div>

          <select
            aria-label="تصفية حسب الحالة"
            value={statusFilter}
            onChange={(e) => onStatusFilterChange(e.target.value)}
            className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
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
            className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
          >
            <option value="all">جميع خطوط الإنتاج</option>
            {availableLines.map((line: ProductionLine) => (
              <option key={line} value={line}>
                {line}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => onOverdueOnlyChange(!overdueOnly)}
            className={`inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/20 ${
              overdueOnly
                ? 'border-rose-300 bg-rose-600 text-white hover:bg-rose-700'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200'
            }`}
          >
            <AlertTriangle className="h-3.5 w-3.5" />
            <span>المتأخرة فقط</span>
          </button>

          {openOnly && (
            <button
              type="button"
              onClick={() => onOpenOnlyChange(false)}
              className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 bg-slate-900 px-3 text-xs font-semibold text-white transition-colors hover:bg-slate-800"
            >
              <span>المفتوحة فقط</span>
              <X className="h-3.5 w-3.5" />
            </button>
          )}

          {dueSoonOnly && (
            <button
              type="button"
              onClick={() => onDueSoonOnlyChange(false)}
              className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-amber-300 bg-amber-100 px-3 text-xs font-semibold text-amber-900 transition-colors hover:bg-amber-200"
            >
              <span>خلال 48 ساعة</span>
              <X className="h-3.5 w-3.5" />
            </button>
          )}

          {hasActiveFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              className="inline-flex h-10 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-2.5 text-xs font-semibold text-slate-500 transition-colors hover:bg-slate-200/60 hover:text-slate-800"
            >
              <span>مسح الفلاتر</span>
            </button>
          )}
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
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
              >
                مسح الفلاتر
              </button>
            )}
            {totalCount === 0 && (
              <button
                type="button"
                onClick={onLoadSampleOrders}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>تحميل 8 أوامر شراء تجريبية</span>
              </button>
            )}
            <button
              type="button"
              onClick={onOpenAddModal}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800"
            >
              <Plus className="h-4 w-4" />
              <span>إضافة أمر شراء</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="table-scroll overflow-x-auto scroll-smooth">
          <table className="w-full min-w-[1140px] border-collapse text-right">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/90 text-[11.5px] font-semibold text-slate-600">
                <th className="px-2.5 py-2.5 whitespace-nowrap">رقم PO</th>
                <th className="px-2.5 py-2.5 whitespace-nowrap">المورد وخط الإنتاج</th>
                <th className="px-2.5 py-2.5 whitespace-nowrap">الخامة / الصنف</th>
                <th className="px-2.5 py-2.5 whitespace-nowrap">نسبة التوريد</th>
                <th className="px-2.5 py-2.5 whitespace-nowrap">تاريخ التسليم</th>
                <th className="px-2.5 py-2.5 whitespace-nowrap">الحالة</th>
                <th className="px-2.5 py-2.5 text-center whitespace-nowrap">متابعة سريعة</th>
                <th className="px-2 py-2.5 text-center whitespace-nowrap">إجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-[13px]">
              {orders.map((order) => {
                const overdue = isOrderOverdue(order);
                const percent = getCompletionPercent(order);
                const dueMeta = formatDueBadgeText(order);
                const isCopied = copiedId === order.id;
                const contact = resolveOrderContact(order, vendors);

                const progressBarColor =
                  order.status === 'مرفوض'
                    ? 'bg-rose-500'
                    : percent >= 100
                    ? 'bg-emerald-600'
                    : overdue
                    ? 'bg-rose-500'
                    : 'bg-slate-800';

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
                    className={`transition-colors ${
                      overdue
                        ? 'bg-rose-50/40 hover:bg-rose-50/70'
                        : 'bg-white hover:bg-slate-50/80'
                    }`}
                  >
                    {/* PO Number */}
                    <td className="px-2.5 py-2.5 align-top whitespace-nowrap">
                      <div className="flex items-baseline gap-1 font-mono text-[13px] font-semibold text-slate-900 tabular-nums">
                        <span>{order.poNumber}</span>
                        {order.itemNumber && (
                          <span
                            title={`بند أمر الشراء: ${order.itemNumber}`}
                            className="rounded border border-slate-200 bg-slate-50 px-1 py-0 text-[10px] font-medium text-slate-600"
                          >
                            {order.itemNumber}
                          </span>
                        )}
                      </div>
                      <div
                        className={`mt-0.5 text-[11px] tabular-nums ${
                          contact.phone ? 'text-slate-600' : 'text-slate-400'
                        }`}
                        title={
                          contact.matchedVendor && contact.phone
                            ? `مطابق من دليل الموردين${contact.contactPerson ? ` · ${contact.contactPerson}` : ''}`
                            : contact.phone || 'غير مسجل في الدليل'
                        }
                      >
                        {contact.phone || 'بدون هاتف'}
                      </div>
                    </td>

                    {/* Vendor & Production Line (Unboxed clean metadata) */}
                    <td className="min-w-[165px] max-w-[215px] px-2.5 py-2.5 align-top">
                      <div
                        className="truncate text-[13px] font-semibold text-slate-900"
                        title={order.vendorName}
                      >
                        {order.vendorName}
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

                    {/* Material Code & Description */}
                    <td className="min-w-[195px] max-w-[265px] px-2.5 py-2.5 align-top">
                      <div
                        className="truncate text-[13px] font-medium text-slate-800"
                        title={order.materialDesc}
                      >
                        {order.materialDesc}
                      </div>
                      <div className="mt-1 flex items-center gap-1.5 overflow-hidden text-[11px] text-slate-500">
                        <span
                          title={`كود الخامة: ${order.materialCode}`}
                          className="inline-block shrink-0 whitespace-nowrap rounded border border-slate-200 bg-slate-100/90 px-1.5 py-0.5 font-mono text-[10.5px] font-medium leading-none text-slate-700 tabular-nums"
                        >
                          {order.materialCode}
                        </span>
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
                    <td className="w-[126px] px-2.5 py-2.5 align-top whitespace-nowrap">
                      <div className="flex items-baseline justify-between gap-1.5 text-[11px]">
                        <span className="font-mono font-semibold text-slate-800 tabular-nums">
                          {order.deliveredQty.toLocaleString('en-US')} /{' '}
                          {order.orderedQty.toLocaleString('en-US')}
                        </span>
                        <span className="font-mono text-slate-500 tabular-nums">
                          {percent}%
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${progressBarColor}`}
                          style={{ width: `${percent}%` }}
                        />
                      </div>
                    </td>

                    {/* Delivery Date & Overdue Indicator */}
                    <td className="px-2.5 py-2.5 align-top whitespace-nowrap">
                      <div
                        className={`font-mono text-[11.5px] font-semibold tabular-nums ${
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
                    <td className="px-2 py-2.5 align-top whitespace-nowrap">
                      <select
                        aria-label={`تحديث حالة أمر الشراء ${order.poNumber}`}
                        value={order.status}
                        onChange={(e) =>
                          onInlineStatusChange(order.id, e.target.value as POStatus)
                        }
                        className={`h-7 max-w-[145px] cursor-pointer rounded-md border px-1.5 text-[11.5px] font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-slate-900/15 ${STATUS_SELECT_STYLES[order.status]}`}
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

                    {/* Quick Vendor Follow-Up: Compact side-by-side WhatsApp & Copy Email */}
                    <td className="px-2 py-2.5 align-top whitespace-nowrap">
                      <div className="flex items-center justify-center gap-1">
                        <a
                          href={buildWhatsAppUrl(order, contact.phone)}
                          target="_blank"
                          rel="noopener noreferrer"
                          title={
                            contact.phone
                              ? `إرسال متابعة عاجلة عبر واتساب إلى ${contact.phone}`
                              : 'إرسال متابعة عبر واتساب (لا يوجد رقم مسجل بعد)'
                          }
                          className="inline-flex h-7 items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-800 transition-colors hover:bg-emerald-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/30"
                        >
                          <MessageCircle className="h-3.5 w-3.5 shrink-0" />
                          <span>واتساب</span>
                        </a>

                        <button
                          type="button"
                          onClick={() =>
                            handleCopyEmail(order, contact.email, contact.contactPerson)
                          }
                          title={
                            contact.email
                              ? `نسخ قالب بريد المتابعة (إلى: ${contact.email})`
                              : 'نسخ قالب بريد المتابعة'
                          }
                          className={`inline-flex h-7 cursor-pointer items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/20 ${
                            isCopied
                              ? 'border-emerald-300 bg-emerald-600 text-white'
                              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          {isCopied ? (
                            <>
                              <Check className="h-3.5 w-3.5 shrink-0" />
                              <span>نُسخ</span>
                            </>
                          ) : (
                            <>
                              <Mail className="h-3.5 w-3.5 shrink-0" />
                              <span>إيميل</span>
                            </>
                          )}
                        </button>
                      </div>
                    </td>

                    {/* Edit / Delete */}
                    <td className="px-2 py-2.5 align-top whitespace-nowrap">
                      <div className="flex items-center justify-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => onEditOrder(order)}
                          title="تعديل أمر الشراء"
                          aria-label={`تعديل أمر الشراء ${order.poNumber}`}
                          className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/20"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteOrder(order)}
                          title="حذف أمر الشراء"
                          aria-label={`حذف أمر الشراء ${order.poNumber}`}
                          className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/20"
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
  );
};
