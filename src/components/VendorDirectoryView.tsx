import React, { useMemo, useRef, useState } from 'react';
import {
  Search,
  Plus,
  Upload,
  FileSpreadsheet,
  Pencil,
  Trash2,
  X,
  MessageCircle,
  Mail,
  UserCheck,
  Building2,
  Phone,
  AlertCircle,
} from 'lucide-react';
import { PurchaseOrder, VendorContact } from '../types/supply';
import { buildVendorDocKey } from '../services/vendorsService';
import { cleanPhoneForWhatsApp } from '../utils/supplyMetrics';
import { findMatchingVendor } from '../utils/vendorMatching';

interface VendorDirectoryViewProps {
  vendors: VendorContact[];
  orders: PurchaseOrder[];
  onSaveVendor: (vendor: VendorContact) => Promise<void>;
  onDeleteVendor: (vendor: VendorContact) => Promise<void>;
  onImportVendorsFile: (file: File) => void;
  onDownloadVendorTemplate: () => void;
}

interface VendorFormState {
  vendorName: string;
  vendorKey: string;
  whatsappPhone: string;
  email: string;
  contactPerson: string;
}

const EMPTY_FORM: VendorFormState = {
  vendorName: '',
  vendorKey: '',
  whatsappPhone: '',
  email: '',
  contactPerson: '',
};

export const VendorDirectoryView: React.FC<VendorDirectoryViewProps> = ({
  vendors,
  orders,
  onSaveVendor,
  onDeleteVendor,
  onImportVendorsFile,
  onDownloadVendorTemplate,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingVendor, setEditingVendor] = useState<VendorContact | null>(null);
  const [form, setForm] = useState<VendorFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [vendorToDelete, setVendorToDelete] = useState<VendorContact | null>(null);

  const filteredVendors = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return vendors;
    return vendors.filter((v) =>
      [v.vendorName, v.vendorKey, v.whatsappPhone, v.email, v.contactPerson]
        .join(' ')
        .toLowerCase()
        .includes(q)
    );
  }, [vendors, searchQuery]);

  // Unique suppliers from POs that are not yet matched in the directory
  const unmatchedOrderVendors = useMemo(() => {
    const seen = new Set<string>();
    const missing: string[] = [];
    orders.forEach((o) => {
      const name = o.vendorName.trim();
      if (!name || seen.has(name)) return;
      seen.add(name);
      if (!findMatchingVendor(name, vendors)) {
        missing.push(name);
      }
    });
    return missing;
  }, [orders, vendors]);

  const withPhoneCount = vendors.filter((v) => v.whatsappPhone.trim() !== '').length;
  const withEmailCount = vendors.filter((v) => v.email.trim() !== '').length;

  const openAddModal = (prefillName = '') => {
    setEditingVendor(null);
    setForm({
      ...EMPTY_FORM,
      vendorName: prefillName,
      vendorKey: prefillName ? buildVendorDocKey(prefillName) : '',
    });
    setFormError('');
    setIsModalOpen(true);
  };

  const openEditModal = (vendor: VendorContact) => {
    setEditingVendor(vendor);
    setForm({
      vendorName: vendor.vendorName,
      vendorKey: vendor.vendorKey,
      whatsappPhone: vendor.whatsappPhone,
      email: vendor.email,
      contactPerson: vendor.contactPerson,
    });
    setFormError('');
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = form.vendorName.trim();
    if (!trimmedName) {
      setFormError('يرجى إدخال اسم المورد أو كود المورد.');
      return;
    }

    const email = form.email.trim();
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setFormError('صيغة البريد الإلكتروني غير صحيحة.');
      return;
    }

    const keySource = editingVendor
      ? editingVendor.vendorKey
      : form.vendorKey.trim() || trimmedName;
    const key = buildVendorDocKey(keySource);

    setIsSaving(true);
    try {
      await onSaveVendor({
        id: key,
        vendorKey: key,
        vendorName: trimmedName,
        whatsappPhone: form.whatsappPhone.trim(),
        email,
        contactPerson: form.contactPerson.trim(),
        updatedAt: new Date().toISOString(),
      });
      setIsModalOpen(false);
    } finally {
      setIsSaving(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onImportVendorsFile(file);
    }
    e.target.value = '';
  };

  return (
    <div className="space-y-5">
      {/* Elevated Summary Strip */}
      <section className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200/70 border-r-4 border-r-slate-700 bg-white p-5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
          <div className="flex items-start justify-between gap-2">
            <div className="text-xs font-semibold text-slate-500">
              إجمالي الموردين بالدليل
            </div>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
              <Building2 className="h-4.5 w-4.5" />
            </span>
          </div>
          <div className="mt-2.5 text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
            {vendors.length}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/70 border-r-4 border-r-emerald-500 bg-white p-5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
          <div className="flex items-start justify-between gap-2">
            <div className="text-xs font-semibold text-slate-500">
              موردون برقم واتساب
            </div>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <Phone className="h-4.5 w-4.5" />
            </span>
          </div>
          <div className="mt-2.5 text-3xl font-bold tracking-tight text-emerald-700 tabular-nums">
            {withPhoneCount}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/70 border-r-4 border-r-indigo-500 bg-white p-5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
          <div className="flex items-start justify-between gap-2">
            <div className="text-xs font-semibold text-slate-500">
              موردون ببريد إلكتروني
            </div>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700">
              <Mail className="h-4.5 w-4.5" />
            </span>
          </div>
          <div className="mt-2.5 text-3xl font-bold tracking-tight text-indigo-700 tabular-nums">
            {withEmailCount}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/70 border-r-4 border-r-amber-500 bg-white p-5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
          <div className="flex items-start justify-between gap-2">
            <div className="text-xs font-semibold text-slate-500">
              موردون بأوامر الشراء غير مسجلين
            </div>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
              <AlertCircle className="h-4.5 w-4.5" />
            </span>
          </div>
          <div className="mt-2.5 text-3xl font-bold tracking-tight text-amber-700 tabular-nums">
            {unmatchedOrderVendors.length}
          </div>
        </div>
      </section>

      {/* Unmatched Vendors Quick-Add Strip */}
      {unmatchedOrderVendors.length > 0 && (
        <section className="rounded-2xl border border-amber-200/70 bg-amber-50/50 p-4 shadow-sm">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-xs font-bold text-amber-900">
                موردون ظهروا في أوامر الشراء الحالية ولم تُضف بياناتهم بعد ({unmatchedOrderVendors.length})
              </h3>
              <p className="mt-0.5 text-[11px] text-amber-800/80">
                اضغط على اسم المورد لإضافة رقم الواتساب والبريد الإلكتروني وربطه تلقائياً بجميع أوامر شرائه.
              </p>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {unmatchedOrderVendors.slice(0, 8).map((name) => (
              <button
                key={name}
                type="button"
                onClick={() => openAddModal(name)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 transition-colors hover:border-slate-900 hover:bg-slate-50"
              >
                <Plus className="h-3 w-3 text-amber-700" />
                <span className="max-w-[220px] truncate" title={name}>
                  {name}
                </span>
              </button>
            ))}
            {unmatchedOrderVendors.length > 8 && (
              <span className="self-center text-xs text-amber-800">
                و {unmatchedOrderVendors.length - 8} موردين آخرين...
              </span>
            )}
          </div>
        </section>
      )}

      {/* Main Directory Table Card */}
      <section
        aria-label="دليل هواتف وإيميلات الموردين"
        className="overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-sm"
      >
        <div className="flex flex-col gap-3 border-b border-slate-200/70 p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-bold text-slate-900">دليل الموردين</h2>
            <span className="text-xs text-slate-400" aria-hidden="true">
              ·
            </span>
            <span className="text-xs font-medium text-slate-500 tabular-nums">
              عرض {filteredVendors.length} من {vendors.length} مورد
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleFileChange}
              className="hidden"
              aria-label="استيراد دليل الموردين من ملف Excel أو CSV"
            />
            <button
              type="button"
              onClick={onDownloadVendorTemplate}
              className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
            >
              <FileSpreadsheet className="h-4 w-4 text-emerald-700" />
              <span>تحميل نموذج دليل الموردين</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
            >
              <Upload className="h-4 w-4 text-slate-600" />
              <span>استيراد Excel/CSV</span>
            </button>

            <button
              type="button"
              onClick={() => openAddModal()}
              className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800"
            >
              <Plus className="h-4 w-4" />
              <span>إضافة مورد</span>
            </button>
          </div>
        </div>

        {/* Search Bar */}
        <div className="border-b border-slate-100 bg-slate-50/70 p-4">
          <div className="relative max-w-xl">
            <Search className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="بحث باسم المورد، الكود، رقم الهاتف، البريد أو شخص التواصل..."
              className="h-10 w-full rounded-lg border border-slate-200 bg-white pr-9 pl-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
            />
          </div>
        </div>

        {filteredVendors.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <UserCheck className="h-8 w-8 text-slate-300" />
            <p className="mt-3 text-sm font-semibold text-slate-700">
              {vendors.length === 0
                ? 'دليل الموردين فارغ حالياً'
                : 'لا توجد جهات اتصال مطابقة للبحث'}
            </p>
            <p className="mt-1 max-w-md text-xs text-slate-500">
              أضف بيانات التواصل الخاصة بمورديك أو استورد قائمة Excel ليتم ربط أرقام الواتساب والإيميلات تلقائياً بكل أوامر الشراء.
            </p>
          </div>
        ) : (
          <div className="table-scroll overflow-x-auto scroll-smooth">
            <table className="w-full min-w-[780px] border-collapse text-right">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[12px] font-semibold text-slate-600">
                  <th className="px-4 py-3 whitespace-nowrap">اسم المورد / الكود</th>
                  <th className="px-4 py-3 whitespace-nowrap">شخص التواصل</th>
                  <th className="px-4 py-3 whitespace-nowrap">رقم الواتساب</th>
                  <th className="px-4 py-3 whitespace-nowrap">البريد الإلكتروني</th>
                  <th className="px-4 py-3 text-center whitespace-nowrap">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-[13px]">
                {filteredVendors.map((vendor) => {
                  const cleanPhone = cleanPhoneForWhatsApp(vendor.whatsappPhone);
                  return (
                    <tr
                      key={vendor.id}
                      className="odd:bg-white even:bg-slate-50/35 transition-colors hover:bg-slate-50/90"
                    >
                      <td className="px-4 py-3">
                        <div className="font-bold text-slate-900">
                          {vendor.vendorName}
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-400 tabular-nums">
                          {vendor.vendorKey}
                        </div>
                      </td>

                      <td className="px-4 py-3 text-slate-700">
                        {vendor.contactPerson || '—'}
                      </td>

                      <td className="px-4 py-3 whitespace-nowrap">
                        {vendor.whatsappPhone ? (
                          <div className="flex items-center gap-2">
                            <span
                              dir="ltr"
                              className="text-xs font-medium text-slate-800 tabular-nums"
                            >
                              {vendor.whatsappPhone}
                            </span>
                            {cleanPhone && (
                              <a
                                href={`https://wa.me/${cleanPhone}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                title="فتح محادثة واتساب"
                                className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-emerald-200/80 bg-emerald-50 text-emerald-700 transition-colors hover:bg-emerald-100"
                              >
                                <MessageCircle className="h-3.5 w-3.5" />
                              </a>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">غير مسجل</span>
                        )}
                      </td>

                      <td className="px-4 py-3 whitespace-nowrap">
                        {vendor.email ? (
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-slate-700 tabular-nums">
                              {vendor.email}
                            </span>
                            <a
                              href={`mailto:${vendor.email}`}
                              title="إرسال بريد إلكتروني"
                              className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-indigo-200/80 bg-indigo-50 text-indigo-700 transition-colors hover:bg-indigo-100"
                            >
                              <Mail className="h-3.5 w-3.5" />
                            </a>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">غير مسجل</span>
                        )}
                      </td>

                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(vendor)}
                            title="تعديل بيانات المورد"
                            className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setVendorToDelete(vendor)}
                            title="حذف المورد"
                            className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Add / Edit Vendor Modal */}
      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          onClick={() => setIsModalOpen(false)}
        >
          <div
            className="w-full max-w-lg overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <h3 className="text-base font-bold text-slate-900">
                {editingVendor ? 'تعديل بيانات المورد' : 'إضافة مورد جديد للدليل'}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                aria-label="إغلاق"
                className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 p-5">
              {formError && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800">
                  {formError}
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  اسم المورد (أو الاسم مع كود SAP) *
                </label>
                <input
                  type="text"
                  value={form.vendorName}
                  onChange={(e) => setForm({ ...form, vendorName: e.target.value })}
                  placeholder="مثال: 2000299683 - شركة الدلتا لتشكيل الصاج"
                  className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  كود المطابقة / المفتاح (اختياري)
                </label>
                <input
                  type="text"
                  value={form.vendorKey}
                  disabled={Boolean(editingVendor)}
                  onChange={(e) => setForm({ ...form, vendorKey: e.target.value })}
                  placeholder="مثال: 2000299683 (يُولّد تلقائياً من الاسم إن تُرك فارغاً)"
                  dir="ltr"
                  className="h-10 w-full rounded-lg border border-slate-200 px-3 text-right text-sm text-slate-900 disabled:bg-slate-50 disabled:text-slate-500 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10 tabular-nums"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    رقم الواتساب
                  </label>
                  <input
                    type="text"
                    value={form.whatsappPhone}
                    onChange={(e) => setForm({ ...form, whatsappPhone: e.target.value })}
                    placeholder="201001234567"
                    dir="ltr"
                    className="h-10 w-full rounded-lg border border-slate-200 px-3 text-right text-sm text-slate-900 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10 tabular-nums"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    شخص التواصل
                  </label>
                  <input
                    type="text"
                    value={form.contactPerson}
                    onChange={(e) => setForm({ ...form, contactPerson: e.target.value })}
                    placeholder="مثال: أ/ أحمد محمود"
                    className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  البريد الإلكتروني
                </label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="sales@supplier.com"
                  dir="ltr"
                  className="h-10 w-full rounded-lg border border-slate-200 px-3 text-right text-sm text-slate-900 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10 tabular-nums"
                />
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="rounded-lg bg-slate-900 px-5 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                >
                  {editingVendor ? 'حفظ التعديلات' : 'إضافة للدليل'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Vendor Confirmation Modal */}
      {vendorToDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          onClick={() => setVendorToDelete(null)}
        >
          <div
            className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2.5 text-rose-700">
              <Trash2 className="h-5 w-5 shrink-0" />
              <h3 className="text-base font-bold text-slate-900">تأكيد حذف المورد</h3>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              هل أنت متأكد من حذف «{vendorToDelete.vendorName}» من دليل الموردين؟ لن تُحذف أوامر الشراء الخاصة به.
            </p>
            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setVendorToDelete(null)}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={async () => {
                  const target = vendorToDelete;
                  setVendorToDelete(null);
                  await onDeleteVendor(target);
                }}
                className="rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
              >
                تأكيد الحذف
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
