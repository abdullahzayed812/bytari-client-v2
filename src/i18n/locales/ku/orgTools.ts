import type { KuNamespace } from './types';

/** Slice C tools (Sorani). Untranslated keys fall back to Arabic. */
const orgTools: KuNamespace<'orgTools'> = {
  noAccess: 'مۆڵەتی ئەم بەشەت نییە.',
  tiles: {
    group: 'ئامرازەکان',
    doseCalculator: 'ژمێرەری دۆز',
    activity: 'تۆماری چالاکی',
    receiptSettings: 'ڕێکخستنی پسوولە',
    journal: 'تۆمارەکان',
    dates: 'ژوانەکان و بیرخستنەوەکان',
  },
  dose: { title: 'ژمێرەری دۆز' },
  activity: { title: 'تۆماری چالاکی' },
  receipt: { title: 'ڕێکخستنی پسوولە' },
  journal: { title: 'تۆمارەکان' },
  dates: { title: 'ژوانەکان و بیرخستنەوەکان' },
};

export default orgTools;
