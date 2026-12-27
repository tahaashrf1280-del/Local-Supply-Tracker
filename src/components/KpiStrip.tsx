import React from 'react';
import {
  ClipboardList,
  AlertTriangle,
  Clock,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import { DashboardKPIs } from '../types/supply';

interface KpiStripProps {
  kpis: DashboardKPIs;
  onQuickFilter: (
    type: 'open' | 'overdue' | 'dueSoon' | 'qc' | 'rejected' | 'vendors'
  ) => void;
  openOnly: boolean;
  overdueOnly: boolean;
  dueSoonOnly: boolean;
  statusFilter: string;
}

export const KpiStrip: React.FC<KpiStripProps> = ({
  kpis,
  onQuickFilter,
  openOnly,
  overdueOnly,
  dueSoonOnly,
  statusFilter,
}) => {
  const otifTone =
    kpis.overallOTIF >= 85
      ? {
          text: 'text-emerald-700',
          bar: 'bg-emerald-600',
          label: 'أداء ممتاز',
          border: 'border-emerald-200/80 hover:ring-emerald-300/60',
          bg: 'bg-emerald-50/40',
        }
      : kpis.overallOTIF >= 65
      ? {
          text: 'text-amber-700',
          bar: 'bg-amber-500',
          label: 'يحتاج متابعة',
          border: 'border-amber-200/80 hover:ring-amber-300/60',
          bg: 'bg-amber-50/40',
        }
      : {
          text: 'text-rose-700',
          bar: 'bg-rose-600',
          label: 'دون المستهدف',
          border: 'border-rose-200/80 hover:ring-rose-300/60',
          bg: 'bg-rose-50/40',
        };

  const isQCActive = statusFilter === 'تحت فحص الجودة';
  const isRejectedActive = statusFilter === 'مرفوض';

  const handleQCKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onQuickFilter('qc');
    }
  };

  return (
    <section
      aria-label="مؤشرات الأداء الرئيسية"
      className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5 lg:gap-4"
    >
      {/* Total Open POs */}
      <button
        type="button"
        onClick={() => onQuickFilter('open')}
        aria-pressed={openOnly}
        className={`group flex cursor-pointer flex-col justify-between rounded-xl border p-4 text-right transition-all duration-150 hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/25 ${
          openOnly
            ? 'border-slate-900 bg-slate-50 shadow-sm ring-2 ring-slate-900/15'
            : 'border-slate-200 bg-white hover:border-slate-300 hover:ring-1 hover:ring-slate-200'
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <span className="text-xs font-semibold text-slate-700">
            إجمالي أوامر الشراء المفتوحة
          </span>
          <ClipboardList
            className={`h-4 w-4 shrink-0 transition-colors ${
              openOnly ? 'text-slate-900' : 'text-slate-400 group-hover:text-slate-700'
            }`}
          />
        </div>
        <div className="mt-3 flex items-baseline justify-between gap-2">
          <span className="font-mono text-2xl font-bold tracking-tight text-slate-900 tabular-nums sm:text-3xl">
            {kpis.openPOs}
          </span>
          <span className="text-xs font-medium text-slate-500 tabular-nums">
            {openOnly ? 'مصفاة الآن · المفتوحة' : `من أصل ${kpis.totalPOs}`}
          </span>
        </div>
      </button>

      {/* Overdue Deliveries (Rose) */}
      <button
        type="button"
        onClick={() => onQuickFilter('overdue')}
        aria-pressed={overdueOnly}
        className={`group flex cursor-pointer flex-col justify-between rounded-xl border p-4 text-right transition-all duration-150 hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/30 ${
          overdueOnly
            ? 'border-rose-500 bg-rose-50 shadow-sm ring-2 ring-rose-500/20'
            : kpis.overdueCount > 0
            ? 'border-rose-200 bg-rose-50/50 hover:border-rose-300 hover:ring-1 hover:ring-rose-200'
            : 'border-slate-200 bg-white hover:border-slate-300 hover:ring-1 hover:ring-slate-200'
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <span className="text-xs font-semibold text-rose-800">
            توريدات متأخرة
          </span>
          <AlertTriangle
            className={`h-4 w-4 shrink-0 ${
              kpis.overdueCount > 0 || overdueOnly ? 'text-rose-600' : 'text-slate-400'
            }`}
          />
        </div>
        <div className="mt-3 flex items-baseline justify-between gap-2">
          <span className="font-mono text-2xl font-bold tracking-tight text-rose-700 tabular-nums sm:text-3xl">
            {kpis.overdueCount}
          </span>
          <span className="text-xs font-medium text-rose-700/80">
            {overdueOnly ? 'مصفاة الآن' : kpis.overdueCount > 0 ? 'تتطلب متابعة عاجلة' : 'لا توجد تأخيرات'}
          </span>
        </div>
      </button>

      {/* Due Today / Within 48h (Amber) */}
      <button
        type="button"
        onClick={() => onQuickFilter('dueSoon')}
        aria-pressed={dueSoonOnly}
        className={`group flex cursor-pointer flex-col justify-between rounded-xl border p-4 text-right transition-all duration-150 hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/30 ${
          dueSoonOnly
            ? 'border-amber-500 bg-amber-50 shadow-sm ring-2 ring-amber-500/20'
            : kpis.dueSoonCount > 0
            ? 'border-amber-200 bg-amber-50/50 hover:border-amber-300 hover:ring-1 hover:ring-amber-200'
            : 'border-slate-200 bg-white hover:border-slate-300 hover:ring-1 hover:ring-slate-200'
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <span className="text-xs font-semibold text-amber-900">
            مستحق اليوم / خلال 48 ساعة
          </span>
          <Clock
            className={`h-4 w-4 shrink-0 ${
              kpis.dueSoonCount > 0 || dueSoonOnly ? 'text-amber-600' : 'text-slate-400'
            }`}
          />
        </div>
        <div className="mt-3 flex items-baseline justify-between gap-2">
          <span className="font-mono text-2xl font-bold tracking-tight text-amber-800 tabular-nums sm:text-3xl">
            {kpis.dueSoonCount}
          </span>
          <span className="text-xs text-amber-800/80">
            {dueSoonOnly ? 'مصفاة الآن' : kpis.dueSoonCount > 0 ? 'قريبة الاستحقاق' : 'جدول مستقر'}
          </span>
        </div>
      </button>

      {/* Under QC Inspection (with clickable Rejected badge) */}
      <div
        role="button"
        tabIndex={0}
        onClick={() => onQuickFilter('qc')}
        onKeyDown={handleQCKeyDown}
        aria-pressed={isQCActive}
        className={`group flex cursor-pointer flex-col justify-between rounded-xl border p-4 text-right transition-all duration-150 hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/25 ${
          isQCActive
            ? 'border-slate-900 bg-slate-100/90 shadow-sm ring-2 ring-slate-900/15'
            : isRejectedActive
            ? 'border-rose-400 bg-rose-50/70 shadow-sm ring-2 ring-rose-500/20'
            : 'border-slate-200 bg-white hover:border-slate-300 hover:ring-1 hover:ring-slate-200'
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <span className="text-xs font-semibold text-slate-700">
            تحت فحص الجودة
          </span>
          <ShieldCheck
            className={`h-4 w-4 shrink-0 ${
              isQCActive ? 'text-slate-900' : isRejectedActive ? 'text-rose-600' : 'text-slate-500'
            }`}
          />
        </div>
        <div className="mt-3 flex items-baseline justify-between gap-2">
          <span className="font-mono text-2xl font-bold tracking-tight text-slate-900 tabular-nums sm:text-3xl">
            {kpis.underQCCount}
          </span>
          {kpis.rejectedCount > 0 ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onQuickFilter('rejected');
              }}
              aria-pressed={isRejectedActive}
              title="تصفية لعرض أوامر الشراء المرفوضة فقط"
              className={`cursor-pointer whitespace-nowrap rounded-md border px-2 py-0.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/30 ${
                isRejectedActive
                  ? 'border-rose-600 bg-rose-600 text-white'
                  : 'border-rose-200 bg-rose-50 text-rose-700 hover:border-rose-300 hover:bg-rose-100'
              }`}
            >
              مرفوض: <span className="font-mono tabular-nums">{kpis.rejectedCount}</span>
            </button>
          ) : (
            <span className="text-xs text-slate-500">
              {isQCActive ? 'مصفاة الآن' : 'بانتظار المطابقة'}
            </span>
          )}
        </div>
      </div>

      {/* Overall OTIF % */}
      <button
        type="button"
        onClick={() => onQuickFilter('vendors')}
        className={`group flex cursor-pointer flex-col justify-between rounded-xl border p-4 text-right transition-all duration-150 hover:shadow-sm hover:ring-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/20 ${otifTone.border} ${otifTone.bg}`}
      >
        <div className="flex items-start justify-between gap-2">
          <span className="text-xs font-semibold text-slate-700">
            مؤشر الالتزام (OTIF)
          </span>
          <TrendingUp className={`h-4 w-4 shrink-0 ${otifTone.text}`} />
        </div>
        <div className="mt-3">
          <div className="flex items-baseline justify-between gap-2">
            <span
              className={`font-mono text-2xl font-bold tracking-tight tabular-nums sm:text-3xl ${otifTone.text}`}
            >
              {kpis.overallOTIF}%
            </span>
            <span className={`text-xs font-semibold ${otifTone.text}`}>
              {otifTone.label}
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/80">
            <div
              className={`h-full rounded-full transition-all duration-300 ${otifTone.bar}`}
              style={{ width: `${Math.min(100, Math.max(0, kpis.overallOTIF))}%` }}
            />
          </div>
        </div>
      </button>
    </section>
  );
};
