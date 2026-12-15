import i18n from 'i18next';

import {
  DOSE_BASES,
  DOSE_ROUTES,
  DOSE_SPECIES,
  DOSE_UNITS,
  dosePositive,
  validateDoseRule,
  type DoseProfile,
  type DoseRule,
} from '@/features/doseCalculator/dose';

export type DoseMissingField =
  'species' | 'route' | 'indication' | 'dose' | 'unit' | 'basis' | 'source';

/**
 * The required regimen fields still empty — the INCOMPLETE checks of the shared
 * `validateDoseRule` (same file on the server), named so the form can say what
 * is missing instead of only "incomplete".
 */
export function missingDoseFields(r: DoseRule): DoseMissingField[] {
  const out: DoseMissingField[] = [];
  if (!(DOSE_SPECIES as readonly string[]).includes(r.species)) out.push('species');
  if (!(DOSE_ROUTES as readonly string[]).includes(r.route)) out.push('route');
  if (!r.indication.trim()) out.push('indication');
  if (!dosePositive(r.dose)) out.push('dose');
  if (!(DOSE_UNITS as readonly string[]).includes(r.unit)) out.push('unit');
  if (!(DOSE_BASES as readonly string[]).includes(r.basis)) out.push('basis');
  if (!r.source.trim()) out.push('source');
  return out;
}

/**
 * Why a regimen is not offered by the calculator, in the user's language —
 * `null` when it is usable (valid AND reviewed). Never relaxes the rule.
 */
export function doseRuleProblem(r: DoseRule, profile: DoseProfile): string | null {
  const t = i18n.t as (key: string, opts?: Record<string, unknown>) => string;
  const issue = validateDoseRule(r, profile);
  if (issue === 'INCOMPLETE') {
    const fields = missingDoseFields(r);
    if (fields.length > 0) {
      return t('orgTools:issues.missing', {
        fields: fields.map((f) => t(`orgTools:missingFields.${f}`)).join('، '),
      });
    }
  }
  if (issue) return t(`orgTools:issues.${issue}`);
  if (!r.reviewed) return t('orgTools:issues.NOT_REVIEWED');
  return null;
}
