/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import { CheckCircle2, AlertCircle, X, Trash2, Loader2 } from 'lucide-react';
import {
  ActiveTab,
  ActivityLogEntry,
  ActivityLogType,
  ImportSummary,
  POStatus,
  PRODUCTION_LINE_OPTIONS,
  ParsedExcelResult,
  PurchaseOrder,
  VendorContact,
} from './types/supply';
import { createSampleOrders } from './data/sampleOrders';
import {
  calculateDashboardKPIs,
  calculateVendorKPIs,
  getDaysDifferenceFromToday,
  isOrderDueSoon,
  isOrderOverdue,
} from './utils/supplyMetrics';
import {
  calculateMonthlyKPIs,
  calculateMonthlyTrends,
  formatMonthLabelArabic,
  getCurrentYearMonth,
  getEffectiveDocumentDate,
  getEffectiveNetValue,
  getOrdersForMonth,
  groupMonthlyOrdersByVendor,
  reconcileIncomingOrders,
} from './utils/monthlyReport';
import { calculatePriceVariances } from './utils/priceVariance';
import {
  downloadSampleExcelTemplate,
  downloadVendorTemplateExcel,
  exportMonthlyReportToExcel,
  exportOrdersToExcel,
  exportVendorKPIsToExcel,
  parseSAPExcelFile,
  parseVendorDirectoryFile,
} from './utils/excel';
import { auth } from './firebase';
import {
  appendOrderActivityLog,
  batchDeleteUserOrders,
  batchReplaceUserOrders,
  batchUpsertUserOrders,
  buildOrderDocId,
  deleteUserOrder,
  getArabicFirestoreErrorMessage,
  saveUserOrder,
  subscribeToUserOrders,
  testFirestoreConnection,
  updateUserOrderStatus,
} from './services/ordersService';
import { resolveOrderContact } from './utils/vendorMatching';
import {
  batchUpsertUserVendors,
  deleteUserVendor,
  saveUserVendor,
  subscribeToUserVendors,
} from './services/vendorsService';
import { AuthScreen } from './components/AuthScreen';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { KpiStrip } from './components/KpiStrip';
import { TrackingTable } from './components/TrackingTable';
import { VendorKPIsView } from './components/VendorKPIsView';
import { VendorKPIsPrintReport } from './components/VendorKPIsPrintReport';
import { VendorDirectoryView } from './components/VendorDirectoryView';
import { MonthlyReportView, MonthlyViewMode } from './components/MonthlyReportView';
import { MonthlyPrintReport } from './components/MonthlyPrintReport';
import { PrintReport } from './components/PrintReport';
import { OrderFormModal } from './components/OrderFormModal';
import { FollowUpModal } from './components/FollowUpModal';
import { ImportPreviewModal } from './components/ImportPreviewModal';
import { ImportSummaryModal } from './components/ImportSummaryModal';
import { ResetDataModal } from './components/ResetDataModal';
import { ClearOrdersModal } from './components/ClearOrdersModal';
import { BackupRestoreModal } from './components/BackupRestoreModal';
import { MorningBriefingBanner } from './components/MorningBriefingBanner';
import { ProcurementChatWidget } from './components/ProcurementChatWidget';

interface ToastState {
  message: string;
  tone: 'success' | 'error';
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [orders, setOrders] = useState<PurchaseOrder[]>([]);
  const [vendors, setVendors] = useState<VendorContact[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<ActiveTab>('tracking');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isPresentationMode, setIsPresentationMode] = useState(false);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [lineFilter, setLineFilter] = useState('all');
  const [vendorFilter, setVendorFilter] = useState('');
  const [openOnly, setOpenOnly] = useState(false);
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [dueSoonOnly, setDueSoonOnly] = useState(false);
  const [priceIncreaseOnly, setPriceIncreaseOnly] = useState(false);
  const [prioritySort, setPrioritySort] = useState(false);

  // Morning Briefing dismissal (per calendar day in localStorage)
  const [briefingDismissed, setBriefingDismissed] = useState(false);

  // Monthly Report state
  const [selectedMonth, setSelectedMonth] = useState<string>(() => getCurrentYearMonth());
  const [monthlyVendorFilter, setMonthlyVendorFilter] = useState('all');
  const [monthlyPlantFilter, setMonthlyPlantFilter] = useState('all');
  const [monthlyViewMode, setMonthlyViewMode] = useState<MonthlyViewMode>('lines');

  // Modals
  const [isOrderModalOpen, setIsOrderModalOpen] = useState(false);
  const [editingOrder, setEditingOrder] = useState<PurchaseOrder | null>(null);
  const [followUpModal, setFollowUpModal] = useState<{
    order: PurchaseOrder;
    mode: 'whatsapp' | 'email';
    contact: { phone: string; email: string; contactPerson?: string };
  } | null>(null);
  const [parsedImport, setParsedImport] = useState<ParsedExcelResult | null>(null);
  const [importSummary, setImportSummary] = useState<ImportSummary | null>(null);
  const [isResetModalOpen, setIsResetModalOpen] = useState(false);
  const [isClearOrdersModalOpen, setIsClearOrdersModalOpen] = useState(false);
  const [isBackupModalOpen, setIsBackupModalOpen] = useState(false);
  const [orderToDelete, setOrderToDelete] = useState<PurchaseOrder | null>(null);

  // Toast feedback
  const [toast, setToast] = useState<ToastState | null>(null);

  const showToast = (message: string, tone: 'success' | 'error' = 'success') => {
    setToast({ message, tone });
  };

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 5000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Startup connectivity check
  useEffect(() => {
    void testFirestoreConnection();
  }, []);

  // Auth readiness gate
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
      if (!currentUser) {
        setOrders([]);
        setVendors([]);
        setOrdersLoading(false);
        setParsedImport(null);
        setImportSummary(null);
        setEditingOrder(null);
        setFollowUpModal(null);
        setOrderToDelete(null);
        setIsOrderModalOpen(false);
        setIsResetModalOpen(false);
        setIsClearOrdersModalOpen(false);
        setIsBackupModalOpen(false);
        setIsMobileMenuOpen(false);
        setIsPresentationMode(false);
      }
    });
    return unsubscribe;
  }, []);

  // Exit executive presentation mode cleanly on Esc key
  useEffect(() => {
    if (!isPresentationMode) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsPresentationMode(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isPresentationMode]);

  // Automatically exit presentation mode if user navigates away from Vendor KPIs tab
  useEffect(() => {
    if (activeTab !== 'vendors' && isPresentationMode) {
      setIsPresentationMode(false);
    }
  }, [activeTab, isPresentationMode]);

  // Isolated real-time Firestore subscription per authenticated user
  const uid = user?.uid ?? null;

  // Read Morning Briefing daily dismissal flag per user
  const briefingStorageKey = useMemo(() => {
    const todayKey = new Date().toISOString().slice(0, 10);
    return `local_supply_briefing_dismissed_${uid ?? 'anon'}_${todayKey}`;
  }, [uid]);

  useEffect(() => {
    try {
      setBriefingDismissed(window.localStorage.getItem(briefingStorageKey) === '1');
    } catch {
      setBriefingDismissed(false);
    }
  }, [briefingStorageKey]);

  const handleDismissBriefing = () => {
    setBriefingDismissed(true);
    try {
      window.localStorage.setItem(briefingStorageKey, '1');
    } catch {
      // Ignore storage quota errors
    }
  };

  useEffect(() => {
    if (!authReady || !uid) return;
    setOrdersLoading(true);
    const unsubOrders = subscribeToUserOrders(
      uid,
      (remoteOrders) => {
        setOrders(remoteOrders);
        setOrdersLoading(false);
      },
      (error) => {
        setOrdersLoading(false);
        showToast(getArabicFirestoreErrorMessage(error), 'error');
      }
    );
    const unsubVendors = subscribeToUserVendors(
      uid,
      (remoteVendors) => {
        setVendors(remoteVendors);
      },
      (error) => {
        showToast(getArabicFirestoreErrorMessage(error), 'error');
      }
    );
    return () => {
      unsubOrders();
      unsubVendors();
    };
  }, [authReady, uid]);

  // Derived metrics
  const kpis = useMemo(() => calculateDashboardKPIs(orders), [orders]);
  const vendorKPIs = useMemo(() => calculateVendorKPIs(orders), [orders]);
  const priceVariances = useMemo(() => calculatePriceVariances(orders, 5), [orders]);
  const monthlyTrends = useMemo(() => calculateMonthlyTrends(orders, 6), [orders]);
  const availableLines = useMemo(() => {
    const set = new Set<string>(PRODUCTION_LINE_OPTIONS);
    orders.forEach((o) => {
      if (o.productionLine) set.add(o.productionLine);
    });
    return Array.from(set);
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = orders.filter((order) => {
      if (vendorFilter && order.vendorName !== vendorFilter) {
        return false;
      }
      if (statusFilter !== 'all' && order.status !== statusFilter) {
        return false;
      }
      if (lineFilter !== 'all' && order.productionLine !== lineFilter) {
        return false;
      }
      if (openOnly && order.status === 'مقبول / مكتمل') {
        return false;
      }
      if (overdueOnly && !isOrderOverdue(order)) {
        return false;
      }
      if (dueSoonOnly && !isOrderDueSoon(order)) {
        return false;
      }
      if (priceIncreaseOnly && !priceVariances.has(order.id)) {
        return false;
      }
      if (q) {
        const haystack = [
          order.poNumber,
          order.vendorName,
          order.materialCode,
          order.materialDesc,
          order.productionLine,
          order.notes,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    if (prioritySort) {
      return [...list].sort((a, b) => {
        const diffA = getDaysDifferenceFromToday(a.deliveryDate) ?? 99999;
        const diffB = getDaysDifferenceFromToday(b.deliveryDate) ?? 99999;
        if (diffA !== diffB) return diffA - diffB; // Most overdue first (most negative)
        const valA = getEffectiveNetValue(a) ?? 0;
        const valB = getEffectiveNetValue(b) ?? 0;
        return valB - valA; // Highest value next
      });
    }

    return list;
  }, [
    orders,
    searchQuery,
    statusFilter,
    lineFilter,
    vendorFilter,
    openOnly,
    overdueOnly,
    dueSoonOnly,
    priceIncreaseOnly,
    priceVariances,
    prioritySort,
  ]);

  // Monthly Report derived data
  const availableMonths = useMemo(() => {
    const set = new Set<string>();
    orders.forEach((o) => {
      const d = getEffectiveDocumentDate(o);
      if (d && /^\d{4}-\d{2}/.test(d)) {
        set.add(d.slice(0, 7));
      }
    });
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [orders]);

  const monthOrdersAll = useMemo(
    () => getOrdersForMonth(orders, selectedMonth),
    [orders, selectedMonth]
  );

  const monthlyFilteredOrders = useMemo(() => {
    return monthOrdersAll
      .filter((o) => {
        if (monthlyVendorFilter !== 'all' && o.vendorName !== monthlyVendorFilter) {
          return false;
        }
        if (monthlyPlantFilter !== 'all' && o.productionLine !== monthlyPlantFilter) {
          return false;
        }
        return true;
      })
      .sort((a, b) =>
        getEffectiveDocumentDate(b).localeCompare(getEffectiveDocumentDate(a))
      );
  }, [monthOrdersAll, monthlyVendorFilter, monthlyPlantFilter]);

  const monthlyKPIs = useMemo(
    () => calculateMonthlyKPIs(monthlyFilteredOrders),
    [monthlyFilteredOrders]
  );

  const monthlyVendorSummaries = useMemo(
    () => groupMonthlyOrdersByVendor(monthlyFilteredOrders),
    [monthlyFilteredOrders]
  );

  const monthlyFilterLabel = useMemo(() => {
    const parts: string[] = [];
    if (monthlyVendorFilter !== 'all') parts.push(`المورد: ${monthlyVendorFilter}`);
    if (monthlyPlantFilter !== 'all') parts.push(`الخط/المصنع: ${monthlyPlantFilter}`);
    return parts.length > 0 ? parts.join(' · ') : 'جميع الموردين والخطوط';
  }, [monthlyVendorFilter, monthlyPlantFilter]);

  const handleResetFilters = () => {
    setSearchQuery('');
    setStatusFilter('all');
    setLineFilter('all');
    setVendorFilter('');
    setOpenOnly(false);
    setOverdueOnly(false);
    setDueSoonOnly(false);
    setPriceIncreaseOnly(false);
    setPrioritySort(false);
  };

  const handleStartBriefingFollowUp = () => {
    setSearchQuery('');
    setStatusFilter('all');
    setLineFilter('all');
    setVendorFilter('');
    setOpenOnly(false);
    setDueSoonOnly(false);
    setPriceIncreaseOnly(false);
    setOverdueOnly(true);
    setPrioritySort(true);
    window.setTimeout(() => {
      const target = document.getElementById('tracking-table-section');
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 60);
  };

  const handleQuickFilter = (
    type: 'open' | 'overdue' | 'dueSoon' | 'qc' | 'rejected' | 'vendors'
  ) => {
    if (type === 'vendors') {
      setActiveTab('vendors');
      return;
    }
    setActiveTab('tracking');
    if (type === 'open') {
      setSearchQuery('');
      setStatusFilter('all');
      setLineFilter('all');
      setVendorFilter('');
      setOverdueOnly(false);
      setDueSoonOnly(false);
      setOpenOnly((prev) => !prev);
      return;
    }
    if (type === 'overdue') {
      setOpenOnly(false);
      setDueSoonOnly(false);
      setStatusFilter('all');
      setOverdueOnly((prev) => !prev);
      return;
    }
    if (type === 'dueSoon') {
      setOpenOnly(false);
      setOverdueOnly(false);
      setStatusFilter('all');
      setDueSoonOnly((prev) => !prev);
      return;
    }
    if (type === 'qc') {
      setOpenOnly(false);
      setOverdueOnly(false);
      setDueSoonOnly(false);
      setStatusFilter((prev) => (prev === 'تحت فحص الجودة' ? 'all' : 'تحت فحص الجودة'));
      return;
    }
    if (type === 'rejected') {
      setOpenOnly(false);
      setOverdueOnly(false);
      setDueSoonOnly(false);
      setStatusFilter((prev) => (prev === 'مرفوض' ? 'all' : 'مرفوض'));
    }
  };

  const handleSignOut = async () => {
    try {
      handleResetFilters();
      setActiveTab('tracking');
      await signOut(auth);
    } catch {
      showToast('تعذر تسجيل الخروج. يرجى المحاولة مرة أخرى.', 'error');
    }
  };

  const handleFileSelected = async (file: File) => {
    try {
      const result = await parseSAPExcelFile(file);
      setParsedImport(result);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'تعذر قراءة الملف. يرجى التأكد من صحة صيغة Excel أو CSV.';
      showToast(msg, 'error');
    }
  };

  const handleConfirmImport = async (mode: 'merge' | 'replace') => {
    if (!parsedImport || !uid) return;

    const skipped = parsedImport.skippedDeletedCount;
    const fileName = parsedImport.fileName;

    // Normalize doc IDs deterministically by PO Number + Item so multi-line POs merge safely
    const preparedOrders: PurchaseOrder[] = parsedImport.orders.map((incoming) => ({
      ...incoming,
      id: buildOrderDocId(incoming.poNumber, incoming.itemNumber),
      updatedAt: new Date().toISOString(),
    }));

    // Deduplicate identical keys within the same uploaded file (last row wins)
    const uniqueIncomingMap = new Map<string, PurchaseOrder>();
    preparedOrders.forEach((o) => uniqueIncomingMap.set(o.id, o));
    const uniqueIncoming = Array.from(uniqueIncomingMap.values());

    // Compare against existing Firestore orders & preserve manual notes / vendor phone numbers
    const { mergedOrders, summary } = reconcileIncomingOrders(
      orders,
      uniqueIncoming,
      fileName,
      mode,
      skipped
    );

    setParsedImport(null);
    setActiveTab('tracking');

    try {
      if (mode === 'replace') {
        const existingIds = orders.map((o) => o.id);
        await batchReplaceUserOrders(uid, existingIds, mergedOrders);
      } else {
        await batchUpsertUserOrders(uid, mergedOrders);
      }
      setImportSummary(summary);
    } catch (error) {
      showToast(getArabicFirestoreErrorMessage(error), 'error');
    }
  };

  const handleInlineStatusChange = async (id: string, status: POStatus) => {
    if (!uid) return;
    const target = orders.find((o) => o.id === id);
    if (!target) return;

    const shouldAutoCompleteQty =
      status === 'مقبول / مكتمل' && target.deliveredQty < target.orderedQty;
    const nextDeliveredQty = shouldAutoCompleteQty
      ? target.orderedQty
      : target.deliveredQty;
    const nextRemainingQty = Math.max(0, target.orderedQty - nextDeliveredQty);

    try {
      await updateUserOrderStatus(uid, id, status, nextDeliveredQty, nextRemainingQty);
      showToast(`تم تحديث الحالة إلى "${status}".`);
    } catch (error) {
      showToast(getArabicFirestoreErrorMessage(error), 'error');
    }
  };

  const handleSaveOrder = async (
    payload: Omit<PurchaseOrder, 'id' | 'updatedAt'>,
    existingId?: string
  ) => {
    if (!uid) return;
    const nowIso = new Date().toISOString();
    const computedRemaining = Math.max(0, payload.orderedQty - payload.deliveredQty);

    const existingOrder = existingId
      ? orders.find((o) => o.id === existingId)
      : undefined;

    const docId = existingId || buildOrderDocId(payload.poNumber, existingOrder?.itemNumber);
    const orderToSave: PurchaseOrder = {
      ...(existingOrder ?? {}),
      ...payload,
      id: docId,
      remainingQty: computedRemaining,
      updatedAt: nowIso,
    };

    try {
      await saveUserOrder(uid, orderToSave);
      showToast(
        existingId
          ? `تم حفظ التعديلات على أمر الشراء ${payload.poNumber}.`
          : `تم إضافة أمر الشراء ${payload.poNumber} بنجاح.`
      );
    } catch (error) {
      showToast(getArabicFirestoreErrorMessage(error), 'error');
    }
  };

  const handleAddActivityLog = async (
    orderId: string,
    text: string,
    type: ActivityLogType
  ) => {
    if (!uid) return;
    const target = orders.find((o) => o.id === orderId);
    const entry: ActivityLogEntry = {
      id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      text: text.trim(),
      type,
      createdAt: new Date().toISOString(),
      author: user?.email ?? '',
    };
    try {
      await appendOrderActivityLog(uid, orderId, target?.activityLog, entry);
      if (type !== 'واتساب' && type !== 'إيميل') {
        showToast('تم إضافة الملاحظة إلى سجل المتابعة الزمني.');
      }
    } catch (error) {
      showToast(getArabicFirestoreErrorMessage(error), 'error');
    }
  };

  const handleLogFollowUp = (order: PurchaseOrder, channel: 'whatsapp' | 'email') => {
    const type: ActivityLogType = channel === 'whatsapp' ? 'واتساب' : 'إيميل';
    const text =
      channel === 'whatsapp'
        ? 'تم فتح محادثة واتساب برسالة متابعة ذكية للمورد'
        : 'تم فتح رسالة بريد إلكتروني ذكية لمتابعة المورد';
    void handleAddActivityLog(order.id, text, type);
    showToast(
      channel === 'whatsapp'
        ? `تم تسجيل متابعة واتساب في سجل أمر الشراء ${order.poNumber}.`
        : `تم تسجيل متابعة بريد إلكتروني في سجل أمر الشراء ${order.poNumber}.`
    );
  };

  const handleConfirmDelete = async () => {
    if (!orderToDelete || !uid) return;
    const poNum = orderToDelete.poNumber;
    const id = orderToDelete.id;
    setOrderToDelete(null);
    try {
      await deleteUserOrder(uid, id);
      showToast(`تم حذف أمر الشراء ${poNum}.`);
    } catch (error) {
      showToast(getArabicFirestoreErrorMessage(error), 'error');
    }
  };

  const handleResetToSample = async () => {
    if (!uid) return;
    try {
      const sampleOrders = createSampleOrders();
      await batchReplaceUserOrders(
        uid,
        orders.map((o) => o.id),
        sampleOrders
      );
      handleResetFilters();
      showToast('تم تحميل 8 أوامر شراء تجريبية بنجاح.');
    } catch (error) {
      showToast(getArabicFirestoreErrorMessage(error), 'error');
    }
  };

  const handleClearAllOrdersWithNotice = async (targetOrders: PurchaseOrder[]) => {
    if (!uid) return;
    const targetIds = targetOrders.map((o) => o.id);
    if (targetIds.length === 0) return;

    try {
      await batchDeleteUserOrders(uid, targetIds);
      const deletedSet = new Set(targetIds);
      setOrders((prev) => prev.filter((o) => !deletedSet.has(o.id)));
      if (editingOrder && deletedSet.has(editingOrder.id)) {
        setEditingOrder(null);
        setIsOrderModalOpen(false);
      }
      if (targetIds.length === orders.length) {
        handleResetFilters();
      }
      showToast(`تم مسح ${targetIds.length.toLocaleString('en-US')} بند بنجاح.`);
    } catch (error) {
      showToast(getArabicFirestoreErrorMessage(error), 'error');
    }
  };

  const handleClearAll = async () => {
    if (!uid) return;
    try {
      await batchDeleteUserOrders(
        uid,
        orders.map((o) => o.id)
      );
      handleResetFilters();
      showToast('تم مسح جميع أوامر الشراء من مساحة عملك.');
    } catch (error) {
      showToast(getArabicFirestoreErrorMessage(error), 'error');
    }
  };

  const handleRestoreBackup = async (
    restoredOrders: PurchaseOrder[],
    restoredVendors: VendorContact[]
  ) => {
    if (!uid) return;
    try {
      if (restoredOrders.length > 0) {
        await batchUpsertUserOrders(uid, restoredOrders);
        setOrders((prev) => {
          const map = new Map<string, PurchaseOrder>();
          prev.forEach((o) => map.set(o.id, o));
          restoredOrders.forEach((o) => map.set(o.id, o));
          return Array.from(map.values()).sort((a, b) =>
            (b.updatedAt || '').localeCompare(a.updatedAt || '')
          );
        });
      }
      if (restoredVendors.length > 0) {
        await batchUpsertUserVendors(uid, restoredVendors);
        setVendors((prev) => {
          const map = new Map<string, VendorContact>();
          prev.forEach((v) => map.set(v.id, v));
          restoredVendors.forEach((v) => map.set(v.id, v));
          return Array.from(map.values()).sort((a, b) =>
            a.vendorName.localeCompare(b.vendorName, 'ar')
          );
        });
      }
      showToast(
        `تمت استعادة ${restoredOrders.length.toLocaleString('en-US')} أمر شراء و ${restoredVendors.length.toLocaleString('en-US')} مورد بنجاح.`
      );
    } catch (error) {
      showToast(getArabicFirestoreErrorMessage(error), 'error');
    }
  };

  const handleInspectVendorOrders = (vendorName: string) => {
    handleResetFilters();
    setVendorFilter(vendorName);
    setActiveTab('tracking');
  };

  const handleSaveVendor = async (vendor: VendorContact) => {
    if (!uid) return;
    try {
      await saveUserVendor(uid, vendor);
      showToast(`تم حفظ بيانات المورد «${vendor.vendorName}» في الدليل.`);
    } catch (error) {
      showToast(getArabicFirestoreErrorMessage(error), 'error');
    }
  };

  const handleDeleteVendor = async (vendor: VendorContact) => {
    if (!uid) return;
    try {
      await deleteUserVendor(uid, vendor.id);
      showToast(`تم حذف المورد «${vendor.vendorName}» من الدليل.`);
    } catch (error) {
      showToast(getArabicFirestoreErrorMessage(error), 'error');
    }
  };

  const handleImportVendorsFile = async (file: File) => {
    if (!uid) return;
    try {
      const result = await parseVendorDirectoryFile(file);
      await batchUpsertUserVendors(uid, result.vendors);
      const warnSuffix =
        result.warnings.length > 0 ? ` · تنبيهات: ${result.warnings.length}` : '';
      showToast(
        `تم استيراد ${result.vendors.length} مورد إلى دليل الموردين وربطهم تلقائياً${warnSuffix}.`
      );
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'تعذر قراءة ملف دليل الموردين. تحقق من الصيغة والأعمدة.';
      showToast(msg, 'error');
    }
  };

  const handleExportPDF = () => {
    window.print();
  };

  const filterSummary = useMemo(() => {
    const parts: string[] = [];
    if (overdueOnly) parts.push('المتأخرة فقط');
    if (openOnly) parts.push('الأوامر المفتوحة فقط');
    if (dueSoonOnly) parts.push('مستحق خلال 48 ساعة');
    if (priceIncreaseOnly) parts.push('زيادة سعر ≥ 5%');
    if (statusFilter !== 'all') parts.push(`الحالة: ${statusFilter}`);
    if (lineFilter !== 'all') parts.push(`خط/مصنع: ${lineFilter}`);
    if (vendorFilter) parts.push(`المورد: ${vendorFilter}`);
    if (searchQuery.trim()) parts.push(`بحث: "${searchQuery.trim()}"`);
    return parts.length > 0 ? parts.join(' · ') : 'جميع الأوامر';
  }, [
    overdueOnly,
    openOnly,
    dueSoonOnly,
    priceIncreaseOnly,
    statusFilter,
    lineFilter,
    vendorFilter,
    searchQuery,
  ]);

  const todayFormatted = useMemo(() => {
    try {
      return new Intl.DateTimeFormat('ar-EG', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      }).format(new Date());
    } catch {
      return new Date().toISOString().slice(0, 10);
    }
  }, []);

  // Auth loading gate
  if (!authReady) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#EEF2F6] text-slate-600">
        <Loader2 className="h-7 w-7 animate-spin text-slate-800" />
        <p className="mt-3 text-xs font-semibold">جارٍ التحقق من الجلسة...</p>
      </div>
    );
  }

  // Unauthenticated gate
  if (!user) {
    return <AuthScreen />;
  }

  const pageTitle =
    activeTab === 'tracking'
      ? 'لوحة متابعة أوامر الشراء المحلية'
      : activeTab === 'vendors'
      ? 'تحليل أداء والتزام الموردين'
      : activeTab === 'monthly'
      ? 'تقرير أوامر الشراء الشهرية والقيمة'
      : 'دليل هواتف وإيميلات الموردين';

  const pageSubtitle =
    activeTab === 'directory'
      ? 'إدارة جهات الاتصال الخاصة بحسابك للربط التلقائي مع الواتساب والبريد في جدول أوامر الشراء'
      : activeTab === 'monthly'
      ? 'ملخص أوامر الشراء الصادرة خلال الشهر المحدد حسب تاريخ المستند (Document Date) مع القيمة الإجمالية بالجنيه'
      : 'تقارير SAP S/4HANA · مساحة عمل خاصة ومعزولة · كشف تلقائي للتأخيرات ومؤشرات OTIF';

  const isInPresentation = isPresentationMode && activeTab === 'vendors';

  return (
    <>
      <div className="flex min-h-screen bg-[#EEF2F6] text-slate-900 print:hidden">
        {!isInPresentation && (
          <Sidebar
            activeTab={activeTab}
            onTabChange={setActiveTab}
            userEmail={user.email ?? ''}
            onSignOut={handleSignOut}
            overdueCount={kpis.overdueCount}
            ordersCount={orders.length}
            onOpenBackupModal={() => setIsBackupModalOpen(true)}
            onOpenClearOrdersModal={() => setIsClearOrdersModalOpen(true)}
            isMobileOpen={isMobileMenuOpen}
            onCloseMobile={() => setIsMobileMenuOpen(false)}
          />
        )}

        <div className="flex min-w-0 flex-1 flex-col">
          {!isInPresentation && (
            <TopBar
              pageTitle={pageTitle}
              pageSubtitle={pageSubtitle}
              todayFormatted={todayFormatted}
              onFileSelected={handleFileSelected}
              onOpenMobileMenu={() => setIsMobileMenuOpen(true)}
            />
          )}

          <main
            className={
              isInPresentation
                ? 'w-full min-h-screen flex-1 space-y-6 px-5 py-5 sm:px-8 lg:px-10 lg:py-6'
                : 'mx-auto w-full max-w-[1440px] flex-1 space-y-5 px-4 py-5 sm:px-6 lg:px-7'
            }
          >
            {/* Daily Morning Briefing Banner (Tracking Tab only, dismissible per day) */}
            {!isInPresentation &&
              activeTab === 'tracking' &&
              !ordersLoading &&
              orders.length > 0 &&
              !briefingDismissed && (
                <MorningBriefingBanner
                  orders={orders}
                  onStartFollowUp={handleStartBriefingFollowUp}
                  onDismiss={handleDismissBriefing}
                />
              )}

            {/* Top Dashboard KPI Cards */}
            {!isInPresentation && activeTab !== 'directory' && activeTab !== 'monthly' && (
              <KpiStrip
                kpis={kpis}
                onQuickFilter={handleQuickFilter}
                openOnly={openOnly}
                overdueOnly={overdueOnly}
                dueSoonOnly={dueSoonOnly}
                statusFilter={statusFilter}
              />
            )}

            {/* Active View */}
            {ordersLoading ? (
              <section className="flex flex-col items-center justify-center rounded-2xl border border-slate-200/70 bg-white py-20 text-slate-500 shadow-sm">
                <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
                <p className="mt-3 text-xs font-semibold">
                  جارٍ تحميل أوامر الشراء الخاصة بحسابك...
                </p>
              </section>
          ) : activeTab === 'tracking' ? (
            <TrackingTable
              orders={filteredOrders}
              vendors={vendors}
              totalCount={orders.length}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              statusFilter={statusFilter}
              onStatusFilterChange={(val) => {
                setStatusFilter(val);
                if (val !== 'all') setOpenOnly(false);
              }}
              lineFilter={lineFilter}
              onLineFilterChange={setLineFilter}
              availableLines={availableLines}
              vendorFilter={vendorFilter}
              onClearVendorFilter={() => setVendorFilter('')}
              openOnly={openOnly}
              onOpenOnlyChange={setOpenOnly}
              overdueOnly={overdueOnly}
              onOverdueOnlyChange={(val) => {
                setOverdueOnly(val);
                if (val) {
                  setDueSoonOnly(false);
                  setOpenOnly(false);
                }
              }}
              dueSoonOnly={dueSoonOnly}
              onDueSoonOnlyChange={setDueSoonOnly}
              priceIncreaseOnly={priceIncreaseOnly}
              onPriceIncreaseOnlyChange={setPriceIncreaseOnly}
              priceVariances={priceVariances}
              prioritySortActive={prioritySort}
              onClearPrioritySort={() => setPrioritySort(false)}
              onResetFilters={handleResetFilters}
              onInlineStatusChange={handleInlineStatusChange}
              onEditOrder={(order) => {
                setEditingOrder(order);
                setIsOrderModalOpen(true);
              }}
              onDeleteOrder={(order) => setOrderToDelete(order)}
              onOpenAddModal={() => {
                setEditingOrder(null);
                setIsOrderModalOpen(true);
              }}
              onDownloadTemplate={() => {
                downloadSampleExcelTemplate();
                showToast('تم تحميل نموذج Excel التجريبي بنجاح.');
              }}
              onExportFiltered={() => {
                exportOrdersToExcel(filteredOrders);
                showToast(`تم تصدير ${filteredOrders.length} أمر شراء إلى ملف Excel.`);
              }}
              onExportPDF={handleExportPDF}
              onOpenResetDialog={() => setIsResetModalOpen(true)}
              onLoadSampleOrders={handleResetToSample}
              onLogFollowUp={handleLogFollowUp}
              onOpenFollowUpModal={(order, mode, contact) =>
                setFollowUpModal({ order, mode, contact })
              }
            />
          ) : activeTab === 'vendors' ? (
            <VendorKPIsView
              vendorKPIs={vendorKPIs}
              orders={orders}
              directory={vendors}
              onInspectVendorOrders={handleInspectVendorOrders}
              onExportPDF={handleExportPDF}
              onExportExcel={() => {
                exportVendorKPIsToExcel(vendorKPIs, vendors);
                showToast('تم تصدير تقرير تحليل أداء الموردين إلى ملف Excel.');
              }}
              isPresentationMode={isInPresentation}
              onTogglePresentationMode={() => setIsPresentationMode((prev) => !prev)}
            />
          ) : activeTab === 'monthly' ? (
            <MonthlyReportView
              selectedMonth={selectedMonth}
              onMonthChange={(ym) => {
                setSelectedMonth(ym);
                setMonthlyVendorFilter('all');
                setMonthlyPlantFilter('all');
              }}
              vendorFilter={monthlyVendorFilter}
              onVendorFilterChange={setMonthlyVendorFilter}
              plantFilter={monthlyPlantFilter}
              onPlantFilterChange={setMonthlyPlantFilter}
              viewMode={monthlyViewMode}
              onViewModeChange={setMonthlyViewMode}
              monthOrdersAll={monthOrdersAll}
              filteredOrders={monthlyFilteredOrders}
              kpis={monthlyKPIs}
              vendorSummaries={monthlyVendorSummaries}
              availableMonths={availableMonths}
              monthlyTrends={monthlyTrends}
              onExportExcel={() => {
                exportMonthlyReportToExcel(
                  selectedMonth,
                  formatMonthLabelArabic(selectedMonth),
                  monthlyFilteredOrders,
                  monthlyKPIs,
                  monthlyVendorSummaries,
                  monthlyFilterLabel
                );
                showToast(
                  `تم تصدير تقرير شهر ${formatMonthLabelArabic(selectedMonth)} إلى ملف Excel.`
                );
              }}
              onExportPDF={handleExportPDF}
            />
          ) : (
            <VendorDirectoryView
              vendors={vendors}
              orders={orders}
              onSaveVendor={handleSaveVendor}
              onDeleteVendor={handleDeleteVendor}
              onImportVendorsFile={handleImportVendorsFile}
              onDownloadVendorTemplate={() => {
                downloadVendorTemplateExcel();
                showToast('تم تحميل نموذج دليل الموردين بنجاح.');
              }}
            />
          )}

            {/* Quiet minimal footer */}
            {!isInPresentation && (
              <footer className="border-t border-slate-200/70 pt-4 pb-2 text-center text-xs text-slate-400">
                متابع التوريدات المحلية · تُحفظ بياناتك بشكل خاص ومزامنة سحابياً لحسابك فقط
              </footer>
            )}
          </main>
        </div>

        {/* Modals */}
      <OrderFormModal
        isOpen={isOrderModalOpen}
        editingOrder={
          editingOrder
            ? orders.find((o) => o.id === editingOrder.id) ?? editingOrder
            : null
        }
        onClose={() => {
          setIsOrderModalOpen(false);
          setEditingOrder(null);
        }}
        onSave={handleSaveOrder}
        resolvedContact={
          editingOrder
            ? resolveOrderContact(
                orders.find((o) => o.id === editingOrder.id) ?? editingOrder,
                vendors
              )
            : undefined
        }
        onAddActivityLog={handleAddActivityLog}
        onLogFollowUp={handleLogFollowUp}
        onOpenFollowUpModal={(order, mode, contact) =>
          setFollowUpModal({ order, mode, contact })
        }
        onCopySuccess={(msg) => showToast(msg, 'success')}
      />

      <FollowUpModal
        order={followUpModal?.order ?? null}
        mode={followUpModal?.mode ?? 'whatsapp'}
        phone={followUpModal?.contact.phone ?? ''}
        email={followUpModal?.contact.email ?? ''}
        contactPerson={followUpModal?.contact.contactPerson}
        onClose={() => setFollowUpModal(null)}
        onCopied={(msg) => showToast(msg, 'success')}
        onSentLog={handleLogFollowUp}
      />

      <ImportPreviewModal
        parsedResult={parsedImport}
        onCancel={() => setParsedImport(null)}
        onConfirm={handleConfirmImport}
      />

      <ImportSummaryModal
        summary={importSummary}
        onClose={() => setImportSummary(null)}
      />

      <ResetDataModal
        isOpen={isResetModalOpen}
        onClose={() => setIsResetModalOpen(false)}
        onResetToSample={handleResetToSample}
        onClearAll={handleClearAll}
      />

      <ClearOrdersModal
        isOpen={isClearOrdersModalOpen}
        orders={orders}
        onClose={() => setIsClearOrdersModalOpen(false)}
        onConfirmClear={handleClearAllOrdersWithNotice}
      />

      <BackupRestoreModal
        isOpen={isBackupModalOpen}
        orders={orders}
        vendors={vendors}
        userEmail={user.email ?? ''}
        onClose={() => setIsBackupModalOpen(false)}
        onRestoreBackup={handleRestoreBackup}
        onDownloadSuccess={(msg) => showToast(msg, 'success')}
      />

      {/* Delete Confirmation Modal */}
      {orderToDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          onClick={() => setOrderToDelete(null)}
        >
          <div
            className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2.5 text-rose-700">
              <Trash2 className="h-5 w-5 shrink-0" />
              <h3 className="text-base font-bold text-slate-900">تأكيد حذف الأمر</h3>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              هل أنت متأكد من حذف أمر الشراء رقم{' '}
              <span className="font-bold text-slate-900 tabular-nums">
                {orderToDelete.poNumber}
              </span>{' '}
              الخاص بالمورد «{orderToDelete.vendorName}»؟ لا يمكن التراجع عن هذا الإجراء.
            </p>
            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setOrderToDelete(null)}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
              >
                تأكيد الحذف
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 right-5 z-50 flex max-w-md items-center gap-2.5 rounded-lg border px-4 py-3 text-xs font-semibold shadow-lg transition-all ${
            toast.tone === 'error'
              ? 'border-rose-200 bg-rose-50 text-rose-900'
              : 'border-slate-800 bg-slate-900 text-white'
          }`}
        >
          {toast.tone === 'error' ? (
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          )}
          <span>{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="إغلاق الإشعار"
            className="mr-1 rounded p-0.5 opacity-70 hover:opacity-100"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
      </div>

      {/* Floating AI Local Procurement Assistant (hidden on print & presentation mode) */}
      {!isInPresentation && (
        <ProcurementChatWidget
          orders={orders}
          vendors={vendors}
          kpis={kpis}
          vendorKPIs={vendorKPIs}
          userKey={uid ?? ''}
        />
      )}

      {/* Dedicated A4 Landscape Print-to-PDF View */}
      {activeTab === 'monthly' ? (
        <MonthlyPrintReport
          selectedMonth={selectedMonth}
          orders={monthlyFilteredOrders}
          vendorSummaries={monthlyVendorSummaries}
          kpis={monthlyKPIs}
          viewMode={monthlyViewMode}
          filterLabel={monthlyFilterLabel}
          userEmail={user.email ?? ''}
          reportDate={todayFormatted}
        />
      ) : activeTab === 'vendors' ? (
        <VendorKPIsPrintReport
          vendorKPIs={vendorKPIs}
          directory={vendors}
          userEmail={user.email ?? ''}
          reportDate={todayFormatted}
        />
      ) : (
        <PrintReport
          orders={filteredOrders}
          kpis={kpis}
          vendors={vendors}
          userEmail={user.email ?? ''}
          filterSummary={filterSummary}
          reportDate={todayFormatted}
        />
      )}
    </>
  );
}
