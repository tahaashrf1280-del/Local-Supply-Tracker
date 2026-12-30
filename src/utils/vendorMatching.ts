import { PurchaseOrder, VendorContact } from '../types/supply';

function normalizeVendorText(raw: string): string {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, '') // Strip Arabic diacritics
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[\s_\-\/\.\(\)]+/g, ' ')
    .trim();
}

/**
 * Separates a leading SAP supplier code (4+ digits or 1-4 letters + digits like BP1000)
 * from the supplier's Arabic/Latin display name.
 */
export function parseSapVendor(raw: string): { code: string; name: string } {
  const str = String(raw || '').trim();
  const match = str.match(/^(?:([A-Z]{1,4}\d+|\d{4,})\s*[-–:]?\s*)?(.*)$/i);
  const code = (match?.[1] || '').trim();
  const name = (match?.[2] || '').trim() || str;
  return { code, name };
}

function extractSupplierCodes(raw: string): string[] {
  const matches = String(raw || '').match(/\d{6,}|[A-Z]{1,4}\d+/gi);
  return matches
    ? matches.map((m) => m.toUpperCase().replace(/^0+/, '') || m.toUpperCase())
    : [];
}

/**
 * Flexibly matches a PO's vendorName against the user's saved VendorContact directory.
 * Priority:
 * 1. Exact normalized match on vendorName or vendorKey
 * 2. Matching SAP supplier code prefix/token (e.g. "2000299683")
 * 3. Partial substring containment (minimum 4 chars to avoid accidental collisions)
 */
export function findMatchingVendor(
  poVendorName: string,
  directory: VendorContact[]
): VendorContact | null {
  if (!poVendorName || directory.length === 0) return null;

  const targetNorm = normalizeVendorText(poVendorName);
  const targetCodes = extractSupplierCodes(poVendorName);

  // 1. Exact match
  for (const entry of directory) {
    const entryNameNorm = normalizeVendorText(entry.vendorName);
    const entryKeyNorm = normalizeVendorText(entry.vendorKey.replace(/_/g, ' '));
    if (
      (entryNameNorm && entryNameNorm === targetNorm) ||
      (entryKeyNorm && entryKeyNorm === targetNorm)
    ) {
      return entry;
    }
  }

  // 2. SAP supplier code match (e.g. 2000299683)
  if (targetCodes.length > 0) {
    for (const entry of directory) {
      const entryCodes = extractSupplierCodes(`${entry.vendorName} ${entry.vendorKey}`);
      if (entryCodes.some((code) => targetCodes.includes(code))) {
        return entry;
      }
    }
  }

  // 3. Partial substring match (either side contains the other, length >= 4)
  for (const entry of directory) {
    const entryNameNorm = normalizeVendorText(entry.vendorName);
    if (entryNameNorm.length >= 4 && targetNorm.length >= 4) {
      if (targetNorm.includes(entryNameNorm) || entryNameNorm.includes(targetNorm)) {
        return entry;
      }
    }
  }

  return null;
}

export interface ResolvedOrderContact {
  phone: string;
  email: string;
  contactPerson: string;
  matchedVendor: VendorContact | null;
}

export function resolveOrderContact(
  order: PurchaseOrder,
  directory: VendorContact[]
): ResolvedOrderContact {
  const matched =
    findMatchingVendor(order.vendorName, directory) ||
    (order.vendorCode ? findMatchingVendor(order.vendorCode, directory) : null);
  return {
    phone: (order.vendorPhone || '').trim() || matched?.whatsappPhone?.trim() || '',
    email: (order.vendorEmail || '').trim() || matched?.email?.trim() || '',
    contactPerson: matched?.contactPerson?.trim() || '',
    matchedVendor: matched,
  };
}
