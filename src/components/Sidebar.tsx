import React from 'react';
import {
  ClipboardList,
  BarChart3,
  CalendarRange,
  BookUser,
  Package,
  LogOut,
  X,
} from 'lucide-react';
import { ActiveTab } from '../types/supply';

interface SidebarProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  userEmail: string;
  onSignOut: () => void;
  overdueCount: number;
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
  isMobileOpen,
  onCloseMobile,
}) => {
  const initial = userEmail ? userEmail.trim().charAt(0).toUpperCase() : 'م';

  const handleSelect = (tab: ActiveTab) => {
    onTabChange(tab);
    onCloseMobile();
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white">
      {/* Brand Header */}
      <div className="flex items-center justify-between gap-2 border-b border-slate-200/70 px-5 py-4.5">
        <button
          type="button"
          onClick={() => handleSelect('tracking')}
          className="flex min-w-0 cursor-pointer items-center gap-3 text-right transition-opacity hover:opacity-85 focus-visible:outline-none"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white shadow-xs">
            <Package className="h-4.5 w-4.5" strokeWidth={2} />
          </span>
          <div className="min-w-0">
            <div className="truncate text-[15px] font-bold tracking-tight text-slate-900">
              متابع التوريدات المحلية
            </div>
            <div className="truncate text-[11px] font-medium text-slate-500">
              إدارة المشتريات المحلية
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="إغلاق القائمة"
          className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 lg:hidden"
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
              className={`group flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-xl px-3.5 py-2.5 text-right text-[13.5px] transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/30 ${
                isActive
                  ? 'bg-indigo-50 font-bold text-indigo-700 ring-1 ring-indigo-200/70'
                  : 'font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <span className="flex min-w-0 items-center gap-3">
                <Icon
                  className={`h-4.5 w-4.5 shrink-0 transition-colors ${
                    isActive
                      ? 'text-indigo-600'
                      : 'text-slate-400 group-hover:text-slate-700'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </span>

              {item.id === 'tracking' && overdueCount > 0 && (
                <span
                  title={`${overdueCount} توريدات متأخرة`}
                  className={`shrink-0 rounded-md px-1.5 py-0.5 text-[10.5px] font-bold tabular-nums ${
                    isActive
                      ? 'bg-rose-100 text-rose-700'
                      : 'bg-rose-50 text-rose-700 border border-rose-200/60'
                  }`}
                >
                  {overdueCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Bottom User & Sign Out */}
      <div className="border-t border-slate-200/70 p-3.5">
        <div className="flex items-center gap-2.5 rounded-xl bg-slate-50/80 p-2.5">
          <span className="flex h-8.5 w-8.5 shrink-0 items-center justify-center rounded-lg bg-indigo-100 text-xs font-bold text-indigo-700">
            {initial}
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-[10.5px] font-medium text-slate-400">
              الحساب النشط
            </div>
            <div
              title={userEmail}
              className="truncate text-xs font-semibold text-slate-800"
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
          className="mt-2 flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200/80 bg-white px-3 py-2 text-xs font-semibold text-slate-600 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/20"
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
      <aside className="hidden w-64 shrink-0 border-l border-slate-200/70 bg-white shadow-sm lg:sticky lg:top-0 lg:block lg:h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Collapsible Overlay Drawer */}
      {isMobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-[2px] lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}
      <aside
        aria-label="قائمة التنقل للجوال"
        className={`fixed inset-y-0 right-0 z-50 w-72 max-w-[85vw] border-l border-slate-200 bg-white shadow-2xl transition-transform duration-200 ease-out lg:hidden ${
          isMobileOpen ? 'translate-x-0' : 'translate-x-full pointer-events-none'
        }`}
      >
        {sidebarContent}
      </aside>
    </>
  );
};
