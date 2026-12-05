'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  AlertTriangle,
  Building2,
  CheckCircle2,
  Edit3,
  MapPin,
  Phone,
  Plus,
  Power,
  RefreshCw,
  Search,
  Star,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { useAuthStore } from '@/store/auth.store';
import {
  createMerchantPickupLocation,
  deleteMerchantPickupLocation,
  fetchMyMerchantApplications,
  listMerchantPickupLocations,
  setDefaultMerchantPickupLocation,
  toggleMerchantPickupLocationStatus,
  updateMerchantPickupLocation,
} from '@/api/services/organization.api';
import type {
  MerchantApplicationResponse,
  MerchantPickupLocationRequest,
  MerchantPickupLocationResponse,
} from '@/types/organization.types';

const pickupLocationSchema = z.object({
  locationName: z.string().trim().min(2, 'Location name is required'),
  contactPerson: z.string().trim().min(2, 'Contact person is required'),
  contactPhone: z.string().trim().min(9, 'Contact phone is required'),
  addressLine1: z.string().trim().min(5, 'Address line 1 is required'),
  addressLine2: z.string().trim().optional(),
  city: z.string().trim().min(2, 'City is required'),
  district: z.string().trim().optional(),
  postalCode: z
    .string()
    .trim()
    .regex(/^\d{5}$/, 'Enter a valid 5-digit postal code (e.g. 00200)'),
  pickupInstructions: z.string().trim().optional(),
  isDefault: z.boolean().optional(),
});

type PickupLocationFormValues = z.infer<typeof pickupLocationSchema>;
type LocationStatusFilter = 'ALL' | 'ACTIVE' | 'INACTIVE';

export default function MerchantPickupLocationsPage() {
  const user = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingLocation, setEditingLocation] = useState<MerchantPickupLocationResponse | null>(
    null
  );
  const [deleteTarget, setDeleteTarget] = useState<MerchantPickupLocationResponse | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<LocationStatusFilter>('ALL');

  const { data: applications = [], isLoading: appsLoading } = useQuery<
    MerchantApplicationResponse[]
  >({
    queryKey: ['merchant', 'applications', 'my', user?.userId],
    queryFn: fetchMyMerchantApplications,
    enabled: !!user?.userId,
    retry: false,
  });

  const approvedApp = applications.find((a) => a.status === 'APPROVED') || null;
  const app = approvedApp || applications[0] || null;
  const isApproved = Boolean(approvedApp);

  const {
    data: locations = [],
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useQuery<MerchantPickupLocationResponse[]>({
    queryKey: ['merchant', 'pickup-locations', user?.userId],
    queryFn: listMerchantPickupLocations,
    enabled: !!user?.userId,
    retry: false,
  });

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm<PickupLocationFormValues>({
    resolver: zodResolver(pickupLocationSchema),
    defaultValues: {
      locationName: '',
      contactPerson: '',
      contactPhone: '',
      addressLine1: '',
      addressLine2: '',
      city: '',
      district: '',
      postalCode: '',
      pickupInstructions: '',
      isDefault: false,
    },
  });

  const watchedIsDefault = watch('isDefault');

  useEffect(() => {
    if (!isFormOpen && !deleteTarget) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (isFormOpen) {
        setIsFormOpen(false);
        setEditingLocation(null);
        setModalError(null);
      }
      if (deleteTarget) {
        setDeleteTarget(null);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isFormOpen, deleteTarget]);

  const invalidateLocations = () => {
    void queryClient.invalidateQueries({ queryKey: ['merchant', 'pickup-locations'] });
  };

  const showBanner = (type: 'success' | 'error', text: string) => {
    setBanner({ type, text });
    if (type === 'success') {
      setTimeout(() => setBanner(null), 4000);
    }
  };

  const saveMutation = useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id?: number;
      payload: MerchantPickupLocationRequest;
    }) => (id ? updateMerchantPickupLocation(id, payload) : createMerchantPickupLocation(payload)),
    onSuccess: (_, vars) => {
      invalidateLocations();
      setIsFormOpen(false);
      setEditingLocation(null);
      setModalError(null);
      showBanner(
        'success',
        vars.id ? 'Pickup location updated successfully.' : 'Pickup location added successfully.'
      );
    },
    onError: (err: Error) => {
      setModalError(err?.message || 'Unable to save pickup location.');
    },
  });

  const setDefaultMutation = useMutation({
    mutationFn: (id: number) => setDefaultMerchantPickupLocation(id),
    onSuccess: () => {
      invalidateLocations();
      showBanner('success', 'Default pickup location updated.');
    },
    onError: (err: Error) => {
      showBanner('error', err?.message || 'Unable to set default pickup location.');
    },
  });

  const toggleStatusMutation = useMutation({
    mutationFn: ({ id, active }: { id: number; active: boolean }) =>
      toggleMerchantPickupLocationStatus(id, active),
    onSuccess: (updated) => {
      invalidateLocations();
      showBanner(
        'success',
        `"${updated.locationName}" marked as ${updated.active ? 'Active' : 'Inactive'}.`
      );
    },
    onError: (err: Error) => {
      showBanner('error', err?.message || 'Unable to update location status.');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => deleteMerchantPickupLocation(id),
    onSuccess: () => {
      invalidateLocations();
      setDeleteTarget(null);
      showBanner('success', 'Pickup location deleted.');
    },
    onError: (err: Error) => {
      setDeleteTarget(null);
      showBanner('error', err?.message || 'Unable to delete pickup location.');
    },
  });

  const openAddModal = (prefillFromBusiness = false) => {
    setEditingLocation(null);
    setModalError(null);
    if (prefillFromBusiness && app?.businessAddress) {
      reset({
        locationName: `${app.businessName} — Main Hub`,
        contactPerson: app.contactPerson?.fullName || user?.fullName || '',
        contactPhone: app.contactPerson?.phone || '',
        addressLine1: app.businessAddress.street || '',
        addressLine2: '',
        city: app.businessAddress.city || '',
        district: app.businessAddress.district || '',
        postalCode: /^\d{5}$/.test(app.businessAddress.postalCode || '')
          ? app.businessAddress.postalCode
          : '',
        pickupInstructions: '',
        isDefault: locations.length === 0,
      });
    } else {
      reset({
        locationName: '',
        contactPerson: app?.contactPerson?.fullName || user?.fullName || '',
        contactPhone: app?.contactPerson?.phone || '',
        addressLine1: '',
        addressLine2: '',
        city: '',
        district: '',
        postalCode: '',
        pickupInstructions: '',
        isDefault: locations.length === 0,
      });
    }
    setIsFormOpen(true);
  };

  const applyBusinessAddressInModal = () => {
    if (!app?.businessAddress) return;
    setValue('locationName', `${app.businessName} — Main Hub`, { shouldValidate: true });
    setValue('contactPerson', app.contactPerson?.fullName || user?.fullName || '', {
      shouldValidate: true,
    });
    setValue('contactPhone', app.contactPerson?.phone || '', { shouldValidate: true });
    setValue('addressLine1', app.businessAddress.street || '', { shouldValidate: true });
    setValue('city', app.businessAddress.city || '', { shouldValidate: true });
    setValue('district', app.businessAddress.district || '', { shouldValidate: false });
    if (/^\d{5}$/.test(app.businessAddress.postalCode || '')) {
      setValue('postalCode', app.businessAddress.postalCode, { shouldValidate: true });
    }
  };

  const openEditModal = (loc: MerchantPickupLocationResponse) => {
    setEditingLocation(loc);
    setModalError(null);
    reset({
      locationName: loc.locationName,
      contactPerson: loc.contactPerson,
      contactPhone: loc.contactPhone,
      addressLine1: loc.addressLine1,
      addressLine2: loc.addressLine2 || '',
      city: loc.city,
      district: loc.district || '',
      postalCode: loc.postalCode,
      pickupInstructions: loc.pickupInstructions || '',
      isDefault: loc.default,
    });
    setIsFormOpen(true);
  };

  const onSubmit = (values: PickupLocationFormValues) => {
    setModalError(null);
    const payload: MerchantPickupLocationRequest = {
      locationName: values.locationName.trim(),
      contactPerson: values.contactPerson.trim(),
      contactPhone: values.contactPhone.trim(),
      addressLine1: values.addressLine1.trim(),
      addressLine2: values.addressLine2?.trim() || undefined,
      city: values.city.trim(),
      district: values.district?.trim() || undefined,
      postalCode: values.postalCode.trim(),
      pickupInstructions: values.pickupInstructions?.trim() || undefined,
      isDefault: Boolean(values.isDefault),
      isActive: editingLocation ? editingLocation.active : true,
    };
    saveMutation.mutate({ id: editingLocation?.id, payload });
  };

  const activeCount = useMemo(() => locations.filter((l) => l.active).length, [locations]);
  const inactiveCount = locations.length - activeCount;
  const defaultLoc = useMemo(() => locations.find((l) => l.default) || null, [locations]);

  const filteredLocations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const matched = locations.filter((loc) => {
      if (statusFilter === 'ACTIVE' && !loc.active) return false;
      if (statusFilter === 'INACTIVE' && loc.active) return false;
      if (!q) return true;
      return Boolean(
        loc.locationName?.toLowerCase().includes(q) ||
          loc.addressLine1?.toLowerCase().includes(q) ||
          loc.city?.toLowerCase().includes(q) ||
          loc.postalCode?.toLowerCase().includes(q) ||
          loc.contactPerson?.toLowerCase().includes(q)
      );
    });

    return [...matched].sort((a, b) => {
      if (a.default !== b.default) return a.default ? -1 : 1;
      if (a.active !== b.active) return a.active ? -1 : 1;
      return (a.locationName || '').localeCompare(b.locationName || '');
    });
  }, [locations, statusFilter, searchQuery]);

  const filterTabs: Array<{ key: LocationStatusFilter; label: string; count: number }> = [
    { key: 'ALL', label: 'All', count: locations.length },
    { key: 'ACTIVE', label: 'Active', count: activeCount },
    { key: 'INACTIVE', label: 'Inactive', count: inactiveCount },
  ];

  return (
    <div className="merchant-loc-page">
      {/* Header */}
      <header className="merchant-page-header">
        <div className="merchant-page-header__title-group">
          <h1 className="merchant-page-header__title">Pickup Locations</h1>
          <p className="merchant-page-header__subtitle">
            Manage warehouses, stores, and fulfillment addresses for one-click dispatch on new
            orders.
          </p>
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
          <button
            type="button"
            onClick={() => openAddModal(false)}
            disabled={!appsLoading && !isApproved}
            className="merchant-primary-btn"
            title={
              !appsLoading && !isApproved
                ? 'Available once your merchant application is approved'
                : 'Add a new pickup location'
            }
          >
            <Plus className="h-4 w-4" />
            <span>Add Location</span>
          </button>
        </div>
      </header>

      {/* Approval Gate Notice */}
      {!appsLoading && !isApproved && (
        <div className="merchant-orders-banner merchant-orders-banner--warning" role="status">
          <div className="merchant-orders-banner__left">
            <AlertTriangle className="h-5 w-5 shrink-0" style={{ marginTop: 2 }} />
            <div>
              <p className="merchant-orders-banner__title">
                Approval Required to Manage Locations
              </p>
              <p className="merchant-orders-banner__desc">
                Only approved merchant accounts can add or modify saved pickup locations.
              </p>
            </div>
          </div>
          <Link href="/merchant/application-status" className="merchant-secondary-btn">
            <span>View Application Status</span>
          </Link>
        </div>
      )}

      {/* Feedback Banner */}
      {banner && (
        <div
          role="alert"
          className={`merchant-biz-banner ${
            banner.type === 'success'
              ? 'merchant-biz-banner--success'
              : 'merchant-biz-banner--error'
          }`}
        >
          {banner.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{banner.text}</span>
        </div>
      )}

      {/* 3-Column KPI Summary Strip */}
      {!isLoading && !isError && (
        <section className="merchant-loc-kpi-grid" aria-label="Pickup location metrics">
          <div className="merchant-loc-kpi">
            <div className="merchant-loc-kpi__content">
              <span className="merchant-loc-kpi__label">Total Locations</span>
              <span className="merchant-loc-kpi__value merchant-loc-kpi__value--blue">
                {locations.length}
              </span>
              <span className="merchant-loc-kpi__sub">Saved dispatch hubs</span>
            </div>
            <div className="merchant-loc-kpi__icon merchant-loc-kpi__icon--blue">
              <MapPin className="h-5 w-5" />
            </div>
          </div>

          <div className="merchant-loc-kpi">
            <div className="merchant-loc-kpi__content">
              <span className="merchant-loc-kpi__label">Active Locations</span>
              <span className="merchant-loc-kpi__value merchant-loc-kpi__value--emerald">
                {activeCount}
              </span>
              <span className="merchant-loc-kpi__sub">
                {inactiveCount > 0 ? `${inactiveCount} inactive` : 'Ready for pickup booking'}
              </span>
            </div>
            <div className="merchant-loc-kpi__icon merchant-loc-kpi__icon--emerald">
              <Power className="h-5 w-5" />
            </div>
          </div>

          <div className="merchant-loc-kpi">
            <div className="merchant-loc-kpi__content">
              <span className="merchant-loc-kpi__label">Default Pickup</span>
              <span className="merchant-loc-kpi__value merchant-loc-kpi__value--text">
                {defaultLoc ? defaultLoc.locationName : 'None set'}
              </span>
              <span className="merchant-loc-kpi__sub">
                {defaultLoc
                  ? `${defaultLoc.city} (${defaultLoc.postalCode})`
                  : 'Auto-selected on new orders'}
              </span>
            </div>
            <div className="merchant-loc-kpi__icon merchant-loc-kpi__icon--amber">
              <Star className="h-5 w-5" />
            </div>
          </div>
        </section>
      )}

      {/* Search & Status Filter Bar (shown when locations exist) */}
      {!isLoading && !isError && locations.length > 0 && (
        <div className="merchant-loc-toolbar">
          <div className="merchant-loc-filter-bar" role="tablist" aria-label="Filter pickup locations">
            {filterTabs.map((tab) => {
              const active = statusFilter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setStatusFilter(tab.key)}
                  className={`merchant-orders-tab ${active ? 'merchant-orders-tab--active' : ''}`}
                >
                  <span>{tab.label}</span>
                  <span className="merchant-orders-tab__count">{tab.count}</span>
                </button>
              );
            })}
          </div>

          <div className="merchant-orders-search">
            <Search className="merchant-orders-search__icon h-4 w-4" aria-hidden="true" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name, city, postal code, contact…"
              aria-label="Search pickup locations"
              className="merchant-orders-search__input"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="merchant-orders-search__clear"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Main Content */}
      {isLoading ? (
        <div className="merchant-surface-card merchant-state-panel">
          <div className="merchant-state-panel__icon">
            <RefreshCw className="h-6 w-6 animate-spin" />
          </div>
          <h2 className="merchant-state-panel__title">Loading Pickup Locations…</h2>
          <p className="merchant-state-panel__desc">
            Fetching your saved warehouses, stores, and default dispatch contacts.
          </p>
        </div>
      ) : isError ? (
        <div className="merchant-surface-card merchant-state-panel">
          <div className="merchant-state-panel__icon merchant-state-panel__icon--warning">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <h2 className="merchant-state-panel__title">Could Not Load Pickup Locations</h2>
          <p className="merchant-state-panel__desc">
            {(error as Error)?.message ||
              'Organization Service is temporarily unavailable. Please try again.'}
          </p>
          <button type="button" onClick={() => refetch()} className="merchant-primary-btn">
            <RefreshCw className="h-4 w-4" />
            <span>Try Again</span>
          </button>
        </div>
      ) : locations.length === 0 ? (
        <div className="merchant-surface-card merchant-state-panel">
          <div className="merchant-state-panel__icon">
            <MapPin className="h-6 w-6" />
          </div>
          <h2 className="merchant-state-panel__title">No Saved Pickup Locations Yet</h2>
          <p className="merchant-state-panel__desc">
            Save your stores, warehouses, or dispatch hubs so you can select them in one click when
            creating delivery orders.
          </p>
          {isApproved && (
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => openAddModal(false)}
                className="merchant-primary-btn"
              >
                <Plus className="h-4 w-4" />
                <span>Add First Location</span>
              </button>
              {app?.businessAddress && (
                <button
                  type="button"
                  onClick={() => openAddModal(true)}
                  className="merchant-secondary-btn"
                >
                  <Building2 className="h-4 w-4" />
                  <span>Prefill from Business Address</span>
                </button>
              )}
            </div>
          )}
        </div>
      ) : filteredLocations.length === 0 ? (
        <div className="merchant-surface-card merchant-state-panel">
          <div className="merchant-state-panel__icon">
            <Search className="h-6 w-6" />
          </div>
          <h2 className="merchant-state-panel__title">No Matching Locations</h2>
          <p className="merchant-state-panel__desc">
            No saved pickup locations match your current search or status filter.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setStatusFilter('ALL');
            }}
            className="merchant-secondary-btn"
          >
            <span>Clear Filters</span>
          </button>
        </div>
      ) : (
        <div className="merchant-loc-grid">
          {filteredLocations.map((loc) => (
            <article
              key={loc.id}
              className={`merchant-loc-card ${
                loc.default
                  ? 'merchant-loc-card--default'
                  : !loc.active
                    ? 'merchant-loc-card--inactive'
                    : ''
              }`}
            >
              <div>
                <div className="merchant-loc-card__top">
                  <div className="merchant-loc-card__title-group">
                    <div
                      className={`merchant-loc-card__icon ${
                        loc.default
                          ? 'merchant-loc-card__icon--default'
                          : 'merchant-loc-card__icon--neutral'
                      }`}
                    >
                      <Building2 className="h-4 w-4" />
                    </div>
                    <h2 className="merchant-loc-card__name" title={loc.locationName}>
                      {loc.locationName}
                    </h2>
                  </div>

                  <div className="merchant-loc-card__badges">
                    {loc.default && (
                      <span className="merchant-loc-badge merchant-loc-badge--default">
                        <Star className="h-3 w-3" />
                        <span>Default</span>
                      </span>
                    )}
                    <span
                      className={`merchant-loc-badge ${
                        loc.active
                          ? 'merchant-loc-badge--active'
                          : 'merchant-loc-badge--inactive'
                      }`}
                    >
                      {loc.active ? 'Active' : 'Inactive'}
                    </span>
                  </div>
                </div>

                <div className="merchant-loc-card__details mt-4">
                  <div className="merchant-loc-detail-row">
                    <MapPin className="h-4 w-4 merchant-loc-detail-row__icon" />
                    <div>
                      <p className="merchant-loc-detail-row__primary">
                        {loc.addressLine1}
                        {loc.addressLine2 ? `, ${loc.addressLine2}` : ''}
                      </p>
                      <p className="merchant-loc-detail-row__secondary">
                        {loc.city}
                        {loc.district ? `, ${loc.district}` : ''} ·{' '}
                        <span className="merchant-loc-postal">{loc.postalCode}</span>
                      </p>
                    </div>
                  </div>

                  <div className="merchant-loc-contact-strip">
                    <span className="merchant-loc-contact-item">
                      <User className="h-3.5 w-3.5 text-slate-400" />
                      <span>{loc.contactPerson}</span>
                    </span>
                    <span className="merchant-loc-contact-item">
                      <Phone className="h-3.5 w-3.5 text-slate-400" />
                      <span>{loc.contactPhone}</span>
                    </span>
                  </div>

                  {loc.pickupInstructions && (
                    <p className="merchant-loc-note">Note: {loc.pickupInstructions}</p>
                  )}
                </div>
              </div>

              {isApproved && (
                <div className="merchant-loc-card__actions">
                  <div className="merchant-loc-card__actions-left">
                    {!loc.default && loc.active && (
                      <button
                        type="button"
                        onClick={() => setDefaultMutation.mutate(loc.id)}
                        disabled={setDefaultMutation.isPending}
                        className="merchant-loc-chip merchant-loc-chip--primary"
                      >
                        <Star className="h-3.5 w-3.5" />
                        <span>Set Default</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => openEditModal(loc)}
                      className="merchant-loc-chip merchant-loc-chip--neutral"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        toggleStatusMutation.mutate({ id: loc.id, active: !loc.active })
                      }
                      disabled={toggleStatusMutation.isPending}
                      className="merchant-loc-chip merchant-loc-chip--neutral"
                    >
                      <Power className="h-3.5 w-3.5" />
                      <span>{loc.active ? 'Deactivate' : 'Activate'}</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setDeleteTarget(loc)}
                    className="merchant-loc-chip merchant-loc-chip--danger"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Delete</span>
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      {/* Add / Edit Modal */}
      {isFormOpen && (
        <div
          className="merchant-biz-modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pickup-location-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !saveMutation.isPending) {
              setIsFormOpen(false);
              setEditingLocation(null);
              setModalError(null);
            }
          }}
        >
          <div className="merchant-biz-modal">
            <div className="merchant-biz-modal__header">
              <div className="merchant-biz-modal__header-left">
                <div className="merchant-biz-card__icon merchant-biz-card__icon--blue">
                  <MapPin className="h-4 w-4" />
                </div>
                <div>
                  <h2 id="pickup-location-modal-title" className="merchant-biz-modal__title">
                    {editingLocation ? 'Edit Pickup Location' : 'Add Pickup Location'}
                  </h2>
                  <p className="merchant-biz-modal__subtitle">
                    Configure warehouse address and dispatch contact details
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsFormOpen(false);
                  setEditingLocation(null);
                  setModalError(null);
                }}
                disabled={saveMutation.isPending}
                aria-label="Close modal"
                className="merchant-biz-modal__close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {modalError && (
              <div className="merchant-biz-banner merchant-biz-banner--error mb-4" role="alert">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{modalError}</span>
              </div>
            )}

            <form onSubmit={handleSubmit(onSubmit)} className="merchant-biz-modal__body" noValidate>
              {!editingLocation && app?.businessAddress && (
                <div className="merchant-loc-modal__prefill-bar">
                  <span>Need your registered headquarters details?</span>
                  <button
                    type="button"
                    onClick={applyBusinessAddressInModal}
                    className="merchant-prefill-btn"
                  >
                    <Building2 className="h-3.5 w-3.5 text-blue-600" />
                    <span>Fill from Business Profile</span>
                  </button>
                </div>
              )}

              <div className="merchant-form-grid">
                <FormField
                  id="loc-locationName"
                  label="Location Name"
                  required
                  fullWidth
                  error={errors.locationName?.message}
                >
                  <input
                    id="loc-locationName"
                    {...register('locationName')}
                    placeholder="e.g. Colombo Main Warehouse"
                    aria-invalid={!!errors.locationName}
                    className={inputCls(!!errors.locationName)}
                  />
                </FormField>

                <FormField
                  id="loc-contactPerson"
                  label="Contact Person"
                  required
                  error={errors.contactPerson?.message}
                >
                  <input
                    id="loc-contactPerson"
                    {...register('contactPerson')}
                    placeholder="Staff / Manager name"
                    aria-invalid={!!errors.contactPerson}
                    className={inputCls(!!errors.contactPerson)}
                  />
                </FormField>

                <FormField
                  id="loc-contactPhone"
                  label="Contact Phone"
                  required
                  error={errors.contactPhone?.message}
                >
                  <input
                    id="loc-contactPhone"
                    {...register('contactPhone')}
                    type="tel"
                    placeholder="+94 77 123 4567"
                    aria-invalid={!!errors.contactPhone}
                    className={inputCls(!!errors.contactPhone)}
                  />
                </FormField>

                <FormField
                  id="loc-addressLine1"
                  label="Address Line 1"
                  required
                  fullWidth
                  error={errors.addressLine1?.message}
                >
                  <input
                    id="loc-addressLine1"
                    {...register('addressLine1')}
                    placeholder="142 Vauxhall Street"
                    aria-invalid={!!errors.addressLine1}
                    className={inputCls(!!errors.addressLine1)}
                  />
                </FormField>

                <FormField
                  id="loc-addressLine2"
                  label="Address Line 2"
                  optional
                  fullWidth
                  error={errors.addressLine2?.message}
                >
                  <input
                    id="loc-addressLine2"
                    {...register('addressLine2')}
                    placeholder="Suite / Floor / Landmark"
                    className={inputCls(!!errors.addressLine2)}
                  />
                </FormField>

                <FormField id="loc-city" label="City" required error={errors.city?.message}>
                  <input
                    id="loc-city"
                    {...register('city')}
                    placeholder="Colombo"
                    aria-invalid={!!errors.city}
                    className={inputCls(!!errors.city)}
                  />
                </FormField>

                <FormField
                  id="loc-district"
                  label="District"
                  optional
                  error={errors.district?.message}
                >
                  <input
                    id="loc-district"
                    {...register('district')}
                    placeholder="Colombo"
                    className={inputCls(!!errors.district)}
                  />
                </FormField>

                <FormField
                  id="loc-postalCode"
                  label="Postal Code"
                  required
                  error={errors.postalCode?.message}
                >
                  <input
                    id="loc-postalCode"
                    {...register('postalCode')}
                    placeholder="00200"
                    inputMode="numeric"
                    maxLength={5}
                    aria-invalid={!!errors.postalCode}
                    className={inputCls(!!errors.postalCode)}
                  />
                </FormField>

                <FormField
                  id="loc-pickupInstructions"
                  label="Pickup Instructions"
                  optional
                  error={errors.pickupInstructions?.message}
                >
                  <input
                    id="loc-pickupInstructions"
                    {...register('pickupInstructions')}
                    placeholder="Loading bay at rear gate"
                    className={inputCls(!!errors.pickupInstructions)}
                  />
                </FormField>
              </div>

              <label
                htmlFor="isDefaultLocation"
                className={`merchant-toggle-card ${
                  watchedIsDefault ? 'merchant-toggle-card--active' : ''
                }`}
              >
                <div className="merchant-toggle-card__left">
                  <input
                    {...register('isDefault')}
                    type="checkbox"
                    id="isDefaultLocation"
                    className="merchant-toggle-card__checkbox"
                  />
                  <div>
                    <span className="merchant-toggle-card__title">
                      Set as Default Pickup Location
                    </span>
                    <span className="merchant-toggle-card__desc">
                      Automatically pre-selected when booking new delivery orders
                    </span>
                  </div>
                </div>
                {watchedIsDefault && <span className="merchant-toggle-card__pill">Default</span>}
              </label>

              <div className="merchant-biz-modal__footer">
                <button
                  type="button"
                  onClick={() => {
                    setIsFormOpen(false);
                    setEditingLocation(null);
                    setModalError(null);
                  }}
                  disabled={saveMutation.isPending}
                  className="merchant-secondary-btn"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saveMutation.isPending}
                  className="merchant-biz-modal__submit"
                >
                  {saveMutation.isPending ? (
                    <>
                      <RefreshCw className="h-4 w-4 animate-spin" />
                      <span>Saving…</span>
                    </>
                  ) : (
                    <span>{editingLocation ? 'Save Changes' : 'Add Location'}</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          className="merchant-biz-modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-location-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !deleteMutation.isPending) {
              setDeleteTarget(null);
            }
          }}
        >
          <div className="merchant-biz-modal merchant-loc-modal--sm">
            <div className="merchant-biz-modal__header">
              <div className="merchant-biz-modal__header-left">
                <div className="merchant-loc-danger-icon">
                  <Trash2 className="h-4 w-4" />
                </div>
                <div>
                  <h2 id="delete-location-title" className="merchant-biz-modal__title">
                    Delete Pickup Location
                  </h2>
                  <p className="merchant-biz-modal__subtitle">This action cannot be undone</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={deleteMutation.isPending}
                aria-label="Close modal"
                className="merchant-biz-modal__close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="merchant-biz-modal__body">
              <p className="text-sm text-slate-600 leading-relaxed">
                Are you sure you want to delete{' '}
                <strong className="text-slate-900">{deleteTarget.locationName}</strong>? Existing
                orders using this pickup address will not be affected.
              </p>

              <div className="merchant-biz-modal__footer">
                <button
                  type="button"
                  onClick={() => setDeleteTarget(null)}
                  disabled={deleteMutation.isPending}
                  className="merchant-secondary-btn"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => deleteMutation.mutate(deleteTarget.id)}
                  disabled={deleteMutation.isPending}
                  className="merchant-loc-danger-btn"
                >
                  {deleteMutation.isPending ? (
                    <>
                      <RefreshCw className="h-4 w-4 animate-spin" />
                      <span>Deleting…</span>
                    </>
                  ) : (
                    <>
                      <Trash2 className="h-4 w-4" />
                      <span>Delete Location</span>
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

function FormField({
  id,
  label,
  required = false,
  optional = false,
  fullWidth = false,
  error,
  children,
}: {
  id: string;
  label: string;
  required?: boolean;
  optional?: boolean;
  fullWidth?: boolean;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={`merchant-form-field ${fullWidth ? 'merchant-form-field--full' : ''}`}>
      <label htmlFor={id} className="merchant-form-label">
        <span>{label}</span>
        {required && (
          <span className="merchant-form-label__req" aria-hidden="true">
            *
          </span>
        )}
        {optional && <span className="merchant-form-label__opt">(optional)</span>}
      </label>
      {children}
      {error && (
        <p className="merchant-form-error" role="alert">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}

function inputCls(hasError: boolean): string {
  return hasError ? 'merchant-form-input merchant-form-input--error' : 'merchant-form-input';
}
