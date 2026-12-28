/**
 * A customer's saved addresses live on their own users doc
 * (users/{uid}.savedAddresses), which the rules let only the owner and admins
 * read. Nothing here is shared with tradies: an address leaves the customer
 * only when they accept a quote (acceptQuote copies it to the job's private
 * contact doc).
 */
import { db, doc, updateDoc, serverTimestamp } from '../../../services/firebase';
import type { SavedAddress, User } from '../../../types';

/** Last 4-digit group in an address, e.g. "12 Main St, Glebe NSW 2037" → "2037". */
export function postcodeFromAddress(address: string): string | undefined {
  const all = address.match(/\b\d{4}\b/g);
  return all ? all[all.length - 1] : undefined;
}

export function newAddressId(): string {
  return `a${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

/**
 * The customer's saved addresses. Profiles from before the list existed kept
 * one `address` string; it is listed first (as "My address") until the
 * customer edits the list, which then stores it properly.
 */
export function getSavedAddresses(user: User | null | undefined): SavedAddress[] {
  if (!user) return [];
  const list: SavedAddress[] = Array.isArray((user as any).savedAddresses)
    ? ((user as any).savedAddresses as SavedAddress[]).filter((a) => a && a.address)
    : [];
  const legacy = typeof user.address === 'string' ? user.address.trim() : '';
  if (legacy && !list.some((a) => a.address.trim() === legacy)) {
    return [{ id: 'legacy', label: 'My address', address: legacy, postcode: postcodeFromAddress(legacy) }, ...list];
  }
  return list;
}

/**
 * Save the whole list (it is small) to the owner's users doc. The old single
 * `address` field is kept in step with the first entry, so older screens and
 * the legacy fallback above agree with the list.
 */
export async function saveAddresses(uid: string, list: SavedAddress[]): Promise<SavedAddress[]> {
  const clean: SavedAddress[] = list.map((a) => ({
    id: a.id === 'legacy' ? newAddressId() : a.id,
    label: a.label.trim() || 'Address',
    address: a.address.trim(),
    ...(a.postcode ? { postcode: a.postcode } : {}),
  }));
  await updateDoc(doc(db, 'users', uid), {
    savedAddresses: clean,
    address: clean[0]?.address || '',
    updatedAt: serverTimestamp(),
  });
  return clean;
}

/** Best address to suggest for a job: same postcode first, else the first one. */
export function suggestAddress(list: SavedAddress[], postcode?: string): SavedAddress | undefined {
  if (!list.length) return undefined;
  return (postcode && list.find((a) => a.postcode === postcode)) || list[0];
}
