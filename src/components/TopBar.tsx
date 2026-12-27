import React, { useRef } from 'react';
import { Upload, Package, LogOut } from 'lucide-react';
import { ActiveTab } from '../types/supply';

interface TopBarProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  onFileSelected: (file: File) => void;
  userEmail: string;
  onSignOut: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  activeTab,
  onTabChange,
  onFileSelected,
  userEmail,
  onSignOut,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleUploadClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onFileSelected(file);
    }
    e.target.value = '';
  };

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-4 py-3 sm:gap-8 sm:px-6 lg:px-8">
        {/* Zone 1: Single-line brand mark */}
        <button
          type="button"
          onClick={() => onTabChange('tracking')}
          className="flex shrink-0 items-center gap-2.5 text-right whitespace-nowrap text-slate-900 transition-opacity hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/20 rounded-md"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-white">
            <Package className="h-4 w-4" strokeWidth={2} />
          </span>
          <span className="text-base font-bold tracking-tight sm:text-lg">
            متابع التوريدات المحلية
          </span>
        </button>

        {/* Zone 2: Primary navigation tabs (desktop) */}
        <nav
          aria-label="التنقل الرئيسي"
          className="hidden items-center gap-5 md:flex"
        >
          <button
            type="button"
            onClick={() => onTabChange('tracking')}
            className={`relative shrink-0 whitespace-nowrap py-2 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/20 rounded-sm ${
              activeTab === 'tracking'
                ? 'text-slate-900'
                : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            متابعة أوامر الشراء
            {activeTab === 'tracking' && (
              <span className="absolute inset-x-0 -bottom-[13px] h-[2px] bg-slate-900" />
            )}
          </button>
          <button
            type="button"
            onClick={() => onTabChange('vendors')}
            className={`relative shrink-0 cursor-pointer whitespace-nowrap py-2 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/20 rounded-sm ${
              activeTab === 'vendors'
                ? 'text-slate-900'
                : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            تحليل أداء الموردين
            {activeTab === 'vendors' && (
              <span className="absolute inset-x-0 -bottom-[13px] h-[2px] bg-slate-900" />
            )}
          </button>
          <button
            type="button"
            onClick={() => onTabChange('monthly')}
            className={`relative shrink-0 cursor-pointer whitespace-nowrap py-2 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/20 rounded-sm ${
              activeTab === 'monthly'
                ? 'text-slate-900'
                : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            تقرير الشهر
            {activeTab === 'monthly' && (
              <span className="absolute inset-x-0 -bottom-[13px] h-[2px] bg-slate-900" />
            )}
          </button>
          <button
            type="button"
            onClick={() => onTabChange('directory')}
            className={`relative shrink-0 cursor-pointer whitespace-nowrap py-2 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/20 rounded-sm ${
              activeTab === 'directory'
                ? 'text-slate-900'
                : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            دليل الموردين
            {activeTab === 'directory' && (
              <span className="absolute inset-x-0 -bottom-[13px] h-[2px] bg-slate-900" />
            )}
          </button>
        </nav>

        {/* Zone 3: User controls + Primary CTA */}
        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          {userEmail && (
            <span
              title={userEmail}
              className="hidden max-w-[160px] truncate text-xs font-medium text-slate-500 lg:inline"
            >
              {userEmail}
            </span>
          )}
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleFileChange}
            className="hidden"
            aria-label="استيراد ملف Excel أو CSV"
          />
          <button
            type="button"
            onClick={handleUploadClick}
            className="inline-flex shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/30 sm:px-4 sm:text-sm"
          >
            <Upload className="h-4 w-4 shrink-0" />
            <span>استيراد شيت SAP</span>
          </button>
          <button
            type="button"
            onClick={onSignOut}
            title="تسجيل الخروج"
            aria-label="تسجيل الخروج"
            className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-600 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/20"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            <span className="hidden sm:inline">خروج</span>
          </button>
        </div>
      </div>

      {/* Mobile navigation strip */}
      <nav
        aria-label="التنقل على الجوال"
        className="flex overflow-x-auto border-t border-slate-100 bg-white px-2 md:hidden"
      >
        <button
          type="button"
          onClick={() => onTabChange('tracking')}
          className={`flex-1 shrink-0 whitespace-nowrap px-2.5 py-2.5 text-center text-xs font-semibold transition-colors ${
            activeTab === 'tracking'
              ? 'border-b-2 border-slate-900 text-slate-900'
              : 'text-slate-500'
          }`}
        >
          متابعة الأوامر
        </button>
        <button
          type="button"
          onClick={() => onTabChange('vendors')}
          className={`flex-1 shrink-0 whitespace-nowrap px-2.5 py-2.5 text-center text-xs font-semibold transition-colors ${
            activeTab === 'vendors'
              ? 'border-b-2 border-slate-900 text-slate-900'
              : 'text-slate-500'
          }`}
        >
          تحليل الموردين
        </button>
        <button
          type="button"
          onClick={() => onTabChange('monthly')}
          className={`flex-1 shrink-0 whitespace-nowrap px-2.5 py-2.5 text-center text-xs font-semibold transition-colors ${
            activeTab === 'monthly'
              ? 'border-b-2 border-slate-900 text-slate-900'
              : 'text-slate-500'
          }`}
        >
          تقرير الشهر
        </button>
        <button
          type="button"
          onClick={() => onTabChange('directory')}
          className={`flex-1 shrink-0 whitespace-nowrap px-2.5 py-2.5 text-center text-xs font-semibold transition-colors ${
            activeTab === 'directory'
              ? 'border-b-2 border-slate-900 text-slate-900'
              : 'text-slate-500'
          }`}
        >
          دليل الموردين
        </button>
      </nav>
    </header>
  );
};
