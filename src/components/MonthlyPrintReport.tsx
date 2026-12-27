import React from 'react';
import { PurchaseOrder } from '../types/supply';
import {
  MonthlyKPIs,
  MonthlyVendorSummary,
  formatMonthLabelArabic,
  getEffectiveCurrency,
  getEffectiveDocumentDate,
  getEffectiveNetValue,
  isOrderClosed,
} from '../utils/monthlyReport';
import { MonthlyViewMode } from './MonthlyReportView';

interface MonthlyPrintReportProps {
  selectedMonth: string;
  orders: PurchaseOrder[];
  vendorSummaries: MonthlyVendorSummary[];
  kpis: MonthlyKPIs;
  viewMode: MonthlyViewMode;
  filterLabel: string;
  userEmail: string;
  reportDate: string;
}

function formatMoney(val: number): string {
  return val.toLocaleString('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
}

export const MonthlyPrintReport: React.FC<MonthlyPrintReportProps> = ({
  selectedMonth,
  orders,
  vendorSummaries,
  kpis,
  viewMode,
  filterLabel,
  userEmail,
  reportDate,
}) => {
  const monthLabel = formatMonthLabelArabic(selectedMonth);

  return (
    <div className="print-report hidden bg-white text-slate-900 print:block">
      {/* Header */}
      <div className="mb-4 flex items-end justify-between border-b-2 border-slate-900 pb-3">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900">
            تقرير أوامر الشراء الشهرية — {monthLabel}
          </h1>
          <p className="mt-0.5 text-[11px] text-slate-600">
            نطاق العرض: <strong className="text-slate-900">{filterLabel}</strong>
            <span className="mx-2 text-slate-300">|</span>
            عدد الأوامر الفريدة:{' '}
            <strong className="font-mono tabular-nums text-slate-900">
              {kpis.uniquePOCount}
            </strong>
            <span className="mx-2 text-slate-300">|</span>
            إجمالي البنود:{' '}
            <strong className="font-mono tabular-nums text-slate-900">
              {kpis.totalLines}
            </strong>
          </p>
        </div>

        <div className="text-left text-[11px] text-slate-600">
          <div>
            تاريخ الطباعة: <strong className="text-slate-900">{reportDate}</strong>
          </div>
          {userEmail && (
            <div className="mt-0.5">
              المستخدم: <strong className="text-slate-900">{userEmail}</strong>
            </div>
          )}
        </div>
      </div>

      {/* 4 Summary KPI Strip */}
      <div className="mb-4 grid grid-cols-4 gap-2.5">
        <div className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-2">
          <div className="text-[10px] font-semibold text-slate-600">
            عدد أوامر الشراء (Unique POs)
          </div>
          <div className="mt-0.5 font-mono text-lg font-bold text-slate-900 tabular-nums">
            {kpis.uniquePOCount}
          </div>
          <div className="text-[9px] text-slate-500">
            إجمالي البنود: {kpis.totalLines} بند
          </div>
        </div>

        <div className="rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2">
          <div className="text-[10px] font-semibold text-emerald-900">
            إجمالي قيمة الأوامر بالجنيه
          </div>
          <div className="mt-0.5 font-mono text-lg font-bold text-emerald-800 tabular-nums">
            {formatMoney(kpis.totalValueEGP)} ج.م
          </div>
          {kpis.otherCurrencies.length > 0 && (
            <div className="text-[9px] text-emerald-800">
              +{' '}
              {kpis.otherCurrencies
                .map((c) => `${formatMoney(c.total)} ${c.currency}`)
                .join(' · ')}
            </div>
          )}
        </div>

        <div className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-2">
          <div className="text-[10px] font-semibold text-slate-600">
            متوسط قيمة الأمر
          </div>
          <div className="mt-0.5 font-mono text-lg font-bold text-slate-900 tabular-nums">
            {formatMoney(kpis.averagePOValueEGP)} ج.م
          </div>
        </div>

        <div className="rounded-lg border border-sky-300 bg-sky-50 px-3 py-2">
          <div className="text-[10px] font-semibold text-sky-900">
            نسبة ما تم توريده / إغلاقه
          </div>
          <div className="mt-0.5 font-mono text-lg font-bold text-sky-800 tabular-nums">
            {kpis.deliveredQtyPercent}%
          </div>
          <div className="text-[9px] text-sky-800">
            بنود مغلقة: {kpis.closedLinesCount}/{kpis.totalLines} ({kpis.closedLinesPercent}%)
          </div>
        </div>
      </div>

      {/* Table matching active view mode */}
      {viewMode === 'lines' ? (
        <table className="w-full border-collapse text-right text-[10px]">
          <thead>
            <tr className="border border-slate-300 bg-slate-100 font-bold text-slate-800">
              <th className="border border-slate-300 px-2 py-1.5 whitespace-nowrap">
                رقم PO
              </th>
              <th className="border border-slate-300 px-2 py-1.5 whitespace-nowrap">
                تاريخ المستند
              </th>
              <th className="border border-slate-300 px-2 py-1.5">المورد</th>
              <th className="border border-slate-300 px-2 py-1.5 whitespace-nowrap">
                خط / مصنع
              </th>
              <th className="border border-slate-300 px-2 py-1.5">كود الخامة</th>
              <th className="border border-slate-300 px-2 py-1.5">وصف الصنف</th>
              <th className="border border-slate-300 px-2 py-1.5 whitespace-nowrap">
                المورد / المطلوب
              </th>
              <th className="border border-slate-300 px-2 py-1.5 whitespace-nowrap">
                القيمة
              </th>
              <th className="border border-slate-300 px-2 py-1.5 whitespace-nowrap">
                الحالة
              </th>
            </tr>
          </thead>
          <tbody>
            {orders.map((order) => {
              const docDate = getEffectiveDocumentDate(order);
              const val = getEffectiveNetValue(order);
              const curr = getEffectiveCurrency(order);
              const closed = isOrderClosed(order);
              return (
                <tr key={order.id} className="bg-white">
                  <td className="border border-slate-300 px-2 py-1.5 font-mono font-semibold tabular-nums whitespace-nowrap">
                    {order.poNumber}
                    {order.itemNumber ? ` / ${order.itemNumber}` : ''}
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5 font-mono tabular-nums whitespace-nowrap">
                    {docDate}
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5 font-semibold">
                    {order.vendorName}
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5 whitespace-nowrap">
                    {order.productionLine}
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5 font-mono whitespace-nowrap">
                    {order.materialCode}
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5">
                    {order.materialDesc}
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5 font-mono tabular-nums whitespace-nowrap">
                    {order.deliveredQty.toLocaleString('en-US')} /{' '}
                    {order.orderedQty.toLocaleString('en-US')}
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5 font-mono font-semibold tabular-nums whitespace-nowrap">
                    {val !== null
                      ? `${formatMoney(val)} ${curr === 'EGP' ? 'ج.م' : curr}`
                      : '—'}
                  </td>
                  <td
                    className={`border border-slate-300 px-2 py-1.5 font-semibold whitespace-nowrap ${
                      closed ? 'bg-emerald-50 text-emerald-800' : ''
                    }`}
                  >
                    {order.status}
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="bg-slate-100 font-bold text-slate-900">
              <td colSpan={6} className="border border-slate-300 px-2 py-1.5">
                الإجمالي ({kpis.uniquePOCount} أمر شراء · {kpis.totalLines} بند)
              </td>
              <td className="border border-slate-300 px-2 py-1.5 font-mono tabular-nums whitespace-nowrap">
                {kpis.totalDeliveredQty.toLocaleString('en-US')} /{' '}
                {kpis.totalOrderedQty.toLocaleString('en-US')} ({kpis.deliveredQtyPercent}%)
              </td>
              <td className="border border-slate-300 px-2 py-1.5 font-mono text-emerald-800 tabular-nums whitespace-nowrap">
                {formatMoney(kpis.totalValueEGP)} ج.م
              </td>
              <td className="border border-slate-300 px-2 py-1.5 whitespace-nowrap">
                مغلق: {kpis.closedLinesPercent}%
              </td>
            </tr>
          </tfoot>
        </table>
      ) : (
        <table className="w-full border-collapse text-right text-[10px]">
          <thead>
            <tr className="border border-slate-300 bg-slate-100 font-bold text-slate-800">
              <th className="border border-slate-300 px-2 py-1.5">المورد</th>
              <th className="border border-slate-300 px-2 py-1.5 whitespace-nowrap">
                أوامر فريدة
              </th>
              <th className="border border-slate-300 px-2 py-1.5 whitespace-nowrap">
                عدد البنود
              </th>
              <th className="border border-slate-300 px-2 py-1.5 whitespace-nowrap">
                المورد / المطلوب
              </th>
              <th className="border border-slate-300 px-2 py-1.5 whitespace-nowrap">
                نسبة التوريد
              </th>
              <th className="border border-slate-300 px-2 py-1.5 whitespace-nowrap">
                بنود مغلقة
              </th>
              <th className="border border-slate-300 px-2 py-1.5 whitespace-nowrap">
                إجمالي القيمة (EGP)
              </th>
            </tr>
          </thead>
          <tbody>
            {vendorSummaries.map((v) => (
              <tr key={v.vendorName} className="bg-white">
                <td className="border border-slate-300 px-2 py-1.5 font-semibold">
                  {v.vendorName}
                </td>
                <td className="border border-slate-300 px-2 py-1.5 font-mono tabular-nums">
                  {v.uniquePOCount}
                </td>
                <td className="border border-slate-300 px-2 py-1.5 font-mono tabular-nums">
                  {v.linesCount}
                </td>
                <td className="border border-slate-300 px-2 py-1.5 font-mono tabular-nums whitespace-nowrap">
                  {v.totalDeliveredQty.toLocaleString('en-US')} /{' '}
                  {v.totalOrderedQty.toLocaleString('en-US')}
                </td>
                <td className="border border-slate-300 px-2 py-1.5 font-mono tabular-nums">
                  {v.deliveryPercent}%
                </td>
                <td className="border border-slate-300 px-2 py-1.5 font-mono tabular-nums">
                  {v.closedLinesCount} / {v.linesCount}
                </td>
                <td className="border border-slate-300 px-2 py-1.5 font-mono font-semibold text-emerald-800 tabular-nums whitespace-nowrap">
                  {formatMoney(v.totalValueEGP)} ج.م
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="bg-slate-100 font-bold text-slate-900">
              <td className="border border-slate-300 px-2 py-1.5">
                الإجمالي ({vendorSummaries.length} مورد)
              </td>
              <td className="border border-slate-300 px-2 py-1.5 font-mono tabular-nums">
                {kpis.uniquePOCount}
              </td>
              <td className="border border-slate-300 px-2 py-1.5 font-mono tabular-nums">
                {kpis.totalLines}
              </td>
              <td className="border border-slate-300 px-2 py-1.5 font-mono tabular-nums whitespace-nowrap">
                {kpis.totalDeliveredQty.toLocaleString('en-US')} /{' '}
                {kpis.totalOrderedQty.toLocaleString('en-US')}
              </td>
              <td className="border border-slate-300 px-2 py-1.5 font-mono tabular-nums">
                {kpis.deliveredQtyPercent}%
              </td>
              <td className="border border-slate-300 px-2 py-1.5 font-mono tabular-nums">
                {kpis.closedLinesCount} / {kpis.totalLines}
              </td>
              <td className="border border-slate-300 px-2 py-1.5 font-mono text-emerald-800 tabular-nums whitespace-nowrap">
                {formatMoney(kpis.totalValueEGP)} ج.م
              </td>
            </tr>
          </tfoot>
        </table>
      )}

      <div className="mt-4 flex items-center justify-between border-t border-slate-200 pt-2 text-[9px] text-slate-500">
        <span>متابع التوريدات المحلية — تقرير أوامر الشراء الشهرية للإدارة</span>
        <span>الشهر: {monthLabel}</span>
      </div>
    </div>
  );
};
