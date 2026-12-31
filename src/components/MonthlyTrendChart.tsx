import React from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
} from 'recharts';
import { TrendingUp } from 'lucide-react';
import { MonthlyTrendPoint } from '../utils/monthlyReport';

interface MonthlyTrendChartProps {
  trends: MonthlyTrendPoint[];
  selectedMonth: string;
  onSelectMonth: (yearMonth: string) => void;
}

function formatCompactEGP(value: number): string {
  if (!Number.isFinite(value) || value === 0) return '0';
  if (value >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(value >= 10_000_000 ? 0 : 1)}M`;
  }
  if (value >= 1_000) {
    return `${(value / 1_000).toFixed(value >= 100_000 ? 0 : 1)}K`;
  }
  return value.toLocaleString('en-US');
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: MonthlyTrendPoint }>;
}

const TrendTooltip: React.FC<CustomTooltipProps> = ({ active, payload }) => {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0].payload;

  return (
    <div
      dir="rtl"
      className="min-w-[210px] rounded-xl border border-slate-200/80 bg-white/98 p-3 text-right shadow-lg backdrop-blur-xs"
    >
      <div className="border-b border-slate-100 pb-1.5 text-xs font-bold text-slate-900">
        {point.label}
      </div>
      <div className="mt-2 space-y-1.5 text-[11.5px]">
        <div className="flex items-center justify-between gap-4">
          <span className="text-slate-500">أوامر الشراء الفريدة:</span>
          <span className="font-bold text-slate-900 tabular-nums">
            {point.uniquePOCount.toLocaleString('en-US')}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-slate-500">
            <span className="h-2 w-2 rounded-xs bg-indigo-600" />
            إجمالي القيمة:
          </span>
          <span className="font-bold text-indigo-700 tabular-nums">
            {point.totalValueEGP.toLocaleString('en-US')} ج.م
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-slate-500">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            نسبة الالتزام (OTIF):
          </span>
          <span
            className={`font-bold tabular-nums ${
              point.otifPercent >= 85
                ? 'text-emerald-700'
                : point.otifPercent >= 60
                ? 'text-amber-700'
                : 'text-rose-700'
            }`}
          >
            {point.otifPercent}%
          </span>
        </div>
      </div>
    </div>
  );
};

export const MonthlyTrendChart: React.FC<MonthlyTrendChartProps> = ({
  trends,
  selectedMonth,
  onSelectMonth,
}) => {
  return (
    <section
      aria-label="مقارنة الأداء الشهري لآخر 6 أشهر"
      className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-sm print:hidden"
    >
      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700">
            <TrendingUp className="h-4.5 w-4.5" />
          </span>
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              مقارنة الأداء الشهري (آخر 6 أشهر)
            </h2>
            <p className="text-[11px] text-slate-500">
              إجمالي قيمة أوامر الشراء الصادرة بالجنيه مقارنة بمعدل الالتزام (OTIF %) — اضغط على أي شهر للانتقال إليه
            </p>
          </div>
        </div>

        {/* Clean inline legend */}
        <div className="flex flex-wrap items-center gap-4 text-[11px] font-semibold text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-indigo-600" />
            <span>قيمة الأوامر (ج.م)</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
            <span>نسبة OTIF (%)</span>
          </span>
        </div>
      </div>

      {trends.length === 0 ? (
        <div className="flex h-[240px] flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/50 text-center">
          <TrendingUp className="h-7 w-7 text-slate-300" />
          <p className="mt-2 text-xs font-semibold text-slate-500">
            لا توجد بيانات شهرية كافية لرسم المقارنة حالياً
          </p>
        </div>
      ) : (
        <div dir="ltr" className="h-[280px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
              data={trends}
              margin={{ top: 10, right: 12, left: 6, bottom: 4 }}
            >
              <defs>
                <linearGradient id="monthlyValueBarGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#4F46E5" stopOpacity={0.95} />
                  <stop offset="100%" stopColor="#818CF8" stopOpacity={0.75} />
                </linearGradient>
                <linearGradient id="monthlyValueBarMuted" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#94A3B8" stopOpacity={0.55} />
                  <stop offset="100%" stopColor="#CBD5E1" stopOpacity={0.45} />
                </linearGradient>
              </defs>
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="#E2E8F0"
              />
              <XAxis
                dataKey="shortLabel"
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#475569', fontSize: 11, fontWeight: 600 }}
                dy={6}
              />
              <YAxis
                yAxisId="value"
                orientation="left"
                axisLine={false}
                tickLine={false}
                tickFormatter={formatCompactEGP}
                tick={{ fill: '#64748B', fontSize: 11 }}
                width={52}
              />
              <YAxis
                yAxisId="otif"
                orientation="right"
                domain={[0, 100]}
                axisLine={false}
                tickLine={false}
                tickFormatter={(val: number) => `${val}%`}
                tick={{ fill: '#059669', fontSize: 11, fontWeight: 600 }}
                width={42}
              />
              <Tooltip
                content={<TrendTooltip />}
                cursor={{ fill: '#F1F5F9', opacity: 0.65 }}
              />
              <Bar
                yAxisId="value"
                dataKey="totalValueEGP"
                radius={[8, 8, 0, 0]}
                maxBarSize={48}
                cursor="pointer"
                onClick={(barData) => {
                  const ym = (barData as unknown as { yearMonth?: string })?.yearMonth;
                  if (ym) onSelectMonth(ym);
                }}
              >
                {trends.map((entry) => {
                  const isActive = entry.yearMonth === selectedMonth;
                  return (
                    <Cell
                      key={entry.yearMonth}
                      fill={
                        isActive
                          ? 'url(#monthlyValueBarGrad)'
                          : 'url(#monthlyValueBarMuted)'
                      }
                      className="transition-opacity hover:opacity-90"
                    />
                  );
                })}
              </Bar>
              <Line
                yAxisId="otif"
                type="monotone"
                dataKey="otifPercent"
                stroke="#10B981"
                strokeWidth={2.75}
                dot={{ r: 4.5, fill: '#FFFFFF', stroke: '#10B981', strokeWidth: 2.5 }}
                activeDot={{ r: 6, fill: '#10B981', stroke: '#FFFFFF', strokeWidth: 2 }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
};
