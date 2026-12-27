import React, { useState } from 'react';
import {
  CheckCircle2,
  RefreshCw,
  FilePlus2,
  Trash2,
  ChevronDown,
  ChevronUp,
  X,
  FileSpreadsheet,
} from 'lucide-react';
import { ImportSummary } from '../types/supply';

interface ImportSummaryModalProps {
  summary: ImportSummary | null;
  onClose: () => void;
}

export const ImportSummaryModal: React.FC<ImportSummaryModalProps> = ({
  summary,
  onClose,
}) => {
  const [showClosedList, setShowClosedList] = useState(false);

  if (!summary) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-summary-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
              <FileSpreadsheet className="h-5 w-5" />
            </span>
            <div>
              <h3
                id="import-summary-title"
                className="text-base font-bold text-slate-900"
              >
                ملخص استيراد شيت SAP
              </h3>
              <p className="text-xs text-slate-500">
                {summary.fileName} ·{' '}
                {summary.mode === 'replace'
                  ? 'وضع الاستبدال الكامل'
                  : 'وضع الدمج والتحديث الذكي'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="max-h-[68vh] overflow-y-auto p-5">
          {/* 4 Color-Coded Stat Cards */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {/* Closed / Completed */}
            <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3.5">
              <div>
                <p className="text-xs font-bold text-emerald-900">
                  تم إغلاقها بالكامل
                </p>
                <p className="mt-0.5 text-[11px] text-emerald-700/90">
                  تحول المتبقي إلى صفر أو الحالة مكتملة
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-2xl font-extrabold text-emerald-700 tabular-nums">
                  {summary.closedCount}
                </span>
                <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
              </div>
            </div>

            {/* Updated */}
            <div className="flex items-center justify-between rounded-xl border border-sky-200 bg-sky-50/70 px-4 py-3.5">
              <div>
                <p className="text-xs font-bold text-sky-900">
                  تم تحديث كمياتها
                </p>
                <p className="mt-0.5 text-[11px] text-sky-700/90">
                  تغيّر المسلّم أو المتبقي أو تاريخ التسليم
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-2xl font-extrabold text-sky-700 tabular-nums">
                  {summary.updatedCount}
                </span>
                <RefreshCw className="h-5 w-5 shrink-0 text-sky-600" />
              </div>
            </div>

            {/* New POs Added */}
            <div className="flex items-center justify-between rounded-xl border border-indigo-200 bg-indigo-50/70 px-4 py-3.5">
              <div>
                <p className="text-xs font-bold text-indigo-900">
                  أوامر شراء جديدة
                </p>
                <p className="mt-0.5 text-[11px] text-indigo-700/90">
                  بنود جديدة أُضيفت إلى قاعدة البيانات
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-2xl font-extrabold text-indigo-700 tabular-nums">
                  {summary.newCount}
                </span>
                <FilePlus2 className="h-5 w-5 shrink-0 text-indigo-600" />
              </div>
            </div>

            {/* Deleted Skipped */}
            <div className="flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3.5">
              <div>
                <p className="text-xs font-bold text-amber-900">
                  بنود ملغية تم تجاهلها
                </p>
                <p className="mt-0.5 text-[11px] text-amber-800/90">
                  تحتوي على مؤشر حذف Deletion Indicator
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-2xl font-extrabold text-amber-700 tabular-nums">
                  {summary.skippedDeletedCount}
                </span>
                <Trash2 className="h-5 w-5 shrink-0 text-amber-600" />
              </div>
            </div>
          </div>

          {/* Subtle meta summary line */}
          {(summary.unchangedCount > 0 || summary.preservedDetailsCount > 0) && (
            <div className="mt-3.5 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-[11px] text-slate-600">
              {summary.unchangedCount > 0 && (
                <span>
                  بنود مطابقة بدون تغيير:{' '}
                  <strong className="font-mono text-slate-900 tabular-nums">
                    {summary.unchangedCount}
                  </strong>
                </span>
              )}
              {summary.preservedDetailsCount > 0 && (
                <span>
                  تم الحفاظ على الملاحظات اليدوية أو أرقام الهواتف في{' '}
                  <strong className="font-mono text-slate-900 tabular-nums">
                    {summary.preservedDetailsCount}
                  </strong>{' '}
                  بند
                </span>
              )}
            </div>
          )}

          {/* Expandable preview list of newly closed POs */}
          {summary.closedOrders.length > 0 && (
            <div className="mt-4 overflow-hidden rounded-lg border border-emerald-200 bg-white">
              <button
                type="button"
                onClick={() => setShowClosedList((prev) => !prev)}
                className="flex w-full cursor-pointer items-center justify-between bg-emerald-50/50 px-4 py-2.5 text-right text-xs font-bold text-emerald-900 transition-colors hover:bg-emerald-50"
              >
                <span>
                  معاينة أوامر الشراء المغلقة حديثاً ({summary.closedOrders.length})
                </span>
                {showClosedList ? (
                  <ChevronUp className="h-4 w-4 text-emerald-700" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-emerald-700" />
                )}
              </button>

              {showClosedList && (
                <div className="max-h-56 overflow-y-auto border-t border-emerald-100">
                  <table className="w-full border-collapse text-right text-xs">
                    <thead>
                      <tr className="border-b border-slate-100 bg-slate-50 font-semibold text-slate-600">
                        <th className="px-3 py-2 whitespace-nowrap">رقم PO</th>
                        <th className="px-3 py-2">المورد</th>
                        <th className="px-3 py-2">الصنف</th>
                        <th className="px-3 py-2 whitespace-nowrap">الكمية</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {summary.closedOrders.map((item) => (
                        <tr key={item.id}>
                          <td className="px-3 py-2 font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                            {item.poNumber}
                            {item.itemNumber ? (
                              <span className="mr-1 text-[10px] font-normal text-slate-500">
                                /{item.itemNumber}
                              </span>
                            ) : null}
                          </td>
                          <td
                            className="max-w-[160px] truncate px-3 py-2 text-slate-700"
                            title={item.vendorName}
                          >
                            {item.vendorName}
                          </td>
                          <td
                            className="max-w-[200px] truncate px-3 py-2 text-slate-600"
                            title={item.materialDesc}
                          >
                            {item.materialDesc}
                          </td>
                          <td className="px-3 py-2 font-mono text-emerald-700 tabular-nums whitespace-nowrap">
                            {item.deliveredQty.toLocaleString('en-US')}/
                            {item.orderedQty.toLocaleString('en-US')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end border-t border-slate-200 bg-slate-50/70 px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg bg-slate-900 px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/30"
          >
            حسناً / إغلاق
          </button>
        </div>
      </div>
    </div>
  );
};
