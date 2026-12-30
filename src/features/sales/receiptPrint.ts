import { printStatementHtml } from '@/features/clientAccounts/statementPrint';
import { formatDate } from '@/utils/format';

import { paperColors, type PaperOrg } from './components/Paper';
import { groupDigits } from './money';
import type { ReceiptCurrency, ReceiptTheme } from './types';

/**
 * "طباعة / حفظ PDF" for one receipt — the design's A5 paper receipt
 * (`receipt` + `paperTable`): the org header, receipt no. / date / customer,
 * the 4-column table padded to 7 rows, the total band, the balances at sale,
 * the due date and note, and the signature line. Never a cost price.
 *
 * Everything interpolated is escaped — names and notes are user text.
 */

export interface ReceiptPrintData {
  org: PaperOrg;
  receiptNo: number;
  saleDate: string;
  customer: string;
  lines: { name: string; quantity: number; unitPrice: string; lineTotal: string }[];
  total: string;
  paidAmount: string;
  debtAmount: string;
  dueDate: string | null;
  note: string | null;
  /** The org's "إعدادات الوصل" — colours + optional receipt logo. */
  theme?: ReceiptTheme | null;
  /** The receipt's own currency (snapshotted when issued); IQD when absent. */
  currency?: ReceiptCurrency;
  /** A voided receipt prints with a "ملغى" stamp line. */
  voidedLabel?: string | null;
}

export interface ReceiptPrintLabels {
  services: string;
  receiptNo: string;
  date: string;
  customer: string;
  columns: [string, string, string, string];
  total: string;
  paid: string;
  remaining: string;
  dueDate: string;
  note: string;
  sign: string;
  signature: string;
  money: (amount: string) => string;
  dir: 'rtl' | 'ltr';
}

const esc = (v: string): string =>
  v.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c,
  );

/** Only `http(s)` logos are embedded (a signed R2 URL); anything else falls back to the initial. */
const safeUrl = (u: string | null | undefined): string | null =>
  u && /^https?:\/\//i.test(u) ? u : null;

export function receiptHtml(r: ReceiptPrintData, l: ReceiptPrintLabels): string {
  const rows = r.lines
    .map(
      (x) =>
        `<tr><td>${esc(groupDigits(x.lineTotal))}</td><td class="d">${esc(x.name)}</td><td>${x.quantity}</td><td>${esc(groupDigits(x.unitPrice))}</td></tr>`,
    )
    .join('');
  const blanks = Array.from(
    { length: Math.max(0, 7 - r.lines.length) },
    () => '<tr class="b"><td>&nbsp;</td><td></td><td></td><td></td></tr>',
  ).join('');
  const logo = safeUrl(r.theme?.logoUrl ?? r.org.logoUrl);
  // Only #rrggbb colours reach the CSS (the server validates them too).
  const c = Object.fromEntries(
    Object.entries(paperColors(r.theme)).map(([k, v]) => [
      k,
      /^#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/.test(v) ? v : '#203a33',
    ]),
  ) as ReturnType<typeof paperColors>;
  const sub = [r.org.address, r.org.phone].filter(Boolean).map((x) => esc(String(x)));
  const align = l.dir === 'rtl' ? 'right' : 'left';
  return `<!DOCTYPE html><html lang="${l.dir === 'rtl' ? 'ar' : 'en'}" dir="${l.dir}"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>
  @page { size: A5; margin: 8mm; }
  body { font-family: 'Noto Sans Arabic','Segoe UI',Tahoma,Arial,sans-serif; color: ${c.ink}; margin: 0; font-size: 12px; }
  .paper { border: 1px solid ${c.border}; border-radius: 12px; padding: 12px; background: ${c.bg}; }
  .head { display: flex; gap: 10px; align-items: center; border: 1px solid ${c.accent}; border-bottom-width: 2px; background: ${c.soft}; border-radius: 10px; padding: 8px 6px; }
  .logo { width: 52px; height: 52px; border: 1px solid ${c.rule}; border-radius: 12px; display: flex; align-items: center; justify-content: center; overflow: hidden; color: ${c.accent}; font-size: 22px; font-weight: 700; background: #fff; }
  .logo img { width: 100%; height: 100%; object-fit: cover; }
  h2 { color: ${c.accent}; font-size: 16px; margin: 0; }
  .sub { color: ${c.muted}; font-size: 10px; margin: 2px 0 0; }
  .meta { display: flex; flex-wrap: wrap; gap: 8px; margin: 10px 0; }
  .meta div { flex: 1; min-width: 30%; border-bottom: 1px solid ${c.rule}; padding-bottom: 4px; }
  .meta .wide { flex-basis: 100%; }
  label { display: block; color: ${c.muted}; font-size: 10px; }
  table { width: 100%; border-collapse: collapse; table-layout: fixed; font-size: 11px; }
  th, td { border: 1px solid ${c.rule}; padding: 6px 4px; text-align: ${align}; overflow-wrap: anywhere; }
  th { background: ${c.soft}; color: ${c.accent}; border-color: ${c.border}; }
  tr.b td { height: 18px; }
  .total { display: grid; grid-template-columns: 1fr 35%; border: 1px solid ${c.accent}; border-radius: 4px; overflow: hidden; margin: 10px 0; }
  .total span { background: ${c.soft}; color: ${c.accent}; font-weight: 700; padding: 8px 10px; border-inline-end: 1px solid ${c.accent}; }
  .total b { background: #fff; text-align: center; padding: 8px 4px; font-size: 14px; font-weight: 900; }
  .bal { display: flex; flex-wrap: wrap; gap: 8px; }
  .bal div { flex: 1; min-width: 40%; border: 1px solid ${c.rule}; border-radius: 8px; padding: 6px; background: #fff; }
  .note { margin: 8px 0 0; }
  .void { border: 2px solid #b54b55; color: #b54b55; border-radius: 8px; padding: 6px 10px; margin: 0 0 8px; font-weight: 700; text-align: center; }
  .sign { display: flex; justify-content: space-between; border-top: 1px dashed ${c.rule}; margin-top: 12px; padding-top: 8px; color: ${c.muted}; font-size: 10px; }
</style></head><body><div class="paper">
${r.voidedLabel ? `<div class="void">${esc(r.voidedLabel)}</div>` : ''}
<div class="head"><div class="logo">${logo ? `<img src="${esc(logo)}" alt="">` : esc(r.org.name.trim().charAt(0))}</div>
<div><h2>${esc(r.org.name)}</h2><p class="sub">${esc(l.services)}</p>${sub.length ? `<p class="sub">${sub.join(' · ')}</p>` : ''}</div></div>
<div class="meta"><div><label>${esc(l.receiptNo)}</label><b>${r.receiptNo}</b></div><div><label>${esc(l.date)}</label><b>${esc(formatDate(r.saleDate))}</b></div><div class="wide"><label>${esc(l.customer)}</label><b>${esc(r.customer)}</b></div></div>
<table><colgroup><col style="width:24%"><col style="width:36%"><col style="width:15%"><col style="width:25%"></colgroup>
<thead><tr>${l.columns.map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${rows}${blanks}</tbody></table>
<div class="total"><span>${esc(l.total)}</span><b>${esc(groupDigits(r.total))}</b></div>
<div class="bal"><div><label>${esc(l.paid)}</label><b>${esc(l.money(r.paidAmount))}</b></div><div><label>${esc(l.remaining)}</label><b>${esc(l.money(r.debtAmount))}</b></div>${r.dueDate ? `<div style="flex-basis:100%"><label>${esc(l.dueDate)}</label><b>${esc(formatDate(r.dueDate))}</b></div>` : ''}</div>
${r.note ? `<p class="note">${esc(l.note)}: ${esc(r.note)}</p>` : ''}
<div class="sign"><span>${esc(l.sign)}</span><span>${esc(l.signature)}</span></div>
</div></body></html>`;
}

export const printReceiptHtml = printStatementHtml;
