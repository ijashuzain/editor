// Draws an invoice as a PDF, in the same layout as the on-screen preview.

import { dataUrlBytes, hexColor, INK, MUTED, newDoc, RULE, wrap, Writer } from './pdf';
import { longDate, money, plain, totals } from './invoice';
import type { Invoice } from './invoice';

export async function invoicePdf(inv: Invoice, fontBytes?: [ArrayBuffer | Uint8Array, ArrayBuffer | Uint8Array]): Promise<Uint8Array> {
  const { doc, fonts } = await newDoc(`${inv.title} ${inv.number}`.trim(), fontBytes);
  const w = new Writer(doc, fonts, inv.paper);
  const { regular, bold } = fonts;
  const accent = hexColor(inv.accent);
  const t = totals(inv);
  const m = w.margin;
  const cw = w.contentWidth;
  const right = m + cw;
  const cur = inv.currency;

  /* ---- header: logo and sender on the left, title and numbers on the right ---- */
  let leftY = m;
  if (inv.logo) {
    const img = dataUrlBytes(inv.logo);
    if (img) {
      const embedded = img.type === 'png' ? await doc.embedPng(img.bytes) : await doc.embedJpg(img.bytes);
      const scale = Math.min(150 / embedded.width, 56 / embedded.height, 1);
      const lw = embedded.width * scale;
      const lh = embedded.height * scale;
      w.page.drawImage(embedded, { x: m, y: w.height - leftY - lh, width: lw, height: lh });
      leftY += lh + 14;
    }
  }
  const fromLines = wrap(inv.from, regular, 9.5, cw * 0.5);
  fromLines.forEach((line, i) => {
    w.text(line, m, leftY, i === 0 ? 11 : 9.5, { font: i === 0 ? bold : regular, color: i === 0 ? INK : MUTED });
    leftY += i === 0 ? 16 : 13.5;
  });

  let rightY = m;
  w.text(inv.title || 'Invoice', m, rightY, 24, { font: bold, color: accent, align: 'right', width: cw });
  rightY += 34;
  const meta: [string, string][] = [
    [`${inv.title || 'Invoice'} no.`, inv.number],
    ['Date', longDate(inv.issued, cur)],
    ['Due', longDate(inv.due, cur)],
  ];
  for (const [label, value] of meta) {
    if (!value) continue;
    w.text(value, m, rightY, 9.5, { font: bold, align: 'right', width: cw });
    const vw = bold.widthOfTextAtSize(value, 9.5);
    w.text(label, m, rightY, 9.5, { color: MUTED, align: 'right', width: cw - vw - 12 });
    rightY += 14;
  }
  w.y = Math.max(leftY, rightY) + 22;

  /* ---- bill to and ship to ---- */
  const blocks = [
    ['Bill to', inv.to],
    ['Ship to', inv.shipTo],
  ].filter(([, v]) => v.trim());
  if (blocks.length) {
    const colW = cw / 2 - 12;
    let bottom = w.y;
    blocks.forEach(([label, value], k) => {
      const x = m + k * (cw / 2);
      let y = w.y;
      w.text(label.toUpperCase(), x, y, 8, { font: bold, color: MUTED });
      y += 14;
      wrap(value, regular, 9.5, colW).forEach((line, i) => {
        w.text(line, x, y, i === 0 ? 10.5 : 9.5, { font: i === 0 ? bold : regular, color: i === 0 ? INK : MUTED });
        y += i === 0 ? 15 : 13.5;
      });
      bottom = Math.max(bottom, y);
    });
    w.y = bottom + 20;
  }

  /* ---- line items ---- */
  const hasTax = inv.items.some((i) => i.tax);
  const cols = hasTax ? { qty: 44, rate: 78, tax: 44, amount: 86 } : { qty: 50, rate: 90, tax: 0, amount: 96 };
  const descW = cw - cols.qty - cols.rate - cols.tax - cols.amount - 8;
  const xQty = m + descW + 8;
  const xRate = xQty + cols.qty;
  const xTax = xRate + cols.rate;
  const xAmount = xTax + cols.tax;

  const header = () => {
    const y = w.y;
    w.text('Description', m, y, 8, { font: bold, color: MUTED });
    w.text('Qty', xQty, y, 8, { font: bold, color: MUTED, align: 'right', width: cols.qty });
    w.text('Rate', xRate, y, 8, { font: bold, color: MUTED, align: 'right', width: cols.rate });
    if (hasTax) w.text(`${inv.taxLabel || 'Tax'} %`, xTax, y, 8, { font: bold, color: MUTED, align: 'right', width: cols.tax });
    w.text('Amount', xAmount, y, 8, { font: bold, color: MUTED, align: 'right', width: cols.amount });
    w.line(m, y + 15, right, accent, 1);
    w.y = y + 23;
  };
  header();
  w.onNewPage = header;

  inv.items.forEach((item, k) => {
    const lines = wrap(item.description || '—', regular, 9.5, descW);
    const h = Math.max(1, lines.length) * 13.5 + 10;
    w.need(h);
    const y = w.y;
    lines.forEach((line, i) => w.text(line, m, y + i * 13.5, 9.5));
    w.text(plain(item.qty, cur), xQty, y, 9.5, { align: 'right', width: cols.qty });
    w.text(money(item.rate, cur), xRate, y, 9.5, { align: 'right', width: cols.rate });
    if (hasTax) w.text(item.tax ? plain(item.tax, cur) : '—', xTax, y, 9.5, { align: 'right', width: cols.tax, color: item.tax ? INK : MUTED });
    w.text(money(t.lines[k], cur), xAmount, y, 9.5, { align: 'right', width: cols.amount });
    w.y = y + h - 4;
    w.line(m, w.y - 3, right, RULE, 0.5);
  });
  w.onNewPage = undefined;
  w.y += 10;

  /* ---- totals ---- */
  const rows: { label: string; value: string; strong?: boolean; accent?: boolean }[] = [{ label: 'Subtotal', value: money(t.subtotal, cur) }];
  if (t.discount) rows.push({ label: inv.discountType === 'percent' ? `Discount (${plain(inv.discount, cur)}%)` : 'Discount', value: `−${money(t.discount, cur)}` });
  for (const tax of t.taxes) rows.push({ label: `${inv.taxLabel || 'Tax'} (${plain(tax.rate, cur)}%)`, value: money(tax.amount, cur) });
  if (t.shipping) rows.push({ label: 'Shipping', value: money(t.shipping, cur) });
  rows.push({ label: 'Total', value: money(t.total, cur), strong: true });
  if (t.paid) {
    rows.push({ label: 'Paid', value: `−${money(t.paid, cur)}` });
    rows.push({ label: 'Balance due', value: money(t.balance, cur), strong: true, accent: true });
  }
  const boxW = Math.min(250, cw * 0.55);
  const boxX = right - boxW;
  w.need(rows.length * 18 + 10);
  for (const r of rows) {
    const size = r.strong ? 11 : 9.5;
    if (r.strong) {
      w.line(boxX, w.y - 4, right, r.accent ? accent : RULE, r.accent ? 1 : 0.75);
      w.y += 4;
    }
    w.text(r.label, boxX, w.y, size, { font: r.strong ? bold : regular, color: r.strong ? INK : MUTED });
    w.text(r.value, boxX, w.y, size, { font: r.strong ? bold : regular, color: r.accent ? accent : INK, align: 'right', width: boxW });
    w.y += r.strong ? 20 : 16;
  }
  w.y += 16;

  /* ---- notes and terms ---- */
  for (const [label, value] of [
    ['Notes', inv.notes],
    ['Terms', inv.terms],
  ]) {
    if (!value.trim()) continue;
    w.need(36);
    w.text(label.toUpperCase(), m, w.y, 8, { font: bold, color: MUTED });
    w.y += 14;
    w.paragraph(value, 9.5, { color: INK });
    w.y += 12;
  }

  w.pageNumbers();
  return doc.save();
}
