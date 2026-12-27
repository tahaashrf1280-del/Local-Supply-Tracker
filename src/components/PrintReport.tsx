import React from 'react';
import { DashboardKPIs, PurchaseOrder, VendorContact } from '../types/supply';
import {
  formatDueBadgeText,
  getCompletionPercent,
  isOrderOverdue,
} from '../utils/supplyMetrics';
import { resolveOrderContact } from '../utils/vendorMatching';

interface PrintReportProps {
  orders: PurchaseOrder[];
  kpis: DashboardKPIs;
  vendors: VendorContact[];
  userEmail: string;
  filterSummary: string;
  reportDate: string;
}

export const PrintReport: React.FC<PrintReportProps> = ({
  orders,
  kpis,
  vendors,
  userEmail,
  filterSummary,
  reportDate,
}) => {
  return (
    <div className="print-report hidden bg-white text-slate-900 print:block">
      {/* Report Header */}
      <div className="mb-4 flex items-end justify-between border-b-2 border-slate-900 pb-3">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900">
            تقرير متابعة التوريدات المحلية
          </h1>
          <p className="mt-0.5 text-[11px] text-slate-600">
            نطاق العرض: <strong className="text-slate-900">{filterSummary}</strong>
            <span className="mx-2 text-slate-300">|</span>
            عدد السجلات المعروضة:{' '}
            <strong className="font-mono tabular-nums text-slate-900">
              {orders.length}
            </strong>
          </p>
        </div>

        <div className="text-left text-[11px] text-slate-600">
          <div>
            التاريخ: <strong className="text-slate-900">{reportDate}</strong>
          </div>
          {userEmail && (
            <div className="mt-0.5">
              المستخدم: <strong className="text-slate-900">{userEmail}</strong>
            </div>
          )}
        </div>
      </div>

      {/* Summary KPI Strip */}
      <div className="mb-4 grid grid-cols-5 gap-2.5">
        <div className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-2">
          <div className="text-[10px] font-semibold text-slate-600">
            إجمالي أوامر الشراء المفتوحة
          </div>
          <div className="mt-0.5 font-mono text-lg font-bold text-slate-900 tabular-nums">
            {kpis.openPOs}
          </div>
        </div>

        <div className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-2">
          <div className="text-[10px] font-semibold text-rose-800">
            توريدات متأخرة
          </div>
          <div className="mt-0.5 font-mono text-lg font-bold text-rose-700 tabular-nums">
            {kpis.overdueCount}
          </div>
        </div>

        <div className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2">
          <div className="text-[10px] font-semibold text-amber-900">
            مستحق اليوم / خلال 48 ساعة
          </div>
          <div className="mt-0.5 font-mono text-lg font-bold text-amber-800 tabular-nums">
            {kpis.dueSoonCount}
          </div>
        </div>

        <div className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-2">
          <div className="text-[10px] font-semibold text-slate-600">
            تحت فحص الجودة
          </div>
          <div className="mt-0.5 flex items-baseline gap-2">
            <span className="font-mono text-lg font-bold text-slate-900 tabular-nums">
              {kpis.underQCCount}
            </span>
            {kpis.rejectedCount > 0 && (
              <span className="text-[10px] font-semibold text-rose-700 tabular-nums">
                (مرفوض: {kpis.rejectedCount})
              </span>
            )}
          </div>
        </div>

        <div className="rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2">
          <div className="text-[10px] font-semibold text-emerald-900">
            مؤشر الالتزام (OTIF)
          </div>
          <div className="mt-0.5 font-mono text-lg font-bold text-emerald-700 tabular-nums">
            {kpis.overallOTIF}%
          </div>
        </div>
      </div>

      {/* Filtered PO Table (no action buttons or dropdown arrows) */}
      <table className="w-full border-collapse text-right text-[10px]">
        <thead>
          <tr className="border border-slate-300 bg-slate-100 font-bold text-slate-800">
            <th className="border border-slate-300 px-2 py-1.5 whitespace-nowrap">
              رقم PO
            </th>
            <th className="border border-slate-300 px-2 py-1.5 whitespace-nowrap">
              المورد / التواصل
            </th>
            <th className="border border-slate-300 px-2 py-1.5 whitespace-nowrap">
              خط / مصنع
            </th>
            <th className="border border-slate-300 px-2 py-1.5 whitespace-nowrap">
              كود الخامة
            </th>
            <th className="border border-slate-300 px-2 py-1.5">
              وصف الصنف
            </th>
            <th className="border border-slate-300 px-2 py-1.5 whitespace-nowrap">
              المورد / المطلوب
            </th>
            <th className="border border-slate-300 px-2 py-1.5 whitespace-nowrap">
              تاريخ التسليم
            </th>
            <th className="border border-slate-300 px-2 py-1.5 whitespace-nowrap">
              الحالة
            </th>
            <th className="border border-slate-300 px-2 py-1.5">
              ملاحظات
            </th>
          </tr>
        </thead>
        <tbody>
          {orders.map((order) => {
            const overdue = isOrderOverdue(order);
            const percent = getCompletionPercent(order);
            const dueMeta = formatDueBadgeText(order);
            const contact = resolveOrderContact(order, vendors);

            const statusColor =
              order.status === 'مقبول / مكتمل'
                ? 'bg-emerald-50 text-emerald-800'
                : order.status === 'مرفوض'
                ? 'bg-rose-50 text-rose-800'
                : order.status === 'تحت فحص الجودة'
                ? 'bg-amber-50 text-amber-800'
                : overdue
                ? 'bg-rose-50 text-rose-800'
                : 'text-slate-800';

            return (
              <tr
                key={order.id}
                className={overdue ? 'bg-rose-50/50' : 'bg-white'}
              >
                <td className="border border-slate-300 px-2 py-1.5 font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                  {order.poNumber}
                  {order.itemNumber ? ` / ${order.itemNumber}` : ''}
                </td>
                <td className="border border-slate-300 px-2 py-1.5">
                  <div className="font-semibold text-slate-900">
                    {order.vendorName}
                  </div>
                  {(contact.phone || contact.email) && (
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[9px] text-slate-600 tabular-nums">
                      {contact.phone && <span dir="ltr">{contact.phone}</span>}
                      {contact.phone && contact.email && (
                        <span className="text-slate-300">·</span>
                      )}
                      {contact.email && <span dir="ltr">{contact.email}</span>}
                    </div>
                  )}
                </td>
                <td className="border border-slate-300 px-2 py-1.5 whitespace-nowrap text-slate-700">
                  {order.productionLine}
                </td>
                <td className="border border-slate-300 px-2 py-1.5 font-mono text-slate-800 tabular-nums whitespace-nowrap">
                  {order.materialCode}
                </td>
                <td className="border border-slate-300 px-2 py-1.5 text-slate-800">
                  {order.materialDesc}
                </td>
                <td className="border border-slate-300 px-2 py-1.5 font-mono tabular-nums whitespace-nowrap">
                  <span className="font-semibold text-slate-900">
                    {order.deliveredQty.toLocaleString('en-US')} /{' '}
                    {order.orderedQty.toLocaleString('en-US')}
                  </span>{' '}
                  <span className="text-slate-500">({percent}%)</span>
                </td>
                <td className="border border-slate-300 px-2 py-1.5 whitespace-nowrap">
                  <div
                    className={`font-mono font-semibold tabular-nums ${
                      overdue ? 'text-rose-700' : 'text-slate-900'
                    }`}
                  >
                    {order.deliveryDate}
                  </div>
                  <div
                    className={`text-[9px] ${
                      overdue ? 'font-semibold text-rose-700' : 'text-slate-500'
                    }`}
                  >
                    {dueMeta.label}
                  </div>
                </td>
                <td
                  className={`border border-slate-300 px-2 py-1.5 font-semibold whitespace-nowrap ${statusColor}`}
                >
                  {order.status}
                </td>
                <td className="max-w-[180px] border border-slate-300 px-2 py-1.5 text-[9.5px] text-slate-600">
                  {order.notes || '—'}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <div className="mt-4 flex items-center justify-between border-t border-slate-200 pt-2 text-[9px] text-slate-500">
        <span>متابع التوريدات المحلية — تقرير مطبوع من النظام</span>
        <span>إجمالي السطور: {orders.length}</span>
      </div>
    </div>
  );
};
