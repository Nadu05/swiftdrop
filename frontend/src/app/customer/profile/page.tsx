'use client';

import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { updateProfileSchema, type UpdateProfileFormValues } from '@/schema/user.schema';
import { useUserProfile, useUpdateProfile } from '@/hooks/api/use-user';
import { getApiErrorMessage } from '@/api/services/auth.api';
import {
  User as UserIcon,
  Mail,
  Phone,
  ShieldCheck,
  Calendar,
  CheckCircle2,
  AlertCircle,
  Save,
  Loader2,
  Check,
} from 'lucide-react';

/**
 * Customer "My Profile" page
 * Route: /customer/profile (sidebar "My Profile" tab)
 *
 * Same content as the top-bar "My Profile" page (/profile): profile overview, personal details
 * form (full name, read-only email, phone), member-since / user ID, and Save Changes through the
 * Identity Service (GET/PUT /api/v1/users/me). Styled in the light customer-portal theme.
 */
export default function CustomerProfilePage() {
  const { data: profile, isLoading, error: fetchError } = useUserProfile();
  const updateMutation = useUpdateProfile();

  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<UpdateProfileFormValues>({
    resolver: zodResolver(updateProfileSchema),
    defaultValues: {
      fullName: '',
      phone: '',
    },
  });

  // Populate form once profile loads
  useEffect(() => {
    if (profile) {
      reset({
        fullName: profile.fullName || '',
        phone: profile.phone || '',
      });
    }
  }, [profile, reset]);

  const onSubmit = async (values: UpdateProfileFormValues) => {
    setStatusMessage(null);
    try {
      await updateMutation.mutateAsync(values);
      setStatusMessage({ type: 'success', text: 'Profile updated successfully!' });
      setTimeout(() => setStatusMessage(null), 4000);
    } catch (err) {
      setStatusMessage({ type: 'error', text: getApiErrorMessage(err) });
    }
  };

  const isPending = isSubmitting || updateMutation.isPending;
  const isActive = profile?.accountStatus === 'ACTIVE';

  return (
    <div className="cp-page">
      <div className="cp-wrapper">
        {isLoading ? (
          <div className="cp-loading" role="status">
            <Loader2 size={32} className="cp-spin" />
          </div>
        ) : fetchError || !profile ? (
          <div className="cp-error" role="alert">
            <div className="cp-error__title">
              <AlertCircle size={20} />
              <h3>Failed to load profile</h3>
            </div>
            <p>{getApiErrorMessage(fetchError)}</p>
          </div>
        ) : (
          <>
            {/* Header */}
            <div className="cp-header">
              <h1 className="cp-header__title">User Profile</h1>
              <p className="cp-header__subtitle">Manage your personal information, roles, and account identity</p>
            </div>

            {/* Profile Overview Card */}
            <div className="cp-card cp-overview">
              <div className="cp-overview__identity">
                <div className="cp-avatar">{profile.fullName.charAt(0).toUpperCase()}</div>
                <div>
                  <div className="cp-overview__name-row">
                    <h2 className="cp-overview__name">{profile.fullName}</h2>
                    <span className={`cp-status${isActive ? '' : ' cp-status--inactive'}`}>{profile.accountStatus}</span>
                  </div>
                  <p className="cp-overview__email">{profile.email}</p>
                </div>
              </div>

              {/* Roles & Verification badges */}
              <div className="cp-overview__meta">
                <div className="cp-roles">
                  {profile.roles?.map((role) => (
                    <span key={role} className="cp-role">
                      <ShieldCheck size={13} />
                      {role}
                    </span>
                  ))}
                </div>
                <span className={`cp-verified${profile.emailVerified ? '' : ' cp-verified--no'}`}>
                  {profile.emailVerified ? (
                    <>
                      <CheckCircle2 size={13} />
                      Email verified
                    </>
                  ) : (
                    <>
                      <AlertCircle size={13} />
                      Email unverified
                    </>
                  )}
                </span>
              </div>
            </div>

            {/* Status banner */}
            {statusMessage && (
              <div role="alert" className={`cp-banner cp-banner--${statusMessage.type}`}>
                {statusMessage.type === 'success' ? <Check size={18} /> : <AlertCircle size={18} />}
                <span>{statusMessage.text}</span>
              </div>
            )}

            {/* Edit Profile Form */}
            <div className="cp-card cp-form-card">
              <h3 className="cp-card__title">Personal Details</h3>

              <form onSubmit={handleSubmit(onSubmit)} className="cp-form">
                {/* Full Name */}
                <div>
                  <label className="cp-label" htmlFor="cp-fullName">
                    Full Name
                  </label>
                  <div className="cp-input-wrap">
                    <input
                      id="cp-fullName"
                      type="text"
                      {...register('fullName')}
                      placeholder="Your full name"
                      className={`cp-input${errors.fullName ? ' cp-input--error' : ''}`}
                    />
                    <span className="cp-input-icon">
                      <UserIcon size={16} />
                    </span>
                  </div>
                  {errors.fullName && <p className="cp-error-text">{errors.fullName.message}</p>}
                </div>

                {/* Email (Read-only) */}
                <div>
                  <label className="cp-label" htmlFor="cp-email">
                    Email Address <span className="cp-label__hint">(Managed via security)</span>
                  </label>
                  <div className="cp-input-wrap">
                    <input id="cp-email" type="email" value={profile.email} readOnly disabled className="cp-input cp-input--readonly" />
                    <span className="cp-input-icon">
                      <Mail size={16} />
                    </span>
                  </div>
                  <p className="cp-help">Email address cannot be changed directly from profile.</p>
                </div>

                {/* Phone */}
                <div>
                  <label className="cp-label" htmlFor="cp-phone">
                    Phone Number
                  </label>
                  <div className="cp-input-wrap">
                    <input
                      id="cp-phone"
                      type="tel"
                      {...register('phone')}
                      placeholder="+1234567890"
                      className={`cp-input${errors.phone ? ' cp-input--error' : ''}`}
                    />
                    <span className="cp-input-icon">
                      <Phone size={16} />
                    </span>
                  </div>
                  {errors.phone && <p className="cp-error-text">{errors.phone.message}</p>}
                </div>

                {/* Metadata Grid */}
                <div className="cp-meta-grid">
                  <div>
                    <span className="cp-meta__label">MEMBER SINCE</span>
                    <div className="cp-meta__value">
                      <Calendar size={14} className="cp-meta__icon" />
                      <span>
                        {new Date(profile.createdAt).toLocaleDateString(undefined, {
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric',
                        })}
                      </span>
                    </div>
                  </div>
                  <div>
                    <span className="cp-meta__label">USER ID</span>
                    <span className="cp-meta__value cp-meta__value--mono">{profile.userId}</span>
                  </div>
                </div>

                {/* Save Button */}
                <div className="cp-actions">
                  <button type="submit" disabled={isPending || !isDirty} className="cp-btn">
                    {isPending ? (
                      <>
                        <Loader2 size={16} className="cp-spin" />
                        <span>Saving...</span>
                      </>
                    ) : (
                      <>
                        <Save size={16} />
                        <span>Save Changes</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </>
        )}
      </div>

      <style jsx global>{`
        /* Customer portal theme: Head Office font and type scale */
        .cp-page {
          width: 100%;
          min-height: calc(100vh - 56px);
          background: #f4f7fb;
          padding: 1.75rem 2rem 3rem;
          box-sizing: border-box;
          font-family: '42dot Sans', 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif;
          color: #1a263b;
        }
        .cp-page button,
        .cp-page input {
          font-family: inherit;
        }
        .cp-wrapper {
          max-width: 800px;
          margin: 0 auto;
          display: flex;
          flex-direction: column;
          gap: 1.5rem;
        }

        .cp-loading {
          display: flex;
          align-items: center;
          justify-content: center;
          min-height: 60vh;
          color: #2963f0;
        }
        .cp-error {
          padding: 1.5rem;
          background: #fef2f2;
          border: 1px solid #fecaca;
          border-radius: 12px;
        }
        .cp-error__title {
          display: flex;
          align-items: center;
          gap: 0.75rem;
          color: #dc2626;
        }
        .cp-error__title h3 {
          margin: 0;
          font-size: 0.95rem;
          font-weight: 700;
        }
        .cp-error p {
          margin: 0.5rem 0 0;
          font-size: 0.85rem;
          color: #64748b;
        }

        /* Header */
        .cp-header__title {
          margin: 0;
          font-size: 1.75rem;
          font-weight: 800;
          letter-spacing: -0.025em;
          line-height: 1.2;
          color: #1a263b;
        }
        .cp-header__subtitle {
          margin: 0.3rem 0 0;
          font-size: 0.875rem;
          color: #64748b;
        }

        /* Cards */
        .cp-card {
          background: #ffffff;
          border: 1px solid #e0e5ed;
          border-radius: 12px;
          box-shadow: 0 1px 3px rgba(15, 23, 42, 0.03);
        }
        .cp-card__title {
          margin: 0 0 1.35rem;
          font-size: 1.05rem;
          font-weight: 700;
          color: #1a263b;
        }

        /* Overview */
        .cp-overview {
          padding: 1.5rem 1.75rem;
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 1.25rem;
        }
        .cp-overview__identity {
          display: flex;
          align-items: center;
          gap: 1.1rem;
        }
        .cp-avatar {
          width: 60px;
          height: 60px;
          border-radius: 50%;
          background: #e8f0fe;
          color: #2963f0;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 1.4rem;
          font-weight: 800;
          flex-shrink: 0;
        }
        .cp-overview__name-row {
          display: flex;
          align-items: center;
          gap: 0.65rem;
          flex-wrap: wrap;
        }
        .cp-overview__name {
          margin: 0;
          font-size: 1.25rem;
          font-weight: 800;
          color: #1a263b;
        }
        .cp-status {
          padding: 2px 8px;
          border-radius: 9999px;
          background: #ecfdf5;
          color: #15803d;
          font-size: 0.7rem;
          font-weight: 700;
        }
        .cp-status--inactive {
          background: #fef2f2;
          color: #dc2626;
        }
        .cp-overview__email {
          margin: 0.2rem 0 0;
          font-size: 0.85rem;
          color: #64748b;
        }
        .cp-overview__meta {
          display: flex;
          flex-direction: column;
          align-items: flex-end;
          gap: 0.5rem;
        }
        .cp-roles {
          display: flex;
          gap: 0.4rem;
          flex-wrap: wrap;
        }
        .cp-role {
          display: inline-flex;
          align-items: center;
          gap: 0.3rem;
          padding: 0.25rem 0.6rem;
          border-radius: 6px;
          background: #eff6ff;
          border: 1px solid #bfdbfe;
          color: #1d4ed8;
          font-size: 0.72rem;
          font-weight: 700;
        }
        .cp-verified {
          display: inline-flex;
          align-items: center;
          gap: 0.35rem;
          font-size: 0.75rem;
          font-weight: 600;
          color: #16a34a;
        }
        .cp-verified--no {
          color: #d97706;
        }

        /* Status banner */
        .cp-banner {
          display: flex;
          align-items: center;
          gap: 0.6rem;
          padding: 0.85rem 1.25rem;
          border-radius: 10px;
          font-size: 0.85rem;
          font-weight: 600;
        }
        .cp-banner--success {
          background: #ecfdf5;
          border: 1px solid #a7f3d0;
          color: #15803d;
        }
        .cp-banner--error {
          background: #fef2f2;
          border: 1px solid #fecaca;
          color: #dc2626;
        }

        /* Form */
        .cp-form-card {
          padding: 1.75rem;
        }
        .cp-form {
          display: flex;
          flex-direction: column;
          gap: 1.35rem;
        }
        .cp-label {
          display: block;
          margin-bottom: 0.4rem;
          font-size: 0.8125rem;
          font-weight: 600;
          color: #334155;
        }
        .cp-label__hint {
          color: #94a3b8;
          font-weight: 400;
        }
        .cp-input-wrap {
          position: relative;
        }
        .cp-input {
          width: 100%;
          box-sizing: border-box;
          padding: 0.7rem 0.85rem 0.7rem 2.5rem;
          background: #ffffff;
          border: 1px solid #e0e5ed;
          border-radius: 10px;
          color: #0f172a;
          font-size: 0.875rem;
          outline: none;
          transition: border-color 0.15s, box-shadow 0.15s;
        }
        .cp-input:focus {
          border-color: #2963f0;
          box-shadow: 0 0 0 3px rgba(41, 99, 240, 0.15);
        }
        .cp-input--error {
          border-color: #fca5a5;
        }
        .cp-input--readonly {
          background: #f8fafc;
          color: #64748b;
          cursor: not-allowed;
        }
        .cp-input-icon {
          position: absolute;
          left: 0.85rem;
          top: 50%;
          transform: translateY(-50%);
          display: flex;
          align-items: center;
          color: #94a3b8;
          pointer-events: none;
        }
        .cp-help {
          margin: 0.35rem 0 0;
          font-size: 0.75rem;
          color: #64748b;
        }
        .cp-error-text {
          margin: 0.35rem 0 0;
          font-size: 0.75rem;
          color: #dc2626;
        }

        .cp-meta-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
          gap: 1rem;
          padding: 1rem 1.1rem;
          background: #f8fafc;
          border: 1px solid #e2e8f0;
          border-radius: 10px;
        }
        .cp-meta__label {
          display: block;
          font-size: 0.7rem;
          font-weight: 700;
          letter-spacing: 0.05em;
          color: #64748b;
        }
        .cp-meta__value {
          display: flex;
          align-items: center;
          gap: 0.4rem;
          margin-top: 0.25rem;
          font-size: 0.85rem;
          font-weight: 600;
          color: #1a263b;
        }
        .cp-meta__value--mono {
          font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
          font-size: 0.78rem;
          font-weight: 500;
          word-break: break-all;
        }
        .cp-meta__icon {
          color: #2963f0;
        }

        .cp-actions {
          display: flex;
          justify-content: flex-end;
          margin-top: 0.25rem;
        }
        .cp-btn {
          display: inline-flex;
          align-items: center;
          gap: 0.5rem;
          padding: 0.65rem 1.5rem;
          background: #2963f0;
          color: #ffffff;
          border: none;
          border-radius: 10px;
          font-size: 0.8125rem;
          font-weight: 600;
          cursor: pointer;
          box-shadow: 0 2px 6px rgba(37, 99, 235, 0.22);
          transition: background 0.15s;
        }
        .cp-btn:hover:not(:disabled) {
          background: #1d4ed8;
        }
        .cp-btn:disabled {
          opacity: 0.5;
          cursor: not-allowed;
          box-shadow: none;
        }

        .cp-spin {
          animation: cp-spin 0.8s linear infinite;
        }
        @keyframes cp-spin {
          to {
            transform: rotate(360deg);
          }
        }

        @media (max-width: 992px) {
          .cp-page {
            padding: 1.25rem 1.5rem 2.5rem;
          }
        }
        @media (max-width: 640px) {
          .cp-page {
            padding: 1rem 1rem 2rem;
          }
          .cp-overview__meta {
            align-items: flex-start;
          }
          .cp-form-card {
            padding: 1.35rem 1.15rem;
          }
        }
      `}</style>
    </div>
  );
}
