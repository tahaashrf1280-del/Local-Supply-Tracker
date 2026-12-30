import React, { useEffect, useState } from 'react';
import { AlertTriangle, ShieldCheck, Trash2, Loader2, X } from 'lucide-react';

interface ClearOrdersModalProps {
  isOpen: boolean;
  ordersCount: number;
  onClose: () => void;
  onConfirmClear: () => Promise<void>;
}

const CONFIRM_WORD = 'مسح';

export const ClearOrdersModal: React.FC<ClearOrdersModalProps> = ({
  isOpen,
  ordersCount,
  onClose,
  onConfirmClear,
}) => {
  const [confirmText, setConfirmText] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setConfirmText('');
      setIsDeleting(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const isConfirmed = confirmText.trim() === CONFIRM_WORD;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isConfirmed || isDeleting) return;
    setIsDeleting(true);
    try {
      await onConfirmClear();
      onClose();
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="clear-orders-modal-title"
      onClick={() => {
        if (!isDeleting) onClose();
      }}
    >
      <div
        className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-rose-100 bg-rose-50/70 px-5 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-600 text-white shadow-xs">
              <AlertTriangle className="h-5 w-5" />
            </span>
            <div>
              <h3
                id="clear-orders-modal-title"
                className="text-base font-bold text-slate-900"
              >
                تأكيد مسح جميع أوامر الشراء
              </h3>
              <p className="mt-0.5 text-xs font-medium text-rose-700">
                إجراء نهائي لا يمكن التراجع عنه
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isDeleting}
            aria-label="إغلاق النافذة"
            className="cursor-pointer rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-rose-100/70 hover:text-slate-700 disabled:opacity-40"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4 p-5">
          <p className="text-[13px] leading-relaxed text-slate-700">
            سيتم حذف جميع أوامر الشراء المستوردة (
            <strong className="font-bold text-rose-700 tabular-nums">
              {ordersCount.toLocaleString('en-US')} بند
            </strong>
            ) نهائياً من حسابك.
          </p>

          <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200/80 bg-emerald-50/70 px-3.5 py-3 text-xs font-semibold text-emerald-800">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            <span>لن يتم حذف دليل أرقام هواتف وإيميلات الموردين.</span>
          </div>

          <div>
            <label
              htmlFor="clear-orders-confirm-input"
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              للتأكيد، اكتب كلمة{' '}
              <span className="rounded bg-rose-50 px-1.5 py-0.5 font-bold text-rose-700 ring-1 ring-rose-200">
                {CONFIRM_WORD}
              </span>{' '}
              في الحقل التالي:
            </label>
            <input
              id="clear-orders-confirm-input"
              type="text"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              disabled={isDeleting}
              autoFocus
              autoComplete="off"
              placeholder={`اكتب "${CONFIRM_WORD}" هنا...`}
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 text-sm font-semibold text-slate-900 placeholder:font-normal placeholder:text-slate-400 focus:border-rose-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-500/20 disabled:opacity-60"
            />
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={isDeleting}
              className="cursor-pointer rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
            >
              إلغاء
            </button>

            <button
              type="submit"
              disabled={!isConfirmed || isDeleting || ordersCount === 0}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-rose-700 disabled:cursor-not-allowed disabled:bg-rose-300 disabled:text-white/90"
            >
              {isDeleting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>جارٍ مسح البيانات...</span>
                </>
              ) : (
                <>
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>تأكيد الحذف النهائي</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
