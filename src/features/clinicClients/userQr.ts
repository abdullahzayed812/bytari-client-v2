/**
 * A user's account QR: ONLY their permanent public account ID
 * (`users.public_code`) behind a fixed prefix — never an internal id, email or
 * phone. Showing it lets a clinic / office link the file to the account
 * directly (no acceptance step). The server parses the same forms
 * (`parseUserPublicCode`): the QR payload, "ID: 7KQ2M9X" or the bare code.
 */
const PREFIX = 'bytari-user:';
const CODE = /^[23456789ABCDEFGHJKMNPQRSTVWXYZ]{7}$/;

export function userQrPayload(publicCode: string): string {
  return `${PREFIX}${publicCode}`;
}

/** The code inside a scanned / typed value, or null when it is not an account ID. */
export function parseUserCode(data: string): string | null {
  let v = data.trim();
  if (v.toLowerCase().startsWith(PREFIX)) v = v.slice(PREFIX.length);
  v = v
    .replace(/^ID\s*:\s*/i, '')
    .replace(/[\s-]/g, '')
    .toUpperCase();
  return CODE.test(v) ? v : null;
}

/** Scanner parser: only the account QR (a farm / animal QR is rejected). */
export function parseUserQrPayload(data: string): string | null {
  return data.trim().toLowerCase().startsWith(PREFIX) ? parseUserCode(data) : null;
}
