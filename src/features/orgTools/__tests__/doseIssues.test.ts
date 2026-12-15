import { blankDoseRule, type DoseProfile, type DoseRule } from '@/features/doseCalculator/dose';

import { doseRuleProblem, missingDoseFields } from '../doseIssues';

const profile: DoseProfile = {
  itemType: 'VET_DRUG',
  activeIngredient: 'Oxytetracycline',
  concentration: '200',
  concUnit: 'mg/ml',
};
const complete = (over: Partial<DoseRule> = {}): DoseRule => ({
  ...blankDoseRule(),
  species: 'SHEEP',
  route: 'IM',
  indication: 'Pneumonia',
  dose: '10',
  unit: 'mg/kg',
  basis: 'PER_DOSE',
  source: 'Leaflet',
  reviewed: true,
  ...over,
});

describe('why a regimen is not in the calculator (validation unchanged)', () => {
  it('a complete, reviewed regimen has no problem', () => {
    expect(doseRuleProblem(complete(), profile)).toBeNull();
  });
  it('names the missing fields — the scientific source above all', () => {
    expect(missingDoseFields(complete({ source: '', indication: ' ' }))).toEqual([
      'indication',
      'source',
    ]);
    expect(doseRuleProblem(complete({ source: '' }), profile)).toBe(
      'نظام غير مكتمل — ينقص: المصدر العلمي.',
    );
  });
  it('a complete regimen without the review tick says to tick it', () => {
    expect(doseRuleProblem(complete({ reviewed: false }), profile)).toMatch(/راجعت هذا النظام/);
  });
  it('keeps the shared validator reasons (e.g. concentration required)', () => {
    expect(doseRuleProblem(complete(), { ...profile, concentration: null })).toBe(
      'هذه الوحدة تحتاج تركيز المادة بوحدة مطابقة.',
    );
  });
});
