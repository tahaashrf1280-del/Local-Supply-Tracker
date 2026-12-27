import React from 'react';
import { X, AlertTriangle, FileSpreadsheet } from 'lucide-react';
import { ParsedExcelResult } from '../types/supply';

interface ImportPreviewModalProps {
  parsedResult: ParsedExcelResult | null;
  onCancel: () => void;
  onConfirm: (mode: 'merge' | 'replace') => void;
}

export const ImportPreviewModal: React.FC<ImportPreviewModalProps> = ({
  parsedResult,
  onCancel,
  onConfirm,
}) => {
  if (!parsedResult) return null;

  const previewRows = parsedResult.orders.slice(0, 5);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-modal-title"
      onClick={onCancel}
    >
      <div
        className="w-full max-w-3xl overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <FileSpreadsheet className="h-5 w-5 text-emerald-700" />
            <div>
              <h3 id="import-modal-title" className="text-base font-bold text-slate-900">
                معاينة استيراد شيت SAP
              </h3>
              <p className="text-xs text-slate-500">
                الملف: {parsedResult.fileName} · تم التعرف على{' '}
                <span className="font-mono font-semibold text-slate-800 tabular-nums">
                  {parsedResult.orders.length}
                </span>{' '}
                سطر شراء
                {parsedResult.skippedDeletedCount > 0 && (
                  <>
                    {' '}
                    · تم تخطي{' '}
                    <span className="font-mono font-semibold text-amber-700 tabular-nums">
                      {parsedResult.skippedDeletedCount}
                    </span>{' '}
                    سطر محذوف
                  </>
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="إغلاق"
            className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[65vh] overflow-y-auto p-5">
          {parsedResult.skippedDeletedCount > 0 && (
            <div className="mb-4 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700">
              تم تجاهل{' '}
              <span className="font-mono font-bold text-slate-900 tabular-nums">
                {parsedResult.skippedDeletedCount}
              </span>{' '}
              سطر يحتوي على مؤشر حذف (<span className="font-mono">Deletion Indicator</span>) ولن يتم استيرادها.
            </div>
          )}

          {parsedResult.warnings.length > 0 && (
            <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              <div className="flex items-center gap-1.5 font-bold">
                <AlertTriangle className="h-4 w-4 text-amber-600" />
                <span>تنبيهات قراءة الملف ({parsedResult.warnings.length})</span>
              </div>
              <ul className="mt-1.5 list-inside list-disc space-y-0.5 text-amber-800">
                {parsedResult.warnings.slice(0, 4).map((w, idx) => (
                  <li key={idx}>{w}</li>
                ))}
                {parsedResult.warnings.length > 4 && (
                  <li>و {parsedResult.warnings.length - 4} تنبيهات إضافية...</li>
                )}
              </ul>
            </div>
          )}

          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full min-w-[600px] border-collapse text-right text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                  <th className="px-3 py-2.5">رقم PO</th>
                  <th className="px-3 py-2.5">المورد</th>
                  <th className="px-3 py-2.5">الصنف</th>
                  <th className="px-3 py-2.5">الكمية</th>
                  <th className="px-3 py-2.5">التسليم</th>
                  <th className="px-3 py-2.5">الحالة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {previewRows.map((row) => (
                  <tr key={row.id} className="bg-white">
                    <td className="px-3 py-2 font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                      {row.poNumber}
                      {row.itemNumber && (
                        <span className="mr-1.5 text-[10px] font-normal text-slate-500">
                          /{row.itemNumber}
                        </span>
                      )}
                    </td>
                    <td className="max-w-[160px] truncate px-3 py-2 text-slate-700" title={row.vendorName}>
                      {row.vendorName}
                    </td>
                    <td className="max-w-[180px] truncate px-3 py-2 text-slate-700" title={row.materialDesc}>
                      {row.materialDesc}
                    </td>
                    <td className="px-3 py-2 font-mono text-slate-700 tabular-nums whitespace-nowrap">
                      {row.deliveredQty}/{row.orderedQty}
                    </td>
                    <td className="px-3 py-2 font-mono text-slate-700 tabular-nums whitespace-nowrap">
                      {row.deliveryDate}
                    </td>
                    <td className="px-3 py-2 text-slate-700 whitespace-nowrap">{row.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {parsedResult.orders.length > previewRows.length && (
            <p className="mt-2 text-xs text-slate-500">
              يتم عرض أول {previewRows.length} صفوف من أصل {parsedResult.orders.length} أمر شراء مستورد.
            </p>
          )}
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-slate-200 bg-slate-50/70 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
          >
            إلغاء الاستيراد
          </button>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onConfirm('replace')}
              disabled={parsedResult.orders.length === 0}
              className="rounded-lg border border-rose-200 bg-white px-4 py-2 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              استبدال البيانات الحالية
            </button>
            <button
              type="button"
              onClick={() => onConfirm('merge')}
              disabled={parsedResult.orders.length === 0}
              className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              دمج وتحديث السجلات
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
