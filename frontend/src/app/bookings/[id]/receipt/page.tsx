'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  FileText,
  Loader2,
  MapPin,
  Package,
  Phone,
  Printer,
  RotateCcw,
  ShieldCheck,
  User,
  XCircle,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { getOrderById } from '@/api/services/orders.api';
import type { DeliveryOrder } from '@/types/order.types';

/**
 * Customer Booking Receipt View + Print/Download
 * Route: /bookings/[id]/receipt
 *
 * Fetches the booking record from GET /api/v1/orders/{id} and lays it out as a
 * printable business receipt, including how the delivery fee was calculated.
 */

type PaymentTone = 'paid' | 'pending' | 'failed' | 'neutral';

const PAYMENT_STATUS: Record<string, { label: string; tone: PaymentTone; icon: LucideIcon }> = {
  PAID: { label: 'Paid', tone: 'paid', icon: CheckCircle2 },
  COD_COLLECTED: { label: 'Paid', tone: 'paid', icon: CheckCircle2 },
  COD_PENDING_COLLECTION: { label: 'Pay on Delivery', tone: 'pending', icon: Clock },
  PENDING_PAYMENT: { label: 'Not Paid', tone: 'pending', icon: Clock },
  FAILED: { label: 'Payment Failed', tone: 'failed', icon: XCircle },
  REFUNDED: { label: 'Refunded', tone: 'neutral', icon: RotateCcw },
};

/** Decorative barcode: one cluster of 1-4 bars per tracking-number character, so each receipt looks distinct. */
function barcodeBars(code: string): number[] {
  return Array.from(code, (ch) => 1 + (ch.charCodeAt(0) % 4));
}

const money = (currency: string, value?: number | string | null) =>
  `${currency} ${Number(value || 0).toFixed(2)}`;

const formatDate = (dateString?: string) => {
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

type FeeLine = { label: string; hint: string; amount?: number | string | null };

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
    .cod-note { font-size: 11px; color: #92400e; margin-top: 4px; }
    .footer { border-top: 1px dashed #cbd5e1; padding-top: 16px; font-size: 11px; color: #64748b; text-align: center; }
    .verified { color: #16a34a; font-weight: 700; margin-bottom: 4px; }
    @media print { body { padding: 0; } .receipt { border: none; padding: 0; } }
`;

/** Builds the downloadable receipt: the same content as the on-screen receipt, in the download styles. */
function buildReceiptHtml(args: {
  order: DeliveryOrder;
  currency: string;
  paymentLabel: string;
  isPaid: boolean;
  feeLines: FeeLine[];
  barcode: number[];
}) {
  const { order, currency, paymentLabel, isPaid, feeLines, barcode } = args;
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
      <div>
        <div class="brand">Swift<span>Drop</span> Logistics</div>
        <div class="brand-sub">Parcel Delivery &amp; Courier Management System</div>
        ${branchLine ? `<div class="brand-sub">${e(branchLine)}</div>` : ''}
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
      ${
        order.paymentMethod === 'COD' && Number(order.codAmount || 0) > 0
          ? `<div class="cod-note">Cash on delivery: ${e(money(currency, order.codAmount))} will be collected from the recipient for the item. This is separate from the delivery fee.</div>`
          : ''
      }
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

export default function CustomerReceiptPage() {
  const params = useParams();
  const id = params?.id as string;

  const [copied, setCopied] = useState<boolean>(false);

  const orderQuery = useQuery<DeliveryOrder, Error>({
    queryKey: ['customer-order', id],
    queryFn: () => getOrderById(id),
    enabled: Boolean(id),
    retry: false,
  });

  const order = orderQuery.data ?? null;
  const isLoading = orderQuery.isLoading;
  const error = orderQuery.error
    ? orderQuery.error.message || 'Unable to retrieve order receipt. Please check your network connection.'
    : null;

  const barcode = useMemo(() => barcodeBars(order?.trackingNumber ?? ''), [order?.trackingNumber]);

  const handleCopyTracking = () => {
    if (order?.trackingNumber) {
      navigator.clipboard.writeText(order.trackingNumber);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  /** Browser print dialog: print on paper or choose "Save as PDF". */
  const handlePrint = () => {
    window.print();
  };

  const currency = order?.currency || 'LKR';
  const payment = PAYMENT_STATUS[String(order?.paymentStatus ?? 'PENDING_PAYMENT')] ?? PAYMENT_STATUS.PENDING_PAYMENT;
  const PaymentIcon = payment.icon;
  const isPaid = payment.tone === 'paid';

  // Fee lines stored on the order by the pricing engine.
  const feeLines = useMemo(() => {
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
  }, [order]);

  /** Saves the receipt as a standalone HTML file. */
  const handleDownload = () => {
    if (!order) return;
    const html = buildReceiptHtml({ order, currency, paymentLabel: payment.label, isPaid, feeLines, barcode });
    const url = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `SwiftDrop-Receipt-${order.trackingNumber}.html`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="rc-page">
      <div className="rc-wrapper">
        {/* Page header, centered with the receipt */}
        <div className="rc-header no-print">
          <div className="rc-header__titles">
            <h1 className="rc-header__title">Booking Receipt</h1>
            <p className="rc-header__subtitle">
              Your receipt for this delivery, with the charges that make up the total.
            </p>
          </div>
          {order && (
            <div className="rc-header__actions">
              <button
                type="button"
                onClick={handleDownload}
                className="rc-btn rc-btn--secondary"
                title="Download the receipt as a file"
              >
                <Download size={15} aria-hidden="true" /> Download
              </button>
              <button type="button" onClick={handlePrint} className="rc-btn rc-btn--primary">
                <Printer size={15} aria-hidden="true" /> Print Receipt
              </button>
            </div>
          )}
        </div>

        {/* Loading */}
        {isLoading && (
          <div className="rc-card rc-state">
            <Loader2 size={34} color="#2963f0" className="rc-spin" />
            <div className="rc-state__title">Loading receipt...</div>
            <p className="rc-state__text">Fetching booking #{id} from the Order Service</p>
          </div>
        )}

        {/* Error */}
        {!isLoading && error && (
          <div className="rc-card rc-state rc-state--error">
            <div className="rc-state__icon">
              <AlertCircle size={28} color="#dc2626" />
            </div>
            <div className="rc-state__title">Unable to Load Receipt</div>
            <p className="rc-state__text">{error}</p>
            <div className="rc-state__actions">
              <button type="button" onClick={() => orderQuery.refetch()} className="rc-btn rc-btn--primary">
                Try Again
              </button>
              <Link href="/bookings" className="rc-btn rc-btn--secondary">
                Return to My Bookings
              </Link>
            </div>
          </div>
        )}

        {/* Receipt */}
        {!isLoading && order && (
          <div className="rc-card rc-receipt">
            {/* Brand and receipt meta */}
            <div className="rc-top">
              <div className="rc-brand">
                <div className="rc-brand__logo">
                  <FileText size={20} color="#ffffff" />
                </div>
                <div>
                  <div className="rc-brand__name">
                    Swift<span>Drop</span> Logistics
                  </div>
                  <div className="rc-brand__sub">Parcel Delivery &amp; Courier Management System</div>
                  {order.originBranchName && (
                    <div className="rc-brand__branch">
                      Branch: {order.originBranchName}
                      {order.originBranchCode ? ` (${order.originBranchCode})` : ''}
                    </div>
                  )}
                </div>
              </div>

              <div className="rc-meta">
                <span className="rc-meta__pill">Official Business Receipt</span>
                <div className="rc-meta__row">
                  <span className="rc-meta__label">Receipt Ref:</span>
                  <span className="rc-meta__ref">REC-{String(order.id).padStart(6, '0')}</span>
                </div>
                <div className="rc-meta__row">
                  <span className="rc-meta__label">Date Issued:</span>
                  <span className="rc-meta__value">{formatDate(order.createdAt)}</span>
                </div>
                <div className="rc-meta__row">
                  <span className="rc-meta__label">Status:</span>
                  <span className={`rc-pay rc-pay--${payment.tone}`}>
                    <PaymentIcon size={13} aria-hidden="true" /> {payment.label}
                  </span>
                </div>
              </div>
            </div>

            {/* Tracking number with barcode */}
            <div className="rc-tracking">
              <div className="rc-tracking__text">
                <span className="rc-tracking__label">Official Tracking Number</span>
                <span className="rc-tracking__number">{order.trackingNumber}</span>
              </div>
              <div className="rc-barcode" aria-hidden="true">
                <div className="rc-barcode__bars">
                  {barcode.map((count, i) => (
                    <span key={i} className="rc-barcode__group">
                      {Array.from({ length: count }, (_, j) => (
                        <span key={j} />
                      ))}
                    </span>
                  ))}
                </div>
                <span className="rc-barcode__code">{order.trackingNumber}</span>
              </div>
              <button
                type="button"
                onClick={handleCopyTracking}
                className="rc-copy no-print"
                title="Copy tracking number"
              >
                {copied ? (
                  <>
                    <Check size={13} color="#16a34a" /> Copied
                  </>
                ) : (
                  <>
                    <Copy size={13} /> Copy
                  </>
                )}
              </button>
            </div>

            {/* Sender and recipient */}
            <div className="rc-parties">
              <div className="rc-party">
                <div className="rc-party__title rc-party__title--origin">
                  <MapPin size={13} /> Sender / Pickup Details
                </div>
                <div className="rc-party__address">{order.pickupAddress}</div>
                <div className="rc-party__contacts">
                  {order.pickupContactName && (
                    <div className="rc-party__row">
                      <User size={12} /> Contact: <strong>{order.pickupContactName}</strong>
                    </div>
                  )}
                  {order.pickupContactPhone && (
                    <div className="rc-party__row">
                      <Phone size={12} /> Phone: <strong>{order.pickupContactPhone}</strong>
                    </div>
                  )}
                </div>
              </div>

              <div className="rc-party">
                <div className="rc-party__title rc-party__title--destination">
                  <MapPin size={13} /> Recipient / Delivery Details
                </div>
                <div className="rc-party__address">{order.dropoffAddress}</div>
                <div className="rc-party__contacts">
                  {order.dropoffContactName && (
                    <div className="rc-party__row">
                      <User size={12} /> Recipient: <strong>{order.dropoffContactName}</strong>
                    </div>
                  )}
                  {order.dropoffContactPhone && (
                    <div className="rc-party__row">
                      <Phone size={12} /> Phone: <strong>{order.dropoffContactPhone}</strong>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Shipment breakdown */}
            <div className="rc-box">
              <div className="rc-box__title">
                <Package size={13} /> Shipment Breakdown &amp; Specifications
              </div>
              <div className="rc-table-wrap">
                <table className="rc-table">
                  <thead>
                    <tr>
                      <th>Item Description</th>
                      <th>Category</th>
                      <th>Weight</th>
                      <th>Pickup Branch</th>
                      <th>Delivery Branch</th>
                      <th className="rc-num">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>
                        <div className="rc-item">{order.parcelDescription || 'Standard Parcel'}</div>
                        <div className="rc-item__sub">Booking ID: #{order.id}</div>
                      </td>
                      <td>
                        <span className="rc-size">{order.parcelSize || 'STANDARD'}</span>
                      </td>
                      <td>{order.weightKg ? `${order.weightKg} kg` : '—'}</td>
                      <td>
                        <div>{order.originBranchName || order.branch || '—'}</div>
                        {order.originBranchCode && <div className="rc-item__sub">{order.originBranchCode}</div>}
                      </td>
                      <td>
                        <div>{order.destinationBranchName || '—'}</div>
                        {order.destinationBranchCode && (
                          <div className="rc-item__sub">{order.destinationBranchCode}</div>
                        )}
                      </td>
                      <td className="rc-num rc-amount">{money(currency, order.deliveryFee)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              {order.deliveryInstructions && (
                <div className="rc-instructions">
                  <strong>Delivery instructions:</strong> {order.deliveryInstructions}
                </div>
              )}
            </div>

            {/* How the total is calculated */}
            <div className="rc-box rc-calc">
              <div className="rc-calc__heading">How your total is calculated</div>
              {feeLines.map((line) => (
                <div key={line.label} className="rc-calc__row">
                  <div>
                    <div className="rc-calc__label">{line.label}</div>
                    <div className="rc-calc__hint">{line.hint}</div>
                  </div>
                  <div className="rc-calc__amount">{money(currency, line.amount)}</div>
                </div>
              ))}
              <div className="rc-total">
                <span className="rc-total__label">{isPaid ? 'Total Amount Paid' : 'Total Amount'}</span>
                <span className="rc-total__amount">{money(currency, order.deliveryFee)}</span>
              </div>
              {order.paymentMethod === 'COD' && Number(order.codAmount || 0) > 0 && (
                <div className="rc-cod">
                  Cash on delivery: <strong>{money(currency, order.codAmount)}</strong> will be collected from the
                  recipient for the item. This is separate from the delivery fee.
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="rc-footer">
              <div className="rc-footer__verified">
                <ShieldCheck size={13} /> Verified Order Service Record
              </div>
              <p>
                Thank you for choosing SwiftDrop. This electronic receipt serves as official proof of booking and
                payment. Anyone with this tracking number can view live updates on the tracking portal.
              </p>
              <p className="rc-footer__support">
                Support: support@swiftdrop.lk
                {order.originBranchName ? ` · ${order.originBranchName}` : ''}
              </p>
            </div>
          </div>
        )}
      </div>

      <style jsx global>{`
        /* Head Office (organization) font and type scale */
        .rc-page {
          width: 100%;
          min-height: calc(100vh - 56px);
          background: #f4f7fb;
          padding: 1.75rem 2rem 3rem;
          box-sizing: border-box;
          font-family: '42dot Sans', 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif;
          color: #1a263b;
        }

        .rc-page button {
          font-family: inherit;
        }

        .rc-wrapper {
          display: flex;
          flex-direction: column;
          gap: 1.35rem;
        }

        /* Header, receipt and state cards share one centered column */
        .rc-wrapper > .rc-header,
        .rc-wrapper > .rc-card {
          width: 100%;
          max-width: 860px;
          margin-left: auto;
          margin-right: auto;
          box-sizing: border-box;
        }

        /* Header */
        .rc-header {
          display: flex;
          align-items: flex-end;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 1rem;
          margin-bottom: 0.9rem;
        }

        .rc-header__titles {
          display: flex;
          flex-direction: column;
          gap: 0.3rem;
        }

        .rc-header__title {
          margin: 0;
          font-size: 1.75rem;
          font-weight: 800;
          letter-spacing: -0.025em;
          line-height: 1.2;
          color: #1a263b;
        }

        .rc-header__subtitle {
          margin: 0;
          font-size: 0.875rem;
          color: #64748b;
        }

        .rc-header__actions {
          display: flex;
          align-items: center;
          gap: 0.65rem;
        }

        .rc-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 0.45rem;
          padding: 0.55rem 1rem;
          border-radius: 10px;
          font-size: 0.8125rem;
          font-weight: 600;
          border: 1px solid transparent;
          cursor: pointer;
          white-space: nowrap;
          text-decoration: none;
          transition: all 0.15s ease;
        }

        .rc-btn--secondary {
          background: #ffffff;
          border-color: #e0e5ed;
          color: #334155;
        }

        .rc-btn--secondary:hover {
          background: #f1f5f9;
          border-color: #cbd5e1;
          color: #1a263b;
        }

        .rc-btn--primary {
          background: #2963f0;
          color: #ffffff;
          box-shadow: 0 2px 6px rgba(37, 99, 235, 0.22);
        }

        .rc-btn--primary:hover {
          background: #1d4ed8;
        }

        .rc-card {
          background: #ffffff;
          border: 1px solid #e0e5ed;
          border-radius: 14px;
          box-shadow: 0 1px 3px rgba(15, 23, 42, 0.03);
        }

        /* Loading and error states */
        .rc-state {
          padding: 3.5rem 2rem;
          display: flex;
          flex-direction: column;
          align-items: center;
          text-align: center;
          gap: 0.6rem;
        }

        .rc-state--error {
          border-color: #fecaca;
          background: #fef2f2;
        }

        .rc-state__icon {
          width: 52px;
          height: 52px;
          border-radius: 50%;
          background: #fee2e2;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .rc-state__title {
          font-size: 1rem;
          font-weight: 700;
          color: #1a263b;
        }

        .rc-state--error .rc-state__title {
          color: #991b1b;
        }

        .rc-state__text {
          margin: 0;
          max-width: 460px;
          font-size: 0.8125rem;
          color: #64748b;
        }

        .rc-state__actions {
          display: flex;
          gap: 0.65rem;
          margin-top: 0.5rem;
          flex-wrap: wrap;
          justify-content: center;
        }

        .rc-spin {
          animation: rc-spin 1s linear infinite;
        }

        @keyframes rc-spin {
          from {
            transform: rotate(0deg);
          }
          to {
            transform: rotate(360deg);
          }
        }

        /* Receipt card */
        .rc-receipt {
          padding: 2rem;
          display: flex;
          flex-direction: column;
          gap: 1.35rem;
        }

        .rc-top {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          gap: 1.5rem;
          flex-wrap: wrap;
          padding-bottom: 1.35rem;
          border-bottom: 1px solid #e0e5ed;
        }

        .rc-brand {
          display: flex;
          align-items: flex-start;
          gap: 0.85rem;
        }

        .rc-brand__logo {
          width: 40px;
          height: 40px;
          border-radius: 10px;
          background: #2963f0;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
          box-shadow: 0 4px 10px rgba(41, 99, 240, 0.25);
        }

        .rc-brand__name {
          font-size: 1.25rem;
          font-weight: 800;
          letter-spacing: -0.02em;
          color: #1a263b;
          line-height: 1.25;
        }

        .rc-brand__name span {
          color: #2963f0;
        }

        .rc-brand__sub {
          font-size: 0.75rem;
          color: #475569;
          margin-top: 2px;
        }

        .rc-brand__branch {
          font-size: 0.6875rem;
          color: #94a3b8;
          margin-top: 2px;
        }

        .rc-meta {
          display: flex;
          flex-direction: column;
          align-items: flex-end;
          gap: 0.4rem;
          font-size: 0.75rem;
        }

        .rc-meta__pill {
          font-size: 0.625rem;
          font-weight: 700;
          letter-spacing: 0.06em;
          text-transform: uppercase;
          color: #2963f0;
          border: 1px solid #bfd3fb;
          background: #f5f8ff;
          border-radius: 4px;
          padding: 0.25rem 0.55rem;
          margin-bottom: 0.2rem;
        }

        .rc-meta__row {
          display: flex;
          align-items: center;
          gap: 0.45rem;
        }

        .rc-meta__label {
          color: #64748b;
        }

        .rc-meta__value {
          color: #1a263b;
          font-weight: 600;
        }

        .rc-meta__ref {
          font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
          font-size: 0.6875rem;
          font-weight: 700;
          color: #2963f0;
          background: #eef3fe;
          border-radius: 4px;
          padding: 0.1rem 0.4rem;
        }

        .rc-pay {
          display: inline-flex;
          align-items: center;
          gap: 0.3rem;
          font-weight: 700;
        }

        .rc-pay--paid {
          color: #15803d;
        }

        .rc-pay--pending {
          color: #ea580c;
        }

        .rc-pay--failed {
          color: #dc2626;
        }

        .rc-pay--neutral {
          color: #475569;
        }

        /* Tracking strip */
        .rc-tracking {
          display: flex;
          align-items: center;
          gap: 1rem;
          padding: 0.85rem 1rem;
          border: 1px solid #e0e5ed;
          border-radius: 10px;
          background: #f8fafc;
        }

        .rc-tracking__text {
          display: flex;
          flex-direction: column;
          gap: 0.2rem;
          flex-shrink: 0;
        }

        .rc-tracking__label {
          font-size: 0.625rem;
          font-weight: 700;
          letter-spacing: 0.06em;
          text-transform: uppercase;
          color: #2963f0;
        }

        .rc-tracking__number {
          font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
          font-size: 1.05rem;
          font-weight: 700;
          letter-spacing: 0.03em;
          color: #1d4ed8;
        }

        .rc-barcode {
          flex: 1;
          min-width: 0;
          display: flex;
          flex-direction: column;
          gap: 0.2rem;
          padding: 0.45rem 0.65rem 0.3rem;
          background: #ffffff;
          border: 1px solid #e0e5ed;
          border-radius: 6px;
        }

        .rc-barcode__bars {
          display: flex;
          justify-content: space-between;
          height: 14px;
          overflow: hidden;
        }

        .rc-barcode__group {
          display: flex;
          gap: 3px;
          flex-shrink: 0;
        }

        .rc-barcode__group span {
          width: 2px;
          background: #1a263b;
        }

        .rc-barcode__code {
          align-self: flex-end;
          font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
          font-size: 0.5625rem;
          color: #94a3b8;
        }

        .rc-copy {
          display: inline-flex;
          align-items: center;
          gap: 0.3rem;
          flex-shrink: 0;
          padding: 0.35rem 0.65rem;
          border: 1px solid #e0e5ed;
          border-radius: 6px;
          background: #ffffff;
          color: #334155;
          font-size: 0.6875rem;
          font-weight: 600;
          cursor: pointer;
          transition: background 0.15s ease;
        }

        .rc-copy:hover {
          background: #f1f5f9;
        }

        /* Sender and recipient */
        .rc-parties {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 1rem;
        }

        .rc-party {
          border: 1px solid #e0e5ed;
          border-radius: 10px;
          background: #f8fafc;
          padding: 1rem 1.1rem;
          display: flex;
          flex-direction: column;
          gap: 0.55rem;
        }

        .rc-party__title {
          display: flex;
          align-items: center;
          gap: 0.35rem;
          font-size: 0.625rem;
          font-weight: 700;
          letter-spacing: 0.06em;
          text-transform: uppercase;
        }

        .rc-party__title--origin {
          color: #2963f0;
        }

        .rc-party__title--destination {
          color: #15803d;
        }

        .rc-party__address {
          font-size: 0.8125rem;
          font-weight: 600;
          color: #1a263b;
          line-height: 1.4;
          padding-bottom: 0.6rem;
          border-bottom: 1px solid #e0e5ed;
        }

        .rc-party__contacts {
          display: flex;
          flex-direction: column;
          gap: 0.3rem;
        }

        .rc-party__row {
          display: flex;
          align-items: center;
          gap: 0.35rem;
          flex-wrap: wrap;
          font-size: 0.6875rem;
          color: #64748b;
        }

        .rc-party__row strong {
          color: #1a263b;
          font-weight: 700;
        }

        /* Shipment breakdown */
        .rc-box {
          border: 1px solid #e0e5ed;
          border-radius: 10px;
          background: #ffffff;
          overflow: hidden;
        }

        .rc-box__title {
          display: flex;
          align-items: center;
          gap: 0.4rem;
          padding: 0.75rem 1rem;
          border-bottom: 1px solid #e0e5ed;
          font-size: 0.625rem;
          font-weight: 700;
          letter-spacing: 0.06em;
          text-transform: uppercase;
          color: #475569;
        }

        .rc-table-wrap {
          overflow-x: auto;
        }

        .rc-table {
          width: 100%;
          border-collapse: collapse;
          font-size: 0.75rem;
        }

        .rc-table th {
          text-align: left;
          padding: 0.7rem 1rem;
          font-size: 0.625rem;
          font-weight: 700;
          letter-spacing: 0.05em;
          text-transform: uppercase;
          color: #475569;
          border-bottom: 1px solid #e0e5ed;
        }

        .rc-table td {
          padding: 0.85rem 1rem;
          color: #334155;
          vertical-align: middle;
        }

        .rc-table .rc-num {
          text-align: right;
        }

        .rc-item {
          font-weight: 700;
          color: #1a263b;
        }

        .rc-item__sub {
          margin-top: 2px;
          font-size: 0.625rem;
          color: #94a3b8;
        }

        .rc-size {
          display: inline-block;
          font-size: 0.625rem;
          font-weight: 700;
          letter-spacing: 0.04em;
          color: #7c3aed;
          background: #f5f3ff;
          border: 1px solid #ddd6fe;
          border-radius: 4px;
          padding: 0.12rem 0.45rem;
        }

        .rc-amount {
          font-weight: 700;
          color: #1a263b;
          white-space: nowrap;
        }

        .rc-instructions {
          margin: 0 1rem 1rem;
          padding: 0.6rem 0.8rem;
          font-size: 0.75rem;
          color: #334155;
          background: #f8fafc;
          border: 1px solid #e0e5ed;
          border-left: 3px solid #2963f0;
          border-radius: 6px;
        }

        /* Fee calculation */
        .rc-calc {
          background: #f8fafc;
          padding: 1.1rem 1.1rem 1.25rem;
        }

        .rc-calc__heading {
          font-size: 0.625rem;
          font-weight: 700;
          letter-spacing: 0.06em;
          text-transform: uppercase;
          color: #475569;
          margin-bottom: 0.35rem;
        }

        .rc-calc__row {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          gap: 1rem;
          padding: 0.8rem 0;
        }

        .rc-calc__row + .rc-calc__row {
          border-top: 1px dashed #dbe2ea;
        }

        .rc-calc__label {
          font-size: 0.75rem;
          font-weight: 600;
          color: #1a263b;
        }

        .rc-calc__hint {
          margin-top: 2px;
          font-size: 0.625rem;
          color: #94a3b8;
        }

        .rc-calc__amount {
          font-size: 0.75rem;
          font-weight: 700;
          color: #1a263b;
          white-space: nowrap;
        }

        .rc-total {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 1rem;
          margin-top: 0.85rem;
          padding-top: 1rem;
          border-top: 2px solid #1a263b;
        }

        .rc-total__label {
          font-size: 0.75rem;
          font-weight: 800;
          letter-spacing: 0.02em;
          text-transform: uppercase;
          color: #1a263b;
        }

        .rc-total__amount {
          font-size: 1.15rem;
          font-weight: 800;
          color: #1a263b;
          white-space: nowrap;
        }

        .rc-cod {
          margin-top: 0.85rem;
          padding: 0.6rem 0.8rem;
          font-size: 0.6875rem;
          color: #92400e;
          background: #fffbeb;
          border: 1px solid #fde68a;
          border-radius: 6px;
        }

        /* Footer */
        .rc-footer {
          border-top: 1px dashed #cbd5e1;
          padding-top: 1.1rem;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 0.35rem;
          text-align: center;
        }

        .rc-footer__verified {
          display: inline-flex;
          align-items: center;
          gap: 0.3rem;
          font-size: 0.6875rem;
          font-weight: 700;
          color: #15803d;
        }

        .rc-footer p {
          margin: 0;
          max-width: 560px;
          font-size: 0.6875rem;
          line-height: 1.5;
          color: #64748b;
        }

        .rc-footer .rc-footer__support {
          font-size: 0.625rem;
          color: #94a3b8;
        }

        .rc-btn:focus-visible,
        .rc-copy:focus-visible {
          outline: 2px solid #2963f0;
          outline-offset: 2px;
        }

        @media (max-width: 768px) {
          .rc-page {
            padding: 1.25rem 1rem 2.5rem;
          }
          .rc-receipt {
            padding: 1.25rem;
          }
          .rc-meta {
            align-items: flex-start;
          }
          .rc-tracking {
            flex-wrap: wrap;
          }
          .rc-barcode {
            order: 3;
            flex-basis: 100%;
          }
          .rc-parties {
            grid-template-columns: 1fr;
          }
        }

        /* Print and "Save as PDF": only the receipt card, compacted to fit one A4 page */
        @page {
          size: A4;
          margin: 10mm;
        }

        @media print {
          aside,
          nav,
          button,
          .no-print,
          .sd-topbar,
          .customer-mobile-topbar,
          .customer-drawer-backdrop {
            display: none !important;
          }

          html,
          body,
          .customer-app-shell,
          .customer-main-content,
          .rc-page {
            background: #ffffff !important;
            margin: 0 !important;
            padding: 0 !important;
            min-height: 0 !important;
            height: auto !important;
            width: 100% !important;
            overflow: visible !important;
          }

          .rc-page * {
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }

          .rc-wrapper {
            max-width: none !important;
            gap: 0 !important;
          }

          .rc-receipt {
            max-width: none !important;
            padding: 16px 20px !important;
            gap: 11px !important;
            border: 1px solid #cbd5e1 !important;
            border-radius: 10px !important;
            box-shadow: none !important;
            break-inside: avoid;
            page-break-inside: avoid;
          }

          .rc-top {
            padding-bottom: 10px !important;
          }

          .rc-meta {
            align-items: flex-end !important;
            gap: 3px !important;
          }

          .rc-tracking {
            flex-wrap: nowrap !important;
            padding: 8px 12px !important;
          }

          .rc-barcode {
            order: 0 !important;
            flex-basis: auto !important;
          }

          .rc-parties {
            grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
            gap: 10px !important;
          }

          .rc-party {
            padding: 9px 12px !important;
            gap: 5px !important;
          }

          .rc-party__address {
            padding-bottom: 6px !important;
          }

          .rc-box__title {
            padding: 7px 12px !important;
          }

          .rc-table th {
            padding: 6px 12px !important;
          }

          .rc-table td {
            padding: 7px 12px !important;
          }

          .rc-calc {
            padding: 10px 14px 12px !important;
          }

          .rc-calc__row {
            padding: 6px 0 !important;
          }

          .rc-total {
            margin-top: 6px !important;
            padding-top: 8px !important;
          }

          .rc-footer {
            padding-top: 9px !important;
          }
        }
      `}</style>
    </div>
  );
}
