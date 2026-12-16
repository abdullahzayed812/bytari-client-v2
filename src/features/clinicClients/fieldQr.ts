import { Routes } from '@/constants/routes';

/**
 * A field's clinic-link QR: ONLY its public field ID (`farm_details.public_code`)
 * behind a fixed prefix. Never the farm join code — that one grants staff
 * membership; this one only lets a clinic add the field (linked at once).
 */
const PREFIX = 'bytari-field:';

export function fieldQrPayload(publicCode: string): string {
  return `${PREFIX}${publicCode}`;
}

export function parseFieldQrPayload(data: string): string | null {
  const trimmed = data.trim();
  if (!trimmed.toLowerCase().startsWith(PREFIX)) return null;
  const code = trimmed.slice(PREFIX.length).trim().toUpperCase();
  return /^[23456789ABCDEFGHJKMNPQRSTVWXYZ]{7}$/.test(code) ? code : null;
}

/** The farm-management screen of a field, by the farm's species. */
export function farmDetailRoute(farmId: string, species: string | null | undefined) {
  if (species === 'SHEEP') return Routes.sheepFarmDetail(farmId);
  if (species === 'CATTLE') return Routes.cattleFarmDetail(farmId);
  return Routes.poultryFarmDetail(farmId);
}
