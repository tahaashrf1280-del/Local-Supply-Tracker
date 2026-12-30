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
          bar: 'bg-emerald-500',
          accent: 'border-r-emerald-500',
          iconWrap: 'bg-emerald-50 text-emerald-600',
          ring: 'hover:ring-emerald-200/80',
          label: 'أداء ممتاز',
        }
      : kpis.overallOTIF >= 65
      ? {
          text: 'text-amber-700',
          bar: 'bg-amber-500',
          accent: 'border-r-amber-500',
          iconWrap: 'bg-amber-50 text-amber-600',
          ring: 'hover:ring-amber-200/80',
          label: 'يحتاج متابعة',
        }
      : {
          text: 'text-rose-700',
          bar: 'bg-rose-500',
          accent: 'border-r-rose-500',
          iconWrap: 'bg-rose-50 text-rose-600',
          ring: 'hover:ring-rose-200/80',
          label: 'دون المستهدف',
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
      className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5"
    >
      {/* Total Open POs (Slate accent) */}
      <button
        type="button"
        onClick={() => onQuickFilter('open')}
        aria-pressed={openOnly}
        className={`group flex cursor-pointer flex-col justify-between rounded-2xl border border-r-4 border-r-slate-800 bg-white p-4 text-right shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/30 ${
          openOnly
            ? 'border-indigo-400/80 ring-2 ring-indigo-500/20'
            : 'border-slate-200/70 hover:border-slate-300/80'
        }`}
      >
        <div className="flex items-start justify-between gap-2.5">
          <span className="text-xs font-semibold leading-snug text-slate-600">
            إجمالي أوامر الشراء المفتوحة
          </span>
          <span className="flex shrink-0 items-center justify-center rounded-xl bg-slate-100 p-2.5 text-slate-700 transition-colors group-hover:bg-slate-900 group-hover:text-white">
            <ClipboardList className="h-4.5 w-4.5" />
          </span>
        </div>
        <div className="mt-3 flex items-baseline justify-between gap-2">
          <span className="text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
            {kpis.openPOs}
          </span>
          <span className="text-[11px] font-medium text-slate-500 tabular-nums">
            {openOnly ? 'مصفاة الآن' : `من أصل ${kpis.totalPOs}`}
          </span>
        </div>
      </button>

      {/* Overdue Deliveries (Rose accent) */}
      <button
        type="button"
        onClick={() => onQuickFilter('overdue')}
        aria-pressed={overdueOnly}
        className={`group flex cursor-pointer flex-col justify-between rounded-2xl border border-r-4 border-r-rose-500 bg-white p-4 text-right shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/30 ${
          overdueOnly
            ? 'border-rose-400/80 ring-2 ring-rose-500/20'
            : 'border-slate-200/70 hover:border-rose-200'
        }`}
      >
        <div className="flex items-start justify-between gap-2.5">
          <span className="text-xs font-semibold leading-snug text-slate-600">
            توريدات متأخرة
          </span>
          <span className="flex shrink-0 items-center justify-center rounded-xl bg-rose-50 p-2.5 text-rose-600 transition-colors group-hover:bg-rose-600 group-hover:text-white">
            <AlertTriangle className="h-4.5 w-4.5" />
          </span>
        </div>
        <div className="mt-3 flex items-baseline justify-between gap-2">
          <span
            className={`text-3xl font-bold tracking-tight tabular-nums ${
              kpis.overdueCount > 0 ? 'text-rose-700' : 'text-slate-900'
            }`}
          >
            {kpis.overdueCount}
          </span>
          <span
            className={`text-[11px] font-semibold ${
              kpis.overdueCount > 0 ? 'text-rose-600' : 'text-slate-500'
            }`}
          >
            {overdueOnly
              ? 'مصفاة الآن'
              : kpis.overdueCount > 0
              ? 'متابعة عاجلة'
              : 'لا توجد تأخيرات'}
          </span>
        </div>
      </button>

      {/* Due Today / Within 48h (Amber accent) */}
      <button
        type="button"
        onClick={() => onQuickFilter('dueSoon')}
        aria-pressed={dueSoonOnly}
        className={`group flex cursor-pointer flex-col justify-between rounded-2xl border border-r-4 border-r-amber-500 bg-white p-4 text-right shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/30 ${
          dueSoonOnly
            ? 'border-amber-400/80 ring-2 ring-amber-500/20'
            : 'border-slate-200/70 hover:border-amber-200'
        }`}
      >
        <div className="flex items-start justify-between gap-2.5">
          <span className="text-xs font-semibold leading-snug text-slate-600">
            مستحق اليوم / خلال 48 ساعة
          </span>
          <span className="flex shrink-0 items-center justify-center rounded-xl bg-amber-50 p-2.5 text-amber-600 transition-colors group-hover:bg-amber-500 group-hover:text-white">
            <Clock className="h-4.5 w-4.5" />
          </span>
        </div>
        <div className="mt-3 flex items-baseline justify-between gap-2">
          <span
            className={`text-3xl font-bold tracking-tight tabular-nums ${
              kpis.dueSoonCount > 0 ? 'text-amber-700' : 'text-slate-900'
            }`}
          >
            {kpis.dueSoonCount}
          </span>
          <span className="text-[11px] font-medium text-amber-700/90">
            {dueSoonOnly
              ? 'مصفاة الآن'
              : kpis.dueSoonCount > 0
              ? 'قريبة الاستحقاق'
              : 'جدول مستقر'}
          </span>
        </div>
      </button>

      {/* Under QC Inspection (Indigo accent + clickable Rejected badge) */}
      <div
        role="button"
        tabIndex={0}
        onClick={() => onQuickFilter('qc')}
        onKeyDown={handleQCKeyDown}
        aria-pressed={isQCActive}
        className={`group flex cursor-pointer flex-col justify-between rounded-2xl border border-r-4 border-r-indigo-600 bg-white p-4 text-right shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/30 ${
          isQCActive
            ? 'border-indigo-400/80 ring-2 ring-indigo-500/20'
            : isRejectedActive
            ? 'border-rose-400/80 ring-2 ring-rose-500/20'
            : 'border-slate-200/70 hover:border-indigo-200'
        }`}
      >
        <div className="flex items-start justify-between gap-2.5">
          <span className="text-xs font-semibold leading-snug text-slate-600">
            تحت فحص الجودة
          </span>
          <span className="flex shrink-0 items-center justify-center rounded-xl bg-indigo-50 p-2.5 text-indigo-600 transition-colors group-hover:bg-indigo-600 group-hover:text-white">
            <ShieldCheck className="h-4.5 w-4.5" />
          </span>
        </div>
        <div className="mt-3 flex items-baseline justify-between gap-2">
          <span className="text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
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
              className={`cursor-pointer whitespace-nowrap rounded-md border px-2 py-0.5 text-[11px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/30 ${
                isRejectedActive
                  ? 'border-rose-600 bg-rose-600 text-white'
                  : 'border-rose-200/70 bg-rose-50 text-rose-700 hover:bg-rose-100'
              }`}
            >
              مرفوض: <span className="tabular-nums">{kpis.rejectedCount}</span>
            </button>
          ) : (
            <span className="text-[11px] font-medium text-indigo-700/80">
              {isQCActive ? 'مصفاة الآن' : 'بانتظار المطابقة'}
            </span>
          )}
        </div>
      </div>

      {/* Overall OTIF % (Semantic accent) */}
      <button
        type="button"
        onClick={() => onQuickFilter('vendors')}
        className={`group flex cursor-pointer flex-col justify-between rounded-2xl border border-slate-200/70 border-r-4 bg-white p-4 text-right shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:ring-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/30 ${otifTone.accent} ${otifTone.ring}`}
      >
        <div className="flex items-start justify-between gap-2.5">
          <span className="text-xs font-semibold leading-snug text-slate-600">
            مؤشر الالتزام (OTIF)
          </span>
          <span
            className={`flex shrink-0 items-center justify-center rounded-xl p-2.5 ${otifTone.iconWrap}`}
          >
            <TrendingUp className="h-4.5 w-4.5" />
          </span>
        </div>
        <div className="mt-3">
          <div className="flex items-baseline justify-between gap-2">
            <span
              className={`text-3xl font-bold tracking-tight tabular-nums ${otifTone.text}`}
            >
              {kpis.overallOTIF}%
            </span>
            <span className={`text-[11px] font-semibold ${otifTone.text}`}>
              {otifTone.label}
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className={`h-full rounded-full transition-all duration-300 ${otifTone.bar}`}
              style={{
                width: `${Math.min(100, Math.max(0, kpis.overallOTIF))}%`,
              }}
            />
          </div>
        </div>
      </button>
    </section>
  );
};
