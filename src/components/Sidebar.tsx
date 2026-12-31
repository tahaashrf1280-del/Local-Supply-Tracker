import React from 'react';
import {
  ClipboardList,
  BarChart3,
  CalendarRange,
  BookUser,
  Package,
  LogOut,
  X,
  Trash2,
  HardDriveDownload,
} from 'lucide-react';
import { ActiveTab } from '../types/supply';

interface SidebarProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  userEmail: string;
  onSignOut: () => void;
  overdueCount: number;
  ordersCount: number;
  onOpenBackupModal: () => void;
  onOpenClearOrdersModal: () => void;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
}

interface NavItem {
  id: ActiveTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'tracking', label: 'متابعة أوامر الشراء', icon: ClipboardList },
  { id: 'vendors', label: 'تحليل أداء الموردين', icon: BarChart3 },
  { id: 'monthly', label: 'تقرير الشهر', icon: CalendarRange },
  { id: 'directory', label: 'دليل الموردين', icon: BookUser },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onTabChange,
  userEmail,
  onSignOut,
  overdueCount,
  ordersCount,
  onOpenBackupModal,
  onOpenClearOrdersModal,
  isMobileOpen,
  onCloseMobile,
}) => {
  const initial = userEmail ? userEmail.trim().charAt(0).toUpperCase() : 'م';

  const handleSelect = (tab: ActiveTab) => {
    onTabChange(tab);
    onCloseMobile();
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-slate-900 text-slate-100">
      {/* Brand Header */}
      <div className="flex items-center justify-between gap-2 border-b border-slate-800 px-5 py-4.5">
        <button
          type="button"
          onClick={() => handleSelect('tracking')}
          className="flex min-w-0 cursor-pointer items-center gap-3 text-right transition-opacity hover:opacity-90 focus-visible:outline-none"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm ring-1 ring-white/15">
            <Package className="h-4.5 w-4.5" strokeWidth={2} />
          </span>
          <div className="min-w-0">
            <div className="truncate text-[15px] font-bold tracking-tight text-white">
              متابع التوريدات المحلية
            </div>
            <div className="truncate text-[11px] font-medium text-slate-400">
              إدارة المشتريات المحلية
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="إغلاق القائمة"
          className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-800 hover:text-white lg:hidden"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Navigation Links */}
      <nav aria-label="التنقل الرئيسي" className="flex-1 space-y-1.5 overflow-y-auto px-3 py-5">
        <div className="px-3 pb-1.5 text-[11px] font-semibold text-slate-400">
          القائمة الرئيسية
        </div>
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`group flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-xl px-3.5 py-2.5 text-right text-[13.5px] transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400/50 ${
                isActive
                  ? 'bg-indigo-600 font-bold text-white shadow-sm'
                  : 'font-medium text-slate-300 hover:bg-slate-800/80 hover:text-white'
              }`}
            >
              <span className="flex min-w-0 items-center gap-3">
                <Icon
                  className={`h-4.5 w-4.5 shrink-0 transition-colors ${
                    isActive
                      ? 'text-white'
                      : 'text-slate-400 group-hover:text-white'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </span>

              {item.id === 'tracking' && overdueCount > 0 && (
                <span
                  title={`${overdueCount} توريدات متأخرة`}
                  className="shrink-0 rounded-md bg-rose-500 px-1.5 py-0.5 text-[10.5px] font-bold text-white shadow-xs tabular-nums"
                >
                  {overdueCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Backup & Clear Imported PO Data Actions */}
      <div className="space-y-1.5 px-3.5 pb-2.5">
        <button
          type="button"
          onClick={() => {
            onCloseMobile();
            onOpenBackupModal();
          }}
          title="تحميل نسخة احتياطية كاملة أو استعادة البيانات من ملف JSON"
          className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-indigo-400/25 bg-indigo-500/10 px-3 py-2 text-xs font-semibold text-indigo-200 transition-colors hover:bg-indigo-500/20 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400/40"
        >
          <HardDriveDownload className="h-3.5 w-3.5 shrink-0" />
          <span>النسخ الاحتياطي</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onCloseMobile();
            onOpenClearOrdersModal();
          }}
          disabled={ordersCount === 0}
          title={
            ordersCount === 0
              ? 'لا توجد أوامر شراء لمسحها حالياً'
              : `مسح جميع أوامر الشراء المستوردة (${ordersCount} بند)`
          }
          className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-rose-500/20 px-3 py-2 text-xs font-semibold text-rose-300/90 transition-colors hover:bg-rose-500/15 hover:text-rose-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/40 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-rose-300/90"
        >
          <Trash2 className="h-3.5 w-3.5 shrink-0" />
          <span>مسح أوامر الشراء</span>
        </button>
      </div>

      {/* Bottom User & Sign Out */}
      <div className="border-t border-slate-800 p-3.5">
        <div className="flex items-center gap-2.5 rounded-xl border border-slate-700/60 bg-slate-800/70 p-2.5">
          <span className="flex h-8.5 w-8.5 shrink-0 items-center justify-center rounded-lg bg-indigo-500/20 text-xs font-bold text-indigo-300 ring-1 ring-indigo-400/30">
            {initial}
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-[10.5px] font-medium text-slate-400">
              الحساب النشط
            </div>
            <div
              title={userEmail}
              className="truncate text-xs font-semibold text-slate-200"
            >
              {userEmail || 'مستخدم'}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            onCloseMobile();
            onSignOut();
          }}
          className="mt-2 flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-700/70 bg-slate-800/40 px-3 py-2 text-xs font-semibold text-slate-300 transition-colors hover:border-rose-500/40 hover:bg-rose-500/20 hover:text-rose-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/40"
        >
          <LogOut className="h-3.5 w-3.5 shrink-0" />
          <span>تسجيل الخروج</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sticky Right-Side Sidebar (RTL) */}
      <aside className="hidden w-64 shrink-0 border-l border-slate-800 bg-slate-900 shadow-lg lg:sticky lg:top-0 lg:block lg:h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Collapsible Overlay Drawer */}
      {isMobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/50 backdrop-blur-[2px] lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}
      <aside
        aria-label="قائمة التنقل للجوال"
        className={`fixed inset-y-0 right-0 z-50 w-72 max-w-[85vw] border-l border-slate-800 bg-slate-900 shadow-2xl transition-transform duration-200 ease-out lg:hidden ${
          isMobileOpen ? 'translate-x-0' : 'translate-x-full pointer-events-none'
        }`}
      >
        {sidebarContent}
      </aside>
    </>
  );
};
