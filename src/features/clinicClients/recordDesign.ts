import type { ClinicRecordSection } from './types';

/**
 * V36 `sectionDesigns` (clinic breeder / field app, "v27" section pages):
 * the exact colours, field order, required flags and choice lists of every
 * record section. Labels live in i18n under `clinicClients:records.*`.
 *
 * `col` fields map to record columns, the rest go to `data` (validated per
 * section by the server).
 */
export type FieldKind =
  'text' | 'textarea' | 'number' | 'int' | 'date' | 'time' | 'select' | 'animal' | 'file';

export type ColumnKey =
  | 'title'
  | 'details'
  | 'date'
  | 'time'
  | 'reminderDate'
  | 'status'
  | 'headCount'
  | 'animal'
  | 'file';

export interface FieldSpec {
  key: string;
  kind: FieldKind;
  /** Column (not `data`) field. */
  col?: ColumnKey;
  required?: boolean;
  options?: readonly string[];
  /** Initial value of a new record (design `default` / `today`). */
  initial?: string;
}

export interface SectionDesign {
  /** Design `--sc` / `--ss` (exact hex from V36). */
  color: string;
  soft: string;
  fields: FieldSpec[];
  /** Status vocabulary (first = default of a full entry). */
  statuses?: readonly string[];
  /** Has the design's "تم / إلغاء" buttons. */
  statusActions?: boolean;
  /** Sorted by date + time with a day badge ("v27-schedule"). */
  schedule?: boolean;
}

const f = (key: string, kind: FieldKind, extra: Partial<FieldSpec> = {}): FieldSpec => ({
  key,
  kind,
  ...extra,
});
const title = (required = true) => f('title', 'text', { col: 'title', required });
const animal = () => f('animal', 'animal', { col: 'animal' });
const details = (required = false) => f('details', 'textarea', { col: 'details', required });
const date = () => f('date', 'date', { col: 'date', required: true, initial: 'today' });
const reminder = () => f('reminderDate', 'date', { col: 'reminderDate' });
const status = (options: readonly string[]) =>
  f('status', 'select', { col: 'status', options, initial: options[0] });

export const TREAT_STATUSES = ['ONGOING', 'COMPLETED', 'STOPPED'] as const;
export const LAB_STATUSES = ['PENDING', 'NORMAL', 'ABNORMAL', 'NEEDS_REVIEW'] as const;
export const APPOINT_STATUSES = ['SCHEDULED', 'COMPLETED', 'CANCELLED'] as const;
export const REMIND_STATUSES = ['PENDING', 'DONE', 'CANCELLED'] as const;
export const FINISHED_STATUSES: ReadonlySet<string> = new Set([
  'COMPLETED',
  'CANCELLED',
  'DONE',
  'STOPPED',
]);

export const SECTION_DESIGN: Record<ClinicRecordSection, SectionDesign> = {
  vacc: {
    color: '#3475ce',
    soft: '#eaf2ff',
    fields: [
      title(),
      animal(),
      f('headCount', 'int', { col: 'headCount' }),
      f('dose', 'text'),
      f('route', 'text'),
      f('batch', 'text'),
      date(),
      reminder(),
      details(),
    ],
  },
  treat: {
    color: '#8950c6',
    soft: '#f4edff',
    statuses: TREAT_STATUSES,
    fields: [
      animal(),
      f('diagnosis', 'text'),
      title(),
      f('dose', 'text'),
      f('route', 'text'),
      f('frequency', 'text'),
      f('duration', 'text'),
      date(),
      reminder(),
      status(TREAT_STATUSES),
      details(),
    ],
  },
  animals: {
    color: '#54893b',
    soft: '#eef8e6',
    fields: [
      title(),
      f('group', 'select', { options: ['INDIVIDUAL', 'HERD'], initial: 'INDIVIDUAL' }),
      f('species', 'select', {
        options: [
          'SHEEP',
          'CATTLE',
          'GOATS',
          'POULTRY',
          'BIRDS',
          'CATS',
          'DOGS',
          'HORSES',
          'FISH',
          'OTHER',
        ],
        initial: 'SHEEP',
      }),
      f('tagId', 'text'),
      f('breed', 'text'),
      f('headCount', 'int', { col: 'headCount', initial: '1' }),
      f('sex', 'select', { options: ['UNKNOWN', 'MALE', 'FEMALE', 'MIXED'], initial: 'UNKNOWN' }),
      f('age', 'text'),
      f('weight', 'number'),
      date(),
      details(),
    ],
  },
  exam: {
    color: '#c94c79',
    soft: '#ffedf4',
    fields: [
      animal(),
      title(),
      date(),
      f('temperature', 'number'),
      f('weight', 'number'),
      f('pulse', 'int'),
      f('resp', 'int'),
      f('symptoms', 'textarea'),
      f('diagnosis', 'text'),
      details(),
      reminder(),
    ],
  },
  lab: {
    color: '#4c5cc4',
    soft: '#edf0ff',
    statuses: LAB_STATUSES,
    fields: [
      animal(),
      title(),
      f('sample', 'text'),
      f('lab', 'text'),
      date(),
      status(LAB_STATUSES),
      f('result', 'text'),
      f('unit', 'text'),
      f('reference', 'text'),
      // Not in the V36 form: the prompt's required "result date" (empty = not set).
      f('resultDate', 'date'),
      details(),
      f('file', 'file', { col: 'file' }),
    ],
  },
  appoint: {
    color: '#2583a0',
    soft: '#e8f7fb',
    statuses: APPOINT_STATUSES,
    statusActions: true,
    schedule: true,
    fields: [
      title(),
      animal(),
      date(),
      f('time', 'time', { col: 'time', required: true }),
      f('doctor', 'text'),
      f('place', 'select', { options: ['CLINIC', 'FIELD_VISIT', 'OTHER'], initial: 'CLINIC' }),
      status(APPOINT_STATUSES),
      details(),
    ],
  },
  remind: {
    color: '#c08a1d',
    soft: '#fff7dd',
    statuses: REMIND_STATUSES,
    statusActions: true,
    schedule: true,
    fields: [
      title(),
      f('category', 'select', {
        options: ['VACCINE', 'TREATMENT', 'APPOINTMENT', 'DEBT', 'OTHER'],
        initial: 'VACCINE',
      }),
      date(),
      f('time', 'time', { col: 'time' }),
      status(REMIND_STATUSES),
      details(),
    ],
  },
  rx: {
    color: '#137c82',
    soft: '#e7f8f7',
    fields: [
      animal(),
      title(),
      date(),
      f('doctor', 'text'),
      f('medications', 'textarea', { required: true }),
      f('withdrawal', 'text'),
      details(),
    ],
  },
  files: {
    color: '#8073aa',
    soft: '#f2eefb',
    fields: [
      title(),
      f('category', 'select', {
        options: ['IMAGE', 'REPORT', 'PRESCRIPTION', 'DOCUMENT', 'OTHER'],
        initial: 'IMAGE',
      }),
      f('file', 'file', { col: 'file', required: true }),
      date(),
      details(),
    ],
  },
  notes: {
    color: '#8d7852',
    soft: '#f7f2e9',
    fields: [
      title(),
      f('priority', 'select', { options: ['NORMAL', 'IMPORTANT', 'URGENT'], initial: 'NORMAL' }),
      details(true),
      date(),
      reminder(),
    ],
  },
};

/** Keys rendered as the record card's detail list (design: every field but these). */
export const CARD_HIDDEN_KEYS: ReadonlySet<string> = new Set([
  'title',
  'details',
  'date',
  'file',
  'reminderDate',
  'status',
]);

/** The two summary stats per section (design `sectionSummary`). */
export function sectionStatKeys(section: ClinicRecordSection): [StatKey, StatKey] {
  switch (section) {
    case 'vacc':
      return ['total', 'upcomingDoses'];
    case 'treat':
      return ['total', 'active'];
    case 'animals':
      return ['total', 'headCount'];
    case 'lab':
      return ['total', 'pending'];
    case 'appoint':
    case 'remind':
      return ['upcoming', 'completed'];
    case 'files':
      return ['total', 'withAttachment'];
    case 'notes':
      return ['total', 'important'];
    default:
      return ['total', 'shared'];
  }
}
export type StatKey =
  | 'total'
  | 'shared'
  | 'withAttachment'
  | 'headCount'
  | 'upcomingDoses'
  | 'active'
  | 'upcoming'
  | 'completed'
  | 'pending'
  | 'important';

export const RECORD_FILE_MIME = ['image/png', 'image/jpeg', 'image/webp', 'application/pdf'];
export const RECORD_FILE_MAX_BYTES = 10 * 1024 * 1024;
