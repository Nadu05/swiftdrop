'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Clock,
  Copy,
  KeyRound,
  RefreshCw,
  ShieldCheck,
  Terminal,
  X,
  XCircle,
} from 'lucide-react';
import { useAuthStore } from '@/store/auth.store';
import {
  listMyOAuthClients,
  listMyOAuthHistory,
  rotateMyOAuthClient,
  revokeMyOAuthClient,
  ALL_MERCHANT_OAUTH_SCOPES,
  type OAuthClientDto,
  type OAuthClientProvisionedDto,
  type OAuthCredentialHistoryDto,
} from '@/api/services/oauth.api';

type GuideLang = 'curl' | 'node' | 'python';

function formatDateTime(val?: string | null): string {
  if (!val) return 'Never';
  const parsed = new Date(val);
  if (Number.isNaN(parsed.getTime())) return val;
  return parsed.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getClientStatusModifier(status: string): string {
  const s = (status || '').toUpperCase();
  if (s === 'ACTIVE') return 'merchant-api-status--active';
  if (s === 'REVOKED') return 'merchant-api-status--revoked';
  return 'merchant-api-status--suspended';
}

function getHistoryActionModifier(action: string): string {
  const a = (action || '').toUpperCase();
  if (a.includes('PROVISION')) return 'merchant-api-history__action-badge--provisioned';
  if (a.includes('ROTAT')) return 'merchant-api-history__action-badge--rotated';
  if (a.includes('REVOK')) return 'merchant-api-history__action-badge--revoked';
  return '';
}

export default function MerchantApiCredentialsPage() {
  const user = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();

  const [revealedCredential, setRevealedCredential] = useState<OAuthClientProvisionedDto | null>(
    null
  );
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [guideLang, setGuideLang] = useState<GuideLang>('curl');
  const [rotateTarget, setRotateTarget] = useState<OAuthClientDto | null>(null);
  const [revokeTarget, setRevokeTarget] = useState<OAuthClientDto | null>(null);
  const [revokeReason, setRevokeReason] = useState('');

  const {
    data: clients = [],
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useQuery<OAuthClientDto[]>({
    queryKey: ['merchant', 'oauth-clients', user?.userId],
    queryFn: () => listMyOAuthClients(),
    enabled: !!user?.userId,
    retry: false,
  });

  const { data: history = [] } = useQuery<OAuthCredentialHistoryDto[]>({
    queryKey: ['merchant', 'oauth-history', user?.userId],
    queryFn: () => listMyOAuthHistory(),
    enabled: !!user?.userId,
    retry: false,
  });

  const rotateMutation = useMutation({
    mutationFn: (id: number) => rotateMyOAuthClient(id),
    onSuccess: (provisioned) => {
      setRotateTarget(null);
      setRevealedCredential(provisioned);
      void queryClient.invalidateQueries({ queryKey: ['merchant', 'oauth-clients'] });
      void queryClient.invalidateQueries({ queryKey: ['merchant', 'oauth-history'] });
    },
  });

  const revokeMutation = useMutation({
    mutationFn: ({ id, reason }: { id: number; reason?: string }) =>
      revokeMyOAuthClient(id, reason),
    onSuccess: () => {
      setRevokeTarget(null);
      setRevokeReason('');
      void queryClient.invalidateQueries({ queryKey: ['merchant', 'oauth-clients'] });
      void queryClient.invalidateQueries({ queryKey: ['merchant', 'oauth-history'] });
    },
  });

  useEffect(() => {
    if (!rotateTarget && !revokeTarget) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (rotateTarget && !rotateMutation.isPending) {
        setRotateTarget(null);
      }
      if (revokeTarget && !revokeMutation.isPending) {
        setRevokeTarget(null);
        setRevokeReason('');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [rotateTarget, revokeTarget, rotateMutation.isPending, revokeMutation.isPending]);

  const handleCopy = async (label: string, value: string) => {
    if (!navigator.clipboard?.writeText) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(label);
      setTimeout(() => setCopiedField((prev) => (prev === label ? null : prev)), 2000);
    } catch {
      // Ignore clipboard permission errors without falsely showing copied state
    }
  };

  const activeClientsCount = clients.filter((c) => c.status === 'ACTIVE').length;
  const activeClient = clients.find((c) => c.status === 'ACTIVE') || clients[0] || null;
  const sampleClientId = activeClient?.clientId || '<YOUR_CLIENT_ID>';
  const defaultGatewayBase = (
    process.env.NEXT_PUBLIC_API_GATEWAY_URL || 'http://localhost:8080'
  ).replace(/\/$/, '');
  const tokenEndpoint = activeClient?.tokenEndpoint || `${defaultGatewayBase}/oauth2/token`;
  const scopeCount = activeClient?.scopes?.length ?? ALL_MERCHANT_OAUTH_SCOPES.length;

  const curlTokenSnippet = `curl -X POST "${tokenEndpoint}" \\
  -u "${sampleClientId}:<YOUR_CLIENT_SECRET>" \\
  -H "Content-Type: application/x-www-form-urlencoded" \\
  -d "grant_type=client_credentials&scope=merchant:orders:read merchant:orders:write"`;

  const nodeTokenSnippet = `const credentials = Buffer.from("${sampleClientId}:<YOUR_CLIENT_SECRET>").toString("base64");

const response = await fetch("${tokenEndpoint}", {
  method: "POST",
  headers: {
    Authorization: \`Basic \${credentials}\`,
    "Content-Type": "application/x-www-form-urlencoded",
  },
  body: new URLSearchParams({
    grant_type: "client_credentials",
    scope: "merchant:orders:read merchant:orders:write",
  }),
});

const { access_token, expires_in } = await response.json();`;

  const pythonTokenSnippet = `import requests

response = requests.post(
    "${tokenEndpoint}",
    auth=("${sampleClientId}", "<YOUR_CLIENT_SECRET>"),
    data={
        "grant_type": "client_credentials",
        "scope": "merchant:orders:read merchant:orders:write",
    },
    timeout=10,
)
response.raise_for_status()
access_token = response.json()["access_token"]`;

  const activeSnippet =
    guideLang === 'curl'
      ? curlTokenSnippet
      : guideLang === 'node'
        ? nodeTokenSnippet
        : pythonTokenSnippet;

  return (
    <div className="merchant-api-page">
      {/* Header */}
      <header className="merchant-create-header">
        <div className="merchant-create-header__left">
          <Link
            href="/merchant/dashboard"
            aria-label="Back to merchant dashboard"
            className="merchant-create-back-btn"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <h1 className="merchant-create-title">OAuth 2.0 API Credentials</h1>
            <p className="merchant-create-subtitle">
              Machine-to-machine OAuth 2.0 Client Credentials for your approved merchant
              integrations.
            </p>
          </div>
        </div>

        <div className="merchant-page-header__actions">
          <button
            type="button"
            onClick={() => refetch()}
            disabled={isFetching}
            className="merchant-secondary-btn"
          >
            <RefreshCw
              size={15}
              className={isFetching ? 'animate-spin' : ''}
              aria-hidden="true"
            />
            <span>{isFetching ? 'Refreshing…' : 'Refresh'}</span>
          </button>
        </div>
      </header>

      {/* 3-Column Overview Strip */}
      {!isLoading && !isError && (
        <section className="merchant-loc-kpi-grid" aria-label="OAuth API overview">
          <div className="merchant-loc-kpi">
            <div className="merchant-loc-kpi__content">
              <span className="merchant-loc-kpi__label">Active OAuth Clients</span>
              <span className="merchant-loc-kpi__value merchant-loc-kpi__value--blue">
                {activeClientsCount}
              </span>
              <span className="merchant-loc-kpi__sub">
                {clients.length} total provisioned {clients.length === 1 ? 'client' : 'clients'}
              </span>
            </div>
            <div className="merchant-loc-kpi__icon merchant-loc-kpi__icon--blue">
              <KeyRound className="h-5 w-5" />
            </div>
          </div>

          <div className="merchant-loc-kpi">
            <div className="merchant-loc-kpi__content">
              <span className="merchant-loc-kpi__label">Authorized Scopes</span>
              <span className="merchant-loc-kpi__value merchant-loc-kpi__value--emerald">
                {scopeCount}
              </span>
              <span className="merchant-loc-kpi__sub">3600s short-lived JWT TTL</span>
            </div>
            <div className="merchant-loc-kpi__icon merchant-loc-kpi__icon--emerald">
              <ShieldCheck className="h-5 w-5" />
            </div>
          </div>

          <div className="merchant-loc-kpi">
            <div className="merchant-loc-kpi__content">
              <span className="merchant-loc-kpi__label">OAuth 2.0 Token Endpoint</span>
              <div className="merchant-api-endpoint-row">
                <span className="merchant-api-endpoint-text" title={tokenEndpoint}>
                  {tokenEndpoint}
                </span>
                <button
                  type="button"
                  onClick={() => handleCopy('endpoint-kpi', tokenEndpoint)}
                  className="merchant-api-endpoint-copy"
                  title="Copy Token Endpoint"
                  aria-label="Copy OAuth token endpoint"
                >
                  {copiedField === 'endpoint-kpi' ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
              <span className="merchant-loc-kpi__sub">client_credentials grant</span>
            </div>
            <div className="merchant-loc-kpi__icon merchant-loc-kpi__icon--amber">
              <Terminal className="h-5 w-5" />
            </div>
          </div>
        </section>
      )}

      {/* One-Time Revealed Secret Banner */}
      {revealedCredential && (
        <section
          className="merchant-api-secret-banner"
          role="region"
          aria-label="Newly generated client secret"
        >
          <div className="merchant-api-secret-banner__top">
            <div className="merchant-api-secret-banner__title-group">
              <ShieldCheck className="h-5 w-5 shrink-0" />
              <h2 className="merchant-api-secret-banner__title">
                New Client Secret Generated — Copy Now (Shown Once Only)
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setRevealedCredential(null)}
              aria-label="Dismiss revealed secret"
              className="merchant-api-secret-banner__dismiss"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <p className="merchant-api-secret-banner__desc">
            Store this secret securely in your backend vault or environment variables. SwiftDrop
            hashes all secrets with BCrypt and will never display this value again.
          </p>
          <div className="merchant-api-secret-banner__grid">
            <div className="merchant-api-secret-banner__field">
              <span className="merchant-api-secret-banner__label">Client ID</span>
              <div className="merchant-api-secret-banner__value-row">
                <code className="merchant-api-secret-banner__code">
                  {revealedCredential.clientId}
                </code>
                <button
                  type="button"
                  onClick={() => handleCopy('cid', revealedCredential.clientId)}
                  className="merchant-api-endpoint-copy"
                  title="Copy Client ID"
                >
                  {copiedField === 'cid' ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            </div>

            <div className="merchant-api-secret-banner__field merchant-api-secret-banner__field--highlight">
              <span className="merchant-api-secret-banner__label">Client Secret (One-Time)</span>
              <div className="merchant-api-secret-banner__value-row">
                <code className="merchant-api-secret-banner__code merchant-api-secret-banner__code--secret">
                  {revealedCredential.clientSecret}
                </code>
                <button
                  type="button"
                  onClick={() => handleCopy('csec', revealedCredential.clientSecret)}
                  className="merchant-api-endpoint-copy"
                  title="Copy Client Secret"
                >
                  {copiedField === 'csec' ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* OAuth Clients List */}
      {isLoading ? (
        <div className="merchant-surface-card merchant-state-panel">
          <div className="merchant-state-panel__icon">
            <RefreshCw className="h-6 w-6 animate-spin" />
          </div>
          <h2 className="merchant-state-panel__title">Loading OAuth 2.0 Credentials…</h2>
          <p className="merchant-state-panel__desc">
            Fetching your merchant OAuth 2.0 client registrations and credential audit history.
          </p>
        </div>
      ) : isError ? (
        <div className="merchant-surface-card merchant-state-panel">
          <div className="merchant-state-panel__icon merchant-state-panel__icon--warning">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <h2 className="merchant-state-panel__title">Unable to Load OAuth Credentials</h2>
          <p className="merchant-state-panel__desc">
            {(error as Error)?.message ||
              'Identity Service OAuth endpoint is temporarily unavailable.'}
          </p>
          <button type="button" onClick={() => refetch()} className="merchant-primary-btn">
            <RefreshCw className="h-4 w-4" />
            <span>Try Again</span>
          </button>
        </div>
      ) : clients.length === 0 ? (
        <div className="merchant-surface-card merchant-state-panel">
          <div className="merchant-state-panel__icon">
            <KeyRound className="h-6 w-6" />
          </div>
          <h2 className="merchant-state-panel__title">No OAuth 2.0 Client Provisioned Yet</h2>
          <p className="merchant-state-panel__desc">
            OAuth 2.0 credentials are automatically provisioned when Head Office approves your
            merchant application. Check your application status if approval is still pending.
          </p>
          <Link href="/merchant/application-status" className="merchant-secondary-btn">
            <span>View Application Status</span>
          </Link>
        </div>
      ) : (
        <div className="merchant-api-client-list">
          {clients.map((client) => (
            <article
              key={client.id}
              className={`merchant-api-client-card ${
                client.status === 'ACTIVE'
                  ? 'merchant-api-client-card--active'
                  : 'merchant-api-client-card--inactive'
              }`}
            >
              <div className="merchant-api-client__top">
                <div className="min-w-0 flex-1">
                  <div className="merchant-api-client__id-row">
                    <span className="merchant-api-client__id-label">Client ID:</span>
                    <code className="merchant-api-client__id-code">{client.clientId}</code>
                    <button
                      type="button"
                      onClick={() => handleCopy(`id-${client.id}`, client.clientId)}
                      className="merchant-api-endpoint-copy"
                      title="Copy Client ID"
                      aria-label={`Copy client ID ${client.clientId}`}
                    >
                      {copiedField === `id-${client.id}` ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>

                  <div className="merchant-api-client__meta">
                    <span>
                      Merchant ID:{' '}
                      <span className="merchant-api-client__meta-mono">{client.merchantId}</span>
                    </span>
                    <span>·</span>
                    <span>
                      Token Endpoint:{' '}
                      <span className="merchant-api-client__endpoint">
                        {client.tokenEndpoint || tokenEndpoint}
                      </span>
                    </span>
                  </div>
                </div>

                <span className={`merchant-api-status ${getClientStatusModifier(client.status)}`}>
                  {client.status}
                </span>
              </div>

              {/* Scopes */}
              <div>
                <span className="merchant-api-scopes-label">Authorized OAuth 2.0 Scopes</span>
                <div className="merchant-api-scopes-wrap">
                  {client.scopes.map((scope) => (
                    <span key={scope} className="merchant-api-scope-chip">
                      {scope}
                    </span>
                  ))}
                </div>
              </div>

              {/* Metadata + Actions */}
              <div className="merchant-api-client__footer">
                <div className="merchant-api-client__timestamps">
                  <span>Created: {formatDateTime(client.createdAt)}</span>
                  <span>Last Used: {formatDateTime(client.lastUsedAt)}</span>
                  {client.revocationReason && (
                    <span className="merchant-api-client__revocation-reason">
                      Reason: {client.revocationReason}
                    </span>
                  )}
                </div>

                {client.status === 'ACTIVE' && (
                  <div className="merchant-api-client__actions">
                    <button
                      type="button"
                      onClick={() => {
                        rotateMutation.reset();
                        setRotateTarget(client);
                      }}
                      disabled={rotateMutation.isPending}
                      className="merchant-api-rotate-btn"
                    >
                      <RefreshCw
                        className={`h-3.5 w-3.5 ${rotateMutation.isPending ? 'animate-spin' : ''}`}
                      />
                      <span>Rotate Secret</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        revokeMutation.reset();
                        setRevokeTarget(client);
                      }}
                      className="merchant-api-revoke-btn"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      <span>Revoke</span>
                    </button>
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Tabbed Developer Quick-Start Guide */}
      <section className="merchant-api-guide-card" aria-label="OAuth integration quick-start">
        <div className="merchant-api-guide-card__header">
          <h2 className="merchant-api-guide-card__title">
            <Terminal className="h-4 w-4 text-blue-600" />
            <span>OAuth 2.0 Client Credentials Integration Guide</span>
          </h2>

          <div className="merchant-api-guide-card__controls">
            <div className="merchant-api-lang-tabs" role="tablist" aria-label="Code example language">
              {(
                [
                  { id: 'curl', label: 'cURL' },
                  { id: 'node', label: 'Node.js' },
                  { id: 'python', label: 'Python' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={guideLang === tab.id}
                  onClick={() => setGuideLang(tab.id)}
                  className={`merchant-api-lang-tab ${
                    guideLang === tab.id ? 'merchant-api-lang-tab--active' : ''
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => handleCopy(`snippet-${guideLang}`, activeSnippet)}
              className="merchant-prefill-btn"
            >
              {copiedField === `snippet-${guideLang}` ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>Copy Snippet</span>
                </>
              )}
            </button>
          </div>
        </div>

        <p className="merchant-api-guide-card__desc">
          Request a short-lived Bearer access token (3600s TTL, no refresh tokens) from the
          SwiftDrop OAuth 2.0 token endpoint, then pass it in the{' '}
          <code className="merchant-api-inline-code">Authorization: Bearer &lt;access_token&gt;</code>{' '}
          header to Order Service endpoints.
        </p>

        <pre className="merchant-api-code-block">{activeSnippet}</pre>

        <div className="merchant-api-scope-grid">
          {ALL_MERCHANT_OAUTH_SCOPES.map((item) => (
            <div key={item.scope} className="merchant-api-scope-card">
              <code className="merchant-api-scope-card__code">{item.scope}</code>
              <p className="merchant-api-scope-card__desc">{item.description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Credential Audit History */}
      {history.length > 0 && (
        <section className="merchant-api-history-card" aria-label="Credential audit history">
          <div className="merchant-api-history-card__header">
            <h2 className="merchant-api-history-card__title">
              <Clock className="h-4 w-4 text-blue-600" />
              <span>Credential Audit History</span>
            </h2>
            <span className="merchant-track-timeline__count">
              {history.length} {history.length === 1 ? 'event' : 'events'}
            </span>
          </div>

          <div className="merchant-api-history__list">
            {history.slice(0, 10).map((item) => (
              <div key={item.id} className="merchant-api-history-row">
                <div className="min-w-0">
                  <div className="merchant-api-history__action-row">
                    <span
                      className={`merchant-api-history__action-badge ${getHistoryActionModifier(
                        item.action
                      )}`}
                    >
                      {item.action.replace(/_/g, ' ')}
                    </span>
                    <span className="merchant-api-history__client-pill">{item.clientId}</span>
                  </div>
                  {item.details && (
                    <p className="merchant-api-history__details">{item.details}</p>
                  )}
                </div>

                <div className="merchant-api-history__meta">
                  <span className="merchant-api-history__actor">{item.performedBy}</span>
                  <span className="merchant-api-history__time">
                    {formatDateTime(item.createdAt)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Rotate Secret Confirmation Modal */}
      {rotateTarget && (
        <div
          className="merchant-biz-modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="rotate-secret-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !rotateMutation.isPending) {
              setRotateTarget(null);
            }
          }}
        >
          <div className="merchant-biz-modal merchant-loc-modal--sm">
            <div className="merchant-biz-modal__header">
              <div className="merchant-biz-modal__header-left">
                <div className="merchant-api-warn-icon">
                  <AlertTriangle className="h-4 w-4" />
                </div>
                <div>
                  <h2 id="rotate-secret-modal-title" className="merchant-biz-modal__title">
                    Rotate Client Secret
                  </h2>
                  <p className="merchant-biz-modal__subtitle">
                    Immediately invalidates previous secret
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setRotateTarget(null)}
                disabled={rotateMutation.isPending}
                aria-label="Close modal"
                className="merchant-biz-modal__close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="merchant-biz-modal__body">
              <p className="text-sm text-slate-600 leading-relaxed">
                Rotating the secret for{' '}
                <code className="merchant-api-inline-code">{rotateTarget.clientId}</code>{' '}
                <strong className="text-slate-900">immediately invalidates</strong> the previous
                secret. Active integrations using the old secret will fail until updated with the
                new one-time secret.
              </p>

              {rotateMutation.isError && (
                <div className="merchant-biz-banner merchant-biz-banner--error" role="alert">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>
                    {(rotateMutation.error as Error)?.message ||
                      'Failed to rotate client secret. Please try again.'}
                  </span>
                </div>
              )}

              <div className="merchant-biz-modal__footer">
                <button
                  type="button"
                  onClick={() => setRotateTarget(null)}
                  disabled={rotateMutation.isPending}
                  className="merchant-secondary-btn"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => rotateMutation.mutate(rotateTarget.id)}
                  disabled={rotateMutation.isPending}
                  className="merchant-biz-modal__submit"
                >
                  {rotateMutation.isPending ? (
                    <>
                      <RefreshCw className="h-4 w-4 animate-spin" />
                      <span>Rotating…</span>
                    </>
                  ) : (
                    <span>Confirm Rotate</span>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Revoke Confirmation Modal */}
      {revokeTarget && (
        <div
          className="merchant-biz-modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="revoke-client-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !revokeMutation.isPending) {
              setRevokeTarget(null);
              setRevokeReason('');
            }
          }}
        >
          <div className="merchant-biz-modal merchant-loc-modal--sm">
            <div className="merchant-biz-modal__header">
              <div className="merchant-biz-modal__header-left">
                <div className="merchant-loc-danger-icon">
                  <XCircle className="h-4 w-4" />
                </div>
                <div>
                  <h2 id="revoke-client-modal-title" className="merchant-biz-modal__title">
                    Revoke OAuth Client
                  </h2>
                  <p className="merchant-biz-modal__subtitle">
                    Blocks all token minting immediately
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setRevokeTarget(null);
                  setRevokeReason('');
                }}
                disabled={revokeMutation.isPending}
                aria-label="Close modal"
                className="merchant-biz-modal__close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="merchant-biz-modal__body">
              <p className="text-sm text-slate-600 leading-relaxed">
                Revoking <code className="merchant-api-inline-code">{revokeTarget.clientId}</code>{' '}
                permanently blocks all future OAuth 2.0 token requests using this credential.
              </p>

              <div className="merchant-form-field">
                <label htmlFor="revokeReasonInput" className="merchant-form-label">
                  <span>Revocation Reason</span>
                  <span className="merchant-form-label__opt">(optional)</span>
                </label>
                <input
                  id="revokeReasonInput"
                  value={revokeReason}
                  onChange={(e) => setRevokeReason(e.target.value)}
                  placeholder="e.g. Compromised secret or retired integration"
                  className="merchant-form-input"
                />
              </div>

              {revokeMutation.isError && (
                <div className="merchant-biz-banner merchant-biz-banner--error" role="alert">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>
                    {(revokeMutation.error as Error)?.message ||
                      'Failed to revoke OAuth client. Please try again.'}
                  </span>
                </div>
              )}

              <div className="merchant-biz-modal__footer">
                <button
                  type="button"
                  onClick={() => {
                    setRevokeTarget(null);
                    setRevokeReason('');
                  }}
                  disabled={revokeMutation.isPending}
                  className="merchant-secondary-btn"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() =>
                    revokeMutation.mutate({ id: revokeTarget.id, reason: revokeReason || undefined })
                  }
                  disabled={revokeMutation.isPending}
                  className="merchant-loc-danger-btn"
                >
                  {revokeMutation.isPending ? (
                    <>
                      <RefreshCw className="h-4 w-4 animate-spin" />
                      <span>Revoking…</span>
                    </>
                  ) : (
                    <>
                      <XCircle className="h-4 w-4" />
                      <span>Confirm Revoke</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
