import React, { useEffect, useRef, useState } from 'react';
import {
  HardDriveDownload,
  Upload,
  CheckCircle2,
  AlertCircle,
  Loader2,
  X,
  Database,
  FileJson,
  ShieldCheck,
} from 'lucide-react';
import {
  ACTIVITY_LOG_TYPES,
  ActivityLogEntry,
  ActivityLogType,
  POStatus,
  PO_STATUS_OPTIONS,
  PurchaseOrder,
  VendorContact,
} from '../types/supply';
import { buildOrderDocId } from '../services/ordersService';
import { buildVendorDocKey } from '../services/vendorsService';

interface BackupPayload {
  pos: PurchaseOrder[];
  vendors: VendorContact[];
  exportedAt?: string;
  userEmail?: string;
}

interface BackupRestoreModalProps {
  isOpen: boolean;
  orders: PurchaseOrder[];
  vendors: VendorContact[];
  userEmail: string;
  onClose: () => void;
  onRestoreBackup: (
    restoredOrders: PurchaseOrder[],
    restoredVendors: VendorContact[]
  ) => Promise<void>;
  onDownloadSuccess: (message: string) => void;
}

function sanitizeRestoredActivityLog(raw: unknown): ActivityLogEntry[] {
  if (!Array.isArray(raw)) return [];
  const validTypes = new Set<string>(ACTIVITY_LOG_TYPES);
  const out: ActivityLogEntry[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const obj = entry as Record<string, unknown>;
    const text = String(obj.text ?? '').trim();
    if (!text) continue;
    const rawType = String(obj.type ?? 'ملاحظة');
    out.push({
      id: String(obj.id ?? `log_${Date.now()}_${out.length}`),
      text,
      type: validTypes.has(rawType) ? (rawType as ActivityLogType) : 'ملاحظة',
      createdAt: String(obj.createdAt ?? new Date().toISOString()),
      author: String(obj.author ?? '').trim(),
    });
  }
  return out;
}

function sanitizeRestoredOrder(raw: unknown): PurchaseOrder | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const poNumber = String(obj.poNumber ?? '').trim();
  if (!poNumber) return null;

  const validStatuses = new Set<string>(PO_STATUS_OPTIONS);
  const rawStatus = String(obj.status ?? 'تم إصدار PO');
  const status: POStatus = validStatuses.has(rawStatus)
    ? (rawStatus as POStatus)
    : 'تم إصدار PO';

  const itemNumber = obj.itemNumber ? String(obj.itemNumber).trim() : undefined;
  const id =
    typeof obj.id === 'string' && obj.id.trim()
      ? obj.id.trim().replace(/[\/\\]/g, '_')
      : buildOrderDocId(poNumber, itemNumber);

  const orderedQty = Number(obj.orderedQty ?? 0);
  const deliveredQty = Number(obj.deliveredQty ?? 0);
  const remainingQty =
    typeof obj.remainingQty === 'number' && Number.isFinite(obj.remainingQty)
      ? Math.max(0, obj.remainingQty)
      : Math.max(0, (Number.isFinite(orderedQty) ? orderedQty : 0) - (Number.isFinite(deliveredQty) ? deliveredQty : 0));

  return {
    id,
    poNumber,
    itemNumber,
    vendorName: String(obj.vendorName ?? 'مورد غير محدد').trim(),
    vendorCode: obj.vendorCode ? String(obj.vendorCode).trim() : undefined,
    vendorPhone: String(obj.vendorPhone ?? '').trim(),
    vendorEmail: obj.vendorEmail ? String(obj.vendorEmail).trim() : undefined,
    materialCode: String(obj.materialCode ?? '—').trim(),
    materialDesc: String(obj.materialDesc ?? 'صنف غير موصف').trim(),
    productionLine: String(obj.productionLine ?? 'عام').trim(),
    storageLocation: obj.storageLocation ? String(obj.storageLocation).trim() : undefined,
    materialGroup: obj.materialGroup ? String(obj.materialGroup).trim() : undefined,
    orderedQty: Number.isFinite(orderedQty) ? Math.max(0, orderedQty) : 0,
    deliveredQty: Number.isFinite(deliveredQty) ? Math.max(0, deliveredQty) : 0,
    remainingQty,
    deliveryDate: String(obj.deliveryDate ?? '').trim(),
    documentDate: obj.documentDate ? String(obj.documentDate).trim() : undefined,
    netValue:
      typeof obj.netValue === 'number' && Number.isFinite(obj.netValue)
        ? Math.max(0, obj.netValue)
        : undefined,
    currency: obj.currency ? String(obj.currency).trim().toUpperCase() : undefined,
    status,
    notes: String(obj.notes ?? '').trim(),
    activityLog: sanitizeRestoredActivityLog(obj.activityLog),
    updatedAt: String(obj.updatedAt ?? new Date().toISOString()),
  };
}

function sanitizeRestoredVendor(raw: unknown): VendorContact | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const vendorName = String(obj.vendorName ?? '').trim();
  const rawKey = String(obj.vendorKey ?? vendorName).trim();
  if (!vendorName && !rawKey) return null;

  const key = buildVendorDocKey(rawKey || vendorName);
  return {
    id: key,
    vendorKey: key,
    vendorName: vendorName || rawKey,
    whatsappPhone: String(obj.whatsappPhone ?? '').trim(),
    email: String(obj.email ?? '').trim(),
    contactPerson: String(obj.contactPerson ?? '').trim(),
    updatedAt: String(obj.updatedAt ?? new Date().toISOString()),
  };
}

function formatBackupDate(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  try {
    return new Intl.DateTimeFormat('ar-EG', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(d);
  } catch {
    return iso.slice(0, 16).replace('T', ' ');
  }
}

export const BackupRestoreModal: React.FC<BackupRestoreModalProps> = ({
  isOpen,
  orders,
  vendors,
  userEmail,
  onClose,
  onRestoreBackup,
  onDownloadSuccess,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [parsedBackup, setParsedBackup] = useState<BackupPayload | null>(null);
  const [selectedFileName, setSelectedFileName] = useState('');
  const [parseError, setParseError] = useState('');
  const [isRestoring, setIsRestoring] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setParsedBackup(null);
      setSelectedFileName('');
      setParseError('');
      setIsRestoring(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleDownloadBackup = () => {
    const today = new Date().toISOString().slice(0, 10);
    const payload: BackupPayload = {
      pos: orders,
      vendors,
      exportedAt: new Date().toISOString(),
      userEmail,
    };

    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `local_supply_backup_${today}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    onDownloadSuccess(
      `تم تحميل النسخة الاحتياطية بنجاح (${orders.length.toLocaleString('en-US')} أمر شراء · ${vendors.length.toLocaleString('en-US')} مورد).`
    );
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setParseError('');
    setParsedBackup(null);
    setSelectedFileName(file.name);

    try {
      const text = await file.text();
      const raw = JSON.parse(text) as Record<string, unknown>;
      if (!raw || typeof raw !== 'object') {
        throw new Error('تنسيق ملف JSON غير صالح.');
      }

      const rawPos = Array.isArray(raw.pos)
        ? raw.pos
        : Array.isArray(raw.orders)
        ? raw.orders
        : null;
      const rawVendors = Array.isArray(raw.vendors) ? raw.vendors : [];

      if (!rawPos && !Array.isArray(raw.vendors)) {
        throw new Error('الملف لا يحتوي على بنية النسخة الاحتياطية المطلوبة (pos / vendors).');
      }

      const cleanPos = (rawPos ?? [])
        .map(sanitizeRestoredOrder)
        .filter((item): item is PurchaseOrder => item !== null);
      const cleanVendors = rawVendors
        .map(sanitizeRestoredVendor)
        .filter((item): item is VendorContact => item !== null);

      if (cleanPos.length === 0 && cleanVendors.length === 0) {
        throw new Error('ملف النسخة الاحتياطية فارغ أو لا يحتوي على سجلات صالحة للاستعادة.');
      }

      setParsedBackup({
        pos: cleanPos,
        vendors: cleanVendors,
        exportedAt: typeof raw.exportedAt === 'string' ? raw.exportedAt : undefined,
        userEmail: typeof raw.userEmail === 'string' ? raw.userEmail : undefined,
      });
    } catch (err) {
      setParseError(
        err instanceof Error
          ? err.message
          : 'تعذر قراءة ملف النسخة الاحتياطية. يرجى اختيار ملف JSON صحيح.'
      );
    }
  };

  const handleConfirmRestore = async () => {
    if (!parsedBackup || isRestoring) return;
    setIsRestoring(true);
    try {
      await onRestoreBackup(parsedBackup.pos, parsedBackup.vendors);
      onClose();
    } finally {
      setIsRestoring(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="backup-restore-modal-title"
      onClick={() => {
        if (!isRestoring) onClose();
      }}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-slate-200/70 bg-slate-50/80 px-5 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white shadow-xs">
              <Database className="h-5 w-5" />
            </span>
            <div>
              <h3
                id="backup-restore-modal-title"
                className="text-base font-bold text-slate-900"
              >
                النسخ الاحتياطي واستعادة البيانات
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                حفظ كامل لأوامر الشراء وسجل المتابعة ودليل الموردين بصيغة JSON
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isRestoring}
            aria-label="إغلاق النافذة"
            className="cursor-pointer rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-200/60 hover:text-slate-700 disabled:opacity-40"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {/* Section 1: Download Backup */}
          <div className="rounded-2xl border border-indigo-200/70 bg-indigo-50/40 p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h4 className="text-sm font-bold text-slate-900">
                  1. تحميل نسخة احتياطية كاملة
                </h4>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  يتم تصدير جميع أوامر الشراء (شاملة سجل المتابعة والملاحظات اليدوية وأرقام الهواتف) مع دليل الموردين في ملف JSON واحد.
                </p>
                <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px] font-semibold">
                  <span className="rounded-md bg-white px-2 py-0.5 text-slate-700 ring-1 ring-slate-200/80 tabular-nums">
                    {orders.length.toLocaleString('en-US')} أمر شراء
                  </span>
                  <span className="rounded-md bg-white px-2 py-0.5 text-slate-700 ring-1 ring-slate-200/80 tabular-nums">
                    {vendors.length.toLocaleString('en-US')} مورد
                  </span>
                </div>
              </div>
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-xs">
                <HardDriveDownload className="h-4.5 w-4.5" />
              </span>
            </div>

            <button
              type="button"
              onClick={handleDownloadBackup}
              disabled={isRestoring}
              className="mt-3.5 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white shadow-xs transition-colors hover:bg-indigo-700 disabled:opacity-50"
            >
              <HardDriveDownload className="h-4 w-4" />
              <span>تحميل ملف النسخة الاحتياطية (.JSON)</span>
            </button>
          </div>

          {/* Section 2: Restore from JSON */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h4 className="text-sm font-bold text-slate-900">
                  2. استعادة من نسخة احتياطية
                </h4>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  اختر ملف <span className="tabular-nums">.json</span> تم تحميله مسبقاً لاستعادة بياناته ودمجها بأمان في حسابك الحالي على دفعات.
                </p>
              </div>
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                <Upload className="h-4.5 w-4.5" />
              </span>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={(e) => void handleFileChange(e)}
              className="hidden"
            />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isRestoring}
              className="mt-3.5 flex w-full cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-4 py-4 text-center transition-colors hover:border-indigo-400 hover:bg-indigo-50/40 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <FileJson className="h-6 w-6 text-slate-400" />
              <span className="text-xs font-bold text-slate-800">
                {selectedFileName
                  ? selectedFileName
                  : 'اضغط لاختيار ملف نسخة احتياطية (.json)'}
              </span>
              <span className="text-[11px] text-slate-500">
                سيتم عرض معاينة عدد السجلات قبل تأكيد الاستعادة
              </span>
            </button>

            {parseError && (
              <div className="mt-3 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs font-semibold text-rose-800">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                <span>{parseError}</span>
              </div>
            )}

            {parsedBackup && (
              <div className="mt-3 space-y-3">
                <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/70 p-3">
                  <div className="flex items-center gap-2 text-xs font-bold text-emerald-900">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                    <span>
                      سيتم استعادة{' '}
                      <strong className="tabular-nums">
                        {parsedBackup.pos.length.toLocaleString('en-US')}
                      </strong>{' '}
                      أمر شراء و{' '}
                      <strong className="tabular-nums">
                        {parsedBackup.vendors.length.toLocaleString('en-US')}
                      </strong>{' '}
                      مورد
                    </span>
                  </div>
                  {(parsedBackup.exportedAt || parsedBackup.userEmail) && (
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-emerald-800/85">
                      {parsedBackup.exportedAt && (
                        <span>
                          تاريخ النسخة: {formatBackupDate(parsedBackup.exportedAt)}
                        </span>
                      )}
                      {parsedBackup.userEmail && (
                        <span className="tabular-nums">
                          الحساب الأصلي: {parsedBackup.userEmail}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 text-[11px] text-slate-500">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                  <span>
                    تُحفظ السجلات في مساحة عملك المعزولة فقط باستخدام دفعات كتابة آمنة.
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => void handleConfirmRestore()}
                  disabled={isRestoring}
                  className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-xs transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isRestoring ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>جارٍ استعادة البيانات إلى حسابك...</span>
                    </>
                  ) : (
                    <>
                      <Upload className="h-4 w-4" />
                      <span>
                        تأكيد الاستعادة الآن (
                        <span className="tabular-nums">
                          {(
                            parsedBackup.pos.length + parsedBackup.vendors.length
                          ).toLocaleString('en-US')}
                        </span>{' '}
                        سجل)
                      </span>
                    </>
                  )}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex shrink-0 items-center justify-end border-t border-slate-100 bg-slate-50/50 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            disabled={isRestoring}
            className="cursor-pointer rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
          >
            إغلاق
          </button>
        </div>
      </div>
    </div>
  );
};
