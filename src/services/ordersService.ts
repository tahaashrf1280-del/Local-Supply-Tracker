import {
  collection,
  deleteDoc,
  doc,
  getDocFromServer,
  limit,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { auth, db } from '../firebase';
import {
  ACTIVITY_LOG_TYPES,
  ActivityLogEntry,
  ActivityLogType,
  POStatus,
  PurchaseOrder,
} from '../types/supply';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function getArabicFirestoreErrorMessage(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);
  const lower = raw.toLowerCase();

  if (lower.includes('permission') || lower.includes('insufficient')) {
    return 'لا توجد صلاحية للوصول إلى قاعدة البيانات. تأكد من نشر قواعد الأمان (Firestore Rules) في وحدة تحكم Firebase.';
  }
  if (lower.includes('quota exceeded')) {
    return 'تم تجاوز حصة الاستخدام اليومية لقاعدة البيانات. سيتم إعادة تعيين الحصة غداً.';
  }
  if (lower.includes('offline') || lower.includes('network')) {
    return 'تعذر الاتصال بخادم قاعدة البيانات. تحقق من اتصال الإنترنت وحاول مرة أخرى.';
  }
  return 'حدث خطأ أثناء المزامنة مع قاعدة البيانات السحابية. يرجى المحاولة مرة أخرى.';
}

let connectionCheckStarted = false;
export async function testFirestoreConnection(): Promise<void> {
  if (connectionCheckStarted) return;
  connectionCheckStarted = true;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.toLowerCase().includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

const ORDERS_QUERY_LIMIT = 500;
const MAX_BATCH_OPS = 400;

function getOrdersCollectionPath(uid: string): string {
  return `users/${uid}/orders`;
}

const MAX_ACTIVITY_LOG_ENTRIES = 100;

function sanitizeActivityLog(raw: unknown): ActivityLogEntry[] {
  if (!Array.isArray(raw)) return [];
  const validTypes = new Set<string>(ACTIVITY_LOG_TYPES);
  const cleaned: ActivityLogEntry[] = [];

  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const text = String(obj.text ?? '').trim().slice(0, 600);
    if (!text) continue;
    const rawType = String(obj.type ?? 'ملاحظة');
    const type: ActivityLogType = validTypes.has(rawType)
      ? (rawType as ActivityLogType)
      : 'ملاحظة';
    cleaned.push({
      id: String(obj.id ?? `log_${Date.now()}_${cleaned.length}`).slice(0, 80),
      text,
      type,
      createdAt: String(obj.createdAt ?? new Date().toISOString()).slice(0, 64),
      author: String(obj.author ?? '').trim().slice(0, 160),
    });
  }

  // Keep most recent entries bounded so Firestore documents stay compact
  return cleaned
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, MAX_ACTIVITY_LOG_ENTRIES);
}

/**
 * Removes undefined optional keys and clamps numeric/string values before writing to Firestore.
 */
function sanitizeOrderPayload(order: PurchaseOrder, uid: string): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    id: order.id,
    ownerId: uid,
    poNumber: String(order.poNumber || '').trim().slice(0, 64),
    vendorName: String(order.vendorName || 'مورد غير محدد').trim().slice(0, 200),
    vendorPhone: String(order.vendorPhone || '').trim().slice(0, 40),
    materialCode: String(order.materialCode || '—').trim().slice(0, 80),
    materialDesc: String(order.materialDesc || 'صنف غير موصف').trim().slice(0, 300),
    productionLine: String(order.productionLine || 'عام').trim().slice(0, 120),
    orderedQty: Number.isFinite(order.orderedQty) ? Math.max(0, order.orderedQty) : 0,
    deliveredQty: Number.isFinite(order.deliveredQty) ? Math.max(0, order.deliveredQty) : 0,
    remainingQty:
      typeof order.remainingQty === 'number' && Number.isFinite(order.remainingQty)
        ? Math.max(0, order.remainingQty)
        : Math.max(0, (order.orderedQty || 0) - (order.deliveredQty || 0)),
    deliveryDate: String(order.deliveryDate || '').trim().slice(0, 20),
    status: order.status,
    notes: String(order.notes || '').trim().slice(0, 1000),
    updatedAt: order.updatedAt || new Date().toISOString(),
  };

  if (order.vendorCode && order.vendorCode.trim() !== '') {
    payload.vendorCode = order.vendorCode.trim().slice(0, 40);
  }
  if (order.vendorEmail && order.vendorEmail.trim() !== '') {
    payload.vendorEmail = order.vendorEmail.trim().slice(0, 160);
  }
  if (order.itemNumber && order.itemNumber.trim() !== '') {
    payload.itemNumber = order.itemNumber.trim().slice(0, 32);
  }
  if (order.storageLocation && order.storageLocation.trim() !== '') {
    payload.storageLocation = order.storageLocation.trim().slice(0, 64);
  }
  if (order.materialGroup && order.materialGroup.trim() !== '') {
    payload.materialGroup = order.materialGroup.trim().slice(0, 64);
  }
  if (order.documentDate && order.documentDate.trim() !== '') {
    payload.documentDate = order.documentDate.trim().slice(0, 20);
  }
  if (typeof order.netValue === 'number' && Number.isFinite(order.netValue)) {
    payload.netValue = Math.max(0, order.netValue);
  }
  if (order.currency && order.currency.trim() !== '') {
    payload.currency = order.currency.trim().toUpperCase().slice(0, 10);
  }
  if (Array.isArray(order.activityLog) && order.activityLog.length > 0) {
    payload.activityLog = sanitizeActivityLog(order.activityLog);
  }

  return payload;
}

/**
 * Generates a deterministic Firestore document ID for a PO line so multi-line
 * imports/merges stay idempotent and safe (no slashes or special chars).
 */
export function buildOrderDocId(poNumber: string, itemNumber?: string): string {
  const safePo = String(poNumber || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_');
  const safeItem = String(itemNumber || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_');
  if (safePo && safeItem) {
    return `po_${safePo}_item_${safeItem}`;
  }
  if (safePo) {
    return `po_${safePo}`;
  }
  return `po_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function subscribeToUserOrders(
  uid: string,
  onOrders: (orders: PurchaseOrder[]) => void,
  onError: (error: unknown) => void
): () => void {
  const colPath = getOrdersCollectionPath(uid);
  const liveQuery = query(collection(db, colPath), limit(ORDERS_QUERY_LIMIT));

  return onSnapshot(
    liveQuery,
    (snapshot) => {
      const items: PurchaseOrder[] = snapshot.docs.map((docSnap) => {
        const data = docSnap.data();
        return {
          id: docSnap.id,
          poNumber: String(data.poNumber ?? ''),
          itemNumber: data.itemNumber ? String(data.itemNumber) : undefined,
          vendorName: String(data.vendorName ?? ''),
          vendorCode: data.vendorCode ? String(data.vendorCode) : undefined,
          vendorPhone: String(data.vendorPhone ?? ''),
          vendorEmail: data.vendorEmail ? String(data.vendorEmail) : undefined,
          materialCode: String(data.materialCode ?? '—'),
          materialDesc: String(data.materialDesc ?? ''),
          productionLine: String(data.productionLine ?? 'عام'),
          storageLocation: data.storageLocation ? String(data.storageLocation) : undefined,
          materialGroup: data.materialGroup ? String(data.materialGroup) : undefined,
          orderedQty: Number(data.orderedQty ?? 0),
          deliveredQty: Number(data.deliveredQty ?? 0),
          remainingQty:
            typeof data.remainingQty === 'number'
              ? data.remainingQty
              : Math.max(0, Number(data.orderedQty ?? 0) - Number(data.deliveredQty ?? 0)),
          deliveryDate: String(data.deliveryDate ?? ''),
          documentDate: data.documentDate ? String(data.documentDate) : undefined,
          netValue:
            typeof data.netValue === 'number' && Number.isFinite(data.netValue)
              ? data.netValue
              : undefined,
          currency: data.currency ? String(data.currency).toUpperCase() : undefined,
          status: (data.status as POStatus) || 'تم إصدار PO',
          notes: String(data.notes ?? ''),
          activityLog: sanitizeActivityLog(data.activityLog),
          updatedAt: String(data.updatedAt ?? new Date().toISOString()),
        };
      });

      // Keep most recently updated orders on top
      items.sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
      onOrders(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, colPath);
      } catch (wrapped) {
        onError(wrapped);
      }
    }
  );
}

export async function saveUserOrder(uid: string, order: PurchaseOrder): Promise<void> {
  const colPath = getOrdersCollectionPath(uid);
  const docPath = `${colPath}/${order.id}`;
  try {
    await setDoc(doc(db, colPath, order.id), sanitizeOrderPayload(order, uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, docPath);
  }
}

export async function updateUserOrderStatus(
  uid: string,
  orderId: string,
  status: POStatus,
  deliveredQty: number,
  remainingQty: number
): Promise<void> {
  const colPath = getOrdersCollectionPath(uid);
  const docPath = `${colPath}/${orderId}`;
  try {
    await updateDoc(doc(db, colPath, orderId), {
      status,
      deliveredQty,
      remainingQty,
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function appendOrderActivityLog(
  uid: string,
  orderId: string,
  existingLog: ActivityLogEntry[] | undefined,
  entry: ActivityLogEntry
): Promise<ActivityLogEntry[]> {
  const colPath = getOrdersCollectionPath(uid);
  const docPath = `${colPath}/${orderId}`;
  const nextLog = sanitizeActivityLog([entry, ...(existingLog ?? [])]);
  try {
    await updateDoc(doc(db, colPath, orderId), {
      activityLog: nextLog,
      updatedAt: new Date().toISOString(),
    });
    return nextLog;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function deleteUserOrder(uid: string, orderId: string): Promise<void> {
  const colPath = getOrdersCollectionPath(uid);
  const docPath = `${colPath}/${orderId}`;
  try {
    await deleteDoc(doc(db, colPath, orderId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}

async function commitBatchedOps(
  ops: Array<(batch: ReturnType<typeof writeBatch>) => void>,
  operationType: OperationType,
  path: string
): Promise<void> {
  try {
    for (let i = 0; i < ops.length; i += MAX_BATCH_OPS) {
      const chunk = ops.slice(i, i + MAX_BATCH_OPS);
      const batch = writeBatch(db);
      chunk.forEach((fn) => fn(batch));
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, operationType, path);
  }
}

export async function batchUpsertUserOrders(
  uid: string,
  incomingOrders: PurchaseOrder[]
): Promise<void> {
  const colPath = getOrdersCollectionPath(uid);
  const ops = incomingOrders.map((order) => (batch: ReturnType<typeof writeBatch>) => {
    const ref = doc(db, colPath, order.id);
    batch.set(ref, sanitizeOrderPayload(order, uid));
  });
  await commitBatchedOps(ops, OperationType.WRITE, colPath);
}

export async function batchDeleteUserOrders(
  uid: string,
  orderIds: string[]
): Promise<void> {
  const colPath = getOrdersCollectionPath(uid);
  const ops = orderIds.map((id) => (batch: ReturnType<typeof writeBatch>) => {
    const ref = doc(db, colPath, id);
    batch.delete(ref);
  });
  await commitBatchedOps(ops, OperationType.DELETE, colPath);
}

export async function batchReplaceUserOrders(
  uid: string,
  existingIds: string[],
  newOrders: PurchaseOrder[]
): Promise<void> {
  const colPath = getOrdersCollectionPath(uid);
  const newIdSet = new Set(newOrders.map((o) => o.id));
  const deleteIds = existingIds.filter((id) => !newIdSet.has(id));

  const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [
    ...deleteIds.map((id) => (batch: ReturnType<typeof writeBatch>) => {
      batch.delete(doc(db, colPath, id));
    }),
    ...newOrders.map((order) => (batch: ReturnType<typeof writeBatch>) => {
      batch.set(doc(db, colPath, order.id), sanitizeOrderPayload(order, uid));
    }),
  ];

  await commitBatchedOps(ops, OperationType.WRITE, colPath);
}
