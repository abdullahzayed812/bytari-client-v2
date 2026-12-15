import { parseFieldQrPayload } from '@/features/clinicClients/fieldQr';
import { parseUserCode, parseUserQrPayload } from '@/features/clinicClients/userQr';
import { normalizePetCode, petCodeFromInput } from '@/features/pets/petCode';

/**
 * What a typed or scanned value on the Clinic Dashboard search identifies. One
 * classifier for BOTH the search box and the camera, so a code is read the
 * same way however it arrives:
 *
 *  - `bytari-user:<ID>`  → an app account / breeder (the profile QR).
 *  - `bytari-field:<ID>` → a field (the "عيادات الحقل" QR).
 *  - a UUID (old pet QR, possibly inside a link) → a pet.
 *  - a bare 7-symbol ID (`K7M-4QXR`, "ID: …", a pet QR) → `any`: pet, account
 *    and field IDs share one alphabet and length, so it is resolved against
 *    all three and every hit is shown with its type — never guessed.
 *  - `bytari-farm:<join>` → `farmJoin`: the farm STAFF join code. It grants
 *    membership, so it is never treated as a field ID here.
 *  - anything else typed → free text (names / phones); anything else scanned
 *    → `unknown`.
 */
export type ClinicCode =
  | { type: 'user'; code: string }
  | { type: 'field'; code: string }
  | { type: 'pet'; code: string }
  | { type: 'any'; code: string }
  | { type: 'farmJoin' }
  | { type: 'text'; text: string }
  | { type: 'unknown' };

const UUID_RE = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

export function classifyClinicCode(input: string, source: 'typed' | 'scanned'): ClinicCode {
  const v = input.trim();
  if (!v) return source === 'typed' ? { type: 'text', text: '' } : { type: 'unknown' };
  const lower = v.toLowerCase();
  if (lower.startsWith('bytari-user:')) {
    const code = parseUserQrPayload(v);
    return code ? { type: 'user', code } : { type: 'unknown' };
  }
  if (lower.startsWith('bytari-field:')) {
    const code = parseFieldQrPayload(v);
    return code ? { type: 'field', code } : { type: 'unknown' };
  }
  if (lower.startsWith('bytari-farm:')) return { type: 'farmJoin' };
  // A typed / pasted staff join code ("FARM-9TL575") is not a field ID either.
  if (/^farm-?[a-z0-9]{4,12}$/i.test(v)) return { type: 'farmJoin' };
  if (UUID_RE.test(v)) {
    const code = petCodeFromInput(v);
    if (code) return { type: 'pet', code };
  }
  // "ID: G77-WW8T" (as shown on profiles) or a bare / dashed code.
  const bare = parseUserCode(v) ?? normalizePetCode(v);
  if (bare) return { type: 'any', code: bare };
  // A pet link (`…/pets/K7M4QXR`) — the pet QR / share link carries only a pet.
  const fromLink = /[/?=#]/.test(v) ? petCodeFromInput(v) : null;
  if (fromLink) return { type: 'pet', code: fromLink };
  return source === 'typed' ? { type: 'text', text: v } : { type: 'unknown' };
}
