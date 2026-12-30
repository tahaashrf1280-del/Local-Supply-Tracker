import React, { useRef } from 'react';
import { Upload, Menu, Calendar } from 'lucide-react';

interface TopBarProps {
  pageTitle: string;
  pageSubtitle: string;
  todayFormatted: string;
  onFileSelected: (file: File) => void;
  onOpenMobileMenu: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  pageTitle,
  pageSubtitle,
  todayFormatted,
  onFileSelected,
  onOpenMobileMenu,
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
    <header className="sticky top-0 z-20 border-b border-slate-200/70 bg-white/95 backdrop-blur-md">
      <div className="flex items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-7">
        {/* Right side: Mobile menu trigger + Page title */}
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="فتح القائمة الجانبية"
            className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-slate-200/80 bg-white text-slate-700 transition-colors hover:bg-slate-50 lg:hidden"
          >
            <Menu className="h-4.5 w-4.5" />
          </button>

          <div className="min-w-0">
            <h1 className="truncate text-base font-bold tracking-tight text-slate-900 sm:text-lg lg:text-xl">
              {pageTitle}
            </h1>
            <p className="hidden truncate text-xs text-slate-500 sm:block">
              {pageSubtitle}
            </p>
          </div>
        </div>

        {/* Left side: Date + Primary CTA */}
        <div className="flex shrink-0 items-center gap-3">
          <div className="hidden items-center gap-1.5 rounded-lg bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-600 ring-1 ring-slate-200/70 xl:flex">
            <Calendar className="h-3.5 w-3.5 text-slate-400" />
            <span>{todayFormatted}</span>
          </div>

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
            className="inline-flex shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition-all hover:bg-slate-800 hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40 sm:px-4 sm:text-[13px]"
          >
            <Upload className="h-4 w-4 shrink-0" />
            <span>استيراد شيت SAP</span>
          </button>
        </div>
      </div>
    </header>
  );
};
