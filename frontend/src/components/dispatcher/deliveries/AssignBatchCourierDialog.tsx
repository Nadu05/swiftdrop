'use client';

import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Layers,
  Loader2,
  MapPin,
  Package,
  Truck,
  UserCheck,
  X,
} from 'lucide-react';
import {
  dispatchApi,
  type CourierProfileDto,
  type PickupBatchSummaryDto,
} from '@/api/services/dispatch.api';
import { useAssignBatchCourierMutation } from '@/hooks/api/use-dispatch';

interface AssignBatchCourierDialogProps {
  isOpen: boolean;
  batch: PickupBatchSummaryDto | null;
  onClose: () => void;
  onSuccess: (summary: PickupBatchSummaryDto) => void;
}

export default function AssignBatchCourierDialog({
  isOpen,
  batch,
  onClose,
  onSuccess,
}: AssignBatchCourierDialogProps) {
  const [couriers, setCouriers] = useState<CourierProfileDto[]>([]);
  const [loadingCouriers, setLoadingCouriers] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedCourierCode, setSelectedCourierCode] = useState<string>('');
  const [priority, setPriority] = useState<'NORMAL' | 'HIGH' | 'URGENT'>('NORMAL');
  const [notes, setNotes] = useState('');
  const [submitError, setSubmitError] = useState<string | null>(null);

  const assignBatchMutation = useAssignBatchCourierMutation();

  useEffect(() => {
    if (!isOpen || !batch) return;
    let active = true;
    setLoadingCouriers(true);
    setLoadError(null);
    setSubmitError(null);
    setSelectedCourierCode('');
    setPriority('NORMAL');
    setNotes('');

    dispatchApi
      .getCourierAvailability({
        branchId: batch.originBranchId,
        weightKg: batch.totalWeightKg,
      })
      .then((list) => {
        if (!active) return;
        setCouriers(list);
        const firstEligible = list.find((c) => c.isEligible !== false);
        if (firstEligible) {
          setSelectedCourierCode(firstEligible.courierCode || String(firstEligible.id));
        }
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(err instanceof Error ? err.message : 'Unable to load available couriers');
      })
      .finally(() => {
        if (active) setLoadingCouriers(false);
      });

    return () => {
      active = false;
    };
  }, [isOpen, batch]);

  if (!isOpen || !batch) return null;

  const eligibleCount = couriers.filter((c) => c.isEligible !== false).length;

  const handleConfirm = async () => {
    if (!selectedCourierCode) return;
    setSubmitError(null);
    try {
      const updated = await assignBatchMutation.mutateAsync({
        batchCode: batch.batchCode,
        payload: {
          courierId: selectedCourierCode,
          priority,
          notes: notes.trim() || undefined,
          reason: `Single-courier merchant batch pickup (${batch.pendingCount || batch.parcelCount} parcels, ${Number(batch.totalWeightKg).toFixed(2)} kg)`,
        },
      });
      onSuccess(updated);
      onClose();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Failed to assign courier to batch');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="assign-batch-title"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1000,
        background: 'rgba(15, 23, 42, 0.55)',
        backdropFilter: 'blur(3px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1rem',
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && !assignBatchMutation.isPending) onClose();
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '640px',
          maxHeight: '90vh',
          overflowY: 'auto',
          background: '#ffffff',
          borderRadius: '16px',
          border: '1px solid #e2e8f0',
          boxShadow: '0 20px 50px rgba(15, 23, 42, 0.25)',
        }}
      >
        {/* Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '1.15rem 1.35rem',
            borderBottom: '1px solid #e2e8f0',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '10px',
                background: '#eff6ff',
                color: '#2563eb',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Layers size={18} />
            </div>
            <div>
              <h2 id="assign-batch-title" style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: '#0f172a' }}>
                Assign 1 Courier to Merchant Batch
              </h2>
              <p style={{ margin: '0.15rem 0 0', fontSize: '0.8rem', color: '#64748b' }}>
                All {batch.pendingCount || batch.parcelCount} pending parcels in <strong>{batch.batchCode}</strong> will be assigned together.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={assignBatchMutation.isPending}
            aria-label="Close modal"
            style={{
              width: '32px',
              height: '32px',
              borderRadius: '8px',
              border: '1px solid #e2e8f0',
              background: '#ffffff',
              color: '#475569',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
          >
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <div style={{ padding: '1.2rem 1.35rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {/* Batch Summary */}
          <div
            style={{
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: '12px',
              padding: '0.9rem 1rem',
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
              gap: '0.75rem',
            }}
          >
            <div>
              <div style={{ fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase', color: '#64748b' }}>
                Merchant / Pickup
              </div>
              <div style={{ fontSize: '0.86rem', fontWeight: 700, color: '#0f172a', marginTop: '0.15rem' }}>
                {batch.merchantName || batch.senderName || 'Merchant'}
              </div>
              <div style={{ fontSize: '0.75rem', color: '#475569', display: 'flex', alignItems: 'center', gap: '0.25rem', marginTop: '0.15rem' }}>
                <MapPin size={12} />
                <span>{batch.pickupAddress}</span>
              </div>
            </div>

            <div>
              <div style={{ fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase', color: '#64748b' }}>
                Batch Load
              </div>
              <div style={{ fontSize: '0.86rem', fontWeight: 700, color: '#0f172a', marginTop: '0.15rem' }}>
                <Package size={13} style={{ display: 'inline', marginRight: '0.25rem' }} />
                {batch.pendingCount || batch.parcelCount} parcels · {Number(batch.totalWeightKg).toFixed(2)} kg total
              </div>
              <div style={{ fontSize: '0.75rem', color: '#475569', marginTop: '0.15rem' }}>
                Origin: {batch.originBranchName || 'Origin Hub'}
              </div>
            </div>
          </div>

          {submitError && (
            <div className="dispatcher-error-banner" role="alert" style={{ margin: 0 }}>
              <AlertCircle size={16} />
              <span>{submitError}</span>
            </div>
          )}

          {/* Eligible Couriers */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
              <strong style={{ fontSize: '0.85rem', color: '#0f172a' }}>
                Select Eligible Courier (checked against {Number(batch.totalWeightKg).toFixed(2)} kg total)
              </strong>
              <span style={{ fontSize: '0.75rem', color: '#64748b' }}>
                {eligibleCount} eligible / {couriers.length} branch couriers
              </span>
            </div>

            {loadingCouriers ? (
              <div style={{ padding: '1.5rem', textAlign: 'center', color: '#64748b', fontSize: '0.85rem' }}>
                <Loader2 size={18} className="animate-spin" style={{ display: 'inline', marginRight: '0.4rem' }} />
                Checking branch courier vehicle capacity…
              </div>
            ) : loadError ? (
              <div className="dispatcher-error-banner" role="alert" style={{ margin: 0 }}>
                <AlertCircle size={16} />
                <span>{loadError}</span>
              </div>
            ) : couriers.length === 0 ? (
              <div style={{ padding: '1.25rem', textAlign: 'center', color: '#64748b', fontSize: '0.84rem', border: '1px dashed #cbd5e1', borderRadius: '10px' }}>
                No couriers registered for this branch.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', maxHeight: '240px', overflowY: 'auto' }}>
                {couriers.map((courier) => {
                  const code = courier.courierCode || String(courier.id);
                  const eligible = courier.isEligible !== false;
                  const isSelected = selectedCourierCode === code;
                  return (
                    <button
                      key={code}
                      type="button"
                      disabled={!eligible}
                      onClick={() => setSelectedCourierCode(code)}
                      style={{
                        textAlign: 'left',
                        padding: '0.75rem 0.9rem',
                        borderRadius: '11px',
                        border: isSelected ? '2px solid #2563eb' : '1px solid #e2e8f0',
                        background: !eligible ? '#f8fafc' : isSelected ? '#eff6ff' : '#ffffff',
                        opacity: eligible ? 1 : 0.62,
                        cursor: eligible ? 'pointer' : 'not-allowed',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '0.75rem',
                      }}
                    >
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                          <strong style={{ fontSize: '0.88rem', color: '#0f172a' }}>{courier.name}</strong>
                          <span style={{ fontSize: '0.74rem', fontFamily: 'monospace', color: '#475569' }}>
                            {code}
                          </span>
                          <span className="dispatcher-status-badge dispatcher-status-badge--info" style={{ fontSize: '0.7rem' }}>
                            <Truck size={11} style={{ marginRight: '0.2rem' }} />
                            {courier.vehicleType}
                          </span>
                        </div>
                        <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.2rem' }}>
                          Stops: {courier.activeDeliveries}/{courier.maxCapacity} · {courier.zone || courier.branchName}
                        </div>
                        {!eligible && courier.ineligibilityReason && (
                          <div style={{ fontSize: '0.73rem', color: '#dc2626', fontWeight: 600, marginTop: '0.2rem' }}>
                            {courier.ineligibilityReason}
                          </div>
                        )}
                      </div>

                      {isSelected && <CheckCircle2 size={18} style={{ color: '#2563eb', flexShrink: 0 }} />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Priority & Notes */}
          <div style={{ display: 'grid', gridTemplateColumns: '160px minmax(0, 1fr)', gap: '0.75rem' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#334155', marginBottom: '0.25rem' }}>
                Priority
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as 'NORMAL' | 'HIGH' | 'URGENT')}
                style={{
                  width: '100%',
                  height: '36px',
                  borderRadius: '8px',
                  border: '1px solid #cbd5e1',
                  padding: '0 0.6rem',
                  fontSize: '0.83rem',
                }}
              >
                <option value="NORMAL">Normal</option>
                <option value="HIGH">High</option>
                <option value="URGENT">Urgent</option>
              </select>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#334155', marginBottom: '0.25rem' }}>
                Dispatcher Notes (Optional)
              </label>
              <input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Collect all parcels at loading bay B"
                style={{
                  width: '100%',
                  height: '36px',
                  borderRadius: '8px',
                  border: '1px solid #cbd5e1',
                  padding: '0 0.7rem',
                  fontSize: '0.83rem',
                }}
              />
            </div>
          </div>
        </div>

        {/* Footer */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'flex-end',
            gap: '0.6rem',
            padding: '0.95rem 1.35rem',
            borderTop: '1px solid #e2e8f0',
            background: '#f8fafc',
            borderRadius: '0 0 16px 16px',
          }}
        >
          <button
            type="button"
            className="dispatcher-action-btn-secondary"
            onClick={onClose}
            disabled={assignBatchMutation.isPending}
          >
            Cancel
          </button>
          <button
            type="button"
            className="dispatcher-btn-primary"
            disabled={!selectedCourierCode || assignBatchMutation.isPending}
            onClick={handleConfirm}
          >
            {assignBatchMutation.isPending ? (
              <>
                <Loader2 size={14} className="animate-spin" />
                <span>Assigning Batch…</span>
              </>
            ) : (
              <>
                <UserCheck size={14} />
                <span>Assign Courier to All {batch.pendingCount || batch.parcelCount} Parcels</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
