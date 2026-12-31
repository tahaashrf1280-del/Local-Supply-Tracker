import React, { useMemo } from 'react';
import {
  Sun,
  Clock,
  AlertTriangle,
  Building2,
  ArrowLeft,
  X,
} from 'lucide-react';
import { PurchaseOrder } from '../types/supply';
import {
  getDaysDifferenceFromToday,
  isOrderDueSoon,
  isOrderOverdue,
} from '../utils/supplyMetrics';
import { getEffectiveCurrency, getEffectiveNetValue } from '../utils/monthlyReport';
import { parseSapVendor } from '../utils/vendorMatching';

interface MorningBriefingBannerProps {
  orders: PurchaseOrder[];
  onStartFollowUp: () => void;
  onDismiss: () => void;
}

export const MorningBriefingBanner: React.FC<MorningBriefingBannerProps> = ({
  orders,
  onStartFollowUp,
  onDismiss,
}) => {
  const briefing = useMemo(() => {
    let dueSoonCount = 0;
    let dueTodayCount = 0;
    let overdueCount = 0;
    let newlyOverdueCount = 0;

    const vendorMap = new Map<
      string,
      { name: string; count: number; valueEGP: number }
    >();

    for (const order of orders) {
      const diff = getDaysDifferenceFromToday(order.deliveryDate);

      if (isOrderDueSoon(order)) {
        dueSoonCount += 1;
        if (diff === 0) dueTodayCount += 1;
      }

      if (isOrderOverdue(order)) {
        overdueCount += 1;
        if (diff === -1) newlyOverdueCount += 1;

        const cleanName = parseSapVendor(order.vendorName).name || 'مورد غير محدد';
        const val = getEffectiveNetValue(order);
        const curr = getEffectiveCurrency(order);
        const egpVal = val !== null && curr === 'EGP' ? val : 0;

        const existing = vendorMap.get(cleanName) ?? {
          name: cleanName,
          count: 0,
          valueEGP: 0,
        };
        existing.count += 1;
        existing.valueEGP += egpVal;
        vendorMap.set(cleanName, existing);
      }
    }

    const topPriorityVendor =
      Array.from(vendorMap.values()).sort((a, b) => {
        if (b.count !== a.count) return b.count - a.count;
        return b.valueEGP - a.valueEGP;
      })[0] ?? null;

    return {
      dueSoonCount,
      dueTodayCount,
      overdueCount,
      newlyOverdueCount,
      topPriorityVendor,
    };
  }, [orders]);

  if (orders.length === 0) return null;

  const formattedTopValue =
    briefing.topPriorityVendor && briefing.topPriorityVendor.valueEGP > 0
      ? `${Math.round(briefing.topPriorityVendor.valueEGP).toLocaleString('en-US')} ج.م`
      : null;

  return (
    <section
      aria-label="ملخص الصباح التلقائي"
      className="relative overflow-hidden rounded-2xl bg-gradient-to-l from-indigo-600 via-indigo-700 to-slate-900 p-4 text-white shadow-sm sm:px-5 sm:py-4 print:hidden"
    >
      {/* Subtle decorative glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-12 -left-12 h-40 w-40 rounded-full bg-indigo-400/20 blur-2xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-10 right-16 h-32 w-32 rounded-full bg-sky-400/10 blur-2xl"
      />

      <div className="relative flex flex-col gap-3.5 lg:flex-row lg:items-center lg:justify-between">
        {/* Briefing title + 3 concise metrics */}
        <div className="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
          <div className="flex shrink-0 items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 text-amber-300 ring-1 ring-white/20 backdrop-blur-xs">
              <Sun className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-sm font-bold tracking-tight text-white">
                ملخص الصباح التلقائي
              </h2>
              <p className="text-[11px] text-indigo-100/85">
                أبرز أولويات المتابعة المحلية اليوم
              </p>
            </div>
          </div>

          <div className="hidden h-9 w-px bg-white/15 sm:block" aria-hidden="true" />

          <div className="grid flex-1 grid-cols-1 gap-2 sm:grid-cols-3 sm:gap-3">
            {/* Due Today / Within 48h */}
            <div className="flex items-center gap-2.5 rounded-xl bg-white/10 px-3 py-2 ring-1 ring-white/10">
              <Clock className="h-4 w-4 shrink-0 text-amber-300" />
              <div className="min-w-0">
                <div className="text-[10.5px] font-medium text-indigo-100/80">
                  مستحق اليوم / خلال 48 ساعة
                </div>
                <div className="text-xs font-bold text-white tabular-nums">
                  {briefing.dueSoonCount.toLocaleString('en-US')} بند
                  {briefing.dueTodayCount > 0 && (
                    <span className="mr-1.5 text-[10.5px] font-medium text-amber-200">
                      (منها {briefing.dueTodayCount} اليوم)
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Newly Overdue / Total Overdue */}
            <div className="flex items-center gap-2.5 rounded-xl bg-white/10 px-3 py-2 ring-1 ring-white/10">
              <AlertTriangle className="h-4 w-4 shrink-0 text-rose-300" />
              <div className="min-w-0">
                <div className="text-[10.5px] font-medium text-indigo-100/80">
                  {briefing.newlyOverdueCount > 0
                    ? 'متأخر حديثاً (يوم) / الإجمالي'
                    : 'إجمالي الأوامر المتأخرة'}
                </div>
                <div className="text-xs font-bold text-white tabular-nums">
                  {briefing.newlyOverdueCount > 0 ? (
                    <>
                      {briefing.newlyOverdueCount.toLocaleString('en-US')} جديد
                      <span className="mx-1 text-indigo-200/70">·</span>
                      <span className="text-rose-200">
                        {briefing.overdueCount.toLocaleString('en-US')} إجمالي
                      </span>
                    </>
                  ) : (
                    `${briefing.overdueCount.toLocaleString('en-US')} بند متأخر`
                  )}
                </div>
              </div>
            </div>

            {/* Top Priority Vendor */}
            <div className="flex items-center gap-2.5 rounded-xl bg-white/10 px-3 py-2 ring-1 ring-white/10">
              <Building2 className="h-4 w-4 shrink-0 text-sky-300" />
              <div className="min-w-0">
                <div className="text-[10.5px] font-medium text-indigo-100/80">
                  المورد ذو الأولوية القصوى
                </div>
                {briefing.topPriorityVendor ? (
                  <div
                    className="truncate text-xs font-bold text-white"
                    title={`${briefing.topPriorityVendor.name} (${briefing.topPriorityVendor.count} متأخر${formattedTopValue ? ` · ${formattedTopValue}` : ''})`}
                  >
                    {briefing.topPriorityVendor.name}{' '}
                    <span className="text-[10.5px] font-semibold text-rose-200 tabular-nums">
                      ({briefing.topPriorityVendor.count}
                      {formattedTopValue ? ` · ${formattedTopValue}` : ''})
                    </span>
                  </div>
                ) : (
                  <div className="text-xs font-bold text-emerald-200">
                    لا توجد تأخيرات حالياً
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex shrink-0 items-center justify-end gap-2">
          {briefing.overdueCount > 0 && (
            <button
              type="button"
              onClick={onStartFollowUp}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl bg-white px-3.5 text-xs font-bold text-slate-900 shadow-xs transition-all hover:bg-indigo-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
            >
              <span>ابدأ المتابعة</span>
              <ArrowLeft className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onDismiss}
            title="إخفاء الملخص لليوم"
            aria-label="إخفاء ملخص الصباح لليوم"
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-indigo-100/80 transition-colors hover:bg-white/15 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </section>
  );
};
