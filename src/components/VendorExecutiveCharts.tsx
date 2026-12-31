import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
  PieChart,
  Pie,
} from 'recharts';
import { BarChart3, PieChart as PieChartIcon, X } from 'lucide-react';
import { PurchaseOrder, VendorKPI } from '../types/supply';
import { isOrderOverdue } from '../utils/supplyMetrics';
import { parseSapVendor } from '../utils/vendorMatching';

interface VendorExecutiveChartsProps {
  vendorKPIs: VendorKPI[];
  orders: PurchaseOrder[];
  selectedVendor: string;
  onSelectVendor: (vendorName: string) => void;
  isPresentationMode?: boolean;
}

interface DelayedVendorDatum {
  rawName: string;
  displayName: string;
  shortLabel: string;
  delayedPOs: number;
  totalPOs: number;
  otifPercent: number;
}

interface PlantOverdueDatum {
  plant: string;
  count: number;
  percent: number;
  color: string;
}

const DONUT_PALETTE = [
  '#E11D48', // Rose
  '#4F46E5', // Indigo
  '#F59E0B', // Amber
  '#334155', // Slate
  '#10B981', // Emerald
  '#0EA5E9', // Sky
  '#8B5CF6', // Violet
  '#EC4899', // Pink
];

function truncateLabel(text: string, maxLen = 20): string {
  const clean = text.trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen - 1)}…`;
}

interface DelayedTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: DelayedVendorDatum }>;
}

const DelayedVendorTooltip: React.FC<DelayedTooltipProps> = ({ active, payload }) => {
  if (!active || !payload || !payload.length) return null;
  const item = payload[0].payload;
  return (
    <div
      dir="rtl"
      className="min-w-[210px] rounded-xl border border-slate-200/90 bg-white/98 p-3 text-right shadow-lg backdrop-blur-xs"
    >
      <div className="mb-2 text-xs font-bold leading-snug text-slate-900">
        {item.displayName}
      </div>
      <div className="space-y-1 text-[11.5px]">
        <div className="flex items-center justify-between gap-4">
          <span className="text-slate-500">أوامر متأخرة:</span>
          <span className="font-bold text-rose-700 tabular-nums">
            {item.delayedPOs.toLocaleString('en-US')}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-slate-500">إجمالي الأوامر:</span>
          <span className="font-semibold text-slate-800 tabular-nums">
            {item.totalPOs.toLocaleString('en-US')}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-slate-500">مؤشر OTIF:</span>
          <span
            className={`font-bold tabular-nums ${
              item.otifPercent >= 85
                ? 'text-emerald-700'
                : item.otifPercent >= 65
                ? 'text-amber-700'
                : 'text-rose-700'
            }`}
          >
            {item.otifPercent}%
          </span>
        </div>
      </div>
      <div className="mt-2 border-t border-slate-100 pt-1.5 text-[10.5px] text-slate-400">
        اضغط على الشريط لتصفية المورد في الجدول
      </div>
    </div>
  );
};

interface PlantTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: PlantOverdueDatum }>;
}

const PlantOverdueTooltip: React.FC<PlantTooltipProps> = ({ active, payload }) => {
  if (!active || !payload || !payload.length) return null;
  const item = payload[0].payload;
  return (
    <div
      dir="rtl"
      className="min-w-[170px] rounded-xl border border-slate-200/90 bg-white/98 p-3 text-right shadow-lg backdrop-blur-xs"
    >
      <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
        <span
          className="h-2.5 w-2.5 shrink-0 rounded-full"
          style={{ backgroundColor: item.color }}
        />
        <span>{item.plant}</span>
      </div>
      <div className="mt-2 space-y-1 text-[11.5px]">
        <div className="flex items-center justify-between gap-4">
          <span className="text-slate-500">عدد المتأخرات:</span>
          <span className="font-bold text-slate-900 tabular-nums">
            {item.count.toLocaleString('en-US')}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-slate-500">النسبة:</span>
          <span className="font-bold text-indigo-700 tabular-nums">
            {item.percent}%
          </span>
        </div>
      </div>
    </div>
  );
};

export const VendorExecutiveCharts: React.FC<VendorExecutiveChartsProps> = ({
  vendorKPIs,
  orders,
  selectedVendor,
  onSelectVendor,
  isPresentationMode = false,
}) => {
  const [hoveredPlant, setHoveredPlant] = useState<string | null>(null);

  const topDelayedData = useMemo<DelayedVendorDatum[]>(() => {
    const delayed = [...vendorKPIs]
      .filter((v) => v.delayedPOs > 0)
      .sort((a, b) => {
        if (b.delayedPOs !== a.delayedPOs) return b.delayedPOs - a.delayedPOs;
        return a.otifPercent - b.otifPercent;
      })
      .slice(0, 10);

    return delayed.map((v) => {
      const cleanName = parseSapVendor(v.vendorName).name;
      return {
        rawName: v.vendorName,
        displayName: cleanName,
        shortLabel: truncateLabel(cleanName, isPresentationMode ? 24 : 18),
        delayedPOs: v.delayedPOs,
        totalPOs: v.totalPOs,
        otifPercent: v.otifPercent,
      };
    });
  }, [vendorKPIs, isPresentationMode]);

  const { plantData, totalOverdueCount } = useMemo(() => {
    const overdueOrders = orders.filter(isOrderOverdue);
    const counts = new Map<string, number>();

    overdueOrders.forEach((o) => {
      const plant = (o.productionLine || '').trim() || 'غير محدد';
      counts.set(plant, (counts.get(plant) ?? 0) + 1);
    });

    const total = overdueOrders.length;
    const sorted = Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([plant, count], index) => ({
        plant,
        count,
        percent: total > 0 ? Math.round((count / total) * 100) : 0,
        color: DONUT_PALETTE[index % DONUT_PALETTE.length],
      }));

    return { plantData: sorted, totalOverdueCount: total };
  }, [orders]);

  const chartHeight = isPresentationMode ? 360 : 300;

  return (
    <section
      aria-label="الرسوم البيانية التنفيذية لأداء الموردين"
      className="grid grid-cols-1 gap-4 lg:grid-cols-2 print:hidden"
    >
      {/* Chart 1: Top 10 Delayed Vendors (Horizontal Bar Chart) */}
      <div className="flex flex-col rounded-2xl border border-slate-200/70 bg-white p-5 shadow-sm">
        <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
              <BarChart3 className="h-4.5 w-4.5" />
            </span>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                أكثر 10 موردين تأخيراً
              </h3>
              <p className="text-[11.5px] text-slate-500">
                مرتبة حسب عدد أوامر الشراء المتأخرة — اضغط على أي شريط لتصفية الجدول
              </p>
            </div>
          </div>

          {selectedVendor && (
            <button
              type="button"
              onClick={() => onSelectVendor('')}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2 py-1 text-[11px] font-semibold text-rose-700 transition-colors hover:bg-rose-100"
            >
              <span>إلغاء التحديد</span>
              <X className="h-3 w-3" />
            </button>
          )}
        </div>

        {topDelayedData.length === 0 ? (
          <div
            className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 text-center text-xs font-semibold text-emerald-700"
            style={{ minHeight: chartHeight }}
          >
            لا توجد أوامر شراء متأخرة حالياً — جميع الموردين ملتزمون بالجدول.
          </div>
        ) : (
          <div dir="ltr" className="w-full" style={{ height: chartHeight }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={topDelayedData}
                layout="vertical"
                margin={{ top: 6, right: 20, left: 6, bottom: 6 }}
              >
                <defs>
                  <linearGradient id="roseDelayedBarGrad" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="#FB7185" />
                    <stop offset="100%" stopColor="#E11D48" />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  horizontal={false}
                  stroke="#E2E8F0"
                />
                <XAxis
                  type="number"
                  allowDecimals={false}
                  tick={{ fill: '#64748B', fontSize: 11 }}
                  axisLine={{ stroke: '#E2E8F0' }}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="shortLabel"
                  width={isPresentationMode ? 150 : 126}
                  tick={{ fill: '#1E293B', fontSize: 11.5, fontWeight: 600 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(241, 245, 249, 0.7)' }}
                  content={<DelayedVendorTooltip />}
                />
                <Bar
                  dataKey="delayedPOs"
                  radius={[0, 8, 8, 0]}
                  barSize={isPresentationMode ? 24 : 20}
                  className="cursor-pointer"
                >
                  {topDelayedData.map((entry) => {
                    const isActive =
                      !selectedVendor || selectedVendor === entry.rawName;
                    return (
                      <Cell
                        key={entry.rawName}
                        fill="url(#roseDelayedBarGrad)"
                        fillOpacity={isActive ? 1 : 0.3}
                        stroke={
                          selectedVendor === entry.rawName ? '#881337' : 'none'
                        }
                        strokeWidth={selectedVendor === entry.rawName ? 1.5 : 0}
                        onClick={() =>
                          onSelectVendor(
                            selectedVendor === entry.rawName ? '' : entry.rawName
                          )
                        }
                      />
                    );
                  })}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Chart 2: Overdue POs by Plant / Production Line (Donut Chart) */}
      <div className="flex flex-col rounded-2xl border border-slate-200/70 bg-white p-5 shadow-sm">
        <div className="mb-3 flex items-center gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
            <PieChartIcon className="h-4.5 w-4.5" />
          </span>
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              توزيع أوامر الشراء المتأخرة حسب خط الإنتاج / المصنع
            </h3>
            <p className="text-[11.5px] text-slate-500">
              إجمالي البنود المفتوحة المتأخرة موزعة على المصانع والخطوط
            </p>
          </div>
        </div>

        {plantData.length === 0 ? (
          <div
            className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 text-center text-xs font-semibold text-emerald-700"
            style={{ minHeight: chartHeight }}
          >
            لا توجد أوامر شراء متأخرة لتوزيعها حسب المصنع حالياً.
          </div>
        ) : (
          <div
            className="flex flex-1 flex-col items-center gap-4 sm:flex-row"
            style={{ minHeight: chartHeight }}
          >
            {/* Donut Canvas */}
            <div
              dir="ltr"
              className="relative h-[230px] w-full shrink-0 sm:h-[260px] sm:w-[54%]"
            >
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={plantData}
                    dataKey="count"
                    nameKey="plant"
                    cx="50%"
                    cy="50%"
                    innerRadius="60%"
                    outerRadius="85%"
                    paddingAngle={2.5}
                    cornerRadius={5}
                    onMouseEnter={(_, index) =>
                      setHoveredPlant(plantData[index]?.plant ?? null)
                    }
                    onMouseLeave={() => setHoveredPlant(null)}
                  >
                    {plantData.map((entry) => (
                      <Cell
                        key={entry.plant}
                        fill={entry.color}
                        fillOpacity={
                          !hoveredPlant || hoveredPlant === entry.plant ? 1 : 0.35
                        }
                        stroke="#FFFFFF"
                        strokeWidth={2}
                      />
                    ))}
                  </Pie>
                  <Tooltip content={<PlantOverdueTooltip />} />
                </PieChart>
              </ResponsiveContainer>

              {/* Centered Total Label */}
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                <span
                  className={`font-bold tracking-tight text-slate-900 tabular-nums ${
                    isPresentationMode ? 'text-4xl' : 'text-3xl'
                  }`}
                >
                  {totalOverdueCount.toLocaleString('en-US')}
                </span>
                <span className="mt-0.5 text-[11px] font-semibold text-slate-500">
                  إجمالي المتأخر
                </span>
              </div>
            </div>

            {/* Interactive Arabic Legend */}
            <ul className="w-full flex-1 space-y-1.5 overflow-y-auto pl-1 sm:max-h-[260px]">
              {plantData.map((entry) => {
                const isHighlighted = hoveredPlant === entry.plant;
                return (
                  <li
                    key={entry.plant}
                    onMouseEnter={() => setHoveredPlant(entry.plant)}
                    onMouseLeave={() => setHoveredPlant(null)}
                    className={`flex cursor-default items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs transition-colors ${
                      isHighlighted
                        ? 'border-slate-300 bg-slate-50'
                        : 'border-slate-100 bg-slate-50/40 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: entry.color }}
                      />
                      <span
                        className="truncate font-semibold text-slate-800"
                        title={entry.plant}
                      >
                        {entry.plant}
                      </span>
                    </div>

                    <div className="flex shrink-0 items-center gap-2 tabular-nums">
                      <span className="font-bold text-slate-900">
                        {entry.count.toLocaleString('en-US')}
                      </span>
                      <span className="min-w-[34px] rounded-md bg-white px-1.5 py-0.5 text-center text-[10.5px] font-bold text-slate-600 ring-1 ring-slate-200/70">
                        {entry.percent}%
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
};
