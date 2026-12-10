import { StyleSheet } from 'react-native';

import { renderWithProviders, screen } from '@/test-utils/render';

import { AnimalCard } from '../components';
import type { PublicationKind, PublicPublication } from '../types';

/**
 * The location used to share ONE non-shrinking row with age and sex and was
 * pushed out of the card. It now has its own line on every kind.
 */
const base: PublicPublication = {
  id: 'p1',
  kind: 'ADOPTION',
  note: null,
  extraNotes: null,
  publishedAt: '2026-02-01T10:00:00.000Z',
  contactName: 'x',
  contactPhone: '07701234567',
  city: 'بغداد - الكرادة الشرقية',
  healthStatus: 'GOOD',
  vaccinationStatus: 'COMPLETE',
  isSterilized: false,
  lostDate: null,
  lostTime: null,
  lostGovernorate: null,
  lostDistrict: null,
  lostLocationDetail: null,
  healthNotes: null,
  animal: {
    id: 'a1',
    name: 'كوتب',
    species: 'CAT',
    breed: 'شيرازي',
    sex: 'MALE',
    dateOfBirth: null,
    color: null,
    distinguishingFeatures: null,
    ageEstimate: 'UNDER_1_YEAR',
    galleryUrls: [],
  },
};

const cases: [PublicationKind, Partial<PublicPublication>, string][] = [
  ['ADOPTION', { city: 'بغداد - الكرادة الشرقية' }, 'بغداد - الكرادة الشرقية'],
  ['MATING', { city: 'Erbil' }, 'Erbil'],
  ['LOST', { city: null, lostDistrict: 'الموصل', lostGovernorate: 'نينوى' }, 'الموصل'],
  ['LOST', { city: null, lostDistrict: '  ', lostGovernorate: 'نينوى' }, 'نينوى'],
];

describe('AnimalCard — location line', () => {
  it.each(cases)(
    '%s shows its location on its own shrinkable single line',
    (kind, over, expected) => {
      renderWithProviders(
        <AnimalCard
          publication={{ ...base, ...over, kind }}
          kind={kind}
          width={154}
          onPress={jest.fn()}
        />,
      );
      const text = screen.getByText(expected);
      expect(text.props.numberOfLines).toBe(1);
      const style = StyleSheet.flatten(text.props.style);
      expect(style.flexShrink).toBe(1);
      expect(style.maxWidth).toBeUndefined(); // the old 56dp cap is gone
      // Its own line — not a sibling of the age / sex items.
      const ageLine = screen.getByText('ذكر').parent?.parent?.parent;
      expect(ageLine).toBeTruthy();
      expect(screen.getByText(expected).parent?.parent).not.toBe(ageLine);
    },
  );

  it('falls back to a dash with no location', () => {
    renderWithProviders(
      <AnimalCard
        publication={{ ...base, city: null }}
        kind="MATING"
        width={154}
        onPress={jest.fn()}
      />,
    );
    expect(screen.getByText('—')).toBeTruthy();
  });
});
