'use client';

import { useState } from 'react';
import { Coffee, Loader2, Navigation, Power, PowerOff } from 'lucide-react';
import { mapCourierProfileDto } from '@/api/services/courier.api';
import { useUpdateCourierAvailabilityMutation } from '@/hooks/api/use-courier';
import type { CourierAvailabilityStatus, CourierProfile } from '@/types/courier.types';

interface AvailabilityToggleProps {
  profile: CourierProfile;
  onChange: (updated: CourierProfile) => void;
}

export default function AvailabilityToggle({ profile, onChange }: AvailabilityToggleProps) {
  const [error, setError] = useState<string | null>(null);
  const mutation = useUpdateCourierAvailabilityMutation();

  const handleSetStatus = async (status: CourierAvailabilityStatus) => {
    if (status === profile.status) return;
    setError(null);
    try {
      const dto = await mutation.mutateAsync({
        online: status !== 'OFFLINE',
        status,
      });
      onChange(mapCourierProfileDto(dto));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update availability');
    }
  };

  const isBusy = profile.status === 'BUSY';

  return (
    <div className="cr-avail">
      <div className="cr-avail__group" role="group" aria-label="Courier availability status">
        {isBusy && (
          <span className="cr-avail__busy-tag" title="Currently executing an active route">
            <Navigation size={12} aria-hidden="true" />
            <span>On Route</span>
          </span>
        )}

        <button
          type="button"
          className={`cr-avail__btn${profile.status === 'AVAILABLE' ? ' cr-avail__btn--active-available' : ''}`}
          aria-pressed={profile.status === 'AVAILABLE'}
          disabled={mutation.isPending}
          onClick={() => handleSetStatus('AVAILABLE')}
        >
          {mutation.isPending ? (
            <Loader2 size={12} className="dispatcher-overview__refresh-icon--spinning" aria-hidden="true" />
          ) : (
            <span
              className="cr-avail__dot"
              style={{ background: profile.status === 'AVAILABLE' ? '#10b981' : '#94a3b8' }}
              aria-hidden="true"
            />
          )}
          <span>{profile.status === 'OFFLINE' ? 'Go Online' : 'Available'}</span>
        </button>

        <button
          type="button"
          className={`cr-avail__btn${profile.status === 'ON_BREAK' ? ' cr-avail__btn--active-break' : ''}`}
          aria-pressed={profile.status === 'ON_BREAK'}
          disabled={mutation.isPending}
          onClick={() => handleSetStatus('ON_BREAK')}
        >
          <Coffee size={12} aria-hidden="true" />
          <span>Break</span>
        </button>

        <button
          type="button"
          className={`cr-avail__btn${profile.status === 'OFFLINE' ? ' cr-avail__btn--active-offline' : ''}`}
          aria-pressed={profile.status === 'OFFLINE'}
          disabled={mutation.isPending}
          onClick={() => handleSetStatus('OFFLINE')}
        >
          {profile.status === 'OFFLINE' ? (
            <PowerOff size={12} aria-hidden="true" />
          ) : (
            <Power size={12} aria-hidden="true" />
          )}
          <span>Offline</span>
        </button>
      </div>

      {error && (
        <span role="alert" className="cr-avail__error">
          {error}
        </span>
      )}
    </div>
  );
}
