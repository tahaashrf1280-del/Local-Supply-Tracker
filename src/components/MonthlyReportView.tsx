import React, { useMemo } from 'react';
import {
  Calendar,
  ChevronRight,
  ChevronLeft,
  FileSpreadsheet,
  Printer,
  Package,
  Banknote,
  Calculator,
  CheckCircle2,
  Layers,
  Building2,
  RotateCcw,
} from 'lucide-react';
import { PurchaseOrder } from '../types/supply';
import {
  MonthlyKPIs,
  MonthlyVendorSummary,
  formatMonthLabelArabic,
  getCurrentYearMonth,
  getEffectiveCurrency,
  getEffectiveDocumentDate,
  getEffectiveNetValue,
  isOrderClosed,
  shiftYearMonth,
} from '../utils/monthlyReport';

export type MonthlyViewMode = 'lines' | 'vendors';

interface MonthlyReportViewProps {
  selectedMonth: string;
  onMonthChange: (yearMonth: string) => void;
  vendorFilter: string;
  onVendorFilterChange: (vendor: string) => void;
  plantFilter: string;
  onPlantFilterChange: (plant: string) => void;
  viewMode: MonthlyViewMode;
  onViewModeChange: (mode: MonthlyViewMode) => void;
  monthOrdersAll: PurchaseOrder[];
  filteredOrders: PurchaseOrder[];
  kpis: MonthlyKPIs;
  vendorSummaries: MonthlyVendorSummary[];
  availableMonths: string[];
  onExportExcel: () => void;
  onExportPDF: () => void;
}

function formatMoney(val: number): string {
  return val.toLocaleString('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
}

export const MonthlyReportView: React.FC<MonthlyReportViewProps> = ({
  selectedMonth,
  onMonthChange,
  vendorFilter,
  onVendorFilterChange,
  plantFilter,
  onPlantFilterChange,
  viewMode,
  onViewModeChange,
  monthOrdersAll,
  filteredOrders,
  kpis,
  vendorSummaries,
  availableMonths,
  onExportExcel,
  onExportPDF,
}) => {
  const monthLabel = formatMonthLabelArabic(selectedMonth);
  const currentMonth = getCurrentYearMonth();
  const isCurrentMonth = selectedMonth === currentMonth;

  const availableVendors = useMemo(() => {
    const set = new Set<string>();
    monthOrdersAll.forEach((o) => {
      if (o.vendorName) set.add(o.vendorName);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'ar'));
  }, [monthOrdersAll]);

  const availablePlants = useMemo(() => {
    const set = new Set<string>();
    monthOrdersAll.forEach((o) => {
      if (o.productionLine) set.add(o.productionLine);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'ar'));
  }, [monthOrdersAll]);

  const hasActiveFilters = vendorFilter !== 'all' || plantFilter !== 'all';

  return (
    <div className="space-y-4">
      {/* Controls & Export Toolbar */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          {/* Month / Year selector */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
              <Calendar className="h-4 w-4" />
            </span>

            <div className="flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5">
              <button
                type="button"
                onClick={() => onMonthChange(shiftYearMonth(selectedMonth, -1))}
                title="الشهر السابق"
                aria-label="الشهر السابق"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-slate-600 transition-colors hover:bg-white hover:text-slate-900"
              >
                <ChevronRight className="h-4 w-4" />
              </button>

              <input
                type="month"
                value={selectedMonth}
                onChange={(e) => {
                  if (e.target.value) onMonthChange(e.target.value);
                }}
                aria-label="اختر الشهر والسنة"
                className="h-8 bg-transparent px-2 font-mono text-xs font-semibold text-slate-900 focus:outline-none"
              />

              <button
                type="button"
                onClick={() => onMonthChange(shiftYearMonth(selectedMonth, 1))}
                title="الشهر التالي"
                aria-label="الشهر التالي"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-slate-600 transition-colors hover:bg-white hover:text-slate-900"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
            </div>

            <span className="text-sm font-bold text-slate-900">{monthLabel}</span>

            {!isCurrentMonth && (
              <button
                type="button"
                onClick={() => onMonthChange(currentMonth)}
                className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
              >
                <RotateCcw className="h-3 w-3" />
                <span>الشهر الحالي</span>
              </button>
            )}
          </div>

          {/* Export buttons */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onExportExcel}
              disabled={filteredOrders.length === 0}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <FileSpreadsheet className="h-4 w-4 shrink-0" />
              <span>تصدير تقرير الشهر Excel</span>
            </button>
            <button
              type="button"
              onClick={onExportPDF}
              disabled={filteredOrders.length === 0}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg bg-slate-900 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Printer className="h-4 w-4 shrink-0" />
              <span>تصدير تقرير الشهر PDF</span>
            </button>
          </div>
        </div>

        {/* Filters & View Mode row */}
        <div className="mt-3.5 flex flex-col gap-3 border-t border-slate-100 pt-3.5 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={vendorFilter}
              onChange={(e) => onVendorFilterChange(e.target.value)}
              aria-label="تصفية حسب المورد"
              className="h-8.5 max-w-[260px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-slate-400 focus:outline-none"
            >
              <option value="all">جميع الموردين ({availableVendors.length})</option>
              {availableVendors.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>

            <select
              value={plantFilter}
              onChange={(e) => onPlantFilterChange(e.target.value)}
              aria-label="تصفية حسب الخط أو المصنع"
              className="h-8.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-slate-400 focus:outline-none"
            >
              <option value="all">جميع الخطوط / المصانع ({availablePlants.length})</option>
              {availablePlants.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  onVendorFilterChange('all');
                  onPlantFilterChange('all');
                }}
                className="cursor-pointer rounded-md px-2 py-1 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-50"
              >
                مسح الفلاتر
              </button>
            )}
          </div>

          {/* View Mode toggle */}
          <div className="inline-flex shrink-0 self-start rounded-lg border border-slate-200 bg-slate-50 p-0.5 md:self-auto">
            <button
              type="button"
              onClick={() => onViewModeChange('lines')}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                viewMode === 'lines'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              <span>تفاصيل البنود</span>
            </button>
            <button
              type="button"
              onClick={() => onViewModeChange('vendors')}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                viewMode === 'vendors'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <Building2 className="h-3.5 w-3.5" />
              <span>تجميع حسب المورد</span>
            </button>
          </div>
        </div>
      </section>

      {/* 4 Summary KPI Cards */}
      <section
        aria-label="ملخص مؤشرات أوامر الشراء الشهرية"
        className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
      >
        {/* Unique POs */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>عدد أوامر الشراء</span>
            <Package className="h-4 w-4 text-slate-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-extrabold text-slate-900 tabular-nums">
            {kpis.uniquePOCount}
          </div>
          <p className="mt-1 text-[11px] text-slate-500">
            إجمالي البنود:{' '}
            <strong className="font-mono text-slate-700 tabular-nums">
              {kpis.totalLines}
            </strong>{' '}
            بند صادر في {monthLabel}
          </p>
        </div>

        {/* Total Value in EGP */}
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-emerald-800">
            <span>إجمالي قيمة الأوامر بالجنيه</span>
            <Banknote className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="font-mono text-2xl font-extrabold text-emerald-800 tabular-nums">
              {formatMoney(kpis.totalValueEGP)}
            </span>
            <span className="text-xs font-bold text-emerald-700">ج.م</span>
          </div>
          <p className="mt-1 text-[11px] text-emerald-800/80">
            {kpis.otherCurrencies.length > 0 ? (
              <span>
                عملات أخرى:{' '}
                {kpis.otherCurrencies
                  .map((c) => `${formatMoney(c.total)} ${c.currency}`)
                  .join(' · ')}
              </span>
            ) : kpis.missingValueLinesCount > 0 ? (
              <span>
                {kpis.missingValueLinesCount} بند بدون قيمة مسجلة في الشيت
              </span>
            ) : (
              <span>شامل جميع الأوامر المقوّمة بالجنيه (EGP)</span>
            )}
          </p>
        </div>

        {/* Average PO Value */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>متوسط قيمة الأمر</span>
            <Calculator className="h-4 w-4 text-slate-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="font-mono text-2xl font-extrabold text-slate-900 tabular-nums">
              {formatMoney(kpis.averagePOValueEGP)}
            </span>
            <span className="text-xs font-semibold text-slate-500">ج.م</span>
          </div>
          <p className="mt-1 text-[11px] text-slate-500">
            متوسط القيمة لكل أمر شراء فريد (PO)
          </p>
        </div>

        {/* Delivered / Closed % */}
        <div className="rounded-xl border border-sky-200 bg-sky-50/50 p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-sky-900">
            <span>نسبة ما تم توريده / إغلاقه</span>
            <CheckCircle2 className="h-4 w-4 text-sky-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-extrabold text-sky-800 tabular-nums">
              {kpis.deliveredQtyPercent}%
            </span>
            <span className="text-[11px] font-semibold text-sky-700">
              من الكمية
            </span>
          </div>
          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-sky-100">
            <div
              className="h-full rounded-full bg-sky-600 transition-all"
              style={{ width: `${kpis.deliveredQtyPercent}%` }}
            />
          </div>
          <p className="mt-1 text-[11px] text-sky-900/80">
            بنود مغلقة:{' '}
            <strong className="font-mono tabular-nums">
              {kpis.closedLinesCount}/{kpis.totalLines}
            </strong>{' '}
            ({kpis.closedLinesPercent}%)
          </p>
        </div>
      </section>

      {/* Main Breakdown Table */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              {viewMode === 'lines'
                ? `بنود أوامر الشراء الصادرة في ${monthLabel}`
                : `توزيع أوامر الشراء حسب المورد — ${monthLabel}`}
            </h2>
            <p className="text-[11px] text-slate-500">
              معتمد على تاريخ إصدار المستند (<span className="font-mono">Document Date</span>)
              مع استخراج تلقائي للقيمة من الملاحظات للسجلات القديمة
            </p>
          </div>
          <span className="rounded-md bg-slate-100 px-2.5 py-1 font-mono text-xs font-semibold text-slate-700 tabular-nums">
            {viewMode === 'lines'
              ? `${filteredOrders.length} بند`
              : `${vendorSummaries.length} مورد`}
          </span>
        </div>

        {filteredOrders.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-4 py-14 text-center">
            <Calendar className="h-9 w-9 text-slate-300" />
            <p className="mt-3 text-sm font-bold text-slate-700">
              لا توجد أوامر شراء صادرة في {monthLabel}
            </p>
            <p className="mt-1 max-w-md text-xs text-slate-500">
              جرّب اختيار شهر آخر من الأعلى أو استيراد شيت SAP حديث يحتوي على عمود{' '}
              <span className="font-mono">Document Date</span>.
            </p>
            {availableMonths.length > 0 && (
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                <span className="text-xs font-semibold text-slate-500">
                  أشهر بها بيانات:
                </span>
                {availableMonths.slice(0, 6).map((ym) => (
                  <button
                    key={ym}
                    type="button"
                    onClick={() => onMonthChange(ym)}
                    className="cursor-pointer rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-xs font-semibold text-slate-700 transition-colors hover:border-slate-300 hover:bg-white"
                  >
                    {formatMonthLabelArabic(ym)} ({ym})
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : viewMode === 'lines' ? (
          <div className="table-scroll overflow-x-auto">
            <table className="w-full min-w-[960px] border-collapse text-right text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                  <th className="px-3 py-2.5 whitespace-nowrap">رقم PO</th>
                  <th className="px-3 py-2.5 whitespace-nowrap">تاريخ المستند</th>
                  <th className="min-w-[180px] px-3 py-2.5">المورد</th>
                  <th className="px-3 py-2.5 whitespace-nowrap">خط / مصنع</th>
                  <th className="min-w-[200px] px-3 py-2.5">الخامة / الصنف</th>
                  <th className="px-3 py-2.5 whitespace-nowrap">المورد / المطلوب</th>
                  <th className="px-3 py-2.5 whitespace-nowrap">القيمة</th>
                  <th className="px-3 py-2.5 whitespace-nowrap">الحالة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredOrders.map((order) => {
                  const docDate = getEffectiveDocumentDate(order);
                  const val = getEffectiveNetValue(order);
                  const curr = getEffectiveCurrency(order);
                  const closed = isOrderClosed(order);
                  const pct =
                    order.orderedQty > 0
                      ? Math.min(100, Math.round((order.deliveredQty / order.orderedQty) * 100))
                      : 0;

                  return (
                    <tr key={order.id} className="transition-colors hover:bg-slate-50/70">
                      <td className="px-3 py-2.5 font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                        {order.poNumber}
                        {order.itemNumber && (
                          <span className="mr-1 text-[10px] font-normal text-slate-500">
                            /{order.itemNumber}
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-slate-600 tabular-nums whitespace-nowrap">
                        {docDate}
                      </td>
                      <td
                        className="max-w-[220px] truncate px-3 py-2.5 font-medium text-slate-800"
                        title={order.vendorName}
                      >
                        {order.vendorName}
                      </td>
                      <td className="px-3 py-2.5 text-slate-600 whitespace-nowrap">
                        {order.productionLine}
                      </td>
                      <td className="max-w-[260px] px-3 py-2.5">
                        <span className="inline-block rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-700 whitespace-nowrap">
                          {order.materialCode}
                        </span>
                        <div
                          className="mt-0.5 truncate text-slate-700"
                          title={order.materialDesc}
                        >
                          {order.materialDesc}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 font-mono tabular-nums whitespace-nowrap">
                        <span className="font-semibold text-slate-900">
                          {order.deliveredQty.toLocaleString('en-US')}
                        </span>
                        <span className="mx-1 text-slate-400">/</span>
                        <span className="text-slate-600">
                          {order.orderedQty.toLocaleString('en-US')}
                        </span>
                        <span className="mr-1.5 text-[10px] text-slate-500">({pct}%)</span>
                      </td>
                      <td className="px-3 py-2.5 font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                        {val !== null ? (
                          <span>
                            {formatMoney(val)}{' '}
                            <span className="text-[10px] font-medium text-slate-500">
                              {curr === 'EGP' ? 'ج.م' : curr}
                            </span>
                          </span>
                        ) : (
                          <span className="font-sans text-[11px] font-normal text-slate-400">
                            —
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <span
                          className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                            closed
                              ? 'bg-emerald-50 text-emerald-800'
                              : order.status === 'مرفوض'
                              ? 'bg-rose-50 text-rose-800'
                              : order.status === 'تحت فحص الجودة'
                              ? 'bg-amber-50 text-amber-800'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {order.status}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-slate-200 bg-slate-50 font-bold text-slate-900">
                  <td colSpan={5} className="px-3 py-2.5 text-xs">
                    الإجمالي ({kpis.uniquePOCount} أمر شراء فريد · {kpis.totalLines} بند)
                  </td>
                  <td className="px-3 py-2.5 font-mono tabular-nums whitespace-nowrap">
                    {kpis.totalDeliveredQty.toLocaleString('en-US')} /{' '}
                    {kpis.totalOrderedQty.toLocaleString('en-US')}{' '}
                    <span className="text-[10px] font-semibold text-sky-700">
                      ({kpis.deliveredQtyPercent}%)
                    </span>
                  </td>
                  <td className="px-3 py-2.5 font-mono text-emerald-800 tabular-nums whitespace-nowrap">
                    {formatMoney(kpis.totalValueEGP)}{' '}
                    <span className="text-[10px] font-bold">ج.م</span>
                  </td>
                  <td className="px-3 py-2.5 text-[11px] text-slate-600 whitespace-nowrap">
                    مغلق: {kpis.closedLinesPercent}%
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        ) : (
          <div className="table-scroll overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-right text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                  <th className="min-w-[220px] px-3 py-2.5">المورد</th>
                  <th className="px-3 py-2.5 whitespace-nowrap">أوامر فريدة</th>
                  <th className="px-3 py-2.5 whitespace-nowrap">عدد البنود</th>
                  <th className="px-3 py-2.5 whitespace-nowrap">المورد / المطلوب</th>
                  <th className="px-3 py-2.5 whitespace-nowrap">نسبة التوريد</th>
                  <th className="px-3 py-2.5 whitespace-nowrap">بنود مغلقة</th>
                  <th className="px-3 py-2.5 whitespace-nowrap">إجمالي القيمة (EGP)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {vendorSummaries.map((v) => (
                  <tr
                    key={v.vendorName}
                    className="transition-colors hover:bg-slate-50/70"
                  >
                    <td className="px-3 py-2.5 font-semibold text-slate-900">
                      <button
                        type="button"
                        onClick={() => {
                          onVendorFilterChange(v.vendorName);
                          onViewModeChange('lines');
                        }}
                        className="cursor-pointer text-right transition-colors hover:text-sky-700 hover:underline"
                        title="عرض بنود هذا المورد"
                      >
                        {v.vendorName}
                      </button>
                    </td>
                    <td className="px-3 py-2.5 font-mono font-semibold text-slate-900 tabular-nums">
                      {v.uniquePOCount}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-slate-600 tabular-nums">
                      {v.linesCount}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-slate-700 tabular-nums whitespace-nowrap">
                      {v.totalDeliveredQty.toLocaleString('en-US')} /{' '}
                      {v.totalOrderedQty.toLocaleString('en-US')}
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className={`h-full rounded-full ${
                              v.deliveryPercent >= 100
                                ? 'bg-emerald-600'
                                : v.deliveryPercent >= 50
                                ? 'bg-sky-600'
                                : 'bg-amber-500'
                            }`}
                            style={{ width: `${v.deliveryPercent}%` }}
                          />
                        </div>
                        <span className="font-mono text-[11px] font-semibold text-slate-700 tabular-nums">
                          {v.deliveryPercent}%
                        </span>
                      </div>
                    </td>
                    <td className="px-3 py-2.5 font-mono text-slate-700 tabular-nums whitespace-nowrap">
                      {v.closedLinesCount} / {v.linesCount}
                    </td>
                    <td className="px-3 py-2.5 font-mono font-semibold text-emerald-800 tabular-nums whitespace-nowrap">
                      {formatMoney(v.totalValueEGP)}{' '}
                      <span className="text-[10px] font-medium text-emerald-700">
                        ج.م
                      </span>
                      {v.otherCurrencies.length > 0 && (
                        <div className="text-[10px] font-normal text-slate-500">
                          +{' '}
                          {v.otherCurrencies
                            .map((c) => `${formatMoney(c.total)} ${c.currency}`)
                            .join(' · ')}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-slate-200 bg-slate-50 font-bold text-slate-900">
                  <td className="px-3 py-2.5 text-xs">
                    الإجمالي ({vendorSummaries.length} مورد)
                  </td>
                  <td className="px-3 py-2.5 font-mono tabular-nums">
                    {kpis.uniquePOCount}
                  </td>
                  <td className="px-3 py-2.5 font-mono tabular-nums">
                    {kpis.totalLines}
                  </td>
                  <td className="px-3 py-2.5 font-mono tabular-nums whitespace-nowrap">
                    {kpis.totalDeliveredQty.toLocaleString('en-US')} /{' '}
                    {kpis.totalOrderedQty.toLocaleString('en-US')}
                  </td>
                  <td className="px-3 py-2.5 font-mono text-sky-700 tabular-nums">
                    {kpis.deliveredQtyPercent}%
                  </td>
                  <td className="px-3 py-2.5 font-mono tabular-nums">
                    {kpis.closedLinesCount} / {kpis.totalLines}
                  </td>
                  <td className="px-3 py-2.5 font-mono text-emerald-800 tabular-nums whitespace-nowrap">
                    {formatMoney(kpis.totalValueEGP)}{' '}
                    <span className="text-[10px] font-bold">ج.م</span>
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
