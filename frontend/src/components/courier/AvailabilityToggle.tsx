'use client';

import { useState } from 'react';
import { Coffee, Loader2, Navigation, Power, PowerOff } from 'lucide-react';
import { mapCourierProfileDto } from '@/api/services/courier.api';
import { useUpdateCourierAvailabilityMutation } from '@/hooks/api/use-courier';
import type { CourierAvailabilityStatus, CourierProfile } from '@/types/courier.types';

interface AvailabilityToggleProps {
  profile: CourierProfile;
  /** Jobs the courier has accepted or picked up; used to warn before going offline. */
  activeJobCount?: number;
  onChange: (updated: CourierProfile) => void;
}

export default function AvailabilityToggle({
  profile,
  activeJobCount = 0,
  onChange,
}: AvailabilityToggleProps) {
  const [error, setError] = useState<string | null>(null);
  const [pendingStatus, setPendingStatus] = useState<CourierAvailabilityStatus | null>(null);
  const mutation = useUpdateCourierAvailabilityMutation();

  // BUSY is set by Dispatch while the courier is on a route; it counts as "online".
  const isOnRoute = profile.status === 'BUSY';
  const isOnlineState = profile.status === 'AVAILABLE' || isOnRoute;

  const handleSetStatus = async (status: CourierAvailabilityStatus) => {
    if (status === profile.status || (status === 'AVAILABLE' && isOnRoute)) return;

    if (status === 'OFFLINE' && activeJobCount > 0) {
      const jobsWord = activeJobCount === 1 ? '1 delivery' : `${activeJobCount} deliveries`;
      const confirmed = window.confirm(
        `You still have ${jobsWord} in progress. Go offline anyway?`
      );
      if (!confirmed) return;
    }

    setError(null);
    setPendingStatus(status);
    try {
      const dto = await mutation.mutateAsync({
        online: status !== 'OFFLINE',
        status,
      });
      onChange(mapCourierProfileDto(dto));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update your status');
    } finally {
      setPendingStatus(null);
    }
  };

  const spinner = (
    <Loader2 size={12} className="dispatcher-overview__refresh-icon--spinning" aria-hidden="true" />
  );

  return (
    <div className="cr-avail">
      <div className="cr-avail__group" role="group" aria-label="Your availability">
        <button
          type="button"
          className={`cr-avail__btn${
            isOnRoute
              ? ' cr-avail__btn--active-route'
              : profile.status === 'AVAILABLE'
              ? ' cr-avail__btn--active-available'
              : ''
          }`}
          aria-pressed={isOnlineState}
          disabled={mutation.isPending}
          onClick={() => handleSetStatus('AVAILABLE')}
          title={isOnRoute ? 'You are on a delivery route' : undefined}
        >
          {pendingStatus === 'AVAILABLE' ? (
            spinner
          ) : isOnRoute ? (
            <Navigation size={12} aria-hidden="true" />
          ) : (
            <span
              className={`cr-avail__dot${isOnlineState ? ' cr-avail__dot--on' : ''}`}
              aria-hidden="true"
            />
          )}
          <span>
            {isOnRoute ? 'On route' : profile.status === 'OFFLINE' ? 'Go online' : 'Available'}
          </span>
        </button>

        <button
          type="button"
          className={`cr-avail__btn${profile.status === 'ON_BREAK' ? ' cr-avail__btn--active-break' : ''}`}
          aria-pressed={profile.status === 'ON_BREAK'}
          disabled={mutation.isPending}
          onClick={() => handleSetStatus('ON_BREAK')}
        >
          {pendingStatus === 'ON_BREAK' ? spinner : <Coffee size={12} aria-hidden="true" />}
          <span>Break</span>
        </button>

        <button
          type="button"
          className={`cr-avail__btn${profile.status === 'OFFLINE' ? ' cr-avail__btn--active-offline' : ''}`}
          aria-pressed={profile.status === 'OFFLINE'}
          disabled={mutation.isPending}
          onClick={() => handleSetStatus('OFFLINE')}
        >
          {pendingStatus === 'OFFLINE' ? (
            spinner
          ) : profile.status === 'OFFLINE' ? (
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
