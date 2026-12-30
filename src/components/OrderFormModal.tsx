import React, { useEffect, useState } from 'react';
import {
  X,
  MessageCircle,
  Mail,
  Copy,
  Check,
  Clock,
  Send,
  Phone,
  FileText,
  RefreshCw,
  Loader2,
} from 'lucide-react';
import {
  ACTIVITY_LOG_TYPES,
  ActivityLogType,
  POStatus,
  PO_STATUS_OPTIONS,
  PRODUCTION_LINE_OPTIONS,
  ProductionLine,
  PurchaseOrder,
} from '../types/supply';
import {
  buildMailtoUrl,
  buildSmartFollowUpMessage,
  buildWhatsAppUrl,
  cleanPhoneForWhatsApp,
} from '../utils/supplyMetrics';

interface OrderFormModalProps {
  isOpen: boolean;
  editingOrder: PurchaseOrder | null;
  onClose: () => void;
  onSave: (order: Omit<PurchaseOrder, 'id' | 'updatedAt'>, existingId?: string) => void;
  resolvedContact?: { phone: string; email: string; contactPerson?: string };
  onAddActivityLog?: (
    orderId: string,
    text: string,
    type: ActivityLogType
  ) => Promise<void>;
  onLogFollowUp?: (order: PurchaseOrder, channel: 'whatsapp' | 'email') => void;
  onOpenFollowUpModal?: (
    order: PurchaseOrder,
    mode: 'whatsapp' | 'email',
    contact: { phone: string; email: string; contactPerson?: string }
  ) => void;
  onCopySuccess?: (message: string) => void;
}

interface FormState {
  poNumber: string;
  vendorName: string;
  vendorPhone: string;
  materialCode: string;
  materialDesc: string;
  productionLine: ProductionLine;
  orderedQty: string;
  deliveredQty: string;
  deliveryDate: string;
  status: POStatus;
  notes: string;
}

const LOG_TYPE_BADGE_STYLES: Record<
  ActivityLogType,
  { cls: string; icon: React.ComponentType<{ className?: string }> }
> = {
  ملاحظة: {
    cls: 'border-slate-200 bg-slate-100 text-slate-700',
    icon: FileText,
  },
  اتصال: {
    cls: 'border-sky-200 bg-sky-50 text-sky-700',
    icon: Phone,
  },
  واتساب: {
    cls: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    icon: MessageCircle,
  },
  إيميل: {
    cls: 'border-indigo-200 bg-indigo-50 text-indigo-700',
    icon: Mail,
  },
  'تحديث SAP': {
    cls: 'border-amber-200 bg-amber-50 text-amber-800',
    icon: RefreshCw,
  },
};

function getInitialFormState(editingOrder: PurchaseOrder | null): FormState {
  if (editingOrder) {
    return {
      poNumber: editingOrder.poNumber,
      vendorName: editingOrder.vendorName,
      vendorPhone: editingOrder.vendorPhone,
      materialCode: editingOrder.materialCode,
      materialDesc: editingOrder.materialDesc,
      productionLine: editingOrder.productionLine,
      orderedQty: String(editingOrder.orderedQty),
      deliveredQty: String(editingOrder.deliveredQty),
      deliveryDate: editingOrder.deliveryDate,
      status: editingOrder.status,
      notes: editingOrder.notes,
    };
  }
  const today = new Date().toISOString().slice(0, 10);
  return {
    poNumber: '',
    vendorName: '',
    vendorPhone: '',
    materialCode: '',
    materialDesc: '',
    productionLine: 'البوتاجازات',
    orderedQty: '100',
    deliveredQty: '0',
    deliveryDate: today,
    status: 'تم إصدار PO',
    notes: '',
  };
}

function formatLogTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso.slice(0, 16).replace('T', ' ');
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${y}-${m}-${d} · ${hh}:${mm}`;
}

export const OrderFormModal: React.FC<OrderFormModalProps> = ({
  isOpen,
  editingOrder,
  onClose,
  onSave,
  resolvedContact,
  onAddActivityLog,
  onLogFollowUp,
  onOpenFollowUpModal,
  onCopySuccess,
}) => {
  const [form, setForm] = useState<FormState>(() => getInitialFormState(editingOrder));
  const [error, setError] = useState<string>('');

  // Timeline composer state
  const [logText, setLogText] = useState('');
  const [logType, setLogType] = useState<ActivityLogType>('ملاحظة');
  const [isAddingLog, setIsAddingLog] = useState(false);
  const [copiedFollowUp, setCopiedFollowUp] = useState(false);

  // Reset form only when modal opens or switches to a different PO ID
  const editingOrderId = editingOrder?.id ?? null;
  useEffect(() => {
    if (isOpen) {
      setForm(getInitialFormState(editingOrder));
      setError('');
      setLogText('');
      setLogType('ملاحظة');
      setCopiedFollowUp(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, editingOrderId]);

  if (!isOpen) return null;

  const contact = resolvedContact ?? {
    phone: editingOrder?.vendorPhone ?? '',
    email: editingOrder?.vendorEmail ?? '',
    contactPerson: undefined,
  };
  const hasPhone = Boolean(cleanPhoneForWhatsApp(contact.phone));
  const hasEmail = Boolean(contact.email.trim());

  const sortedLog = [...(editingOrder?.activityLog ?? [])].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt)
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const poNumber = form.poNumber.trim();
    const vendorName = form.vendorName.trim();
    const materialDesc = form.materialDesc.trim();
    const orderedQty = Math.max(0, Number(form.orderedQty) || 0);
    const deliveredQty = Math.max(0, Number(form.deliveredQty) || 0);

    if (!poNumber || !vendorName || !materialDesc) {
      setError('يرجى إدخال رقم أمر الشراء واسم المورد ووصف الصنف.');
      return;
    }
    if (orderedQty <= 0) {
      setError('يجب أن تكون الكمية المطلوبة أكبر من صفر.');
      return;
    }
    if (!form.deliveryDate) {
      setError('يرجى تحديد تاريخ التسليم المقرر.');
      return;
    }

    onSave(
      {
        poNumber,
        vendorName,
        vendorPhone: form.vendorPhone.trim(),
        materialCode: form.materialCode.trim() || '—',
        materialDesc,
        productionLine: form.productionLine,
        orderedQty,
        deliveredQty,
        deliveryDate: form.deliveryDate,
        status: form.status,
        notes: form.notes.trim(),
      },
      editingOrder?.id
    );
    onClose();
  };

  const handleAddLogEntry = async () => {
    if (!editingOrder || !onAddActivityLog) return;
    const trimmed = logText.trim();
    if (!trimmed) return;
    setIsAddingLog(true);
    try {
      await onAddActivityLog(editingOrder.id, trimmed, logType);
      setLogText('');
    } finally {
      setIsAddingLog(false);
    }
  };

  const handleCopySmartFollowUp = async () => {
    if (!editingOrder) return;
    const { shortMessage } = buildSmartFollowUpMessage(editingOrder, contact.contactPerson);
    try {
      await navigator.clipboard.writeText(shortMessage);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = shortMessage;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopiedFollowUp(true);
    onCopySuccess?.(`تم نسخ نص المتابعة الذكي لأمر الشراء ${editingOrder.poNumber}`);
    window.setTimeout(() => setCopiedFollowUp(false), 2000);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="order-modal-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-slate-200/70 bg-slate-50/60 px-5 py-4">
          <div className="min-w-0">
            <h3 id="order-modal-title" className="truncate text-base font-bold text-slate-900">
              {editingOrder
                ? `تعديل أمر الشراء (${editingOrder.poNumber}${editingOrder.itemNumber ? ` / ${editingOrder.itemNumber}` : ''})`
                : 'إضافة أمر شراء جديد'}
            </h3>
            {editingOrder && (
              <p className="mt-0.5 truncate text-xs text-slate-500">
                {editingOrder.vendorName} · {editingOrder.materialDesc}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق النافذة"
            className="cursor-pointer rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-200/60 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5">
          {/* Smart Follow-Up Quick Actions (Edit mode only) */}
          {editingOrder && (
            <div className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/80 px-3.5 py-2.5">
              <span className="text-xs font-semibold text-slate-600">
                متابعة سريعة مع المورد:
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {hasPhone ? (
                  <a
                    href={buildWhatsAppUrl(editingOrder, contact.phone, contact.contactPerson)}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => onLogFollowUp?.(editingOrder, 'whatsapp')}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-600 hover:text-white"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    <span>واتساب</span>
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => onOpenFollowUpModal?.(editingOrder, 'whatsapp', contact)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-dashed border-emerald-300 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-600 hover:text-white"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    <span>واتساب</span>
                  </button>
                )}

                {hasEmail ? (
                  <a
                    href={buildMailtoUrl(editingOrder, contact.email, contact.contactPerson)}
                    onClick={() => onLogFollowUp?.(editingOrder, 'email')}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 transition-colors hover:bg-indigo-600 hover:text-white"
                  >
                    <Mail className="h-3.5 w-3.5" />
                    <span>إيميل</span>
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => onOpenFollowUpModal?.(editingOrder, 'email', contact)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-dashed border-indigo-300 bg-indigo-50 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 transition-colors hover:bg-indigo-600 hover:text-white"
                  >
                    <Mail className="h-3.5 w-3.5" />
                    <span>إيميل</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleCopySmartFollowUp}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                    copiedFollowUp
                      ? 'border-emerald-600 bg-emerald-600 text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {copiedFollowUp ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      <span>تم النسخ</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>نسخ نص المتابعة</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* PO Details Form */}
          <form id="order-edit-form" onSubmit={handleSubmit}>
            {error && (
              <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800">
                {error}
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  رقم أمر الشراء (PO Number) *
                </label>
                <input
                  type="text"
                  value={form.poNumber}
                  onChange={(e) => setForm({ ...form, poNumber: e.target.value })}
                  placeholder="مثال: 4500092100"
                  className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm text-slate-900 tabular-nums focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/15"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  كود الخامة (Material Code)
                </label>
                <input
                  type="text"
                  value={form.materialCode}
                  onChange={(e) => setForm({ ...form, materialCode: e.target.value })}
                  placeholder="مثال: RM-ST-304-08"
                  className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm text-slate-900 tabular-nums focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/15"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  اسم المورد *
                </label>
                <input
                  type="text"
                  value={form.vendorName}
                  onChange={(e) => setForm({ ...form, vendorName: e.target.value })}
                  placeholder="مثال: شركة الدلتا للصناعات المعدنية"
                  className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm text-slate-900 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/15"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  رقم هاتف المورد (واتساب)
                </label>
                <input
                  type="text"
                  value={form.vendorPhone}
                  onChange={(e) => setForm({ ...form, vendorPhone: e.target.value })}
                  placeholder="مثال: 201001234567"
                  dir="ltr"
                  className="h-10 w-full rounded-xl border border-slate-200 px-3 text-right text-sm text-slate-900 tabular-nums focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/15"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  وصف الصنف / الخامة *
                </label>
                <input
                  type="text"
                  value={form.materialDesc}
                  onChange={(e) => setForm({ ...form, materialDesc: e.target.value })}
                  placeholder="مثال: ألواح ستانلس ستيل سمك 0.8 مم"
                  className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm text-slate-900 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/15"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  خط الإنتاج
                </label>
                <select
                  value={form.productionLine}
                  onChange={(e) =>
                    setForm({ ...form, productionLine: e.target.value as ProductionLine })
                  }
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/15"
                >
                  {Array.from(
                    new Set([
                      ...PRODUCTION_LINE_OPTIONS,
                      ...(form.productionLine ? [form.productionLine] : []),
                    ])
                  ).map((line) => (
                    <option key={line} value={line}>
                      {line}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  حالة الطلب
                </label>
                <select
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value as POStatus })}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/15"
                >
                  {PO_STATUS_OPTIONS.map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  الكمية المطلوبة *
                </label>
                <input
                  type="number"
                  min={1}
                  value={form.orderedQty}
                  onChange={(e) => setForm({ ...form, orderedQty: e.target.value })}
                  className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm text-slate-900 tabular-nums focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/15"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  الكمية الموردة حتى الآن
                </label>
                <input
                  type="number"
                  min={0}
                  value={form.deliveredQty}
                  onChange={(e) => setForm({ ...form, deliveredQty: e.target.value })}
                  className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm text-slate-900 tabular-nums focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/15"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  تاريخ التسليم المقرر *
                </label>
                <input
                  type="date"
                  value={form.deliveryDate}
                  onChange={(e) => setForm({ ...form, deliveryDate: e.target.value })}
                  className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm text-slate-900 tabular-nums focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/15"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  ملاحظات مختصرة (متوافقة مع استيراد SAP)
                </label>
                <textarea
                  rows={2}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="أدخل ملاحظات مختصرة عن الشحن أو فحص الجودة..."
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/15"
                />
              </div>
            </div>
          </form>

          {/* PO Activity Timeline / Follow-up Log (Edit mode only) */}
          {editingOrder && onAddActivityLog && (
            <section
              aria-label="سجل المتابعة الزمني"
              className="mt-6 rounded-2xl border border-slate-200/80 bg-slate-50/60 p-4"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-100 text-indigo-700">
                    <Clock className="h-3.5 w-3.5" />
                  </span>
                  <h4 className="text-sm font-bold text-slate-900">
                    سجل المتابعة الزمني (Timeline)
                  </h4>
                </div>
                <span className="rounded-md bg-white px-2 py-0.5 text-[11px] font-bold text-slate-600 ring-1 ring-slate-200/70 tabular-nums">
                  {sortedLog.length} {sortedLog.length === 1 ? 'ملاحظة' : 'ملاحظات'}
                </span>
              </div>

              {/* Add Entry Composer */}
              <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                <select
                  aria-label="نوع المتابعة"
                  value={logType}
                  onChange={(e) => setLogType(e.target.value as ActivityLogType)}
                  className="h-9.5 shrink-0 cursor-pointer rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/15"
                >
                  {ACTIVITY_LOG_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>

                <input
                  type="text"
                  value={logText}
                  onChange={(e) => setLogText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void handleAddLogEntry();
                    }
                  }}
                  placeholder="مثال: تم التواصل مع المورد ووعد بالشحن يوم الأحد..."
                  className="h-9.5 min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/15"
                />

                <button
                  type="button"
                  onClick={() => void handleAddLogEntry()}
                  disabled={isAddingLog || !logText.trim()}
                  className="inline-flex h-9.5 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isAddingLog ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Send className="h-3.5 w-3.5" />
                  )}
                  <span>إضافة ملاحظة</span>
                </button>
              </div>

              {/* Entries List (Newest First) */}
              {sortedLog.length === 0 ? (
                <p className="mt-4 rounded-xl border border-dashed border-slate-200 bg-white/70 px-3 py-5 text-center text-xs text-slate-500">
                  لا توجد ملاحظات متابعة مسجلة بعد. أضف أول تحديث أو اضغط على أزرار واتساب / إيميل للتسجيل التلقائي.
                </p>
              ) : (
                <ol className="mt-4 max-h-56 space-y-2.5 overflow-y-auto pl-1">
                  {sortedLog.map((entry) => {
                    const meta = LOG_TYPE_BADGE_STYLES[entry.type] ?? LOG_TYPE_BADGE_STYLES['ملاحظة'];
                    const TagIcon = meta.icon;
                    return (
                      <li
                        key={entry.id}
                        className="rounded-xl border border-slate-200/70 bg-white p-3 shadow-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span
                            className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10.5px] font-semibold ${meta.cls}`}
                          >
                            <TagIcon className="h-3 w-3 shrink-0" />
                            <span>{entry.type}</span>
                          </span>
                          <span className="text-[11px] font-medium text-slate-400 tabular-nums">
                            {formatLogTimestamp(entry.createdAt)}
                          </span>
                        </div>
                        <p className="mt-1.5 text-xs leading-relaxed text-slate-800">
                          {entry.text}
                        </p>
                        {entry.author && (
                          <div className="mt-1 text-[10.5px] text-slate-400">
                            بواسطة: {entry.author}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ol>
              )}
            </section>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex shrink-0 items-center justify-end gap-2 border-t border-slate-200/70 bg-white px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
          >
            إلغاء
          </button>
          <button
            type="submit"
            form="order-edit-form"
            className="cursor-pointer rounded-xl bg-slate-900 px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800"
          >
            {editingOrder ? 'حفظ التعديلات' : 'إضافة الأمر'}
          </button>
        </div>
      </div>
    </div>
  );
};
