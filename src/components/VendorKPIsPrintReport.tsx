import React from 'react';
import { VendorContact, VendorKPI } from '../types/supply';
import { findMatchingVendor } from '../utils/vendorMatching';

interface VendorKPIsPrintReportProps {
  vendorKPIs: VendorKPI[];
  directory: VendorContact[];
  userEmail: string;
  reportDate: string;
}

export const VendorKPIsPrintReport: React.FC<VendorKPIsPrintReportProps> = ({
  vendorKPIs,
  directory,
  userEmail,
  reportDate,
}) => {
  const totalVendors = vendorKPIs.length;
  const highPerformers = vendorKPIs.filter((v) => v.otifPercent >= 85).length;
  const needsAttention = vendorKPIs.filter(
    (v) => v.delayedPOs > 0 || v.qcIssuesCount > 0 || v.otifPercent < 65
  ).length;
  const avgOTIF =
    totalVendors > 0
      ? Math.round(
          vendorKPIs.reduce((sum, v) => sum + v.otifPercent, 0) / totalVendors
        )
      : 0;

  return (
    <div className="print-report hidden bg-white text-slate-900 print:block">
      {/* Header */}
      <div className="mb-4 flex items-end justify-between border-b-2 border-slate-900 pb-3">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900">
            تقرير تحليل أداء والتزام الموردين (OTIF)
          </h1>
          <p className="mt-0.5 text-[11px] text-slate-600">
            مرتب تلقائياً لعرض الموردين ذوي التأخيرات أو مشاكل الجودة في الأعلى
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
      <div className="mb-4 grid grid-cols-4 gap-2.5">
        <div className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-2">
          <div className="text-[10px] font-semibold text-slate-600">
            عدد الموردين المسجلين
          </div>
          <div className="mt-0.5 font-mono text-lg font-bold text-slate-900 tabular-nums">
            {totalVendors}
          </div>
        </div>

        <div className="rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2">
          <div className="text-[10px] font-semibold text-emerald-900">
            موردون ملتزمون ≥ 85%
          </div>
          <div className="mt-0.5 font-mono text-lg font-bold text-emerald-700 tabular-nums">
            {highPerformers}
          </div>
        </div>

        <div className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-2">
          <div className="text-[10px] font-semibold text-rose-900">
            موردون بحاجة لتدخل
          </div>
          <div className="mt-0.5 font-mono text-lg font-bold text-rose-700 tabular-nums">
            {needsAttention}
          </div>
        </div>

        <div className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-2">
          <div className="text-[10px] font-semibold text-slate-600">
            متوسط التزام الموردين
          </div>
          <div className="mt-0.5 font-mono text-lg font-bold text-slate-900 tabular-nums">
            {avgOTIF}%
          </div>
        </div>
      </div>

      {/* Vendor Evaluation Table */}
      <table className="w-full border-collapse text-right text-[10px]">
        <thead>
          <tr className="border border-slate-300 bg-slate-100 font-bold text-slate-800">
            <th className="border border-slate-300 px-2.5 py-1.5">اسم المورد</th>
            <th className="border border-slate-300 px-2 py-1.5 text-center whitespace-nowrap">
              إجمالي الأوامر
            </th>
            <th className="border border-slate-300 px-2 py-1.5 text-center whitespace-nowrap">
              في الموعد / مكتمل
            </th>
            <th className="border border-slate-300 px-2 py-1.5 text-center whitespace-nowrap">
              متأخر
            </th>
            <th className="border border-slate-300 px-2 py-1.5 text-center whitespace-nowrap">
              مرفوض / مشاكل جودة
            </th>
            <th className="border border-slate-300 px-2 py-1.5 text-center whitespace-nowrap">
              معدل التسليم (كمية)
            </th>
            <th className="border border-slate-300 px-2 py-1.5 text-center whitespace-nowrap">
              نسبة الإنجاز %
            </th>
            <th className="border border-slate-300 px-2 py-1.5 text-center whitespace-nowrap">
              مؤشر OTIF %
            </th>
            <th className="border border-slate-300 px-2 py-1.5 text-center whitespace-nowrap">
              التقييم
            </th>
          </tr>
        </thead>
        <tbody>
          {vendorKPIs.map((vendor) => {
            const qtyRate =
              vendor.totalOrderedQty > 0
                ? Math.min(
                    100,
                    Math.round((vendor.totalDeliveredQty / vendor.totalOrderedQty) * 100)
                  )
                : 0;

            const rating =
              vendor.otifPercent >= 85
                ? { label: 'ملتزم', cls: 'bg-emerald-50 text-emerald-800' }
                : vendor.otifPercent >= 65
                ? { label: 'يحتاج متابعة', cls: 'bg-amber-50 text-amber-800' }
                : { label: 'حرج', cls: 'bg-rose-50 text-rose-800' };

            const matched = findMatchingVendor(vendor.vendorName, directory);
            const resolvedPhone = vendor.vendorPhone || matched?.whatsappPhone || '';

            return (
              <tr key={vendor.vendorName} className="bg-white">
                <td className="border border-slate-300 px-2.5 py-1.5">
                  <div className="font-semibold text-slate-900">
                    {vendor.vendorName}
                  </div>
                  <div className="mt-0.5 text-[9px] text-slate-500 tabular-nums">
                    {vendor.openPOs} مفتوح
                    {resolvedPhone && (
                      <>
                        {' · '}
                        <span dir="ltr">{resolvedPhone}</span>
                      </>
                    )}
                  </div>
                </td>
                <td className="border border-slate-300 px-2 py-1.5 text-center font-mono font-semibold tabular-nums">
                  {vendor.totalPOs}
                </td>
                <td className="border border-slate-300 px-2 py-1.5 text-center font-mono font-semibold text-emerald-700 tabular-nums">
                  {vendor.onTimePOs}
                </td>
                <td
                  className={`border border-slate-300 px-2 py-1.5 text-center font-mono font-semibold tabular-nums ${
                    vendor.delayedPOs > 0 ? 'text-rose-700' : 'text-slate-400'
                  }`}
                >
                  {vendor.delayedPOs}
                </td>
                <td
                  className={`border border-slate-300 px-2 py-1.5 text-center font-mono font-semibold tabular-nums ${
                    vendor.qcIssuesCount > 0 ? 'text-rose-700' : 'text-slate-400'
                  }`}
                >
                  {vendor.qcIssuesCount}
                </td>
                <td className="border border-slate-300 px-2 py-1.5 text-center font-mono tabular-nums whitespace-nowrap">
                  {vendor.totalDeliveredQty.toLocaleString('en-US')} /{' '}
                  {vendor.totalOrderedQty.toLocaleString('en-US')}
                </td>
                <td className="border border-slate-300 px-2 py-1.5 text-center font-mono font-semibold tabular-nums">
                  {qtyRate}%
                </td>
                <td className="border border-slate-300 px-2 py-1.5 text-center font-mono font-bold tabular-nums">
                  {vendor.otifPercent}%
                </td>
                <td
                  className={`border border-slate-300 px-2 py-1.5 text-center font-bold whitespace-nowrap ${rating.cls}`}
                >
                  {rating.label}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <div className="mt-4 flex items-center justify-between border-t border-slate-200 pt-2 text-[9px] text-slate-500">
        <span>متابع التوريدات المحلية — تقرير تحليل أداء والتزام الموردين (OTIF)</span>
        <span>إجمالي الموردين: {totalVendors}</span>
      </div>
    </div>
  );
};
