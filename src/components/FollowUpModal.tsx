import React, { useMemo, useState } from 'react';
import {
  X,
  Copy,
  Check,
  MessageCircle,
  Mail,
  AlertTriangle,
  Clock,
  Info,
  ExternalLink,
} from 'lucide-react';
import { PurchaseOrder } from '../types/supply';
import {
  buildMailtoUrl,
  buildSmartFollowUpMessage,
  buildWhatsAppUrl,
  cleanPhoneForWhatsApp,
} from '../utils/supplyMetrics';

interface FollowUpModalProps {
  order: PurchaseOrder | null;
  mode: 'whatsapp' | 'email';
  phone: string;
  email: string;
  contactPerson?: string;
  onClose: () => void;
  onCopied: (message: string) => void;
  onSentLog?: (order: PurchaseOrder, channel: 'whatsapp' | 'email') => void;
}

export const FollowUpModal: React.FC<FollowUpModalProps> = ({
  order,
  mode,
  phone,
  email,
  contactPerson,
  onClose,
  onCopied,
  onSentLog,
}) => {
  const [copied, setCopied] = useState(false);

  const followUp = useMemo(() => {
    if (!order) return null;
    return buildSmartFollowUpMessage(order, contactPerson);
  }, [order, contactPerson]);

  if (!order || !followUp) return null;

  const isEmail = mode === 'email';
  const cleanPhone = cleanPhoneForWhatsApp(phone);
  const hasPhone = Boolean(cleanPhone);
  const hasEmail = Boolean(email.trim());

  const previewText = isEmail
    ? [
        ...(hasEmail ? [`إلى: ${email.trim()}`] : []),
        `الموضوع: ${followUp.subject}`,
        ``,
        followUp.body,
      ].join('\n')
    : followUp.shortMessage;

  const toneBadge =
    followUp.tone === 'overdue'
      ? {
          cls: 'border-rose-200 bg-rose-50 text-rose-700',
          icon: AlertTriangle,
          label: `نبرة عاجلة · متأخر ${followUp.daysOverdue} ${followUp.daysOverdue === 1 ? 'يوم' : followUp.daysOverdue === 2 ? 'يومين' : 'أيام'}`,
        }
      : followUp.tone === 'soon'
      ? {
          cls: 'border-amber-200 bg-amber-50 text-amber-800',
          icon: Clock,
          label: 'تذكير ودي · استحقاق قريب خلال 48 ساعة',
        }
      : {
          cls: 'border-indigo-200 bg-indigo-50 text-indigo-700',
          icon: Info,
          label: 'متابعة اعتيادية لتأكيد الجدول',
        };

  const ToneIcon = toneBadge.icon;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(previewText);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = previewText;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopied(true);
    onCopied(
      isEmail
        ? `تم نسخ رسالة البريد الذكية لأمر الشراء ${order.poNumber}`
        : `تم نسخ رسالة الواتساب الذكية لأمر الشراء ${order.poNumber}`
    );
    window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="followup-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200/70 bg-slate-50/70 px-5 py-4">
          <div className="flex min-w-0 items-center gap-3">
            <span
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white shadow-xs ${
                isEmail ? 'bg-indigo-600' : 'bg-emerald-600'
              }`}
            >
              {isEmail ? (
                <Mail className="h-4.5 w-4.5" />
              ) : (
                <MessageCircle className="h-4.5 w-4.5" />
              )}
            </span>
            <div className="min-w-0">
              <h3
                id="followup-modal-title"
                className="truncate text-sm font-bold text-slate-900 sm:text-base"
              >
                {isEmail ? 'رسالة بريد المتابعة الذكية' : 'رسالة واتساب المتابعة الذكية'}
              </h3>
              <p className="mt-0.5 truncate text-xs text-slate-500 tabular-nums">
                PO {order.poNumber}
                {order.itemNumber ? ` / بند ${order.itemNumber}` : ''} · {order.vendorName}
              </p>
            </div>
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

        {/* Body */}
        <div className="space-y-3.5 p-5">
          {/* Tone & Missing Contact Info */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11.5px] font-semibold ${toneBadge.cls}`}
            >
              <ToneIcon className="h-3.5 w-3.5 shrink-0" />
              <span>{toneBadge.label}</span>
            </span>

            {!isEmail && !hasPhone && (
              <span className="text-[11.5px] font-medium text-amber-700">
                لا يوجد رقم هاتف محفوظ لهذا المورد — يمكنك نسخ الرسالة مباشرة
              </span>
            )}
            {isEmail && !hasEmail && (
              <span className="text-[11.5px] font-medium text-amber-700">
                لا يوجد بريد إلكتروني محفوظ — يمكنك نسخ الرسالة مباشرة
              </span>
            )}
          </div>

          {/* Pre-filled Message Box */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-600">
              نص الرسالة الجاهز (مُولّد تلقائياً من بيانات أمر الشراء)
            </label>
            <textarea
              readOnly
              value={previewText}
              rows={isEmail ? 11 : 10}
              onClick={(e) => (e.target as HTMLTextAreaElement).select()}
              className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 text-[12.5px] leading-relaxed text-slate-800 focus:border-indigo-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/15 tabular-nums"
            />
          </div>

          {/* Actions */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3.5">
            <button
              type="button"
              onClick={handleCopy}
              className={`inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-all ${
                copied
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-900 text-white hover:bg-slate-800'
              }`}
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  <span>تم نسخ الرسالة!</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>نسخ الرسالة</span>
                </>
              )}
            </button>

            <div className="flex items-center gap-2">
              <a
                href={
                  isEmail
                    ? buildMailtoUrl(order, email, contactPerson)
                    : buildWhatsAppUrl(order, phone, contactPerson)
                }
                target={isEmail ? undefined : '_blank'}
                rel={isEmail ? undefined : 'noopener noreferrer'}
                onClick={() => onSentLog?.(order, mode)}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors ${
                  isEmail
                    ? 'border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
                    : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                }`}
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>
                  {isEmail
                    ? hasEmail
                      ? 'فتح تطبيق البريد'
                      : 'فتح بريد فارغ بالرسالة'
                    : hasPhone
                    ? 'فتح محادثة واتساب'
                    : 'فتح واتساب بدون رقم'}
                </span>
              </a>

              <button
                type="button"
                onClick={onClose}
                className="cursor-pointer rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
