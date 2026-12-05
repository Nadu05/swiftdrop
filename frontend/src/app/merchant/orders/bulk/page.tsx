'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useFieldArray, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Building2,
  Calculator,
  Check,
  CheckCircle2,
  Clock,
  Compass,
  Copy,
  CopyPlus,
  Download,
  FileSpreadsheet,
  Info,
  Layers,
  MapPin,
  Package,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Truck,
  Upload,
} from 'lucide-react';
import { useAuthStore } from '@/store/auth.store';
import {
  createBulkOrders,
  getBulkOrderQuote,
  OrderApiError,
} from '@/api/services/orders.api';
import {
  fetchMyMerchantApplications,
  listMerchantPickupLocations,
} from '@/api/services/organization.api';
import type {
  BulkOrderQuoteResponse,
  BulkOrderResponse,
  CreateBulkOrderRequest,
  ParcelSize,
  PickupMethod,
} from '@/types/order.types';
import type {
  MerchantApplicationResponse,
  MerchantPickupLocationResponse,
} from '@/types/organization.types';

const optionalNonNegNumber = (v: unknown) => {
  if (v === '' || v === null || v === undefined) return undefined;
  const parsed = Number(v);
  return Number.isNaN(parsed) ? undefined : parsed;
};

const bulkItemSchema = z.object({
  dropoffContactName: z.string().trim().min(2, 'Recipient name required'),
  dropoffContactPhone: z.string().trim().min(9, 'Valid phone required'),
  dropoffContactEmail: z
    .string()
    .trim()
    .email('Invalid email')
    .optional()
    .or(z.literal('')),
  dropoffAddress: z.string().trim().min(5, 'Full delivery address required'),
  dropoffCity: z.string().trim().min(2, 'City required'),
  dropoffPostalCode: z
    .string()
    .trim()
    .regex(/^\d{5}$/, '5-digit postal code'),
  parcelDescription: z.string().trim().min(2, 'Parcel description required'),
  parcelSize: z.enum(['SMALL', 'MEDIUM', 'LARGE', 'EXTRA_LARGE']),
  weightKg: z
    .number({ message: 'Valid weight required' })
    .min(0.01, 'Min 0.01 kg')
    .max(500, 'Max 500 kg'),
  fragile: z.boolean().optional(),
  paymentMethod: z.enum(['COD', 'PREPAID']),
  codAmount: z
    .number({ message: 'Valid COD amount' })
    .min(0, 'Cannot be negative')
    .optional(),
  deliveryInstructions: z.string().trim().optional(),
});

const bulkOrderSchema = z.object({
  batchLabel: z.string().trim().max(160).optional(),
  pickupMethod: z.enum(['COURIER_PICKUP', 'BRANCH_DROPOFF']),
  pickupAddress: z.string().trim().min(5, 'Enter a full pickup street address'),
  pickupCity: z.string().trim().min(2, 'Pickup city is required'),
  pickupPostalCode: z
    .string()
    .trim()
    .regex(/^\d{5}$/, 'Enter a valid 5-digit postal code'),
  pickupContactName: z.string().trim().min(2, 'Pickup contact name is required'),
  pickupContactPhone: z.string().trim().min(9, 'Enter a valid pickup contact phone'),
  notes: z.string().trim().max(1000).optional(),
  items: z
    .array(bulkItemSchema)
    .min(1, 'Add at least 1 customer order')
    .max(50, 'Maximum 50 orders per bulk batch'),
});

type BulkOrderFormValues = z.infer<typeof bulkOrderSchema>;
type BulkItemFormValues = z.infer<typeof bulkItemSchema>;

const EMPTY_ITEM = (): BulkItemFormValues => ({
  dropoffContactName: '',
  dropoffContactPhone: '',
  dropoffContactEmail: '',
  dropoffAddress: '',
  dropoffCity: '',
  dropoffPostalCode: '',
  parcelDescription: '',
  parcelSize: 'MEDIUM',
  weightKg: 1,
  fragile: false,
  paymentMethod: 'COD',
  codAmount: 0,
  deliveryInstructions: '',
});

const PARCEL_SIZE_OPTIONS: Array<{ value: ParcelSize; label: string }> = [
  { value: 'SMALL', label: 'Small (≤1kg)' },
  { value: 'MEDIUM', label: 'Medium (1–5kg)' },
  { value: 'LARGE', label: 'Large (5–15kg)' },
  { value: 'EXTRA_LARGE', label: 'XL (15kg+)' },
];

const PICKUP_METHOD_OPTIONS: Array<{
  value: PickupMethod;
  label: string;
  badge?: string;
  description: string;
}> = [
  {
    value: 'COURIER_PICKUP',
    label: 'Single-Courier Batch Pickup',
    badge: 'Recommended',
    description: 'One courier is assigned to collect all parcels in this batch together from your shop.',
  },
  {
    value: 'BRANCH_DROPOFF',
    label: 'Branch Drop-Off',
    description: 'Hand over all parcels in this batch together at your nearest SwiftDrop branch.',
  },
];

function formatMoney(value: number, currency = 'LKR') {
  return `${currency} ${Number(value || 0).toLocaleString('en-LK', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function resolveVehicleRecommendation(totalWeightKg: number): {
  label: string;
  tone: 'ok' | 'warn';
  detail: string;
} {
  if (totalWeightKg <= 5) {
    return { label: 'Bicycle / Motorcycle / Van', tone: 'ok', detail: 'Fits any courier vehicle (≤ 5 kg)' };
  }
  if (totalWeightKg <= 20) {
    return { label: 'Motorcycle or Van', tone: 'ok', detail: 'Fits Motorcycle (≤ 20 kg) or Van' };
  }
  if (totalWeightKg <= 150) {
    return { label: 'Delivery Van', tone: 'ok', detail: 'Requires a Van courier (20–150 kg)' };
  }
  return {
    label: 'Exceeds 150 kg Van Limit',
    tone: 'warn',
    detail: 'Consider splitting into 2 batches so a single Van courier can pick up all parcels.',
  };
}

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function normalizeParcelSize(raw?: string): ParcelSize {
  const upper = String(raw || '').trim().toUpperCase().replace(/\s+/g, '_');
  if (upper === 'SMALL' || upper === 'MEDIUM' || upper === 'LARGE' || upper === 'EXTRA_LARGE') {
    return upper;
  }
  return 'MEDIUM';
}

export default function MerchantBulkOrdersPage() {
  const { user } = useAuthStore();
  const queryClient = useQueryClient();

  const [selectedPickupLocationId, setSelectedPickupLocationId] = useState<string>('custom');
  const [hasAppliedDefaultPickup, setHasAppliedDefaultPickup] = useState(false);
  const [bulkQuote, setBulkQuote] = useState<BulkOrderQuoteResponse | null>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [csvFeedback, setCsvFeedback] = useState<{ tone: 'info' | 'error'; text: string } | null>(null);
  const [createdBatch, setCreatedBatch] = useState<BulkOrderResponse | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const csvInputRef = useRef<HTMLInputElement | null>(null);

  const applicationsQuery = useQuery<MerchantApplicationResponse[]>({
    queryKey: ['merchant', 'applications', 'my', user?.userId],
    queryFn: fetchMyMerchantApplications,
    enabled: !!user,
    retry: 1,
  });

  const approvedApp = useMemo(
    () => applicationsQuery.data?.find((a) => a.status === 'APPROVED') ?? null,
    [applicationsQuery.data]
  );

  const pickupLocationsQuery = useQuery<MerchantPickupLocationResponse[]>({
    queryKey: ['merchant', 'pickup-locations', user?.userId],
    queryFn: listMerchantPickupLocations,
    enabled: !!approvedApp,
    retry: 1,
  });

  const activePickupLocations = useMemo(
    () => (pickupLocationsQuery.data ?? []).filter((l) => l.active),
    [pickupLocationsQuery.data]
  );

  const {
    register,
    control,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm<BulkOrderFormValues>({
    resolver: zodResolver(bulkOrderSchema),
    defaultValues: {
      batchLabel: '',
      pickupMethod: 'COURIER_PICKUP',
      pickupAddress: '',
      pickupCity: '',
      pickupPostalCode: '',
      pickupContactName: user?.fullName || '',
      pickupContactPhone: user?.phone || '',
      notes: '',
      items: [EMPTY_ITEM(), EMPTY_ITEM()],
    },
  });

  const { fields, append, remove, insert, replace } = useFieldArray({
    control,
    name: 'items',
  });

  const watchedItems = watch('items') || [];
  const watchedPickupMethod = watch('pickupMethod');
  const watchedPickupCity = watch('pickupCity');
  const watchedPickupPostal = watch('pickupPostalCode');

  // Auto-fill default saved pickup location
  useEffect(() => {
    if (hasAppliedDefaultPickup || activePickupLocations.length === 0) return;
    const defaultLoc = activePickupLocations.find((l) => l.default) ?? activePickupLocations[0];
    if (defaultLoc) {
      const fullAddress = [defaultLoc.addressLine1, defaultLoc.addressLine2].filter(Boolean).join(', ');
      setSelectedPickupLocationId(String(defaultLoc.id));
      setValue('pickupAddress', fullAddress, { shouldValidate: false });
      setValue('pickupCity', defaultLoc.city || '', { shouldValidate: false });
      setValue('pickupPostalCode', defaultLoc.postalCode || '', { shouldValidate: false });
      setValue('pickupContactName', defaultLoc.contactPerson || user?.fullName || '', { shouldValidate: false });
      setValue('pickupContactPhone', defaultLoc.contactPhone || user?.phone || '', { shouldValidate: false });
      setHasAppliedDefaultPickup(true);
    }
  }, [activePickupLocations, hasAppliedDefaultPickup, setValue, user?.fullName, user?.phone]);

  const handleSelectPickupLocation = (locId: string) => {
    setSelectedPickupLocationId(locId);
    setBulkQuote(null);
    if (locId === 'custom') return;
    const loc = activePickupLocations.find((l) => String(l.id) === locId);
    if (!loc) return;
    const fullAddress = [loc.addressLine1, loc.addressLine2].filter(Boolean).join(', ');
    setValue('pickupAddress', fullAddress, { shouldValidate: true });
    setValue('pickupCity', loc.city || '', { shouldValidate: true });
    setValue('pickupPostalCode', loc.postalCode || '', { shouldValidate: true });
    setValue('pickupContactName', loc.contactPerson || '', { shouldValidate: true });
    setValue('pickupContactPhone', loc.contactPhone || '', { shouldValidate: true });
  };

  const handlePrefillFromBusiness = () => {
    if (!approvedApp) return;
    setSelectedPickupLocationId('custom');
    setValue('pickupAddress', approvedApp.businessAddress?.street || '', { shouldValidate: true });
    setValue('pickupCity', approvedApp.businessAddress?.city || '', { shouldValidate: true });
    setValue('pickupPostalCode', approvedApp.businessAddress?.postalCode || '', { shouldValidate: true });
    setValue('pickupContactName', approvedApp.contactPerson?.fullName || approvedApp.businessName || '', { shouldValidate: true });
    setValue('pickupContactPhone', approvedApp.contactPerson?.phone || '', { shouldValidate: true });
    setBulkQuote(null);
  };

  // Live totals calculated from form rows
  const liveStats = useMemo(() => {
    let totalWeight = 0;
    let totalCod = 0;
    let prepaidCount = 0;
    let codCount = 0;
    for (const item of watchedItems) {
      const w = Number(item?.weightKg ?? 0);
      if (Number.isFinite(w) && w > 0) totalWeight += w;
      if (item?.paymentMethod === 'PREPAID') {
        prepaidCount++;
      } else {
        codCount++;
        const c = Number(item?.codAmount ?? 0);
        if (Number.isFinite(c) && c > 0) totalCod += c;
      }
    }
    return {
      count: watchedItems.length,
      totalWeight: Number(totalWeight.toFixed(2)),
      totalCod: Number(totalCod.toFixed(2)),
      codCount,
      prepaidCount,
      vehicle: resolveVehicleRecommendation(totalWeight),
    };
  }, [watchedItems]);

  const buildBulkPayload = (values: BulkOrderFormValues): CreateBulkOrderRequest => ({
    batchLabel: values.batchLabel?.trim() || undefined,
    pickupMethod: values.pickupMethod,
    pickupAddress: values.pickupAddress.trim(),
    pickupCity: values.pickupCity.trim(),
    pickupPostalCode: values.pickupPostalCode.trim(),
    pickupContactName: values.pickupContactName.trim(),
    pickupContactPhone: values.pickupContactPhone.trim(),
    notes: values.notes?.trim() || undefined,
    items: values.items.map((item) => ({
      dropoffContactName: item.dropoffContactName.trim(),
      dropoffContactPhone: item.dropoffContactPhone.trim(),
      dropoffContactEmail: item.dropoffContactEmail?.trim() || undefined,
      dropoffAddress: item.dropoffAddress.trim(),
      dropoffCity: item.dropoffCity.trim(),
      dropoffPostalCode: item.dropoffPostalCode.trim(),
      parcelDescription: item.parcelDescription.trim(),
      parcelSize: item.parcelSize,
      weightKg: Number(item.weightKg),
      fragile: Boolean(item.fragile),
      paymentMethod: item.paymentMethod,
      codAmount: item.paymentMethod === 'COD' ? Number(item.codAmount || 0) : 0,
      deliveryInstructions: item.deliveryInstructions?.trim() || undefined,
    })),
  });

  const quoteMutation = useMutation({
    mutationFn: (payload: CreateBulkOrderRequest) => getBulkOrderQuote(payload),
    onSuccess: (data) => {
      setBulkQuote(data);
      setQuoteError(null);
    },
    onError: (err) => {
      setQuoteError(err instanceof Error ? err.message : 'Unable to calculate batch quotes.');
    },
  });

  const createMutation = useMutation({
    mutationFn: (payload: CreateBulkOrderRequest) => createBulkOrders(payload),
    onSuccess: (data) => {
      setCreatedBatch(data);
      setBulkQuote(null);
      setQuoteError(null);
      queryClient.invalidateQueries({ queryKey: ['merchant', 'orders'] });
    },
  });

  const handleCalculateBatchQuote = handleSubmit((values) => {
    setQuoteError(null);
    quoteMutation.mutate(buildBulkPayload(values));
  });

  const handleSubmitBulk = handleSubmit((values) => {
    createMutation.mutate(buildBulkPayload(values));
  });

  const handleDuplicateRow = (index: number) => {
    if (fields.length >= 50) return;
    const current = watchedItems[index];
    if (!current) return;
    insert(index + 1, {
      ...current,
      dropoffContactName: '',
      dropoffContactPhone: '',
      dropoffContactEmail: '',
    });
    setBulkQuote(null);
  };

  const handleDownloadCsvTemplate = () => {
    const header =
      'recipient_name,recipient_phone,recipient_email,dropoff_address,dropoff_city,dropoff_postal_code,parcel_description,parcel_size,weight_kg,payment_method,cod_amount,fragile,instructions';
    const sample1 =
      '"Nimal Perera","+94 77 111 2233","nimal@example.com","42 Galle Road, Bambalapitiya","Colombo 04","00400","Cotton T-Shirt Pack","SMALL",0.8,"COD",3200,false,"Call before arrival"';
    const sample2 =
      '"Kavindi Silva","+94 71 444 5566","","18 Peradeniya Road","Kandy","20000","Ceramic Tea Set","MEDIUM",2.4,"COD",6500,true,"Fragile handle with care"';
    const csv = `${header}\n${sample1}\n${sample2}\n`;
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'swiftdrop-bulk-orders-template.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportCsvFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const lines = text
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      if (lines.length < 2) {
        setCsvFeedback({
          tone: 'error',
          text: 'CSV file must contain a header row and at least one customer order row.',
        });
        return;
      }
      const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase().replace(/[^a-z0-9_]/g, ''));
      const idx = (names: string[]) => headers.findIndex((h) => names.includes(h));

      const iName = idx(['recipient_name', 'dropoffcontactname', 'name', 'customer_name']);
      const iPhone = idx(['recipient_phone', 'dropoffcontactphone', 'phone', 'customer_phone']);
      const iEmail = idx(['recipient_email', 'dropoffcontactemail', 'email']);
      const iAddr = idx(['dropoff_address', 'dropoffaddress', 'address', 'delivery_address']);
      const iCity = idx(['dropoff_city', 'dropoffcity', 'city']);
      const iPostal = idx(['dropoff_postal_code', 'dropoffpostalcode', 'postal_code', 'postalcode', 'zip']);
      const iDesc = idx(['parcel_description', 'parceldescription', 'description', 'item', 'product']);
      const iSize = idx(['parcel_size', 'parcelsize', 'size']);
      const iWeight = idx(['weight_kg', 'weightkg', 'weight']);
      const iPay = idx(['payment_method', 'paymentmethod', 'payment']);
      const iCod = idx(['cod_amount', 'codamount', 'cod']);
      const iFragile = idx(['fragile']);
      const iNotes = idx(['instructions', 'delivery_instructions', 'deliveryinstructions', 'notes']);

      const imported: BulkItemFormValues[] = [];
      for (let r = 1; r < lines.length && imported.length < 50; r++) {
        const cols = parseCsvLine(lines[r]);
        const get = (i: number) => (i >= 0 && i < cols.length ? cols[i] : '');
        const weightVal = Number.parseFloat(get(iWeight) || '1');
        const codVal = Number.parseFloat(get(iCod) || '0');
        const payRaw = get(iPay).toUpperCase();
        const paymentMethod: 'COD' | 'PREPAID' = payRaw === 'PREPAID' ? 'PREPAID' : 'COD';
        imported.push({
          dropoffContactName: get(iName),
          dropoffContactPhone: get(iPhone),
          dropoffContactEmail: get(iEmail),
          dropoffAddress: get(iAddr),
          dropoffCity: get(iCity) || 'Colombo',
          dropoffPostalCode: get(iPostal).replace(/\D/g, '').slice(0, 5),
          parcelDescription: get(iDesc) || 'Merchant Parcel',
          parcelSize: normalizeParcelSize(get(iSize)),
          weightKg: Number.isFinite(weightVal) && weightVal > 0 ? weightVal : 1,
          fragile: ['true', 'yes', '1'].includes(get(iFragile).toLowerCase()),
          paymentMethod,
          codAmount: paymentMethod === 'COD' && Number.isFinite(codVal) && codVal >= 0 ? codVal : 0,
          deliveryInstructions: get(iNotes),
        });
      }

      if (imported.length === 0) {
        setCsvFeedback({ tone: 'error', text: 'No valid order rows found in the uploaded CSV.' });
        return;
      }

      replace(imported);
      setBulkQuote(null);
      setCsvFeedback({
        tone: 'info',
        text: `Imported ${imported.length} customer order${imported.length === 1 ? '' : 's'} from "${file.name}". Review the rows and calculate quotes before submitting.`,
      });
    } catch {
      setCsvFeedback({ tone: 'error', text: 'Could not read the uploaded CSV file. Please check the file format.' });
    }
  };

  const handleCopy = async (value: string) => {
    if (!navigator.clipboard?.writeText) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedCode(value);
      setTimeout(() => setCopiedCode((prev) => (prev === value ? null : prev)), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleDownloadCreatedManifest = () => {
    if (!createdBatch) return;
    const header = 'batch_code,tracking_number,order_id,recipient_name,recipient_phone,dropoff_city,destination_branch,weight_kg,payment_method,cod_amount,delivery_fee,status';
    const rows = createdBatch.orders.map((o) =>
      [
        createdBatch.batchCode,
        o.trackingNumber,
        o.id,
        `"${(o.dropoffContactName || '').replace(/"/g, '""')}"`,
        `"${(o.dropoffContactPhone || '').replace(/"/g, '""')}"`,
        `"${(o.dropoffCity || '').replace(/"/g, '""')}"`,
        `"${(o.destinationBranchName || '').replace(/"/g, '""')}"`,
        o.weightKg ?? 0,
        o.paymentMethod || 'COD',
        o.codAmount ?? 0,
        o.deliveryFee ?? 0,
        o.status,
      ].join(',')
    );
    const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${createdBatch.batchCode}-manifest.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Loading state
  if (applicationsQuery.isLoading) {
    return (
      <div className="merchant-create-page">
        <div className="merchant-create-card" style={{ padding: '3rem', textAlign: 'center' }}>
          <RefreshCw className="h-6 w-6 animate-spin" style={{ margin: '0 auto 0.75rem', color: '#2563eb' }} />
          <p style={{ color: '#475569', fontWeight: 500 }}>Verifying merchant approval status…</p>
        </div>
      </div>
    );
  }

  // Approval gate
  if (!approvedApp) {
    return (
      <div className="merchant-create-page">
        <div className="merchant-create-card" style={{ padding: '2.5rem', textAlign: 'center', maxWidth: '640px', margin: '1rem auto' }}>
          <Clock size={36} style={{ color: '#d97706', margin: '0 auto 0.75rem' }} />
          <h1 style={{ fontSize: '1.35rem', fontWeight: 800, color: '#0f172a', margin: '0 0 0.5rem' }}>
            Merchant Approval Required
          </h1>
          <p style={{ color: '#475569', fontSize: '0.92rem', margin: '0 0 1.25rem' }}>
            Bulk delivery order submission is unlocked once your merchant business application is approved by SwiftDrop Head Office.
          </p>
          <div style={{ display: 'flex', justifyContent: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            <Link href="/merchant/application-status" className="merchant-bulk-btn merchant-bulk-btn--primary">
              Check Application Status
            </Link>
            <Link href="/merchant/dashboard" className="merchant-bulk-btn merchant-bulk-btn--secondary">
              Back to Dashboard
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // Success confirmation state
  if (createdBatch) {
    return (
      <div className="merchant-create-page">
        <div className="merchant-bulk-success">
          <div className="merchant-bulk-success__hero">
            <div className="merchant-bulk-success__icon">
              <CheckCircle2 size={28} />
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <span className="merchant-bulk-success__eyebrow">
                {createdBatch.pickupMethod === 'COURIER_PICKUP'
                  ? 'Single-Courier Batch Pickup Scheduled'
                  : 'Bulk Branch Drop-Off Batch Created'}
              </span>
              <h1 className="merchant-bulk-success__title">
                {createdBatch.totalOrders} Delivery Orders Created Together!
              </h1>
              <p className="merchant-bulk-success__subtitle">
                All orders are linked under batch <strong>{createdBatch.batchCode}</strong> at{' '}
                <strong>{createdBatch.originBranchName}</strong>. Your branch dispatcher will assign{' '}
                <strong>one courier</strong> to collect all {createdBatch.confirmedOrders} confirmed parcel
                {createdBatch.confirmedOrders === 1 ? '' : 's'} in a single pickup stop.
              </p>
            </div>
            <div className="merchant-bulk-success__codebox">
              <span className="merchant-bulk-success__codelabel">Batch Code</span>
              <div className="merchant-bulk-success__coderow">
                <strong>{createdBatch.batchCode}</strong>
                <button
                  type="button"
                  className="merchant-bulk-icon-btn"
                  onClick={() => handleCopy(createdBatch.batchCode)}
                  title="Copy batch code"
                >
                  {copiedCode === createdBatch.batchCode ? <Check size={14} /> : <Copy size={14} />}
                </button>
              </div>
            </div>
          </div>

          <div className="merchant-bulk-success__kpis">
            <div className="merchant-bulk-kpi">
              <span>Total Parcels</span>
              <strong>{createdBatch.totalOrders}</strong>
            </div>
            <div className="merchant-bulk-kpi">
              <span>Ready for Pickup</span>
              <strong style={{ color: '#059669' }}>{createdBatch.confirmedOrders}</strong>
            </div>
            <div className="merchant-bulk-kpi">
              <span>Total Weight</span>
              <strong>{Number(createdBatch.totalWeightKg).toFixed(2)} kg</strong>
            </div>
            <div className="merchant-bulk-kpi">
              <span>Total Delivery Fee</span>
              <strong>{formatMoney(createdBatch.totalDeliveryFee, createdBatch.currency)}</strong>
            </div>
            <div className="merchant-bulk-kpi">
              <span>Total COD to Collect</span>
              <strong>{formatMoney(createdBatch.totalCodAmount, createdBatch.currency)}</strong>
            </div>
          </div>

          <div className="merchant-bulk-card">
            <div className="merchant-bulk-card__head">
              <div>
                <h2>Created Parcel Manifest ({createdBatch.orders.length})</h2>
                <p>Each customer receives an independent tracking number once picked up.</p>
              </div>
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="merchant-bulk-btn merchant-bulk-btn--secondary"
                  onClick={handleDownloadCreatedManifest}
                >
                  <Download size={15} />
                  <span>Download Manifest CSV</span>
                </button>
                <Link href="/merchant/orders" className="merchant-bulk-btn merchant-bulk-btn--secondary">
                  <Package size={15} />
                  <span>View All My Orders</span>
                </Link>
                <button
                  type="button"
                  className="merchant-bulk-btn merchant-bulk-btn--primary"
                  onClick={() => {
                    setCreatedBatch(null);
                    setBulkQuote(null);
                    setCsvFeedback(null);
                    reset({
                      batchLabel: '',
                      pickupMethod: watchedPickupMethod,
                      pickupAddress: watch('pickupAddress'),
                      pickupCity: watch('pickupCity'),
                      pickupPostalCode: watch('pickupPostalCode'),
                      pickupContactName: watch('pickupContactName'),
                      pickupContactPhone: watch('pickupContactPhone'),
                      notes: '',
                      items: [EMPTY_ITEM(), EMPTY_ITEM()],
                    });
                  }}
                >
                  <Plus size={15} />
                  <span>Create Another Batch</span>
                </button>
              </div>
            </div>

            <div className="merchant-bulk-table-wrap">
              <table className="merchant-bulk-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Tracking Number</th>
                    <th>Recipient</th>
                    <th>Destination</th>
                    <th>Parcel</th>
                    <th>Payment</th>
                    <th>Fee</th>
                    <th>Status</th>
                    <th style={{ textAlign: 'right' }}>Links</th>
                  </tr>
                </thead>
                <tbody>
                  {createdBatch.orders.map((order, idx) => (
                    <tr key={order.id}>
                      <td>{idx + 1}</td>
                      <td>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                          <strong style={{ fontFamily: 'monospace', color: '#2563eb' }}>
                            {order.trackingNumber}
                          </strong>
                          <button
                            type="button"
                            className="merchant-bulk-icon-btn"
                            onClick={() => handleCopy(order.trackingNumber)}
                            title="Copy tracking number"
                          >
                            {copiedCode === order.trackingNumber ? <Check size={13} /> : <Copy size={13} />}
                          </button>
                        </div>
                      </td>
                      <td>
                        <div style={{ fontWeight: 600, color: '#0f172a' }}>{order.dropoffContactName}</div>
                        <div style={{ fontSize: '0.78rem', color: '#64748b' }}>{order.dropoffContactPhone}</div>
                      </td>
                      <td>
                        <div style={{ color: '#0f172a' }}>{order.dropoffCity || order.dropoffAddress}</div>
                        <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                          {order.destinationBranchName}
                          {order.sameBranch ? ' (Same Branch)' : ''}
                        </div>
                      </td>
                      <td>
                        <div>{order.parcelDescription}</div>
                        <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                          {order.weightKg} kg · {order.parcelSize}
                        </div>
                      </td>
                      <td>
                        <span className="merchant-bulk-pill">
                          {order.paymentMethod === 'COD'
                            ? `COD · ${formatMoney(order.codAmount || 0, order.currency)}`
                            : 'PREPAID'}
                        </span>
                      </td>
                      <td style={{ fontWeight: 600 }}>
                        {formatMoney(order.deliveryFee, order.currency)}
                      </td>
                      <td>
                        <span className="merchant-bulk-pill merchant-bulk-pill--success">
                          {order.statusLabel || order.status}
                        </span>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <div style={{ display: 'inline-flex', gap: '0.4rem' }}>
                          <Link
                            href={`/merchant/tracking?trackingNumber=${encodeURIComponent(order.trackingNumber)}`}
                            className="merchant-bulk-link"
                          >
                            <Compass size={13} />
                            <span>Track</span>
                          </Link>
                          <Link href={`/merchant/orders/${order.id}`} className="merchant-bulk-link">
                            <span>Details</span>
                            <ArrowRight size={13} />
                          </Link>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="merchant-create-page">
      {/* Page Header */}
      <div className="merchant-create-header">
        <div className="merchant-create-header__left">
          <Link href="/merchant/orders" className="merchant-create-back-btn" aria-label="Back to orders">
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <h1 className="merchant-create-title">Bulk Delivery Orders</h1>
            <p className="merchant-create-subtitle">
              Add all your customer deliveries at once from one pickup location — one courier will be
              assigned to pick up the entire batch together.
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
          <Link href="/merchant/orders/create" className="merchant-bulk-btn merchant-bulk-btn--secondary">
            <Package size={15} />
            <span>Single Order Mode</span>
          </Link>
          <div className="merchant-create-header__badge">
            <span className="merchant-create-header__badge-dot" aria-hidden="true" />
            <span>{approvedApp.businessName}</span>
          </div>
        </div>
      </div>

      {/* Submission Error Banner */}
      {createMutation.isError && (
        <div className="merchant-create-alert merchant-create-alert--error" role="alert">
          <AlertTriangle className="h-5 w-5 merchant-create-alert__icon" />
          <div>
            <span className="merchant-create-alert__title">Unable to create bulk delivery batch</span>
            <span>
              {createMutation.error instanceof OrderApiError
                ? createMutation.error.message
                : (createMutation.error as Error)?.message ||
                  'Please verify every order row and try again.'}
            </span>
          </div>
        </div>
      )}

      {/* 2-Column Workspace */}
      <div className="merchant-bulk-layout">
        <form onSubmit={handleSubmitBulk} className="merchant-bulk-main" noValidate>
          {/* STEP 1: SHARED PICKUP LOCATION */}
          <section className="merchant-bulk-card">
            <div className="merchant-bulk-card__head">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <span className="merchant-bulk-step">1</span>
                <div>
                  <h2>Shared Pickup Location &amp; Batch Handover</h2>
                  <p>All orders in this batch are collected together from this single pickup point.</p>
                </div>
              </div>
              {activePickupLocations.length === 0 && (
                <button
                  type="button"
                  className="merchant-bulk-btn merchant-bulk-btn--secondary"
                  onClick={handlePrefillFromBusiness}
                >
                  <Building2 size={14} />
                  <span>Fill from Business Profile</span>
                </button>
              )}
            </div>

            {/* Handover Method */}
            <div className="merchant-bulk-method-grid">
              {PICKUP_METHOD_OPTIONS.map((opt) => {
                const selected = watchedPickupMethod === opt.value;
                return (
                  <label
                    key={opt.value}
                    className={`merchant-bulk-method-card${selected ? ' merchant-bulk-method-card--active' : ''}`}
                  >
                    <input
                      type="radio"
                      value={opt.value}
                      {...register('pickupMethod')}
                      style={{ marginTop: '0.2rem' }}
                    />
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                        <strong>{opt.label}</strong>
                        {opt.badge && <span className="merchant-bulk-pill merchant-bulk-pill--blue">{opt.badge}</span>}
                      </div>
                      <p>{opt.description}</p>
                    </div>
                  </label>
                );
              })}
            </div>

            {/* Saved Pickup Location Selector */}
            {activePickupLocations.length > 0 && (
              <div className="merchant-bulk-field" style={{ marginTop: '1rem' }}>
                <label htmlFor="bulk-saved-pickup">Saved Merchant Pickup Location</label>
                <select
                  id="bulk-saved-pickup"
                  value={selectedPickupLocationId}
                  onChange={(e) => handleSelectPickupLocation(e.target.value)}
                  className="merchant-bulk-input"
                >
                  {activePickupLocations.map((loc) => (
                    <option key={loc.id} value={String(loc.id)}>
                      {loc.locationName} — {[loc.addressLine1, loc.addressLine2].filter(Boolean).join(', ')}, {loc.city} ({loc.postalCode})
                      {loc.default ? ' ★ Default' : ''}
                    </option>
                  ))}
                  <option value="custom">Custom pickup address</option>
                </select>
              </div>
            )}

            <div className="merchant-bulk-grid-3" style={{ marginTop: '1rem' }}>
              <div className="merchant-bulk-field merchant-bulk-field--span2">
                <label htmlFor="bulk-pickup-addr">Pickup Street Address *</label>
                <input
                  id="bulk-pickup-addr"
                  className="merchant-bulk-input"
                  placeholder="e.g. 142 Vauxhall Street, Slave Island"
                  {...register('pickupAddress', {
                    onChange: () => {
                      setSelectedPickupLocationId('custom');
                      setBulkQuote(null);
                    },
                  })}
                />
                {errors.pickupAddress && (
                  <span className="merchant-bulk-error">{errors.pickupAddress.message}</span>
                )}
              </div>

              <div className="merchant-bulk-field">
                <label htmlFor="bulk-pickup-city">Pickup City *</label>
                <input
                  id="bulk-pickup-city"
                  className="merchant-bulk-input"
                  placeholder="e.g. Colombo 02"
                  {...register('pickupCity')}
                />
                {errors.pickupCity && (
                  <span className="merchant-bulk-error">{errors.pickupCity.message}</span>
                )}
              </div>

              <div className="merchant-bulk-field">
                <label htmlFor="bulk-pickup-postal">Pickup Postal Code *</label>
                <input
                  id="bulk-pickup-postal"
                  className="merchant-bulk-input"
                  placeholder="e.g. 00200"
                  maxLength={5}
                  {...register('pickupPostalCode', {
                    onChange: () => setBulkQuote(null),
                  })}
                />
                {errors.pickupPostalCode && (
                  <span className="merchant-bulk-error">{errors.pickupPostalCode.message}</span>
                )}
              </div>

              <div className="merchant-bulk-field">
                <label htmlFor="bulk-pickup-contact">Pickup Contact Name *</label>
                <input
                  id="bulk-pickup-contact"
                  className="merchant-bulk-input"
                  placeholder="Warehouse manager / contact"
                  {...register('pickupContactName')}
                />
                {errors.pickupContactName && (
                  <span className="merchant-bulk-error">{errors.pickupContactName.message}</span>
                )}
              </div>

              <div className="merchant-bulk-field">
                <label htmlFor="bulk-pickup-phone">Pickup Contact Phone *</label>
                <input
                  id="bulk-pickup-phone"
                  className="merchant-bulk-input"
                  placeholder="+94 77 123 4567"
                  {...register('pickupContactPhone')}
                />
                {errors.pickupContactPhone && (
                  <span className="merchant-bulk-error">{errors.pickupContactPhone.message}</span>
                )}
              </div>

              <div className="merchant-bulk-field">
                <label htmlFor="bulk-batch-label">Batch Name / Reference (Optional)</label>
                <input
                  id="bulk-batch-label"
                  className="merchant-bulk-input"
                  placeholder="e.g. Morning Store Orders"
                  {...register('batchLabel')}
                />
              </div>

              <div className="merchant-bulk-field merchant-bulk-field--span2">
                <label htmlFor="bulk-batch-notes">Shared Courier Pickup Notes (Optional)</label>
                <input
                  id="bulk-batch-notes"
                  className="merchant-bulk-input"
                  placeholder="e.g. Ask for dispatch counter at rear loading gate"
                  {...register('notes')}
                />
              </div>
            </div>
          </section>

          {/* STEP 2: CUSTOMER ORDERS LIST */}
          <section className="merchant-bulk-card">
            <div className="merchant-bulk-card__head">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <span className="merchant-bulk-step">2</span>
                <div>
                  <h2>Customer Delivery Orders ({fields.length} / 50)</h2>
                  <p>Add each customer order manually or import a CSV spreadsheet.</p>
                </div>
              </div>

              <div className="merchant-bulk-toolbar">
                <input
                  ref={csvInputRef}
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleImportCsvFile}
                  style={{ display: 'none' }}
                />
                <button
                  type="button"
                  className="merchant-bulk-btn merchant-bulk-btn--secondary"
                  onClick={handleDownloadCsvTemplate}
                >
                  <FileSpreadsheet size={14} />
                  <span>CSV Template</span>
                </button>
                <button
                  type="button"
                  className="merchant-bulk-btn merchant-bulk-btn--secondary"
                  onClick={() => csvInputRef.current?.click()}
                >
                  <Upload size={14} />
                  <span>Import CSV</span>
                </button>
                <button
                  type="button"
                  className="merchant-bulk-btn merchant-bulk-btn--primary"
                  disabled={fields.length >= 50}
                  onClick={() => {
                    append(EMPTY_ITEM());
                    setBulkQuote(null);
                  }}
                >
                  <Plus size={15} />
                  <span>Add Order</span>
                </button>
              </div>
            </div>

            {csvFeedback && (
              <div
                className={`merchant-bulk-banner ${
                  csvFeedback.tone === 'error' ? 'merchant-bulk-banner--error' : 'merchant-bulk-banner--info'
                }`}
                role={csvFeedback.tone === 'error' ? 'alert' : 'status'}
              >
                {csvFeedback.tone === 'error' ? <AlertCircle size={16} /> : <Info size={16} />}
                <span>{csvFeedback.text}</span>
              </div>
            )}

            {errors.items?.root && (
              <div className="merchant-bulk-banner merchant-bulk-banner--error" role="alert">
                <AlertCircle size={16} />
                <span>{errors.items.root.message}</span>
              </div>
            )}

            <div className="merchant-bulk-rows">
              {fields.map((field, index) => {
                const rowErrors = errors.items?.[index];
                const rowQuote = bulkQuote?.items.find((q) => q.index === index);
                const rowPayment = watchedItems[index]?.paymentMethod || 'COD';

                return (
                  <div
                    key={field.id}
                    className={`merchant-bulk-row${
                      rowQuote && !rowQuote.valid ? ' merchant-bulk-row--error' : ''
                    }`}
                  >
                    <div className="merchant-bulk-row__head">
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                        <span className="merchant-bulk-row__num">Order #{index + 1}</span>
                        {rowQuote?.valid && rowQuote.quote && (
                          <span className="merchant-bulk-pill merchant-bulk-pill--success">
                            {formatMoney(rowQuote.quote.estimatedFee, rowQuote.quote.currency)} ·{' '}
                            {rowQuote.quote.destinationBranch?.branchName || 'Covered'}
                            {rowQuote.quote.sameBranch ? ' (Same Branch)' : ''}
                          </span>
                        )}
                        {rowQuote && !rowQuote.valid && (
                          <span className="merchant-bulk-pill merchant-bulk-pill--danger">
                            {rowQuote.error || 'Outside branch coverage'}
                          </span>
                        )}
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                        <button
                          type="button"
                          className="merchant-bulk-icon-btn"
                          onClick={() => handleDuplicateRow(index)}
                          disabled={fields.length >= 50}
                          title="Duplicate parcel settings for another customer"
                        >
                          <CopyPlus size={14} />
                        </button>
                        {fields.length > 1 && (
                          <button
                            type="button"
                            className="merchant-bulk-icon-btn merchant-bulk-icon-btn--danger"
                            onClick={() => {
                              remove(index);
                              setBulkQuote(null);
                            }}
                            title="Remove order row"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="merchant-bulk-grid-3">
                      <div className="merchant-bulk-field">
                        <label>Recipient Name *</label>
                        <input
                          className="merchant-bulk-input"
                          placeholder="Customer full name"
                          {...register(`items.${index}.dropoffContactName`)}
                        />
                        {rowErrors?.dropoffContactName && (
                          <span className="merchant-bulk-error">{rowErrors.dropoffContactName.message}</span>
                        )}
                      </div>

                      <div className="merchant-bulk-field">
                        <label>Recipient Phone *</label>
                        <input
                          className="merchant-bulk-input"
                          placeholder="+94 77 000 0000"
                          {...register(`items.${index}.dropoffContactPhone`)}
                        />
                        {rowErrors?.dropoffContactPhone && (
                          <span className="merchant-bulk-error">{rowErrors.dropoffContactPhone.message}</span>
                        )}
                      </div>

                      <div className="merchant-bulk-field">
                        <label>Recipient Email (Optional)</label>
                        <input
                          className="merchant-bulk-input"
                          type="email"
                          placeholder="customer@email.com"
                          {...register(`items.${index}.dropoffContactEmail`)}
                        />
                        {rowErrors?.dropoffContactEmail && (
                          <span className="merchant-bulk-error">{rowErrors.dropoffContactEmail.message}</span>
                        )}
                      </div>

                      <div className="merchant-bulk-field">
                        <label>Delivery Address *</label>
                        <input
                          className="merchant-bulk-input"
                          placeholder="House / street address"
                          {...register(`items.${index}.dropoffAddress`)}
                        />
                        {rowErrors?.dropoffAddress && (
                          <span className="merchant-bulk-error">{rowErrors.dropoffAddress.message}</span>
                        )}
                      </div>

                      <div className="merchant-bulk-field">
                        <label>Delivery City *</label>
                        <input
                          className="merchant-bulk-input"
                          placeholder="e.g. Kandy / Colombo 03"
                          {...register(`items.${index}.dropoffCity`)}
                        />
                        {rowErrors?.dropoffCity && (
                          <span className="merchant-bulk-error">{rowErrors.dropoffCity.message}</span>
                        )}
                      </div>

                      <div className="merchant-bulk-field">
                        <label>Postal Code (5 digits) *</label>
                        <input
                          className="merchant-bulk-input"
                          placeholder="e.g. 20000"
                          maxLength={5}
                          {...register(`items.${index}.dropoffPostalCode`, {
                            onChange: () => setBulkQuote(null),
                          })}
                        />
                        {rowErrors?.dropoffPostalCode && (
                          <span className="merchant-bulk-error">{rowErrors.dropoffPostalCode.message}</span>
                        )}
                      </div>

                      <div className="merchant-bulk-field">
                        <label>Parcel Description *</label>
                        <input
                          className="merchant-bulk-input"
                          placeholder="e.g. Cotton T-Shirt Pack"
                          {...register(`items.${index}.parcelDescription`)}
                        />
                        {rowErrors?.parcelDescription && (
                          <span className="merchant-bulk-error">{rowErrors.parcelDescription.message}</span>
                        )}
                      </div>

                      <div className="merchant-bulk-field">
                        <label>Parcel Size *</label>
                        <select
                          className="merchant-bulk-input"
                          {...register(`items.${index}.parcelSize`, {
                            onChange: () => setBulkQuote(null),
                          })}
                        >
                          {PARCEL_SIZE_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="merchant-bulk-field">
                        <label>Weight (kg) *</label>
                        <input
                          className="merchant-bulk-input"
                          type="number"
                          step="0.01"
                          min="0.01"
                          max="500"
                          {...register(`items.${index}.weightKg`, {
                            valueAsNumber: true,
                            onChange: () => setBulkQuote(null),
                          })}
                        />
                        {rowErrors?.weightKg && (
                          <span className="merchant-bulk-error">{rowErrors.weightKg.message}</span>
                        )}
                      </div>

                      <div className="merchant-bulk-field">
                        <label>Payment Method *</label>
                        <select
                          className="merchant-bulk-input"
                          {...register(`items.${index}.paymentMethod`)}
                        >
                          <option value="COD">Cash on Delivery (COD)</option>
                          <option value="PREPAID">Prepaid</option>
                        </select>
                      </div>

                      <div className="merchant-bulk-field">
                        <label>COD Amount (LKR)</label>
                        <input
                          className="merchant-bulk-input"
                          type="number"
                          step="0.01"
                          min="0"
                          disabled={rowPayment !== 'COD'}
                          placeholder={rowPayment === 'COD' ? '0.00' : 'N/A (Prepaid)'}
                          {...register(`items.${index}.codAmount`, {
                            setValueAs: optionalNonNegNumber,
                          })}
                        />
                        {rowErrors?.codAmount && (
                          <span className="merchant-bulk-error">{rowErrors.codAmount.message}</span>
                        )}
                      </div>

                      <div className="merchant-bulk-field">
                        <label>Delivery Instructions / Handling</label>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          <input
                            className="merchant-bulk-input"
                            placeholder="Optional notes"
                            {...register(`items.${index}.deliveryInstructions`)}
                          />
                          <label className="merchant-bulk-fragile" title="Mark parcel as fragile">
                            <input type="checkbox" {...register(`items.${index}.fragile`)} />
                            <span>Fragile</span>
                          </label>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div style={{ marginTop: '1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
              <button
                type="button"
                className="merchant-bulk-btn merchant-bulk-btn--secondary"
                disabled={fields.length >= 50}
                onClick={() => {
                  append(EMPTY_ITEM());
                  setBulkQuote(null);
                }}
              >
                <Plus size={15} />
                <span>Add Another Customer Order</span>
              </button>

              <span style={{ fontSize: '0.8rem', color: '#64748b' }}>
                {fields.length} of 50 max orders in this batch
              </span>
            </div>
          </section>
        </form>

        {/* STICKY RIGHT BATCH SUMMARY */}
        <aside className="merchant-bulk-aside" aria-label="Bulk batch summary">
          <div className="merchant-bulk-summary">
            <div className="merchant-bulk-summary__head">
              <span className="merchant-bulk-summary__eyebrow">Single-Courier Batch Summary</span>
              <h3>
                <Layers size={18} />
                <span>{liveStats.count} Customer Order{liveStats.count === 1 ? '' : 's'}</span>
              </h3>
            </div>

            <div className="merchant-bulk-summary__body">
              <div className="merchant-bulk-summary__row">
                <span>Handover</span>
                <strong>
                  {watchedPickupMethod === 'COURIER_PICKUP' ? '1 Courier Pickup' : 'Branch Drop-Off'}
                </strong>
              </div>
              <div className="merchant-bulk-summary__row">
                <span>Pickup Origin</span>
                <strong>
                  {watchedPickupCity || 'Not set'}
                  {watchedPickupPostal ? ` (${watchedPickupPostal})` : ''}
                </strong>
              </div>
              <div className="merchant-bulk-summary__row">
                <span>Total Batch Weight</span>
                <strong>{liveStats.totalWeight.toFixed(2)} kg</strong>
              </div>
              <div className="merchant-bulk-summary__row">
                <span>Payment Mix</span>
                <strong>
                  {liveStats.codCount} COD
                  {liveStats.prepaidCount > 0 ? ` · ${liveStats.prepaidCount} Prepaid` : ''}
                </strong>
              </div>
              <div className="merchant-bulk-summary__row">
                <span>Total COD Collection</span>
                <strong>{formatMoney(liveStats.totalCod)}</strong>
              </div>

              {/* Vehicle capacity indicator */}
              <div
                className={`merchant-bulk-vehicle ${
                  liveStats.vehicle.tone === 'warn' ? 'merchant-bulk-vehicle--warn' : ''
                }`}
              >
                <Truck size={16} />
                <div>
                  <strong>{liveStats.vehicle.label}</strong>
                  <span>{liveStats.vehicle.detail}</span>
                </div>
              </div>

              {liveStats.prepaidCount > 0 && (
                <div className="merchant-bulk-banner merchant-bulk-banner--info" style={{ margin: 0 }}>
                  <Info size={15} style={{ flexShrink: 0 }} />
                  <span>
                    Prepaid orders enter pickup once payment is confirmed. COD orders are confirmed immediately for single-courier pickup.
                  </span>
                </div>
              )}

              {/* Authoritative Batch Quote Box */}
              {bulkQuote && (
                <div className="merchant-bulk-quotebox">
                  <div className="merchant-bulk-quotebox__head">
                    <span>Authoritative Batch Total</span>
                    <strong>{formatMoney(bulkQuote.totalDeliveryFee, bulkQuote.currency)}</strong>
                  </div>
                  {bulkQuote.originBranch && (
                    <div className="merchant-bulk-quotebox__meta">
                      <MapPin size={13} />
                      <span>Origin Hub: {bulkQuote.originBranch.branchName}</span>
                    </div>
                  )}
                  <div className="merchant-bulk-quotebox__meta">
                    <ShieldCheck size={13} />
                    <span>
                      {bulkQuote.validItems}/{bulkQuote.totalItems} routes verified
                      {bulkQuote.invalidItems > 0 ? ` (${bulkQuote.invalidItems} need attention)` : ''}
                    </span>
                  </div>
                </div>
              )}

              {quoteError && (
                <div className="merchant-bulk-banner merchant-bulk-banner--error" style={{ margin: 0 }} role="alert">
                  <AlertCircle size={15} style={{ flexShrink: 0 }} />
                  <span>{quoteError}</span>
                </div>
              )}

              {/* Single-courier guarantee callout */}
              {watchedPickupMethod === 'COURIER_PICKUP' && (
                <div className="merchant-bulk-guarantee">
                  <ShieldCheck size={16} />
                  <span>
                    All orders share one Batch Code so your branch dispatcher assigns{' '}
                    <strong>one courier</strong> to collect every parcel in a single visit.
                  </span>
                </div>
              )}

              <div className="merchant-bulk-summary__actions">
                <button
                  type="button"
                  className="merchant-bulk-btn merchant-bulk-btn--secondary"
                  style={{ width: '100%', justifyContent: 'center' }}
                  disabled={quoteMutation.isPending || createMutation.isPending}
                  onClick={handleCalculateBatchQuote}
                >
                  {quoteMutation.isPending ? (
                    <>
                      <RefreshCw size={15} className="animate-spin" />
                      <span>Calculating Quotes…</span>
                    </>
                  ) : (
                    <>
                      <Calculator size={15} />
                      <span>Calculate Batch Quotes</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  className="merchant-bulk-btn merchant-bulk-btn--primary"
                  style={{ width: '100%', justifyContent: 'center' }}
                  disabled={createMutation.isPending || quoteMutation.isPending}
                  onClick={handleSubmitBulk}
                >
                  {createMutation.isPending ? (
                    <>
                      <RefreshCw size={15} className="animate-spin" />
                      <span>Submitting {liveStats.count} Orders…</span>
                    </>
                  ) : (
                    <>
                      <Layers size={15} />
                      <span>
                        Submit All {liveStats.count} Order{liveStats.count === 1 ? '' : 's'}
                      </span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
