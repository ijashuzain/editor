// Invoice maker: fill in the form, see the invoice beside it, download a PDF or
// print it. The invoice is kept in this browser only.

import { useMemo, useState } from 'react';
import { Download, FilePlus2, ImagePlus, Plus, Printer, Trash2, X } from 'lucide-react';
import { ColorField, Privacy, Seg } from '../image/Shell';
import { pickFile } from '../../actions';
import { CURRENCIES, blankInvoice, longDate, money, newId, nextNumber, normalizeInvoice, plain, totals } from '../../office/invoice';
import type { Invoice, LineItem } from '../../office/invoice';
import { missingChars, pdfName } from '../../office/chars';
import { Area, Field, Input, NumberInput, SavedNote, download, imageToPng, toast, useDraft, usePrint } from './common';

/** The invoice as a sheet of paper, for the preview and for printing. */
export function InvoiceSheet({ inv }: { inv: Invoice }) {
  const t = totals(inv);
  const cur = inv.currency;
  const hasTax = inv.items.some((i) => i.tax);
  const [fromName, ...fromRest] = inv.from.split('\n');
  const block = (label: string, value: string) => {
    const [first, ...rest] = value.split('\n');
    return (
      <div>
        <p className="sh-label">{label}</p>
        <p className="sh-strong">{first}</p>
        {rest.length > 0 && <p className="sh-muted sh-pre">{rest.join('\n')}</p>}
      </div>
    );
  };
  return (
    <article className={`sheet ${inv.paper}`} style={{ ['--sheet-accent' as string]: inv.accent }}>
      <header className="inv-head">
        <div className="inv-from">
          {inv.logo && <img className="inv-logo" src={inv.logo} alt="" />}
          {fromName && <p className="sh-strong big">{fromName}</p>}
          {fromRest.length > 0 && <p className="sh-muted sh-pre">{fromRest.join('\n')}</p>}
        </div>
        <div className="inv-meta">
          <h2>{inv.title || 'Invoice'}</h2>
          <dl>
            {inv.number && (
              <>
                <dt>{inv.title || 'Invoice'} no.</dt>
                <dd>{inv.number}</dd>
              </>
            )}
            {inv.issued && (
              <>
                <dt>Date</dt>
                <dd>{longDate(inv.issued, cur)}</dd>
              </>
            )}
            {inv.due && (
              <>
                <dt>Due</dt>
                <dd>{longDate(inv.due, cur)}</dd>
              </>
            )}
          </dl>
        </div>
      </header>
      {(inv.to.trim() || inv.shipTo.trim()) && (
        <div className="inv-parties">
          {inv.to.trim() && block('Bill to', inv.to)}
          {inv.shipTo.trim() && block('Ship to', inv.shipTo)}
        </div>
      )}
      <table className="inv-items">
        <thead>
          <tr>
            <th>Description</th>
            <th>Qty</th>
            <th>Rate</th>
            {hasTax && <th>{inv.taxLabel || 'Tax'} %</th>}
            <th>Amount</th>
          </tr>
        </thead>
        <tbody>
          {inv.items.map((item, k) => (
            <tr key={item.id}>
              <td className="sh-pre">{item.description || '—'}</td>
              <td>{plain(item.qty, cur)}</td>
              <td>{money(item.rate, cur)}</td>
              {hasTax && <td className={item.tax ? '' : 'sh-muted'}>{item.tax ? plain(item.tax, cur) : '—'}</td>}
              <td>{money(t.lines[k], cur)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <dl className="inv-totals">
        <dt>Subtotal</dt>
        <dd>{money(t.subtotal, cur)}</dd>
        {t.discount > 0 && (
          <>
            <dt>{inv.discountType === 'percent' ? `Discount (${plain(inv.discount, cur)}%)` : 'Discount'}</dt>
            <dd>−{money(t.discount, cur)}</dd>
          </>
        )}
        {t.taxes.map((x) => (
          <Frag key={x.rate} label={`${inv.taxLabel || 'Tax'} (${plain(x.rate, cur)}%)`} value={money(x.amount, cur)} />
        ))}
        {t.shipping > 0 && <Frag label="Shipping" value={money(t.shipping, cur)} />}
        <dt className="strong">Total</dt>
        <dd className="strong">{money(t.total, cur)}</dd>
        {t.paid > 0 && (
          <>
            <dt>Paid</dt>
            <dd>−{money(t.paid, cur)}</dd>
            <dt className="strong accent">Balance due</dt>
            <dd className="strong accent">{money(t.balance, cur)}</dd>
          </>
        )}
      </dl>
      {[
        ['Notes', inv.notes],
        ['Terms', inv.terms],
      ].map(([label, value]) =>
        value.trim() ? (
          <section key={label} className="inv-note">
            <p className="sh-label">{label}</p>
            <p className="sh-pre">{value}</p>
          </section>
        ) : null,
      )}
    </article>
  );
}

function Frag({ label, value }: { label: string; value: string }) {
  return (
    <>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </>
  );
}

export default function InvoiceMaker() {
  const [inv, setInv, saveFailed] = useDraft('invoice', normalizeInvoice, () => blankInvoice());
  const [busy, setBusy] = useState(false);
  const { print, portal } = usePrint(inv.paper);
  const set = <K extends keyof Invoice>(key: K, value: Invoice[K]) => setInv((cur) => ({ ...cur, [key]: value }));
  const setItem = (id: string, patch: Partial<LineItem>) => setInv((cur) => ({ ...cur, items: cur.items.map((i) => (i.id === id ? { ...i, ...patch } : i)) }));
  const t = totals(inv);

  const missing = useMemo(
    () => missingChars([inv.title, inv.number, inv.from, inv.to, inv.shipTo, inv.notes, inv.terms, inv.taxLabel, ...inv.items.map((i) => i.description)].join('\n')),
    [inv],
  );

  const downloadPdf = async () => {
    setBusy(true);
    try {
      const { invoicePdf } = await import('../../office/invoicePdf');
      download(pdfName(inv.title || 'Invoice', inv.number), await invoicePdf(inv), 'application/pdf');
    } catch (e) {
      toast((e as Error).message || 'The PDF couldn’t be made.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const newInvoice = () => {
    if (!confirm('Start the next invoice? Your details, currency and settings stay; the client, items and notes are cleared.')) return;
    const fresh = blankInvoice(new Date(), inv.currency);
    setInv({ ...fresh, from: inv.from, logo: inv.logo, accent: inv.accent, paper: inv.paper, taxLabel: inv.taxLabel, terms: inv.terms, number: nextNumber(inv.number) });
  };

  const addLogo = async () => {
    const [file] = await pickFile('image/png,image/jpeg,image/webp,image/svg+xml,image/gif');
    if (!file) return;
    try {
      set('logo', await imageToPng(file));
    } catch {
      toast('That image couldn’t be opened. Try a PNG or JPG.', 'error');
    }
  };

  return (
    <div className="off wide">
      <div className="off-bar">
        <button className="btn primary" onClick={downloadPdf} disabled={busy}>
          {busy ? <span className="spin" /> : <Download size={15} strokeWidth={1.75} />} Download PDF
        </button>
        <button className="btn outline" onClick={() => print(<InvoiceSheet inv={inv} />)}>
          <Printer size={15} strokeWidth={1.5} /> Print
        </button>
        <span className="grow" />
        <button className="btn" onClick={newInvoice}>
          <FilePlus2 size={15} strokeWidth={1.5} /> Next invoice
        </button>
        <button
          className="btn danger"
          onClick={() => confirm('Clear this invoice and start over?') && setInv(blankInvoice(new Date(), inv.currency))}
        >
          <Trash2 size={15} strokeWidth={1.5} /> Clear
        </button>
      </div>
      {missing.length > 0 && (
        <p className="off-warn">
          The PDF font can’t draw {missing.slice(0, 6).join(' ')}
          {missing.length > 6 ? ' …' : ''}. Use Print and choose Save as PDF to keep those letters.
        </p>
      )}

      <div className="off-split">
        <div className="off-form">
          <fieldset>
            <legend>Details</legend>
            <div className="off-grid">
              <Field label="Title">
                <Input value={inv.title} onChange={(v) => set('title', v)} placeholder="Invoice" />
              </Field>
              <Field label="Number">
                <Input value={inv.number} onChange={(v) => set('number', v)} />
              </Field>
              <Field label="Date">
                <Input type="date" value={inv.issued} onChange={(v) => set('issued', v)} />
              </Field>
              <Field label="Due">
                <Input type="date" value={inv.due} onChange={(v) => set('due', v)} />
              </Field>
              <Field label="Currency">
                <select className="off-input" value={inv.currency} onChange={(e) => set('currency', e.target.value)}>
                  {CURRENCIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Tax name">
                <Input value={inv.taxLabel} onChange={(v) => set('taxLabel', v)} placeholder="GST, VAT, Tax" />
              </Field>
            </div>
          </fieldset>

          <fieldset>
            <legend>From</legend>
            <div className="off-logo">
              {inv.logo ? (
                <>
                  <img src={inv.logo} alt="Your logo" />
                  <button className="btn" onClick={() => set('logo', '')}>
                    <X size={14} strokeWidth={1.75} /> Remove logo
                  </button>
                </>
              ) : (
                <button className="btn outline" onClick={addLogo}>
                  <ImagePlus size={15} strokeWidth={1.5} /> Add logo
                </button>
              )}
            </div>
            <Area value={inv.from} onChange={(v) => set('from', v)} rows={4} aria-label="Your business" placeholder={'Your business name\nAddress\nEmail, phone, tax number'} />
          </fieldset>

          <fieldset>
            <legend>Bill to</legend>
            <div className="off-grid">
              <Area value={inv.to} onChange={(v) => set('to', v)} rows={4} aria-label="Bill to" placeholder={'Client name\nAddress\nTax number'} />
              <Area value={inv.shipTo} onChange={(v) => set('shipTo', v)} rows={4} aria-label="Ship to" placeholder={'Ship to (optional)'} />
            </div>
          </fieldset>

          <fieldset>
            <legend>Items</legend>
            <div className="off-items">
              <div className="off-item head" aria-hidden>
                <span>Description</span>
                <span>Qty</span>
                <span>Rate</span>
                <span>{inv.taxLabel || 'Tax'} %</span>
                <span>Amount</span>
                <span />
              </div>
              {inv.items.map((item, k) => (
                <div className="off-item" key={item.id}>
                  <Area value={item.description} onChange={(v) => setItem(item.id, { description: v })} rows={1} aria-label={`Item ${k + 1} description`} placeholder="Item or service" />
                  <NumberInput value={item.qty} onChange={(v) => setItem(item.id, { qty: v })} aria-label={`Item ${k + 1} quantity`} />
                  <NumberInput value={item.rate} onChange={(v) => setItem(item.id, { rate: v })} aria-label={`Item ${k + 1} rate`} />
                  <NumberInput value={item.tax} onChange={(v) => setItem(item.id, { tax: Math.min(100, v) })} aria-label={`Item ${k + 1} tax percent`} />
                  <span className="off-amount mono">{money(t.lines[k], inv.currency)}</span>
                  <button
                    className="btn icon"
                    aria-label={`Remove item ${k + 1}`}
                    disabled={inv.items.length === 1}
                    onClick={() => setInv((cur) => ({ ...cur, items: cur.items.filter((i) => i.id !== item.id) }))}
                  >
                    <X size={14} strokeWidth={1.75} />
                  </button>
                </div>
              ))}
            </div>
            <button
              className="btn outline"
              onClick={() => setInv((cur) => ({ ...cur, items: [...cur.items, { id: newId(), description: '', qty: 1, rate: 0, tax: cur.items[cur.items.length - 1]?.tax ?? 0 }] }))}
            >
              <Plus size={15} strokeWidth={1.75} /> Add item
            </button>
          </fieldset>

          <fieldset>
            <legend>Totals</legend>
            <div className="off-grid">
              <Field label="Discount">
                <span className="off-inline">
                  <NumberInput value={inv.discount} onChange={(v) => set('discount', v)} aria-label="Discount" />
                  <Seg
                    label="Discount type"
                    value={inv.discountType}
                    onChange={(v) => set('discountType', v)}
                    options={[
                      { id: 'percent', label: '%' },
                      { id: 'amount', label: 'Amount' },
                    ]}
                  />
                </span>
              </Field>
              <Field label="Shipping">
                <NumberInput value={inv.shipping} onChange={(v) => set('shipping', v)} />
              </Field>
              <Field label="Amount paid">
                <NumberInput value={inv.paid} onChange={(v) => set('paid', v)} />
              </Field>
              <div className="off-total">
                <span className="muted">{t.paid ? 'Balance due' : 'Total'}</span>
                <strong className="mono">{money(t.paid ? t.balance : t.total, inv.currency)}</strong>
              </div>
            </div>
          </fieldset>

          <fieldset>
            <legend>Notes and terms</legend>
            <Area value={inv.notes} onChange={(v) => set('notes', v)} rows={3} aria-label="Notes" placeholder="Notes, such as bank or UPI details for payment" />
            <Area value={inv.terms} onChange={(v) => set('terms', v)} rows={2} aria-label="Terms" placeholder="Terms, such as payment due within 14 days" />
          </fieldset>

          <fieldset>
            <legend>Look</legend>
            <div className="off-row">
              <Seg
                label="Paper size"
                value={inv.paper}
                onChange={(v) => set('paper', v)}
                options={[
                  { id: 'a4', label: 'A4' },
                  { id: 'letter', label: 'Letter' },
                ]}
              />
              <ColorField label="Accent color" value={inv.accent} onChange={(v) => set('accent', v)} />
            </div>
          </fieldset>
          <SavedNote failed={saveFailed} />
        </div>

        <div className="off-preview" aria-label="Invoice preview">
          <InvoiceSheet inv={inv} />
        </div>
      </div>
      <Privacy>Your invoice stays on this device. It is saved in this browser and the PDF is made here, not on a server.</Privacy>
      {portal}
    </div>
  );
}
