import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ShieldCheck,
  Trash2,
  Loader2,
  X,
  Layers,
  Calendar,
  Clock,
} from 'lucide-react';
import { PurchaseOrder } from '../types/supply';
import { isOrderOverdue } from '../utils/supplyMetrics';
import {
  formatMonthLabelArabic,
  getCurrentYearMonth,
  getEffectiveDocumentDate,
  getOrdersForMonth,
} from '../utils/monthlyReport';

export type ClearOrdersScope = 'all' | 'month' | 'overdue';

interface ClearOrdersModalProps {
  isOpen: boolean;
  orders: PurchaseOrder[];
  onClose: () => void;
  onConfirmClear: (targetOrders: PurchaseOrder[], scope: ClearOrdersScope) => Promise<void>;
}

const CONFIRM_WORD = 'مسح';

export const ClearOrdersModal: React.FC<ClearOrdersModalProps> = ({
  isOpen,
  orders,
  onClose,
  onConfirmClear,
}) => {
  const availableMonths = useMemo(() => {
    const set = new Set<string>();
    orders.forEach((o) => {
      const d = getEffectiveDocumentDate(o);
      if (d && /^\d{4}-\d{2}/.test(d)) {
        set.add(d.slice(0, 7));
      }
    });
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [orders]);

  const defaultMonth = availableMonths[0] || getCurrentYearMonth();

  const [scope, setScope] = useState<ClearOrdersScope>('all');
  const [selectedMonth, setSelectedMonth] = useState<string>(defaultMonth);
  const [confirmText, setConfirmText] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setScope('all');
      setSelectedMonth(availableMonths[0] || getCurrentYearMonth());
      setConfirmText('');
      setIsDeleting(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const overdueOrders = useMemo(() => orders.filter(isOrderOverdue), [orders]);
  const monthOrders = useMemo(
    () => (selectedMonth ? getOrdersForMonth(orders, selectedMonth) : []),
    [orders, selectedMonth]
  );

  const matchingOrders = useMemo(() => {
    if (scope === 'overdue') return overdueOrders;
    if (scope === 'month') return monthOrders;
    return orders;
  }, [scope, orders, overdueOrders, monthOrders]);

  if (!isOpen) return null;

  const matchingCount = matchingOrders.length;
  const isConfirmed = confirmText.trim() === CONFIRM_WORD;
  const canDelete = isConfirmed && matchingCount > 0 && !isDeleting;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canDelete) return;
    setIsDeleting(true);
    try {
      await onConfirmClear(matchingOrders, scope);
      onClose();
    } finally {
      setIsDeleting(false);
    }
  };

  const scopeOptions: Array<{
    id: ClearOrdersScope;
    title: string;
    desc: string;
    count: number;
    icon: React.ComponentType<{ className?: string }>;
    accentActive: string;
    badgeCls: string;
  }> = [
    {
      id: 'all',
      title: 'مسح جميع أوامر الشراء',
      desc: 'حذف كافة البنود المستوردة حالياً من حسابك.',
      count: orders.length,
      icon: Layers,
      accentActive: 'border-rose-500 bg-rose-50/70 ring-1 ring-rose-500/20',
      badgeCls: 'bg-slate-100 text-slate-700',
    },
    {
      id: 'month',
      title: 'مسح أوامر شراء شهر محدد فقط',
      desc: 'مطابقة تاريخ المستند (أو تاريخ التسليم إذا غاب تاريخ المستند).',
      count: monthOrders.length,
      icon: Calendar,
      accentActive: 'border-indigo-500 bg-indigo-50/60 ring-1 ring-indigo-500/20',
      badgeCls: 'bg-indigo-100/80 text-indigo-700',
    },
    {
      id: 'overdue',
      title: 'مسح الأوامر المتأخرة فقط',
      desc: 'البنود المفتوحة التي تجاوزت تاريخ تسليمها المقرر (نفس منطق المؤشرات).',
      count: overdueOrders.length,
      icon: Clock,
      accentActive: 'border-amber-500 bg-amber-50/70 ring-1 ring-amber-500/20',
      badgeCls: 'bg-rose-100 text-rose-700',
    },
  ];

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
        className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-rose-100 bg-rose-50/70 px-5 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-600 text-white shadow-xs">
              <AlertTriangle className="h-5 w-5" />
            </span>
            <div>
              <h3
                id="clear-orders-modal-title"
                className="text-base font-bold text-slate-900"
              >
                تأكيد مسح أوامر الشراء
              </h3>
              <p className="mt-0.5 text-xs font-medium text-rose-700">
                اختر نطاق المسح المطلوب بدقة قبل التأكيد النهائي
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
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="flex-1 space-y-4 overflow-y-auto p-5"
        >
          {/* Scope Selector */}
          <fieldset className="space-y-2.5" disabled={isDeleting}>
            <legend className="mb-1 text-xs font-bold text-slate-700">
              اختر نطاق البيانات المراد مسحها:
            </legend>

            {scopeOptions.map((option) => {
              const Icon = option.icon;
              const isSelected = scope === option.id;
              return (
                <label
                  key={option.id}
                  className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-all ${
                    isSelected
                      ? option.accentActive
                      : 'border-slate-200/80 bg-white hover:border-slate-300 hover:bg-slate-50/70'
                  }`}
                >
                  <input
                    type="radio"
                    name="clear-orders-scope"
                    value={option.id}
                    checked={isSelected}
                    onChange={() => setScope(option.id)}
                    className="mt-1 h-4 w-4 shrink-0 cursor-pointer accent-rose-600"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[13px] font-bold text-slate-900">
                        <Icon className="h-3.5 w-3.5 shrink-0 text-slate-600" />
                        <span>{option.title}</span>
                      </span>
                      <span
                        className={`shrink-0 rounded-md px-2 py-0.5 text-[11px] font-bold tabular-nums ${option.badgeCls}`}
                      >
                        {option.count.toLocaleString('en-US')} بند
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11.5px] leading-snug text-slate-500">
                      {option.desc}
                    </p>
                  </div>
                </label>
              );
            })}
          </fieldset>

          {/* Month & Year Selector when scope === 'month' */}
          {scope === 'month' && (
            <div className="rounded-xl border border-indigo-200/70 bg-indigo-50/40 p-3.5">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <label
                  htmlFor="clear-orders-month-input"
                  className="text-xs font-bold text-indigo-900"
                >
                  الشهر والسنة المستهدفة:
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="clear-orders-month-input"
                    type="month"
                    value={selectedMonth}
                    disabled={isDeleting}
                    onChange={(e) => {
                      if (e.target.value) setSelectedMonth(e.target.value);
                    }}
                    className="h-9 rounded-lg border border-indigo-200 bg-white px-2.5 text-xs font-semibold text-slate-900 tabular-nums focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                  <span className="text-xs font-semibold text-indigo-800">
                    {formatMonthLabelArabic(selectedMonth)}
                  </span>
                </div>
              </div>

              {availableMonths.length > 0 && (
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-medium text-indigo-800/80">
                    أشهر متاحة:
                  </span>
                  {availableMonths.slice(0, 6).map((ym) => (
                    <button
                      key={ym}
                      type="button"
                      disabled={isDeleting}
                      onClick={() => setSelectedMonth(ym)}
                      className={`cursor-pointer rounded-md border px-2 py-0.5 text-[11px] font-semibold tabular-nums transition-colors ${
                        selectedMonth === ym
                          ? 'border-indigo-600 bg-indigo-600 text-white'
                          : 'border-indigo-200 bg-white text-indigo-700 hover:bg-indigo-100/70'
                      }`}
                    >
                      {ym}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Dynamic Live Count Warning Box */}
          <div
            className={`rounded-xl border px-3.5 py-3 text-[13px] leading-relaxed ${
              matchingCount > 0
                ? 'border-rose-200/80 bg-rose-50/70 text-rose-900'
                : 'border-slate-200 bg-slate-50 text-slate-600'
            }`}
          >
            {matchingCount > 0 ? (
              <p>
                سيتم حذف{' '}
                <strong className="font-bold text-rose-700 tabular-nums">
                  {matchingCount.toLocaleString('en-US')}
                </strong>{' '}
                بند نهائياً من حسابك.
              </p>
            ) : (
              <p className="text-xs font-semibold text-slate-600">
                لا توجد أوامر شراء مطابقة لهذا الاختيار.
              </p>
            )}
          </div>

          {/* Vendor Directory Reassurance */}
          <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200/80 bg-emerald-50/70 px-3.5 py-2.5 text-xs font-semibold text-emerald-800">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            <span>لن يتم حذف دليل أرقام هواتف وإيميلات الموردين.</span>
          </div>

          {/* Safety Confirmation Word */}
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
              disabled={isDeleting || matchingCount === 0}
              autoComplete="off"
              placeholder={`اكتب "${CONFIRM_WORD}" هنا...`}
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 text-sm font-semibold text-slate-900 placeholder:font-normal placeholder:text-slate-400 focus:border-rose-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-500/20 disabled:cursor-not-allowed disabled:opacity-60"
            />
          </div>

          {/* Actions */}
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
              disabled={!canDelete}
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
                  <span>
                    تأكيد الحذف النهائي (
                    <span className="tabular-nums">
                      {matchingCount.toLocaleString('en-US')}
                    </span>
                    )
                  </span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
