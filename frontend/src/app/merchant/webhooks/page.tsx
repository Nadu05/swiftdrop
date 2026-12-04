'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft, Radio } from 'lucide-react';

export default function MerchantWebhooksPage() {
  return (
    <div className="dispatcher-overview max-w-4xl mx-auto">
      <header className="dispatcher-overview__header">
        <div className="flex items-start gap-3.5">
          <Link
            href="/merchant/dashboard"
            aria-label="Back to merchant dashboard"
            className="mt-0.5 w-10 h-10 rounded-xl bg-white border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50 hover:border-slate-300 flex items-center justify-center shadow-xs transition-colors shrink-0"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div className="dispatcher-overview__title-group">
            <h1 className="dispatcher-overview__title">Webhook Subscriptions</h1>
            <p className="dispatcher-overview__subtitle">
              Real-time HTTP callbacks for shipment status updates and delivery milestones.
            </p>
          </div>
        </div>
      </header>

      <div className="rounded-2xl bg-blue-50 border border-blue-200 p-6 flex items-start gap-4 shadow-xs">
        <div className="p-3 rounded-xl bg-white border border-blue-200 text-blue-600 shrink-0">
          <Radio className="h-6 w-6" />
        </div>
        <div>
          <h2 className="text-base font-bold text-blue-900">Webhook Events — Coming Soon</h2>
          <p className="text-xs text-blue-800/80 mt-1 leading-relaxed">
            Configure webhook endpoints to receive instantaneous event notifications when parcels
            are picked up, reach sorting hubs, go out for delivery, or are successfully delivered
            to your customers.
          </p>
        </div>
      </div>

      <div className="rounded-2xl bg-white border border-slate-200 p-6 space-y-4 shadow-xs">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
          Supported Event Triggers
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-700">
          {[
            'order.created — Order successfully created',
            'order.pickup_assigned — Courier assigned for pickup',
            'order.picked_up — Parcel collected by courier',
            'order.in_transit — Parcel entered sorting facility',
            'order.out_for_delivery — Courier out for delivery',
            'order.delivered — Parcel successfully delivered with POD',
            'order.failed — Delivery attempt unsuccessful',
            'payment.cod_collected — Cash-on-delivery collected',
          ].map((item, idx) => (
            <div key={idx} className="flex items-start gap-2.5">
              <div className="w-1.5 h-1.5 rounded-full bg-emerald-600 mt-1.5 shrink-0" />
              <span>{item}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
