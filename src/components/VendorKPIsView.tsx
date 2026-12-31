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
  Maximize2,
  Minimize2,
  X,
} from 'lucide-react';
import { PurchaseOrder, VendorContact, VendorKPI } from '../types/supply';
import { cleanPhoneForWhatsApp } from '../utils/supplyMetrics';
import { findMatchingVendor, parseSapVendor } from '../utils/vendorMatching';
import { VendorExecutiveCharts } from './VendorExecutiveCharts';

interface VendorKPIsViewProps {
  vendorKPIs: VendorKPI[];
  orders: PurchaseOrder[];
  directory: VendorContact[];
  onInspectVendorOrders: (vendorName: string) => void;
  onExportPDF: () => void;
  onExportExcel: () => void;
  isPresentationMode: boolean;
  onTogglePresentationMode: () => void;
}

export const VendorKPIsView: React.FC<VendorKPIsViewProps> = ({
  vendorKPIs,
  orders,
  directory,
  onInspectVendorOrders,
  onExportPDF,
  onExportExcel,
  isPresentationMode,
  onTogglePresentationMode,
}) => {
  const [selectedVendorChartFilter, setSelectedVendorChartFilter] = React.useState('');

  const totalVendors = vendorKPIs.length;
  const highPerformers = vendorKPIs.filter((v) => v.otifPercent >= 85).length;
  const needsAttention = vendorKPIs.filter(
    (v) => v.delayedPOs > 0 || v.qcIssuesCount > 0 || v.otifPercent < 65
  ).length;
  const avgOTIF =
    totalVendors > 0
      ? Math.round(vendorKPIs.reduce((sum, v) => sum + v.otifPercent, 0) / totalVendors)
      : 0;

  const displayedVendors = selectedVendorChartFilter
    ? vendorKPIs.filter((v) => v.vendorName === selectedVendorChartFilter)
    : vendorKPIs;

  const kpiNumberCls = isPresentationMode
    ? 'mt-3 text-4xl font-bold tracking-tight tabular-nums'
    : 'mt-2.5 text-3xl font-bold tracking-tight tabular-nums';

  return (
    <div className={isPresentationMode ? 'space-y-6' : 'space-y-5'}>
      {/* Executive Presentation Mode Top Bar */}
      {isPresentationMode && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-slate-900 px-6 py-4 text-white shadow-md">
          <div>
            <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
              تحليل أداء والتزام الموردين (OTIF)
            </h1>
            <p className="mt-0.5 text-xs text-slate-300">
              وضع العرض التنفيذي للإدارة · اضغط Esc في أي وقت للعودة إلى لوحة التحكم
            </p>
          </div>
          <button
            type="button"
            onClick={onTogglePresentationMode}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-white/10 px-4 py-2 text-xs font-semibold text-white ring-1 ring-white/20 transition-colors hover:bg-white/20"
          >
            <Minimize2 className="h-4 w-4" />
            <span>إنهاء العرض</span>
          </button>
        </div>
      )}

      {/* Elevated Vendor Summary Strip */}
      <section className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 ${isPresentationMode ? 'gap-4' : 'gap-3.5'}`}>
        <div className="rounded-2xl border border-slate-200/70 border-r-4 border-r-slate-700 bg-white p-5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
          <div className="flex items-start justify-between gap-2">
            <div className="text-xs font-semibold text-slate-500">عدد الموردين المسجلين</div>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
              <Users className="h-4.5 w-4.5" />
            </span>
          </div>
          <div className={`${kpiNumberCls} text-slate-900`}>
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
          <div className={`${kpiNumberCls} text-emerald-700`}>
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
          <div className={`${kpiNumberCls} text-rose-700`}>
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
          <div className={`${kpiNumberCls} text-slate-900`}>
            {avgOTIF}%
          </div>
        </div>
      </section>

      {/* Interactive Executive Charts (Top 10 Delayed Vendors & Overdue by Plant) */}
      <VendorExecutiveCharts
        vendorKPIs={vendorKPIs}
        orders={orders}
        selectedVendor={selectedVendorChartFilter}
        onSelectVendor={setSelectedVendorChartFilter}
        isPresentationMode={isPresentationMode}
      />

      {/* Vendor Scorecard Table */}
      <section
        aria-label="جدول تحليل أداء الموردين"
        className="overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-sm"
      >
        <div className="flex flex-col gap-3 border-b border-slate-200/70 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold text-slate-900">تقييم أداء الموردين (OTIF)</h2>
              {selectedVendorChartFilter && (
                <button
                  type="button"
                  onClick={() => setSelectedVendorChartFilter('')}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700 transition-colors hover:bg-rose-100"
                >
                  <span>عرض المورد: {parseSapVendor(selectedVendorChartFilter).name}</span>
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              يُرتب الجدول تلقائياً لعرض الموردين ذوي التأخيرات أو مشاكل الجودة في الأعلى لسرعة المتابعة.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onTogglePresentationMode}
              className={`inline-flex h-8.5 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 text-xs font-semibold transition-colors ${
                isPresentationMode
                  ? 'border-indigo-600 bg-indigo-600 text-white hover:bg-indigo-700'
                  : 'border-indigo-200/80 bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
              }`}
            >
              {isPresentationMode ? (
                <>
                  <Minimize2 className="h-3.5 w-3.5 shrink-0" />
                  <span>إنهاء العرض</span>
                </>
              ) : (
                <>
                  <Maximize2 className="h-3.5 w-3.5 shrink-0" />
                  <span>وضع العرض</span>
                </>
              )}
            </button>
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

        {displayedVendors.length === 0 ? (
          <div className="px-6 py-16 text-center text-sm text-slate-500">
            {selectedVendorChartFilter
              ? 'لا توجد بيانات مطابقة للمورد المحدد.'
              : 'لا توجد بيانات موردين متاحة حالياً. قم بإضافة أو استيراد أوامر شراء لعرض التحليل.'}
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
                {displayedVendors.map((vendor) => {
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
                        <div className="font-bold text-slate-900">
                          {parseSapVendor(vendor.vendorName).name}
                        </div>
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
