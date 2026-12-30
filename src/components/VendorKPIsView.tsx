import React from 'react';
import {
  ArrowUpLeft,
  MessageCircle,
  FileSpreadsheet,
  Printer,
  Users,
  ShieldCheck,
  AlertTriangle,
  Gauge,
} from 'lucide-react';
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
    <div className="space-y-5">
      {/* Elevated Vendor Summary Strip */}
      <section className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200/70 border-r-4 border-r-slate-700 bg-white p-5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
          <div className="flex items-start justify-between gap-2">
            <div className="text-xs font-semibold text-slate-500">عدد الموردين المسجلين</div>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
              <Users className="h-4.5 w-4.5" />
            </span>
          </div>
          <div className="mt-2.5 text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
            {totalVendors}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/70 border-r-4 border-r-emerald-500 bg-white p-5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
          <div className="flex items-start justify-between gap-2">
            <div className="text-xs font-semibold text-slate-500">موردون ملتزمون (OTIF ≥ 85%)</div>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <ShieldCheck className="h-4.5 w-4.5" />
            </span>
          </div>
          <div className="mt-2.5 text-3xl font-bold tracking-tight text-emerald-700 tabular-nums">
            {highPerformers}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/70 border-r-4 border-r-rose-500 bg-white p-5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
          <div className="flex items-start justify-between gap-2">
            <div className="text-xs font-semibold text-slate-500">موردون بحاجة لتدخل</div>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-700">
              <AlertTriangle className="h-4.5 w-4.5" />
            </span>
          </div>
          <div className="mt-2.5 text-3xl font-bold tracking-tight text-rose-700 tabular-nums">
            {needsAttention}
          </div>
        </div>

        <div
          className={`rounded-2xl border border-slate-200/70 border-r-4 bg-white p-5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${
            avgOTIF >= 85
              ? 'border-r-emerald-500'
              : avgOTIF >= 65
              ? 'border-r-amber-500'
              : 'border-r-rose-500'
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="text-xs font-semibold text-slate-500">متوسط التزام الموردين</div>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700">
              <Gauge className="h-4.5 w-4.5" />
            </span>
          </div>
          <div className="mt-2.5 text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
            {avgOTIF}%
          </div>
        </div>
      </section>

      {/* Vendor Scorecard Table */}
      <section
        aria-label="جدول تحليل أداء الموردين"
        className="overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-sm"
      >
        <div className="flex flex-col gap-3 border-b border-slate-200/70 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">تقييم أداء الموردين (OTIF)</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              يُرتب الجدول تلقائياً لعرض الموردين ذوي التأخيرات أو مشاكل الجودة في الأعلى لسرعة المتابعة.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onExportExcel}
              disabled={vendorKPIs.length === 0}
              className="inline-flex h-8.5 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200/80 bg-white px-3 text-xs font-semibold text-slate-700 transition-colors hover:border-emerald-200 hover:bg-emerald-50 hover:text-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
              <span>تصدير Excel</span>
            </button>
            <button
              type="button"
              onClick={onExportPDF}
              disabled={vendorKPIs.length === 0}
              className="inline-flex h-8.5 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg bg-slate-900 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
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
                <tr className="border-b border-slate-200/80 bg-slate-50/80 text-[12px] font-semibold text-slate-600">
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
                      className="odd:bg-white even:bg-slate-50/35 transition-colors hover:bg-slate-50/90"
                    >
                      <td className="px-5 py-3.5 align-middle">
                        <div className="font-bold text-slate-900">{vendor.vendorName}</div>
                        <div className="mt-0.5 text-xs text-slate-500 tabular-nums">
                          {vendor.openPOs} مفتوح
                          <span className="mx-1.5" aria-hidden="true">
                            ·
                          </span>
                          <span dir="ltr" className="inline-block">
                            {resolvedPhone || 'لا يوجد رقم هاتف'}
                          </span>
                        </div>
                      </td>

                      <td className="px-4 py-4 text-center font-semibold text-slate-900 tabular-nums">
                        {vendor.totalPOs}
                      </td>

                      <td className="px-4 py-4 text-center font-semibold text-emerald-700 tabular-nums">
                        {vendor.onTimePOs}
                      </td>

                      <td className="px-4 py-4 text-center font-semibold tabular-nums">
                        <span
                          className={
                            vendor.delayedPOs > 0 ? 'text-rose-700' : 'text-slate-400'
                          }
                        >
                          {vendor.delayedPOs}
                        </span>
                      </td>

                      <td className="px-4 py-4 text-center font-semibold tabular-nums">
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
                          <span className="text-slate-700 tabular-nums">
                            {vendor.totalDeliveredQty.toLocaleString('en-US')} /{' '}
                            {vendor.totalOrderedQty.toLocaleString('en-US')}
                          </span>
                          <span className="text-slate-500 tabular-nums">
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
                            <span className="tabular-nums">{vendor.otifPercent}%</span>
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
                            className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-slate-200/80 bg-white px-2.5 text-xs font-semibold text-slate-700 transition-colors hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700"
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
                              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-emerald-200/80 bg-emerald-50 text-emerald-700 transition-colors hover:bg-emerald-100"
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
