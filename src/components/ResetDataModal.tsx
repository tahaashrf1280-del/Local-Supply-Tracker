import React from 'react';
import { X, RotateCcw, Trash2 } from 'lucide-react';

interface ResetDataModalProps {
  isOpen: boolean;
  onClose: () => void;
  onResetToSample: () => void;
  onClearAll: () => void;
}

export const ResetDataModal: React.FC<ResetDataModalProps> = ({
  isOpen,
  onClose,
  onResetToSample,
  onClearAll,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reset-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h3 id="reset-modal-title" className="text-base font-bold text-slate-900">
            إدارة بيانات مساحة العمل
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3 p-5">
          <p className="text-xs leading-relaxed text-slate-600">
            تُحفظ جميع أوامر الشراء والتعديلات سحابياً بشكل خاص ومعزول ضمن حسابك الشخصي على Cloud Firestore. يمكنك اختيار أحد الإجراءين التاليين:
          </p>

          <button
            type="button"
            onClick={() => {
              onResetToSample();
              onClose();
            }}
            className="flex w-full items-start gap-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 text-right transition-colors hover:border-slate-300 hover:bg-slate-100"
          >
            <RotateCcw className="mt-0.5 h-4 w-4 shrink-0 text-slate-700" />
            <div>
              <div className="text-sm font-bold text-slate-900">
                استعادة البيانات التجريبية (8 أوامر شراء)
              </div>
              <div className="mt-0.5 text-xs text-slate-500">
                استبدال السجلات الحالية بنموذج أوامر شراء واقعية لمصنع الأجهزة المنزلية.
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              onClearAll();
              onClose();
            }}
            className="flex w-full items-start gap-3 rounded-lg border border-rose-200 bg-rose-50/50 p-3.5 text-right transition-colors hover:border-rose-300 hover:bg-rose-50"
          >
            <Trash2 className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            <div>
              <div className="text-sm font-bold text-rose-800">
                مسح جميع البيانات والبدء من الصفر
              </div>
              <div className="mt-0.5 text-xs text-rose-700/80">
                حذف كافة أوامر الشراء المحفوظة استعداداً لاستيراد شيت SAP جديد.
              </div>
            </div>
          </button>
        </div>

        <div className="flex justify-end border-t border-slate-100 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
          >
            إلغاء
          </button>
        </div>
      </div>
    </div>
  );
};
