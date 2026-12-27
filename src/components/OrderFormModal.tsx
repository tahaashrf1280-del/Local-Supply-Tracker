import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  POStatus,
  PO_STATUS_OPTIONS,
  PRODUCTION_LINE_OPTIONS,
  ProductionLine,
  PurchaseOrder,
} from '../types/supply';

interface OrderFormModalProps {
  isOpen: boolean;
  editingOrder: PurchaseOrder | null;
  onClose: () => void;
  onSave: (order: Omit<PurchaseOrder, 'id' | 'updatedAt'>, existingId?: string) => void;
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

export const OrderFormModal: React.FC<OrderFormModalProps> = ({
  isOpen,
  editingOrder,
  onClose,
  onSave,
}) => {
  const [form, setForm] = useState<FormState>(() => getInitialFormState(editingOrder));
  const [error, setError] = useState<string>('');

  useEffect(() => {
    if (isOpen) {
      setForm(getInitialFormState(editingOrder));
      setError('');
    }
  }, [isOpen, editingOrder]);

  if (!isOpen) return null;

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

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="order-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h3 id="order-modal-title" className="text-base font-bold text-slate-900">
            {editingOrder ? `تعديل أمر الشراء (${editingOrder.poNumber})` : 'إضافة أمر شراء جديد'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق النافذة"
            className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="max-h-[80vh] overflow-y-auto p-5">
          {error && (
            <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800">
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
                className="h-10 w-full rounded-lg border border-slate-200 px-3 font-mono text-sm text-slate-900 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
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
                className="h-10 w-full rounded-lg border border-slate-200 px-3 font-mono text-sm text-slate-900 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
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
                className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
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
                className="h-10 w-full rounded-lg border border-slate-200 px-3 text-right font-mono text-sm text-slate-900 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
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
                className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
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
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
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
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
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
                className="h-10 w-full rounded-lg border border-slate-200 px-3 font-mono text-sm text-slate-900 tabular-nums focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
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
                className="h-10 w-full rounded-lg border border-slate-200 px-3 font-mono text-sm text-slate-900 tabular-nums focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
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
                className="h-10 w-full rounded-lg border border-slate-200 px-3 font-mono text-sm text-slate-900 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                ملاحظات المتابعة
              </label>
              <textarea
                rows={3}
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                placeholder="أدخل أي تفاصيل حول الشحن، فحص الجودة، أو أسباب التأخير..."
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
              />
            </div>
          </div>

          <div className="mt-6 flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="rounded-lg bg-slate-900 px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800"
            >
              {editingOrder ? 'حفظ التعديلات' : 'إضافة الأمر'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
