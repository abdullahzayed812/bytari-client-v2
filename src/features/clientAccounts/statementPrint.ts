import * as Print from 'expo-print';
import { Platform } from 'react-native';

import { formatDate } from '@/utils/format';

import type { Statement, StatementRow } from './types';

/**
 * "طباعة / حفظ PDF" — the statement as a printable page in the designs'
 * layout (V36 `statement25`, V17 `statement8`): org — client heading, period,
 * opening debt, the movements table with the running debt, the closing and
 * current debt. Android / iOS open the system print sheet (which also saves a
 * PDF); web prints a hidden iframe so only the statement is printed.
 *
 * Everything interpolated is escaped — names and descriptions are user text.
 */

export interface StatementPrintLabels {
  heading: string;
  period: string;
  openingLine: string;
  columns: string[];
  closing: string;
  current: string;
  generated: string;
  rowLabel: (r: StatementRow) => string;
  money: (amount: string) => string;
  /** 'org' = 3 columns (V36), 'viewer' = 4 columns (V17 / V18: purchases / paid). */
  variant: 'org' | 'viewer';
  dir: 'rtl' | 'ltr';
}

const esc = (v: string): string =>
  v.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c,
  );

export function statementHtml(s: Statement, l: StatementPrintLabels): string {
  const cells = (r: StatementRow): string[] => {
    const first = `${esc(formatDate(r.entryDate))}<br><b>${esc(l.rowLabel(r))}</b>`;
    if (l.variant === 'viewer') {
      return [first, esc(l.money(r.debit)), esc(l.money(r.credit)), esc(l.money(r.balance))];
    }
    const move = r.debit !== '0' ? l.money(r.debit) : `-${l.money(r.credit)}`;
    return [first, esc(move), esc(l.money(r.balance))];
  };
  const head = l.columns.map((c) => `<th>${esc(c)}</th>`).join('');
  const body = s.rows
    .map(
      (r) =>
        `<tr>${cells(r)
          .map((c) => `<td>${c}</td>`)
          .join('')}</tr>`,
    )
    .join('');
  const align = l.dir === 'rtl' ? 'right' : 'left';
  return `<!DOCTYPE html><html lang="${l.dir === 'rtl' ? 'ar' : 'en'}" dir="${l.dir}"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>
  @page { margin: 14mm; }
  body { font-family: 'Noto Sans Arabic','Segoe UI',Tahoma,Arial,sans-serif; color: #18342b; margin: 0; font-size: 12px; }
  .wrap { border: 1px solid #dbe5e6; border-radius: 15px; padding: 14px; }
  h2 { color: #176c76; font-size: 17px; margin: 0 0 6px; }
  .muted { color: #788982; font-size: 11px; margin: 0 0 10px; }
  table { width: 100%; border-collapse: collapse; font-size: 11px; table-layout: fixed; margin: 10px 0; }
  th, td { border-bottom: 1px solid #dbe5e6; padding: 8px 4px; text-align: ${align}; vertical-align: top; overflow-wrap: anywhere; }
  th { background: #e1f6f7; color: #176c76; }
  td b { color: #176c76; font-weight: 700; }
  .closing { background: #e1f6f7; border-radius: 12px; padding: 12px; margin: 10px 0; }
  .closing b { display: block; font-size: 15px; margin-top: 4px; }
  .foot { color: #788982; font-size: 10px; margin-top: 12px; }
</style></head><body><div class="wrap">
<h2>${esc(l.heading)}</h2>
<p class="muted">${esc(l.period)}</p>
<p>${esc(l.openingLine)}</p>
<table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>
<div class="closing">${esc(l.closing)}<b>${esc(l.money(s.closingBalance))}</b></div>
<p>${esc(l.current)}: <b>${esc(l.money(s.currentBalance))}</b></p>
<p class="foot">${esc(l.generated)}</p>
</div></body></html>`;
}

/** Print (and, through the system sheet, save as PDF). Resolves `false` on failure. */
export async function printStatementHtml(html: string): Promise<boolean> {
  try {
    if (Platform.OS === 'web') {
      // expo-print's web build ignores `html` (window.print of the whole app),
      // so print a throw-away iframe holding only the statement.
      const doc = (globalThis as { document?: Document }).document;
      if (!doc) return false;
      const frame = doc.createElement('iframe');
      frame.setAttribute('aria-hidden', 'true');
      Object.assign(frame.style, { position: 'fixed', width: '0', height: '0', border: '0' });
      doc.body.appendChild(frame);
      const w = frame.contentWindow;
      if (!w) {
        frame.remove();
        return false;
      }
      w.document.open();
      w.document.write(html);
      w.document.close();
      await new Promise((r) => setTimeout(r, 50));
      w.focus();
      w.print();
      setTimeout(() => frame.remove(), 1000);
      return true;
    }
    await Print.printAsync({ html });
    return true;
  } catch {
    return false;
  }
}
