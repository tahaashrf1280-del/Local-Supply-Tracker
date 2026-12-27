import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../firebase';
import { VendorContact } from '../types/supply';
import { handleFirestoreError, OperationType } from './ordersService';

const VENDORS_QUERY_LIMIT = 500;
const MAX_BATCH_OPS = 400;

function getVendorsCollectionPath(uid: string): string {
  return `users/${uid}/vendors`;
}

/**
 * Produces a safe, deterministic Firestore document ID from a Vendor Name or SAP Supplier Code.
 * Avoids slashes, dots, or overly long keys while preserving uniqueness for Arabic/English names.
 */
export function buildVendorDocKey(rawKeyOrName: string): string {
  const cleaned = String(rawKeyOrName || '')
    .trim()
    .toLowerCase()
    .replace(/[\/\\#?\[\]\.\s]+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '');

  if (cleaned) {
    return cleaned.slice(0, 120);
  }
  return `vendor_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function sanitizeVendorPayload(vendor: VendorContact, uid: string): Record<string, unknown> {
  const key = buildVendorDocKey(vendor.vendorKey || vendor.vendorName);
  return {
    id: key,
    ownerId: uid,
    vendorKey: key,
    vendorName: String(vendor.vendorName || '').trim().slice(0, 200),
    whatsappPhone: String(vendor.whatsappPhone || '').trim().slice(0, 40),
    email: String(vendor.email || '').trim().slice(0, 160),
    contactPerson: String(vendor.contactPerson || '').trim().slice(0, 120),
    updatedAt: vendor.updatedAt || new Date().toISOString(),
  };
}

export function subscribeToUserVendors(
  uid: string,
  onVendors: (vendors: VendorContact[]) => void,
  onError: (error: unknown) => void
): () => void {
  const colPath = getVendorsCollectionPath(uid);
  const liveQuery = query(collection(db, colPath), limit(VENDORS_QUERY_LIMIT));

  return onSnapshot(
    liveQuery,
    (snapshot) => {
      const items: VendorContact[] = snapshot.docs.map((docSnap) => {
        const data = docSnap.data();
        return {
          id: docSnap.id,
          vendorKey: String(data.vendorKey ?? docSnap.id),
          vendorName: String(data.vendorName ?? ''),
          whatsappPhone: String(data.whatsappPhone ?? ''),
          email: String(data.email ?? ''),
          contactPerson: String(data.contactPerson ?? ''),
          updatedAt: String(data.updatedAt ?? ''),
        };
      });
      items.sort((a, b) => a.vendorName.localeCompare(b.vendorName, 'ar'));
      onVendors(items);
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

export async function saveUserVendor(uid: string, vendor: VendorContact): Promise<void> {
  const colPath = getVendorsCollectionPath(uid);
  const payload = sanitizeVendorPayload(vendor, uid);
  const docId = String(payload.id);
  const docPath = `${colPath}/${docId}`;
  try {
    await setDoc(doc(db, colPath, docId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, docPath);
  }
}

export async function deleteUserVendor(uid: string, vendorId: string): Promise<void> {
  const colPath = getVendorsCollectionPath(uid);
  const docPath = `${colPath}/${vendorId}`;
  try {
    await deleteDoc(doc(db, colPath, vendorId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}

export async function batchUpsertUserVendors(
  uid: string,
  vendors: VendorContact[]
): Promise<void> {
  const colPath = getVendorsCollectionPath(uid);
  try {
    for (let i = 0; i < vendors.length; i += MAX_BATCH_OPS) {
      const chunk = vendors.slice(i, i + MAX_BATCH_OPS);
      const batch = writeBatch(db);
      chunk.forEach((vendor) => {
        const payload = sanitizeVendorPayload(vendor, uid);
        const docId = String(payload.id);
        batch.set(doc(db, colPath, docId), payload);
      });
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, colPath);
  }
}
