import React from 'react';
import { ArrowUpLeft, MessageCircle, FileSpreadsheet, Printer } from 'lucide-react';
import { VendorContact, VendorKPI } from '../types/supply';
import { cleanPhoneForWhatsApp } from '../utils/supplyMetrics';
import { findMatchingVendor } from '../utils/vendorMatching';

interface VendorKPIsViewProps {
  vendorKPIs: VendorKPI[];
  directory: VendorContact[];
  onInspectVendorOrders: (vendorName: string) => void;
  onExportPDF: () => void;
  onExportExcel: () => void;
}

export const VendorKPIsView: React.FC<VendorKPIsViewProps> = ({
  vendorKPIs,
  directory,
  onInspectVendorOrders,
  onExportPDF,
  onExportExcel,
}) => {
  const totalVendors = vendorKPIs.length;
  const highPerformers = vendorKPIs.filter((v) => v.otifPercent >= 85).length;
  const needsAttention = vendorKPIs.filter(
    (v) => v.delayedPOs > 0 || v.qcIssuesCount > 0 || v.otifPercent < 65
  ).length;
  const avgOTIF =
    totalVendors > 0
      ? Math.round(vendorKPIs.reduce((sum, v) => sum + v.otifPercent, 0) / totalVendors)
      : 0;

  return (
    <div className="space-y-4">
      {/* Compact Vendor Summary Strip */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 lg:gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-semibold text-slate-500">عدد الموردين المسجلين</div>
          <div className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {totalVendors}
          </div>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4">
          <div className="text-xs font-semibold text-emerald-800">موردون ملتزمون (OTIF ≥ 85%)</div>
          <div className="mt-2 font-mono text-2xl font-bold text-emerald-700 tabular-nums">
            {highPerformers}
          </div>
        </div>
        <div className="rounded-xl border border-rose-200 bg-rose-50/40 p-4">
          <div className="text-xs font-semibold text-rose-800">موردون بحاجة لتدخل</div>
          <div className="mt-2 font-mono text-2xl font-bold text-rose-700 tabular-nums">
            {needsAttention}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-semibold text-slate-500">متوسط التزام الموردين</div>
          <div className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {avgOTIF}%
          </div>
        </div>
      </section>

      {/* Vendor Scorecard Table */}
      <section
        aria-label="جدول تحليل أداء الموردين"
        className="overflow-hidden rounded-xl border border-slate-200 bg-white"
      >
        <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">تقييم أداء الموردين (OTIF)</h2>
            <p className="mt-1 text-xs text-slate-500">
              يُرتب الجدول تلقائياً لعرض الموردين ذوي التأخيرات أو مشاكل الجودة في الأعلى لسرعة المتابعة.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onExportExcel}
              disabled={vendorKPIs.length === 0}
              className="inline-flex h-8.5 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 shrink-0" />
              <span>تصدير Excel</span>
            </button>
            <button
              type="button"
              onClick={onExportPDF}
              disabled={vendorKPIs.length === 0}
              className="inline-flex h-8.5 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Printer className="h-3.5 w-3.5 shrink-0" />
              <span>تصدير تحليل PDF</span>
            </button>
          </div>
        </div>

        {vendorKPIs.length === 0 ? (
          <div className="px-6 py-16 text-center text-sm text-slate-500">
            لا توجد بيانات موردين متاحة حالياً. قم بإضافة أو استيراد أوامر شراء لعرض التحليل.
          </div>
        ) : (
          <div className="table-scroll overflow-x-auto">
            <table className="w-full min-w-[920px] border-collapse text-right">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[12px] font-semibold text-slate-600">
                  <th className="px-5 py-3">اسم المورد</th>
                  <th className="px-4 py-3 text-center whitespace-nowrap">إجمالي الأوامر</th>
                  <th className="px-4 py-3 text-center whitespace-nowrap">في الموعد / مكتمل</th>
                  <th className="px-4 py-3 text-center whitespace-nowrap">متأخر</th>
                  <th className="px-4 py-3 text-center whitespace-nowrap">مرفوض / مشاكل جودة</th>
                  <th className="px-4 py-3 whitespace-nowrap">معدل التسليم (كمية)</th>
                  <th className="px-4 py-3 whitespace-nowrap">مؤشر OTIF %</th>
                  <th className="px-4 py-3 text-center whitespace-nowrap">إجراء</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {vendorKPIs.map((vendor) => {
                  const qtyRate =
                    vendor.totalOrderedQty > 0
                      ? Math.min(
                          100,
                          Math.round((vendor.totalDeliveredQty / vendor.totalOrderedQty) * 100)
                        )
                      : 0;

                  const badgeTone =
                    vendor.otifPercent >= 85
                      ? {
                          cls: 'border-emerald-200 bg-emerald-50 text-emerald-800',
                          bar: 'bg-emerald-600',
                          label: 'ممتاز',
                        }
                      : vendor.otifPercent >= 65
                      ? {
                          cls: 'border-amber-200 bg-amber-50 text-amber-800',
                          bar: 'bg-amber-500',
                          label: 'متوسط',
                        }
                      : {
                          cls: 'border-rose-200 bg-rose-50 text-rose-800',
                          bar: 'bg-rose-600',
                          label: 'حرج',
                        };

                  const matchedContact = findMatchingVendor(vendor.vendorName, directory);
                  const resolvedPhone =
                    vendor.vendorPhone || matchedContact?.whatsappPhone || '';
                  const phoneClean = cleanPhoneForWhatsApp(resolvedPhone);

                  return (
                    <tr
                      key={vendor.vendorName}
                      className="bg-white transition-colors hover:bg-slate-50/80"
                    >
                      <td className="px-5 py-4 align-middle">
                        <div className="font-bold text-slate-900">{vendor.vendorName}</div>
                        <div className="mt-0.5 text-xs text-slate-500 tabular-nums">
                          {vendor.openPOs} مفتوح
                          <span className="mx-1.5" aria-hidden="true">
                            ·
                          </span>
                          {resolvedPhone || 'لا يوجد رقم هاتف'}
                        </div>
                      </td>

                      <td className="px-4 py-4 text-center font-mono font-semibold text-slate-900 tabular-nums">
                        {vendor.totalPOs}
                      </td>

                      <td className="px-4 py-4 text-center font-mono font-semibold text-emerald-700 tabular-nums">
                        {vendor.onTimePOs}
                      </td>

                      <td className="px-4 py-4 text-center font-mono font-semibold tabular-nums">
                        <span
                          className={
                            vendor.delayedPOs > 0 ? 'text-rose-700' : 'text-slate-400'
                          }
                        >
                          {vendor.delayedPOs}
                        </span>
                      </td>

                      <td className="px-4 py-4 text-center font-mono font-semibold tabular-nums">
                        <span
                          className={
                            vendor.qcIssuesCount > 0 ? 'text-rose-700' : 'text-slate-400'
                          }
                        >
                          {vendor.qcIssuesCount}
                        </span>
                      </td>

                      <td className="w-[180px] px-4 py-4 align-middle">
                        <div className="flex items-baseline justify-between gap-2 text-xs">
                          <span className="font-mono text-slate-700 tabular-nums">
                            {vendor.totalDeliveredQty.toLocaleString('en-US')} /{' '}
                            {vendor.totalOrderedQty.toLocaleString('en-US')}
                          </span>
                          <span className="font-mono text-slate-500 tabular-nums">
                            {qtyRate}%
                          </span>
                        </div>
                        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                          <div
                            className="h-full rounded-full bg-slate-700 transition-all duration-300"
                            style={{ width: `${qtyRate}%` }}
                          />
                        </div>
                      </td>

                      <td className="w-[170px] px-4 py-4 align-middle whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span
                            className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-bold tabular-nums ${badgeTone.cls}`}
                          >
                            <span className="font-mono">{vendor.otifPercent}%</span>
                            <span aria-hidden="true">·</span>
                            <span>{badgeTone.label}</span>
                          </span>
                        </div>
                        <div className="mt-1.5 h-1.5 w-full max-w-[130px] overflow-hidden rounded-full bg-slate-100">
                          <div
                            className={`h-full rounded-full ${badgeTone.bar}`}
                            style={{ width: `${vendor.otifPercent}%` }}
                          />
                        </div>
                      </td>

                      <td className="px-4 py-4 align-middle whitespace-nowrap">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onInspectVendorOrders(vendor.vendorName)}
                            className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100"
                          >
                            <span>عرض الأوامر</span>
                            <ArrowUpLeft className="h-3.5 w-3.5" />
                          </button>

                          {phoneClean && (
                            <a
                              href={`https://wa.me/${phoneClean}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="مراسلة المورد عبر واتساب"
                              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-emerald-200 bg-emerald-50 text-emerald-700 transition-colors hover:bg-emerald-100"
                            >
                              <MessageCircle className="h-3.5 w-3.5" />
                            </a>
                          )}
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
