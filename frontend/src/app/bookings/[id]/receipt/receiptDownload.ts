import type { DeliveryOrder } from '@/types/order.types';

/**
 * Shared receipt helpers: the fee breakdown, payment label and the downloadable
 * receipt file. Used by the receipt page and the delivery details page.
 */

export type PaymentTone = 'paid' | 'pending' | 'failed' | 'neutral';

export const PAYMENT_STATUS_LABELS: Record<string, { label: string; tone: PaymentTone }> = {
  PAID: { label: 'Paid', tone: 'paid' },
  COD_COLLECTED: { label: 'Paid', tone: 'paid' },
  COD_PENDING_COLLECTION: { label: 'Pay on Delivery', tone: 'pending' },
  PENDING_PAYMENT: { label: 'Not Paid', tone: 'pending' },
  FAILED: { label: 'Payment Failed', tone: 'failed' },
  REFUNDED: { label: 'Refunded', tone: 'neutral' },
};

export function receiptPayment(order?: DeliveryOrder | null) {
  return PAYMENT_STATUS_LABELS[String(order?.paymentStatus ?? 'PENDING_PAYMENT')] ?? PAYMENT_STATUS_LABELS.PENDING_PAYMENT;
}

/** Decorative barcode: one cluster of 1-4 bars per tracking-number character, so each receipt looks distinct. */
export function barcodeBars(code: string): number[] {
  return Array.from(code, (ch) => 1 + (ch.charCodeAt(0) % 4));
}

export const money = (currency: string, value?: number | string | null) =>
  `${currency} ${Number(value || 0).toFixed(2)}`;

export const formatDate = (dateString?: string) => {
  if (!dateString) return '—';
  const d = new Date(dateString);
  if (Number.isNaN(d.getTime())) return dateString;
  return d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

export type FeeLine = { label: string; hint: string; amount?: number | string | null };

const escapeHtml = (value: unknown) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

/** Styles for the downloaded receipt file (standalone HTML, opens in any browser). */
const DOWNLOAD_RECEIPT_CSS = `
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #ffffff; color: #0f172a; margin: 0; padding: 24px; line-height: 1.5; }
    .receipt { max-width: 760px; margin: 0 auto; border: 1px solid #cbd5e1; border-radius: 12px; padding: 32px; }
    .header { display: flex; justify-content: space-between; border-bottom: 2px solid #e2e8f0; padding-bottom: 20px; margin-bottom: 24px; }
    .brand-row { display: flex; align-items: flex-start; gap: 14px; }
    .logo { width: 48px; height: 48px; border-radius: 10px; border: 1px solid #e2e8f0; display: block; flex-shrink: 0; }
    .brand { font-size: 24px; font-weight: 800; color: #0f172a; }
    .brand span { color: #2563eb; }
    .brand-sub { font-size: 12px; color: #64748b; margin-top: 2px; }
    .meta { text-align: right; font-size: 13px; color: #475569; }
    .meta strong { color: #0f172a; }
    .tracking-banner { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px 16px; margin-bottom: 24px; display: flex; justify-content: space-between; align-items: center; gap: 16px; }
    .tracking-title { font-size: 11px; text-transform: uppercase; color: #64748b; font-weight: 700; }
    .tracking-code { font-size: 20px; font-weight: 800; color: #1e40af; font-family: monospace; }
    .barcode { text-align: right; }
    .barcode-bars { display: inline-flex; align-items: stretch; gap: 5px; height: 28px; }
    .barcode-bars span { display: inline-flex; gap: 2px; }
    .barcode-bars i { display: block; width: 2px; background: #0f172a; }
    .barcode-code { font-size: 10px; color: #64748b; font-family: monospace; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 24px; }
    .box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px; }
    .box-title { font-size: 12px; font-weight: 700; color: #2563eb; text-transform: uppercase; margin-bottom: 8px; }
    .box-val { font-size: 14px; font-weight: 600; color: #0f172a; }
    .box-sub { font-size: 12px; color: #64748b; margin-top: 4px; }
    .section-title { font-size: 11px; text-transform: uppercase; color: #64748b; font-weight: 700; margin-bottom: 4px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 24px; }
    th { text-align: left; font-size: 12px; text-transform: uppercase; color: #64748b; padding: 10px; border-bottom: 2px solid #e2e8f0; }
    td { padding: 12px 10px; font-size: 14px; border-bottom: 1px solid #f1f5f9; vertical-align: top; }
    .td-sub { font-size: 12px; color: #64748b; }
    .instructions { font-size: 13px; color: #475569; margin: -12px 0 24px; }
    .total-card { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px; margin-bottom: 24px; text-align: right; }
    .total-title { font-size: 13px; color: #64748b; }
    .calc { border-bottom: 2px solid #0f172a; margin-bottom: 10px; padding-bottom: 8px; text-align: left; }
    .calc-row { display: flex; justify-content: space-between; font-size: 13px; color: #475569; padding: 7px 0; }
    .calc-hint { display: block; font-size: 11px; color: #94a3b8; margin-top: 2px; }
    .total-amount { font-size: 26px; font-weight: 800; color: #0f172a; }
    .footer { border-top: 1px dashed #cbd5e1; padding-top: 16px; font-size: 11px; color: #64748b; text-align: center; }
    .verified { color: #16a34a; font-weight: 700; margin-bottom: 4px; }
    @media print { body { padding: 0; } .receipt { border: none; padding: 0; } }
`;

/** Builds the downloadable receipt: the same content as the on-screen receipt, in the download styles. */
export function buildReceiptHtml(args: {
  order: DeliveryOrder;
  currency: string;
  paymentLabel: string;
  isPaid: boolean;
  feeLines: FeeLine[];
  barcode: number[];
  /** Embedded logo (data URL) so the saved file shows it offline; omitted if it could not be loaded. */
  logoSrc?: string;
}) {
  const { order, currency, paymentLabel, isPaid, feeLines, barcode, logoSrc } = args;
  const e = escapeHtml;
  const branchLine = order.originBranchName
    ? `Branch: ${order.originBranchName}${order.originBranchCode ? ` (${order.originBranchCode})` : ''}`
    : '';
  const contactLine = (label: string, name?: string, phone?: string) =>
    [name ? `${label}: ${name}` : '', phone ? `Phone: ${phone}` : ''].filter(Boolean).join(' · ');
  const branchCell = (name?: string, code?: string) =>
    `${e(name || '—')}${code ? `<div class="td-sub">${e(code)}</div>` : ''}`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>SwiftDrop Receipt - ${e(order.trackingNumber)}</title>
  <style>${DOWNLOAD_RECEIPT_CSS}</style>
</head>
<body>
  <div class="receipt">
    <div class="header">
      <div class="brand-row">
        ${logoSrc ? `<img class="logo" src="${logoSrc}" alt="SwiftDrop logo">` : ''}
        <div>
          <div class="brand">Swift<span>Drop</span> Logistics</div>
          <div class="brand-sub">Parcel Delivery &amp; Courier Management System</div>
          ${branchLine ? `<div class="brand-sub">${e(branchLine)}</div>` : ''}
        </div>
      </div>
      <div class="meta">
        <div class="tracking-title">Official Business Receipt</div>
        <div>Receipt Ref: <strong>REC-${e(String(order.id).padStart(6, '0'))}</strong></div>
        <div>Date Issued: <strong>${e(formatDate(order.createdAt))}</strong></div>
        <div>Status: <strong style="color: ${isPaid ? '#16a34a' : '#ea580c'};">${e(paymentLabel)}</strong></div>
      </div>
    </div>

    <div class="tracking-banner">
      <div>
        <div class="tracking-title">Official Tracking Number</div>
        <div class="tracking-code">${e(order.trackingNumber)}</div>
      </div>
      <div class="barcode">
        <div class="barcode-bars">${barcode
          .map((count) => `<span>${'<i></i>'.repeat(count)}</span>`)
          .join('')}</div>
        <div class="barcode-code">${e(order.trackingNumber)}</div>
      </div>
    </div>

    <div class="grid">
      <div class="box">
        <div class="box-title">Sender / Pickup Details</div>
        <div class="box-val">${e(order.pickupAddress)}</div>
        <div class="box-sub">${e(contactLine('Contact', order.pickupContactName, order.pickupContactPhone))}</div>
      </div>
      <div class="box">
        <div class="box-title" style="color: #16a34a;">Recipient / Delivery Details</div>
        <div class="box-val">${e(order.dropoffAddress)}</div>
        <div class="box-sub">${e(contactLine('Recipient', order.dropoffContactName, order.dropoffContactPhone))}</div>
      </div>
    </div>

    <div class="section-title">Shipment Breakdown &amp; Specifications</div>
    <table>
      <thead>
        <tr>
          <th>Item Description</th>
          <th>Category</th>
          <th>Weight</th>
          <th>Pickup Branch</th>
          <th>Delivery Branch</th>
          <th style="text-align: right;">Amount</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td><strong>${e(order.parcelDescription || 'Standard Parcel')}</strong><div class="td-sub">Booking ID: #${e(order.id)}</div></td>
          <td>${e(order.parcelSize || 'STANDARD')}</td>
          <td>${e(order.weightKg ? `${order.weightKg} kg` : '—')}</td>
          <td>${branchCell(order.originBranchName || order.branch, order.originBranchCode)}</td>
          <td>${branchCell(order.destinationBranchName, order.destinationBranchCode)}</td>
          <td style="text-align: right;">${e(money(currency, order.deliveryFee))}</td>
        </tr>
      </tbody>
    </table>
    ${
      order.deliveryInstructions
        ? `<div class="instructions"><strong>Delivery instructions:</strong> ${e(order.deliveryInstructions)}</div>`
        : ''
    }

    <div class="total-card">
      <div class="calc">
        <div class="total-title" style="margin-bottom: 4px;">How your total is calculated</div>
        ${feeLines
          .map(
            (line) =>
              `<div class="calc-row"><span>${e(line.label)}<span class="calc-hint">${e(line.hint)}</span></span><span>${e(
                money(currency, line.amount),
              )}</span></div>`,
          )
          .join('')}
      </div>
      <div class="total-title">${isPaid ? 'Total Amount Paid' : 'Total Amount'}</div>
      <div class="total-amount">${e(money(currency, order.deliveryFee))}</div>
    </div>

    <div class="footer">
      <div class="verified">✓ Verified Order Service Record</div>
      <div>Thank you for choosing SwiftDrop. This electronic receipt serves as official proof of booking and payment. Anyone with this tracking number can view live updates on the tracking portal.</div>
      <div style="margin-top: 4px;">Support: support@swiftdrop.lk${order.originBranchName ? ` · ${e(order.originBranchName)}` : ''}</div>
    </div>
  </div>
</body>
</html>`;
}

/** Fee lines stored on the order by the pricing engine. */
export function receiptFeeLines(order?: DeliveryOrder | null): FeeLine[] {
  if (!order) return [];
  const hasBreakdown = [order.baseFee, order.weightFee, order.distanceFee, order.sizeSurcharge].some(
    (v) => v !== undefined && v !== null,
  );
  if (!hasBreakdown) {
    return [{ label: 'Delivery fee', hint: 'Delivery and handling for this parcel', amount: order.deliveryFee }];
  }
  return [
    { label: 'Base delivery fee', hint: 'Fixed charge for every delivery', amount: order.baseFee },
    {
      label: order.weightKg ? `Weight charge (${order.weightKg} kg)` : 'Weight charge',
      hint: 'Based on the parcel weight',
      amount: order.weightFee,
    },
    {
      label: order.distanceKm ? `Distance charge (${Number(order.distanceKm).toFixed(2)} km)` : 'Distance charge',
      hint: 'Based on the distance between pickup and delivery',
      amount: order.distanceFee,
    },
    {
      label: order.parcelSize ? `Size surcharge (${order.parcelSize})` : 'Size surcharge',
      hint: 'Added for larger parcel sizes',
      amount: order.sizeSurcharge,
    },
  ];
}

/**
 * Loads the SwiftDrop logo and returns a small square copy as a data URL, cropped the
 * same way as the on-screen logo, so the saved receipt file shows it without the site.
 */
function loadReceiptLogo(size = 120): Promise<string | undefined> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const side = Math.min(img.naturalWidth, img.naturalHeight);
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(undefined);
        ctx.drawImage(img, img.naturalWidth - side, (img.naturalHeight - side) / 2, side, side, 0, 0, size, size);
        resolve(canvas.toDataURL('image/jpeg', 0.9));
      } catch {
        resolve(undefined);
      }
    };
    img.onerror = () => resolve(undefined);
    img.src = '/swiftdrop_logo.jpeg';
  });
}

/** Saves the receipt as a standalone HTML file. */
export async function downloadReceiptFile(order: DeliveryOrder) {
  const logoSrc = await loadReceiptLogo();
  const payment = receiptPayment(order);
  const html = buildReceiptHtml({
    order,
    currency: order.currency || 'LKR',
    paymentLabel: payment.label,
    isPaid: payment.tone === 'paid',
    feeLines: receiptFeeLines(order),
    barcode: barcodeBars(order.trackingNumber ?? ''),
    logoSrc,
  });
  const url = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `SwiftDrop-Receipt-${order.trackingNumber}.html`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
