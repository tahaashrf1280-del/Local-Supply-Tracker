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
          card: 'bg-gradient-to-br from-emerald-50 to-teal-50 border-emerald-200 hover:border-emerald-300',
          text: 'text-emerald-700',
          track: 'bg-emerald-200/60',
          bar: 'bg-emerald-600',
          accent: 'border-r-emerald-500',
          iconWrap: 'bg-emerald-600 text-white shadow-xs',
          label: 'أداء ممتاز',
        }
      : kpis.overallOTIF >= 65
      ? {
          card: 'bg-gradient-to-br from-amber-50 to-orange-50/70 border-amber-200/80 hover:border-amber-300',
          text: 'text-amber-700',
          track: 'bg-amber-200/60',
          bar: 'bg-amber-500',
          accent: 'border-r-amber-500',
          iconWrap: 'bg-amber-500 text-white shadow-xs',
          label: 'يحتاج متابعة',
        }
      : {
          card: 'bg-gradient-to-br from-rose-50/90 to-pink-50 border-rose-200/80 hover:border-rose-300',
          text: 'text-rose-700',
          track: 'bg-rose-200/60',
          bar: 'bg-rose-600',
          accent: 'border-r-rose-500',
          iconWrap: 'bg-rose-600 text-white shadow-xs',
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
      {/* Total Open POs (Slate tinted gradient) */}
      <button
        type="button"
        onClick={() => onQuickFilter('open')}
        aria-pressed={openOnly}
        className={`group flex cursor-pointer flex-col justify-between rounded-2xl border border-r-4 border-r-slate-800 bg-gradient-to-br from-slate-50 to-slate-100/90 p-4 text-right shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/30 ${
          openOnly
            ? 'border-slate-500 ring-2 ring-slate-700/20'
            : 'border-slate-200 hover:border-slate-300'
        }`}
      >
        <div className="flex items-start justify-between gap-2.5">
          <span className="text-xs font-semibold leading-snug text-slate-700">
            إجمالي أوامر الشراء المفتوحة
          </span>
          <span className="flex shrink-0 items-center justify-center rounded-xl bg-slate-800 p-2.5 text-white shadow-xs transition-transform duration-200 group-hover:scale-105">
            <ClipboardList className="h-4.5 w-4.5" />
          </span>
        </div>
        <div className="mt-3 flex items-baseline justify-between gap-2">
          <span className="text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
            {kpis.openPOs}
          </span>
          <span className="text-[11px] font-semibold text-slate-600 tabular-nums">
            {openOnly ? 'مصفاة الآن' : `من أصل ${kpis.totalPOs}`}
          </span>
        </div>
      </button>

      {/* Overdue Deliveries (Rose tinted gradient) */}
      <button
        type="button"
        onClick={() => onQuickFilter('overdue')}
        aria-pressed={overdueOnly}
        className={`group flex cursor-pointer flex-col justify-between rounded-2xl border border-r-4 border-r-rose-500 bg-gradient-to-br from-rose-50 to-rose-100/70 p-4 text-right shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/30 ${
          overdueOnly
            ? 'border-rose-400 ring-2 ring-rose-500/25'
            : 'border-rose-200/80 hover:border-rose-300'
        }`}
      >
        <div className="flex items-start justify-between gap-2.5">
          <span className="text-xs font-semibold leading-snug text-rose-900/85">
            توريدات متأخرة
          </span>
          <span className="flex shrink-0 items-center justify-center rounded-xl bg-rose-600 p-2.5 text-white shadow-xs transition-transform duration-200 group-hover:scale-105">
            <AlertTriangle className="h-4.5 w-4.5" />
          </span>
        </div>
        <div className="mt-3 flex items-baseline justify-between gap-2">
          <span className="text-3xl font-bold tracking-tight text-rose-700 tabular-nums">
            {kpis.overdueCount}
          </span>
          <span className="text-[11px] font-semibold text-rose-700">
            {overdueOnly
              ? 'مصفاة الآن'
              : kpis.overdueCount > 0
              ? 'متابعة عاجلة'
              : 'لا توجد تأخيرات'}
          </span>
        </div>
      </button>

      {/* Due Today / Within 48h (Amber tinted gradient) */}
      <button
        type="button"
        onClick={() => onQuickFilter('dueSoon')}
        aria-pressed={dueSoonOnly}
        className={`group flex cursor-pointer flex-col justify-between rounded-2xl border border-r-4 border-r-amber-500 bg-gradient-to-br from-amber-50 to-amber-100/70 p-4 text-right shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/30 ${
          dueSoonOnly
            ? 'border-amber-400 ring-2 ring-amber-500/25'
            : 'border-amber-200/80 hover:border-amber-300'
        }`}
      >
        <div className="flex items-start justify-between gap-2.5">
          <span className="text-xs font-semibold leading-snug text-amber-900/85">
            مستحق اليوم / خلال 48 ساعة
          </span>
          <span className="flex shrink-0 items-center justify-center rounded-xl bg-amber-500 p-2.5 text-white shadow-xs transition-transform duration-200 group-hover:scale-105">
            <Clock className="h-4.5 w-4.5" />
          </span>
        </div>
        <div className="mt-3 flex items-baseline justify-between gap-2">
          <span className="text-3xl font-bold tracking-tight text-amber-700 tabular-nums">
            {kpis.dueSoonCount}
          </span>
          <span className="text-[11px] font-semibold text-amber-700">
            {dueSoonOnly
              ? 'مصفاة الآن'
              : kpis.dueSoonCount > 0
              ? 'قريبة الاستحقاق'
              : 'جدول مستقر'}
          </span>
        </div>
      </button>

      {/* Under QC Inspection (Indigo tinted gradient + clickable Rejected badge) */}
      <div
        role="button"
        tabIndex={0}
        onClick={() => onQuickFilter('qc')}
        onKeyDown={handleQCKeyDown}
        aria-pressed={isQCActive}
        className={`group flex cursor-pointer flex-col justify-between rounded-2xl border border-r-4 border-r-indigo-600 bg-gradient-to-br from-indigo-50 to-indigo-100/70 p-4 text-right shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/30 ${
          isQCActive
            ? 'border-indigo-400 ring-2 ring-indigo-500/25'
            : isRejectedActive
            ? 'border-rose-400 ring-2 ring-rose-500/25'
            : 'border-indigo-200/80 hover:border-indigo-300'
        }`}
      >
        <div className="flex items-start justify-between gap-2.5">
          <span className="text-xs font-semibold leading-snug text-indigo-900/85">
            تحت فحص الجودة
          </span>
          <span className="flex shrink-0 items-center justify-center rounded-xl bg-indigo-600 p-2.5 text-white shadow-xs transition-transform duration-200 group-hover:scale-105">
            <ShieldCheck className="h-4.5 w-4.5" />
          </span>
        </div>
        <div className="mt-3 flex items-baseline justify-between gap-2">
          <span className="text-3xl font-bold tracking-tight text-indigo-700 tabular-nums">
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
                  : 'border-rose-200 bg-white/85 text-rose-700 hover:bg-rose-100'
              }`}
            >
              مرفوض: <span className="tabular-nums">{kpis.rejectedCount}</span>
            </button>
          ) : (
            <span className="text-[11px] font-semibold text-indigo-700">
              {isQCActive ? 'مصفاة الآن' : 'بانتظار المطابقة'}
            </span>
          )}
        </div>
      </div>

      {/* Overall OTIF % (Semantic tinted gradient) */}
      <button
        type="button"
        onClick={() => onQuickFilter('vendors')}
        className={`group flex cursor-pointer flex-col justify-between rounded-2xl border border-r-4 p-4 text-right shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/30 ${otifTone.card} ${otifTone.accent}`}
      >
        <div className="flex items-start justify-between gap-2.5">
          <span className="text-xs font-semibold leading-snug text-slate-700">
            مؤشر الالتزام (OTIF)
          </span>
          <span
            className={`flex shrink-0 items-center justify-center rounded-xl p-2.5 transition-transform duration-200 group-hover:scale-105 ${otifTone.iconWrap}`}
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
          <div className={`mt-2 h-1.5 w-full overflow-hidden rounded-full ${otifTone.track}`}>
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
