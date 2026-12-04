'use client';

import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, Gavel, X } from 'lucide-react';
import type { DeliveryExceptionDto } from '@/api/services/dispatch.api';
import { useDecideException } from '@/hooks/api/use-dispatch';
import {
  exceptionDecisionSchema,
  type ExceptionDecisionFormValues,
} from '@/schema/dispatch.schema';

interface ExceptionDecisionDialogProps {
  exceptionItem: DeliveryExceptionDto | null;
  onClose: () => void;
  onResolved: (updated: DeliveryExceptionDto) => void;
}

const DECISION_OPTIONS: Array<{
  value: ExceptionDecisionFormValues['decisionAction'];
  label: string;
  description: string;
}> = [
  {
    value: 'RETURN_TO_SENDER',
    label: 'Return to Sender',
    description: 'Finalize failure and initiate return transit to origin branch/sender.',
  },
  {
    value: 'RESCHEDULE_DELIVERY',
    label: 'Reschedule Final Delivery',
    description: 'Re-queue job as UNASSIGNED for a dispatcher-approved follow-up attempt.',
  },
  {
    value: 'HOLD_AT_BRANCH',
    label: 'Hold at Destination Branch',
    description: 'Hold parcel at branch counter for customer self-collection or instructions.',
  },
];

export default function ExceptionDecisionDialog({
  exceptionItem,
  onClose,
  onResolved,
}: ExceptionDecisionDialogProps) {
  const decideMutation = useDecideException();

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<ExceptionDecisionFormValues>({
    resolver: zodResolver(exceptionDecisionSchema),
    defaultValues: {
      decisionAction: 'RETURN_TO_SENDER',
      decisionReason: '',
    },
  });

  const selectedAction = watch('decisionAction');

  useEffect(() => {
    if (exceptionItem) {
      decideMutation.reset();
      reset({
        decisionAction: 'RETURN_TO_SENDER',
        decisionReason: '',
      });
    }
  }, [exceptionItem?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!exceptionItem) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !decideMutation.isPending) onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [exceptionItem, decideMutation.isPending, onClose]);

  if (!exceptionItem) return null;

  const onSubmit = handleSubmit(async (values) => {
    if (decideMutation.isPending) return;
    try {
      const updated = await decideMutation.mutateAsync({
        id: exceptionItem.id,
        payload: values,
      });
      onResolved(updated);
      onClose();
    } catch {
      // Handled via decideMutation.isError inline banner
    }
  });

  return (
    <div
      className="dispatcher-modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="exception-decision-title"
      onClick={() => !decideMutation.isPending && onClose()}
    >
      <div
        className="dispatcher-modal-content"
        style={{ maxWidth: '560px' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="dispatcher-modal-header">
          <div>
            <div className="dispatcher-modal-header-top">
              <span className="dispatcher-modal-order-tag">{exceptionItem.exceptionCode}</span>
              <span className="dispatcher-status-badge dispatcher-status-badge--danger">
                {exceptionItem.failedAttemptCount} Failed Attempts
              </span>
            </div>
            <h2 id="exception-decision-title" className="dispatcher-modal-title">
              Dispatcher Exception Decision
            </h2>
            <p className="dispatcher-modal-subtitle">
              Tracking {exceptionItem.trackingNumber} · {exceptionItem.recipientName || 'Recipient'}
            </p>
          </div>
          <button
            type="button"
            className="dispatcher-modal-close"
            onClick={onClose}
            disabled={decideMutation.isPending}
            aria-label="Close dialog"
          >
            <X size={20} />
          </button>
        </div>

        <form
          onSubmit={onSubmit}
          className="dispatcher-modal-body"
          style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}
        >
          <div
            style={{
              background: '#fef2f2',
              border: '1px solid #fecaca',
              borderRadius: '10px',
              padding: '0.8rem 1rem',
              fontSize: '0.82rem',
              lineHeight: 1.5,
              color: '#991b1b',
            }}
          >
            <strong>Latest Courier Failure:</strong>{' '}
            {exceptionItem.lastFailureReason || 'Maximum delivery retry limit reached (3/3).'}
            {exceptionItem.deliveryAddress && (
              <div style={{ color: '#7f1d1d', marginTop: '0.25rem' }}>
                Address: {exceptionItem.deliveryAddress}
              </div>
            )}
          </div>

          {decideMutation.isError && (
            <div className="dispatcher-error-banner" role="alert">
              <AlertCircle size={18} aria-hidden="true" />
              <div className="dispatcher-error-banner__body">
                <strong>Decision submission failed</strong>
                <p>
                  {decideMutation.error instanceof Error
                    ? decideMutation.error.message
                    : 'Could not submit exception decision.'}
                </p>
              </div>
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
            <span
              className="dispatcher-label"
              style={{
                display: 'block',
                fontSize: '0.82rem',
                fontWeight: 600,
                color: '#1e293b',
              }}
            >
              Select Operational Resolution <span style={{ color: '#dc2626' }}>*</span>
            </span>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
              {DECISION_OPTIONS.map((opt) => {
                const isSelected = selectedAction === opt.value;
                return (
                  <label
                    key={opt.value}
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: '0.7rem',
                      padding: '0.8rem 0.95rem',
                      borderRadius: '10px',
                      border: isSelected ? '1.5px solid #2563eb' : '1px solid #e2e8f0',
                      background: isSelected ? '#eff6ff' : '#ffffff',
                      cursor: 'pointer',
                      transition: 'border-color 0.15s ease, background-color 0.15s ease',
                    }}
                  >
                    <input
                      type="radio"
                      value={opt.value}
                      {...register('decisionAction')}
                      style={{
                        marginTop: '3px',
                        flexShrink: 0,
                        accentColor: '#2563eb',
                        cursor: 'pointer',
                      }}
                    />
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                      <div
                        style={{
                          fontSize: '0.86rem',
                          fontWeight: 700,
                          color: '#0f172a',
                          lineHeight: 1.3,
                        }}
                      >
                        {opt.label}
                      </div>
                      <div
                        style={{
                          fontSize: '0.76rem',
                          color: '#475569',
                          lineHeight: 1.4,
                        }}
                      >
                        {opt.description}
                      </div>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
            <label
              htmlFor="decision-reason"
              className="dispatcher-label"
              style={{
                display: 'block',
                fontSize: '0.82rem',
                fontWeight: 600,
                color: '#1e293b',
              }}
            >
              Audit Justification &amp; Dispatcher Notes <span style={{ color: '#dc2626' }}>*</span>
            </label>
            <textarea
              id="decision-reason"
              rows={3}
              placeholder="Document customer contact verification, branch supervisor approval, or return instruction..."
              className="dispatcher-input"
              style={{
                display: 'block',
                width: '100%',
                boxSizing: 'border-box',
                minHeight: '88px',
                padding: '0.65rem 0.85rem',
                fontSize: '0.84rem',
                lineHeight: 1.5,
                color: '#0f172a',
                backgroundColor: '#ffffff',
                border: errors.decisionReason ? '1px solid #dc2626' : '1px solid #cbd5e1',
                borderRadius: '8px',
                resize: 'vertical',
                fontFamily: 'inherit',
              }}
              {...register('decisionReason')}
            />
            {errors.decisionReason && (
              <p style={{ margin: 0, fontSize: '0.75rem', color: '#dc2626', fontWeight: 500 }}>
                {errors.decisionReason.message}
              </p>
            )}
          </div>

          <div
            className="dispatcher-modal-footer"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'flex-end',
              gap: '0.75rem',
              padding: '1rem 0 0 0',
              marginTop: '0.25rem',
              borderTop: '1px solid #e2e8f0',
              background: 'transparent',
            }}
          >
            <button
              type="button"
              className="dispatcher-modal-btn-cancel"
              onClick={onClose}
              disabled={decideMutation.isPending}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="dispatcher-btn-primary"
              disabled={decideMutation.isPending}
            >
              <Gavel size={15} aria-hidden="true" />
              <span>
                {decideMutation.isPending ? 'Recording Decision...' : 'Confirm Decision'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

