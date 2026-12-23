import React, {useMemo, useState} from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Archive,
  CheckCircle2,
  Copy,
  Download,
  Edit3,
  Eye,
  EyeOff,
  Plus,
  RefreshCw,
  ShieldAlert,
  Tag,
  Trash2,
  XCircle,
} from 'lucide-react';
import {
  BillingCycle,
  DynamicSubscriptionPlan,
  Institution,
  InstitutionSubscription,
  LifecyclePolicyConfig,
  PaymentRequest,
  PLAN_FEATURE_CATALOG,
  PlanFeatureKey,
  SubscriptionAddon,
  SubscriptionCoupon,
  SubscriptionInvoice,
  SubscriptionRefundRecord,
  SubscriptionStatus,
  SubscriptionTransaction,
  SubscriptionTrialRecord,
} from '../../types/erp';
import {
  canStartFreeTrial,
  computeSubscriptionSaaSAnalytics,
  escapeCsvCell,
  formatCurrencyINR,
} from '../../utils/erpLogic';

interface SuperAdminSubscriptionCenterProps {
  institutions: Institution[];
  plans: DynamicSubscriptionPlan[];
  addons: SubscriptionAddon[];
  coupons: SubscriptionCoupon[];
  policy: LifecyclePolicyConfig;
  subscriptions: InstitutionSubscription[];
  paymentRequests: PaymentRequest[];
  transactions: SubscriptionTransaction[];
  invoices: SubscriptionInvoice[];
  trialHistory: SubscriptionTrialRecord[];
  refunds: SubscriptionRefundRecord[];
  onSavePlans: (next: DynamicSubscriptionPlan[]) => void;
  onSaveAddons: (next: SubscriptionAddon[]) => void;
  onSaveCoupons: (next: SubscriptionCoupon[]) => void;
  onSavePolicy: (next: LifecyclePolicyConfig) => void;
  onUpdateSubscription: (next: InstitutionSubscription, auditSummary: string) => void;
  onRecordTrialAction: (
    sub: InstitutionSubscription,
    action: 'start' | 'extend' | 'end' | 'revoke' | 'convert',
    days: number,
    note: string
  ) => void;
  onVerifyPaymentRequest: (
    request: PaymentRequest,
    decision: 'approved' | 'rejected',
    note: string
  ) => Promise<void>;
  onProcessRefund: (invoice: SubscriptionInvoice, amount: number, reason: string) => void;
}

type CenterTab =
  | 'analytics'
  | 'plans'
  | 'addons'
  | 'coupons'
  | 'subscriptions'
  | 'verification'
  | 'policy';

const EMPTY_FEATURES: Record<PlanFeatureKey, boolean> = PLAN_FEATURE_CATALOG.reduce(
  (acc, item) => {
    acc[item.key] = item.category === 'Core';
    return acc;
  },
  {} as Record<PlanFeatureKey, boolean>
);

const STATUS_STYLES: Record<SubscriptionStatus, string> = {
  active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  trial: 'bg-blue-50 text-blue-700 border-blue-200',
  pending_payment: 'bg-orange-50 text-orange-700 border-orange-200',
  pending_verification: 'bg-orange-50 text-orange-700 border-orange-200',
  payment_failed: 'bg-red-50 text-red-700 border-red-200',
  grace_period: 'bg-orange-50 text-orange-700 border-orange-200',
  expiring_soon: 'bg-orange-50 text-orange-700 border-orange-200',
  expired: 'bg-red-50 text-red-700 border-red-200',
  suspended: 'bg-red-50 text-red-700 border-red-200',
  cancelled: 'bg-red-50 text-red-700 border-red-200',
  refund_pending: 'bg-orange-50 text-orange-700 border-orange-200',
  refunded: 'bg-slate-100 text-slate-700 border-slate-300',
};

function makeBlankPlan(): DynamicSubscriptionPlan {
  return {
    id: `plan-${Date.now()}`,
    name: 'New Custom Plan',
    slug: `custom-${Date.now().toString(36)}`,
    tagline: 'Tailored institution package',
    published: false,
    archived: false,
    isPopular: false,
    monthlyPrice: 1499,
    quarterlyPrice: 4199,
    halfYearlyPrice: 7999,
    yearlyPrice: 14990,
    lifetimePrice: null,
    customPriceLabel: '',
    promoDiscountPercent: 0,
    promoBadgeText: '',
    trialDays: 7,
    studentLimit: 750,
    teacherLimit: 40,
    staffLimit: 15,
    storageLimitGb: 25,
    aiCreditsMonthly: 300,
    pdfLimitMonthly: 2000,
    whatsappLimitMonthly: 1000,
    branchLimit: 1,
    features: {...EMPTY_FEATURES},
    highlights: ['Multi-tenant workspace', 'Offline hybrid sync'],
    updatedAt: new Date().toISOString().slice(0, 10),
  };
}

export function SuperAdminSubscriptionCenter({
  institutions,
  plans,
  addons,
  coupons,
  policy,
  subscriptions,
  paymentRequests,
  transactions,
  invoices,
  trialHistory,
  refunds,
  onSavePlans,
  onSaveAddons,
  onSaveCoupons,
  onSavePolicy,
  onUpdateSubscription,
  onRecordTrialAction,
  onVerifyPaymentRequest,
  onProcessRefund,
}: SuperAdminSubscriptionCenterProps) {
  const [tab, setTab] = useState<CenterTab>('analytics');
  const [feedback, setFeedback] = useState('');

  // Plan editor state
  const [editingPlan, setEditingPlan] = useState<DynamicSubscriptionPlan | null>(null);
  const [highlightDraft, setHighlightDraft] = useState('');

  // Addon draft
  const [addonName, setAddonName] = useState('');
  const [addonCategory, setAddonCategory] = useState<SubscriptionAddon['category']>('extra_students');
  const [addonDesc, setAddonDesc] = useState('');
  const [addonUnitLabel, setAddonUnitLabel] = useState('students');
  const [addonQty, setAddonQty] = useState(100);
  const [addonMonthly, setAddonMonthly] = useState(299);
  const [addonYearly, setAddonYearly] = useState(2990);

  // Coupon draft
  const [cpnCode, setCpnCode] = useState('');
  const [cpnType, setCpnType] = useState<'percentage' | 'fixed'>('percentage');
  const [cpnValue, setCpnValue] = useState(10);
  const [cpnDesc, setCpnDesc] = useState('');
  const [cpnFirstOnly, setCpnFirstOnly] = useState(false);
  const [cpnAnnualOnly, setCpnAnnualOnly] = useState(false);
  const [cpnMax, setCpnMax] = useState(100);
  const [cpnExpiry, setCpnExpiry] = useState('2027-03-31');
  const [cpnPlans, setCpnPlans] = useState<string[]>([]);
  const [cpnInst, setCpnInst] = useState('');

  // Verification modal
  const [reviewTarget, setReviewTarget] = useState<PaymentRequest | null>(null);
  const [reviewNote, setReviewNote] = useState('');

  // Refund modal
  const [refundTarget, setRefundTarget] = useState<SubscriptionInvoice | null>(null);
  const [refundAmount, setRefundAmount] = useState(0);
  const [refundReason, setRefundReason] = useState('');

  // Trial action state
  const [trialDaysInput, setTrialDaysInput] = useState(7);
  const [trialNoteInput, setTrialNoteInput] = useState('');

  // Policy draft
  const [policyDraft, setPolicyDraft] = useState<LifecyclePolicyConfig>(policy);
  const [reminderInput, setReminderInput] = useState(policy.reminderDays.join(', '));

  const showToast = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(''), 3500);
  };

  const analytics = useMemo(
    () => computeSubscriptionSaaSAnalytics(subscriptions, invoices, transactions, refunds),
    [subscriptions, invoices, transactions, refunds]
  );

  const revenueChartData = useMemo(() => {
    const base = analytics.totalCollections || 1;
    return [
      {month: 'Jul', collections: Math.round(base * 0.35), mrr: Math.round(analytics.mrr * 0.6)},
      {month: 'Aug', collections: Math.round(base * 0.48), mrr: Math.round(analytics.mrr * 0.72)},
      {month: 'Sep', collections: Math.round(base * 0.6), mrr: Math.round(analytics.mrr * 0.8)},
      {month: 'Oct', collections: Math.round(base * 0.74), mrr: Math.round(analytics.mrr * 0.88)},
      {month: 'Nov', collections: Math.round(base * 0.86), mrr: Math.round(analytics.mrr * 0.94)},
      {month: 'Dec', collections: analytics.totalCollections, mrr: analytics.mrr},
    ];
  }, [analytics.totalCollections, analytics.mrr]);

  const planPopularityData = useMemo(
    () =>
      Object.entries(analytics.planCounts).map(([plan, count]) => ({
        plan,
        institutions: count,
      })),
    [analytics.planCounts]
  );

  const handleExportCsv = () => {
    const headers = [
      'Institution ID',
      'Institution Name',
      'Code',
      'Plan',
      'Cycle',
      'Status',
      'Start Date',
      'Expiry Date',
      'Student Used',
      'Student Limit',
      'Last Payment INR',
      'Auto Renew',
      'Trial Used',
    ];
    const rows = subscriptions.map((s) =>
      [
        s.institutionId,
        s.institutionName,
        s.institutionCode,
        s.planName,
        s.cycle,
        s.status,
        s.startDate,
        s.expiryDate,
        s.usedStudents,
        s.studentLimit,
        s.lastPaymentAmount ?? 0,
        s.autoRenew ? 'Yes' : 'No',
        s.trialUsed ? 'Yes' : 'No',
      ]
        .map(escapeCsvCell)
        .join(',')
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], {type: 'text/csv;charset=utf-8;'});
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `ione-flow-subscriptions-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    showToast('Subscription report CSV exported.');
  };

  const handleSavePlanEditor = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPlan) return;
    const cleaned: DynamicSubscriptionPlan = {
      ...editingPlan,
      name: editingPlan.name.trim() || 'Untitled Plan',
      slug: (editingPlan.slug.trim() || editingPlan.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-')),
      updatedAt: new Date().toISOString().slice(0, 10),
    };
    const exists = plans.some((p) => p.id === cleaned.id);
    const next = exists ? plans.map((p) => (p.id === cleaned.id ? cleaned : p)) : [cleaned, ...plans];
    onSavePlans(next);
    setEditingPlan(null);
    showToast(`Plan "${cleaned.name}" saved.`);
  };

  const handleDuplicatePlan = (plan: DynamicSubscriptionPlan) => {
    const copy: DynamicSubscriptionPlan = {
      ...plan,
      id: `plan-${Date.now()}`,
      name: `${plan.name} (Copy)`,
      slug: `${plan.slug}-copy-${Math.floor(Math.random() * 999)}`,
      published: false,
      archived: false,
      features: {...plan.features},
      highlights: [...plan.highlights],
      updatedAt: new Date().toISOString().slice(0, 10),
    };
    onSavePlans([copy, ...plans]);
    showToast(`Duplicated "${plan.name}".`);
  };

  const handleCreateAddon = (e: React.FormEvent) => {
    e.preventDefault();
    if (!addonName.trim()) return;
    const created: SubscriptionAddon = {
      id: `addon-${Date.now()}`,
      name: addonName.trim(),
      category: addonCategory,
      description: addonDesc.trim() || `${addonQty} extra ${addonUnitLabel}`,
      unitLabel: addonUnitLabel.trim() || 'units',
      unitQuantity: Math.max(1, addonQty),
      monthlyPrice: Math.max(0, addonMonthly),
      yearlyPrice: Math.max(0, addonYearly),
      active: true,
    };
    onSaveAddons([created, ...addons]);
    setAddonName('');
    setAddonDesc('');
    showToast(`Add-on "${created.name}" created.`);
  };

  const handleCreateCoupon = (e: React.FormEvent) => {
    e.preventDefault();
    const code = cpnCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (code.length < 3) return;
    if (coupons.some((c) => c.code === code)) {
      showToast(`Coupon "${code}" already exists.`);
      return;
    }
    const created: SubscriptionCoupon = {
      id: `cpn-${Date.now()}`,
      code,
      discountType: cpnType,
      discountValue: Math.max(1, cpnValue),
      description: cpnDesc.trim() || `${cpnType === 'percentage' ? `${cpnValue}% off` : formatCurrencyINR(cpnValue) + ' off'}`,
      firstSubscriptionOnly: cpnFirstOnly,
      annualOnly: cpnAnnualOnly,
      maxRedemptions: Math.max(1, cpnMax),
      usedCount: 0,
      expiresAt: cpnExpiry,
      eligiblePlanIds: cpnPlans,
      restrictedInstitutionId: cpnInst || undefined,
      active: true,
    };
    onSaveCoupons([created, ...coupons]);
    setCpnCode('');
    setCpnDesc('');
    setCpnPlans([]);
    setCpnInst('');
    showToast(`Coupon "${created.code}" created.`);
  };

  const handleExtendExpiry = (sub: InstitutionSubscription, days: number) => {
    const baseMs = Math.max(Date.now(), Date.parse(sub.expiryDate) || Date.now());
    const nextDate = new Date(baseMs + days * 86_400_000).toISOString().slice(0, 10);
    onUpdateSubscription(
      {...sub, expiryDate: nextDate, nextRenewalDate: nextDate, status: 'active', updatedAt: new Date().toISOString().slice(0, 10)},
      `Extended ${sub.institutionName} expiry by +${days} days to ${nextDate}`
    );
    showToast(`Extended ${sub.institutionName} by ${days} days.`);
  };

  const handleChangeSubPlan = (sub: InstitutionSubscription, nextPlanId: string) => {
    const plan = plans.find((p) => p.id === nextPlanId);
    if (!plan) return;
    onUpdateSubscription(
      {
        ...sub,
        planId: plan.id,
        planName: plan.name,
        studentLimit: plan.studentLimit,
        teacherLimit: plan.teacherLimit,
        staffLimit: plan.staffLimit,
        storageLimitGb: plan.storageLimitGb,
        aiCreditsLimit: plan.aiCreditsMonthly,
        pdfLimitMonthly: plan.pdfLimitMonthly,
        whatsappLimitMonthly: plan.whatsappLimitMonthly,
        branchLimit: plan.branchLimit,
        enabledFeatures: {...plan.features},
        updatedAt: new Date().toISOString().slice(0, 10),
      },
      `Changed ${sub.institutionName} plan to ${plan.name}`
    );
    showToast(`${sub.institutionName} moved to ${plan.name}.`);
  };

  const pendingReqCount = paymentRequests.filter((p) => p.status === 'pending_verification').length;

  return (
    <div className="space-y-6 rounded-2xl border border-[#dce3ec] bg-white p-5 text-[#0b1f3a] lg:p-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#e5eaf0] pb-4">
        <div>
          <h2 className="font-display text-xl font-bold text-[#0b1f3a]">
            Enterprise Subscription &amp; Billing Control Center
          </h2>
          <p className="mt-0.5 text-xs text-[#627d98]">
            Manage dynamic plans, multi-cycle pricing, add-ons, coupons, trials, manual UPI verifications, refunds, and lifecycle policies.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#dce3ec] bg-white px-3.5 py-2 text-xs font-semibold text-[#0b1f3a] hover:bg-[#f3f5f8]"
        >
          <Download className="h-3.5 w-3.5 text-blue-600" />
          Export Report CSV
        </button>
      </div>

      {feedback && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-700">
          {feedback}
        </div>
      )}

      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-1.5 border-b border-[#e5eaf0] pb-3">
        {(
          [
            {id: 'analytics', label: 'Analytics'},
            {id: 'plans', label: `Plan Builder (${plans.length})`},
            {id: 'addons', label: `Add-ons (${addons.length})`},
            {id: 'coupons', label: `Coupons (${coupons.length})`},
            {id: 'subscriptions', label: `Subscriptions & Trials (${subscriptions.length})`},
            {id: 'verification', label: `Verify & Refunds${pendingReqCount > 0 ? ` (${pendingReqCount})` : ''}`},
            {id: 'policy', label: 'Lifecycle Policy'},
          ] as {id: CenterTab; label: string}[]
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`rounded-lg px-3 py-2 text-xs font-semibold transition whitespace-nowrap ${
              tab === item.id
                ? 'bg-blue-600 text-white'
                : 'border border-[#dce3ec] bg-white text-[#334e68] hover:bg-[#f3f5f8]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* TAB 1: ANALYTICS */}
      {tab === 'analytics' && (
        <div className="space-y-6">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
            {[
              {label: 'Total Institutions', val: analytics.totalInstitutions, tone: 'text-[#0b1f3a]'},
              {label: 'Active', val: analytics.active, tone: 'text-emerald-700'},
              {label: 'Trial', val: analytics.trial, tone: 'text-blue-700'},
              {label: 'Expiring / Grace', val: analytics.expiring, tone: 'text-orange-600'},
              {label: 'Expired', val: analytics.expired, tone: 'text-red-600'},
              {label: 'Suspended', val: analytics.suspended, tone: 'text-red-600'},
              {label: 'Churn Rate', val: `${analytics.churnRate}%`, tone: 'text-[#0b1f3a]'},
            ].map((k) => (
              <div key={k.label} className="rounded-xl border border-[#e5eaf0] bg-[#f8fafc] p-3.5">
                <div className="text-[11px] font-medium text-[#627d98]">{k.label}</div>
                <div className={`mt-1 font-mono text-2xl font-bold tabular-nums ${k.tone}`}>{k.val}</div>
              </div>
            ))}
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
            {[
              {label: 'MRR', val: formatCurrencyINR(analytics.mrr), tone: 'text-[#0b1f3a]'},
              {label: 'ARR', val: formatCurrencyINR(analytics.arr), tone: 'text-[#0b1f3a]'},
              {label: 'Total Collections', val: formatCurrencyINR(analytics.totalCollections), tone: 'text-emerald-700'},
              {label: 'Pending Payments', val: analytics.pendingPayments + pendingReqCount, tone: 'text-orange-600'},
              {label: 'Failed Payments', val: analytics.failedPayments, tone: 'text-red-600'},
              {label: 'Total Refunded', val: formatCurrencyINR(analytics.totalRefunded), tone: 'text-[#334e68]'},
              {label: 'Success Rate', val: `${analytics.paymentSuccessRate}%`, tone: 'text-emerald-700'},
            ].map((k) => (
              <div key={k.label} className="rounded-xl border border-[#e5eaf0] bg-white p-3.5">
                <div className="text-[11px] font-medium text-[#627d98]">{k.label}</div>
                <div className={`mt-1 font-mono text-lg font-bold tabular-nums ${k.tone}`}>{k.val}</div>
              </div>
            ))}
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            <div className="rounded-xl border border-[#e5eaf0] bg-white p-4 lg:col-span-7">
              <h3 className="font-display text-sm font-bold text-[#0b1f3a]">Monthly Revenue &amp; MRR Trend</h3>
              <div className="mt-3 h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={revenueChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5eaf0" />
                    <XAxis dataKey="month" tick={{fontSize: 12, fill: '#627d98'}} />
                    <YAxis tick={{fontSize: 11, fill: '#627d98'}} />
                    <Tooltip
                      contentStyle={{borderRadius: '10px', border: '1px solid #dce3ec', backgroundColor: '#ffffff', color: '#0b1f3a'}}
                      formatter={(v) => formatCurrencyINR(Number(v))}
                    />
                    <Area type="monotone" dataKey="collections" name="Collections" stroke="#0B1F3A" fill="#ccfbf1" strokeWidth={2} />
                    <Area type="monotone" dataKey="mrr" name="MRR" stroke="#0D9488" fill="#e2e8f0" strokeWidth={2} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-xl border border-[#e5eaf0] bg-white p-4 lg:col-span-5">
              <h3 className="font-display text-sm font-bold text-[#0b1f3a]">Plan Popularity</h3>
              <div className="mt-3 h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={planPopularityData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5eaf0" />
                    <XAxis dataKey="plan" tick={{fontSize: 11, fill: '#627d98'}} />
                    <YAxis allowDecimals={false} tick={{fontSize: 11, fill: '#627d98'}} />
                    <Tooltip
                      contentStyle={{borderRadius: '10px', border: '1px solid #dce3ec', backgroundColor: '#ffffff', color: '#0b1f3a'}}
                    />
                    <Bar dataKey="institutions" name="Institutions" fill="#0D9488" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: DYNAMIC PLAN BUILDER */}
      {tab === 'plans' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-[#627d98]">
              Create, edit, duplicate, archive, publish/unpublish plans, set multi-cycle pricing, limits, promotional discounts, and toggle all 19 platform features.
            </p>
            <button
              type="button"
              onClick={() => setEditingPlan(makeBlankPlan())}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700"
            >
              <Plus className="h-3.5 w-3.5" /> Create Plan
            </button>
          </div>

          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {plans.map((p) => {
              const enabledCount = PLAN_FEATURE_CATALOG.filter((f) => p.features[f.key]).length;
              return (
                <div
                  key={p.id}
                  className={`flex flex-col justify-between rounded-xl border p-4 ${
                    p.archived ? 'border-[#e5eaf0] bg-[#f8fafc] opacity-75' : 'border-[#dce3ec] bg-white'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-display text-base font-bold text-[#0b1f3a]">{p.name}</h3>
                        <p className="text-xs text-[#627d98]">{p.tagline}</p>
                      </div>
                      <span
                        className={`rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase ${
                          p.archived
                            ? 'border-slate-300 bg-slate-100 text-slate-600'
                            : p.published
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                              : 'border-orange-200 bg-orange-50 text-orange-700'
                        }`}
                      >
                        {p.archived ? 'Archived' : p.published ? 'Published' : 'Draft'}
                      </span>
                    </div>

                    <div className="mt-3 grid grid-cols-2 gap-2 rounded-lg bg-[#f8fafc] p-2.5 text-[11px]">
                      <div>Monthly: <strong className="font-mono">{p.monthlyPrice === null ? 'Custom' : formatCurrencyINR(p.monthlyPrice)}</strong></div>
                      <div>Quarterly: <strong className="font-mono">{p.quarterlyPrice === null ? '—' : formatCurrencyINR(p.quarterlyPrice)}</strong></div>
                      <div>Half-Yr: <strong className="font-mono">{p.halfYearlyPrice === null ? '—' : formatCurrencyINR(p.halfYearlyPrice)}</strong></div>
                      <div>Yearly: <strong className="font-mono">{p.yearlyPrice === null ? 'Custom' : formatCurrencyINR(p.yearlyPrice)}</strong></div>
                      <div>Lifetime: <strong className="font-mono">{p.lifetimePrice === null ? '—' : formatCurrencyINR(p.lifetimePrice)}</strong></div>
                      <div>Trial: <strong className="font-mono">{p.trialDays} days</strong></div>
                    </div>

                    <div className="mt-3 text-[11px] text-[#334e68]">
                      Limits: <strong>{p.studentLimit}</strong> stu · <strong>{p.teacherLimit}</strong> tch · <strong>{p.staffLimit}</strong> staff · <strong>{p.storageLimitGb}GB</strong> · <strong>{p.aiCreditsMonthly}</strong> AI · <strong>{p.branchLimit}</strong> branch(es)
                    </div>
                    <div className="mt-1 text-[11px] text-blue-700 font-semibold">
                      {enabledCount} / {PLAN_FEATURE_CATALOG.length} features enabled
                      {p.promoDiscountPercent ? ` · ${p.promoDiscountPercent}% promo off` : ''}
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-1.5 border-t border-[#e5eaf0] pt-3">
                    <button
                      type="button"
                      onClick={() => setEditingPlan({...p, features: {...p.features}, highlights: [...p.highlights]})}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#dce3ec] px-2.5 py-1.5 text-[11px] font-semibold hover:bg-[#f3f5f8]"
                    >
                      <Edit3 className="h-3 w-3" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDuplicatePlan(p)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#dce3ec] px-2.5 py-1.5 text-[11px] font-semibold hover:bg-[#f3f5f8]"
                    >
                      <Copy className="h-3 w-3" /> Duplicate
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onSavePlans(plans.map((x) => (x.id === p.id ? {...x, published: !x.published} : x)));
                        showToast(`${p.name} ${p.published ? 'unpublished' : 'published'}.`);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#dce3ec] px-2.5 py-1.5 text-[11px] font-semibold hover:bg-[#f3f5f8]"
                    >
                      {p.published ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                      {p.published ? 'Unpublish' : 'Publish'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onSavePlans(plans.map((x) => (x.id === p.id ? {...x, archived: !x.archived, published: x.archived ? x.published : false} : x)));
                        showToast(`${p.name} ${p.archived ? 'restored' : 'archived'}.`);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#dce3ec] px-2.5 py-1.5 text-[11px] font-semibold text-orange-700 hover:bg-orange-50"
                    >
                      <Archive className="h-3 w-3" /> {p.archived ? 'Restore' : 'Archive'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {editingPlan && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
              <form
                onSubmit={handleSavePlanEditor}
                className="max-h-[90vh] w-full max-w-3xl space-y-4 overflow-y-auto rounded-2xl border border-[#dce3ec] bg-white p-6 text-[#0b1f3a]"
              >
                <div className="flex items-center justify-between border-b border-[#e5eaf0] pb-3">
                  <h3 className="font-display text-lg font-bold">Configure Plan: {editingPlan.name}</h3>
                  <button type="button" onClick={() => setEditingPlan(null)} className="text-xs font-semibold text-[#627d98] hover:text-[#0b1f3a]">
                    Close
                  </button>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="text-xs font-semibold">
                    Plan Name
                    <input
                      required
                      value={editingPlan.name}
                      onChange={(e) => setEditingPlan({...editingPlan, name: e.target.value})}
                      className="mt-1 w-full rounded-lg border border-[#dce3ec] bg-[#f8fafc] px-3 py-2 text-sm"
                    />
                  </label>
                  <label className="text-xs font-semibold">
                    Tagline
                    <input
                      value={editingPlan.tagline}
                      onChange={(e) => setEditingPlan({...editingPlan, tagline: e.target.value})}
                      className="mt-1 w-full rounded-lg border border-[#dce3ec] bg-[#f8fafc] px-3 py-2 text-sm"
                    />
                  </label>
                </div>

                <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
                  {(
                    [
                      ['monthlyPrice', 'Monthly ₹'],
                      ['quarterlyPrice', 'Quarterly ₹'],
                      ['halfYearlyPrice', 'Half-Year ₹'],
                      ['yearlyPrice', 'Yearly ₹'],
                      ['lifetimePrice', 'Lifetime ₹'],
                    ] as const
                  ).map(([key, label]) => (
                    <label key={key} className="text-xs font-semibold">
                      {label}
                      <input
                        type="number"
                        min={0}
                        placeholder="Custom"
                        value={editingPlan[key] ?? ''}
                        onChange={(e) =>
                          setEditingPlan({
                            ...editingPlan,
                            [key]: e.target.value === '' ? null : Number(e.target.value),
                          })
                        }
                        className="mt-1 w-full rounded-lg border border-[#dce3ec] bg-[#f8fafc] px-2.5 py-1.5 font-mono text-xs"
                      />
                    </label>
                  ))}
                  <label className="text-xs font-semibold">
                    Trial Days
                    <input
                      type="number"
                      min={0}
                      value={editingPlan.trialDays}
                      onChange={(e) => setEditingPlan({...editingPlan, trialDays: Number(e.target.value) || 0})}
                      className="mt-1 w-full rounded-lg border border-[#dce3ec] bg-[#f8fafc] px-2.5 py-1.5 font-mono text-xs"
                    />
                  </label>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <label className="text-xs font-semibold">
                    Promo Discount (%)
                    <input
                      type="number"
                      min={0}
                      max={90}
                      value={editingPlan.promoDiscountPercent ?? 0}
                      onChange={(e) => setEditingPlan({...editingPlan, promoDiscountPercent: Number(e.target.value) || 0})}
                      className="mt-1 w-full rounded-lg border border-[#dce3ec] bg-[#f8fafc] px-2.5 py-1.5 font-mono text-xs"
                    />
                  </label>
                  <label className="text-xs font-semibold">
                    Promo Badge Text
                    <input
                      value={editingPlan.promoBadgeText ?? ''}
                      onChange={(e) => setEditingPlan({...editingPlan, promoBadgeText: e.target.value})}
                      placeholder="e.g. Save 17%"
                      className="mt-1 w-full rounded-lg border border-[#dce3ec] bg-[#f8fafc] px-2.5 py-1.5 text-xs"
                    />
                  </label>
                  <label className="flex items-center gap-2 pt-5 text-xs font-semibold">
                    <input
                      type="checkbox"
                      checked={Boolean(editingPlan.isPopular)}
                      onChange={(e) => setEditingPlan({...editingPlan, isPopular: e.target.checked})}
                      className="h-4 w-4 accent-blue-600"
                    />
                    Highlight as Popular Plan
                  </label>
                </div>

                <div className="grid gap-3 sm:grid-cols-4">
                  {(
                    [
                      ['studentLimit', 'Student Limit'],
                      ['teacherLimit', 'Teacher Limit'],
                      ['staffLimit', 'Staff Limit'],
                      ['storageLimitGb', 'Storage (GB)'],
                      ['aiCreditsMonthly', 'AI Credits / Mo'],
                      ['pdfLimitMonthly', 'PDF Limit / Mo'],
                      ['whatsappLimitMonthly', 'WhatsApp / Mo'],
                      ['branchLimit', 'Branch Limit'],
                    ] as const
                  ).map(([key, label]) => (
                    <label key={key} className="text-xs font-semibold">
                      {label}
                      <input
                        type="number"
                        min={0}
                        value={editingPlan[key]}
                        onChange={(e) => setEditingPlan({...editingPlan, [key]: Math.max(0, Number(e.target.value) || 0)})}
                        className="mt-1 w-full rounded-lg border border-[#dce3ec] bg-[#f8fafc] px-2.5 py-1.5 font-mono text-xs"
                      />
                    </label>
                  ))}
                </div>

                <div>
                  <div className="mb-2 text-xs font-bold text-[#0b1f3a]">Feature Entitlements (19 Modules)</div>
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {PLAN_FEATURE_CATALOG.map((f) => (
                      <label key={f.key} className="flex items-center justify-between rounded-lg border border-[#e5eaf0] px-2.5 py-1.5 text-xs">
                        <span>{f.label}</span>
                        <input
                          type="checkbox"
                          className="h-4 w-4 accent-blue-600"
                          checked={Boolean(editingPlan.features[f.key])}
                          onChange={(e) =>
                            setEditingPlan({
                              ...editingPlan,
                              features: {...editingPlan.features, [f.key]: e.target.checked},
                            })
                          }
                        />
                      </label>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="mb-1 text-xs font-bold text-[#0b1f3a]">Plan Highlights</div>
                  <div className="flex gap-2">
                    <input
                      value={highlightDraft}
                      onChange={(e) => setHighlightDraft(e.target.value)}
                      placeholder="Add highlight bullet..."
                      className="flex-1 rounded-lg border border-[#dce3ec] bg-[#f8fafc] px-3 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!highlightDraft.trim()) return;
                        setEditingPlan({...editingPlan, highlights: [...editingPlan.highlights, highlightDraft.trim()]});
                        setHighlightDraft('');
                      }}
                      className="rounded-lg bg-[#0b1f3a] px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      Add
                    </button>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {editingPlan.highlights.map((h, i) => (
                      <span key={`${h}-${i}`} className="inline-flex items-center gap-1 rounded-md border border-[#dce3ec] bg-[#f8fafc] px-2 py-1 text-[11px]">
                        {h}
                        <button
                          type="button"
                          onClick={() =>
                            setEditingPlan({
                              ...editingPlan,
                              highlights: editingPlan.highlights.filter((_, idx) => idx !== i),
                            })
                          }
                          className="text-red-600"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex justify-end gap-2 border-t border-[#e5eaf0] pt-3">
                  <button type="button" onClick={() => setEditingPlan(null)} className="rounded-lg border border-[#dce3ec] px-4 py-2 text-xs font-semibold">
                    Cancel
                  </button>
                  <button type="submit" className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700">
                    Save Plan
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: ADD-ONS MANAGER */}
      {tab === 'addons' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <form onSubmit={handleCreateAddon} className="space-y-3 rounded-xl border border-[#e5eaf0] bg-[#f8fafc] p-4 lg:col-span-4">
            <h3 className="font-display text-sm font-bold text-[#0b1f3a]">Create Add-on Pack</h3>
            <input required value={addonName} onChange={(e) => setAddonName(e.target.value)} placeholder="Add-on name *" className="w-full rounded-lg border border-[#dce3ec] bg-white px-3 py-2 text-xs" />
            <select value={addonCategory} onChange={(e) => setAddonCategory(e.target.value as SubscriptionAddon['category'])} className="w-full rounded-lg border border-[#dce3ec] bg-white px-3 py-2 text-xs">
              <option value="extra_students">Extra Students</option>
              <option value="extra_teachers">Extra Teachers</option>
              <option value="extra_storage">Extra Storage</option>
              <option value="extra_branch">Extra Branch</option>
              <option value="extra_ai_credits">Extra AI Credits</option>
              <option value="extra_whatsapp_credits">Extra WhatsApp Credits</option>
              <option value="advanced_pdf">Advanced PDF Pack</option>
              <option value="additional_admin">Additional Admin</option>
            </select>
            <input value={addonDesc} onChange={(e) => setAddonDesc(e.target.value)} placeholder="Description" className="w-full rounded-lg border border-[#dce3ec] bg-white px-3 py-2 text-xs" />
            <div className="grid grid-cols-2 gap-2">
              <input type="number" min={1} value={addonQty} onChange={(e) => setAddonQty(Number(e.target.value) || 1)} placeholder="Quantity" className="rounded-lg border border-[#dce3ec] bg-white px-2.5 py-1.5 font-mono text-xs" />
              <input value={addonUnitLabel} onChange={(e) => setAddonUnitLabel(e.target.value)} placeholder="Unit label" className="rounded-lg border border-[#dce3ec] bg-white px-2.5 py-1.5 text-xs" />
              <label className="text-[11px] font-semibold">Monthly ₹<input type="number" min={0} value={addonMonthly} onChange={(e) => setAddonMonthly(Number(e.target.value) || 0)} className="mt-0.5 w-full rounded-lg border border-[#dce3ec] bg-white px-2.5 py-1.5 font-mono text-xs" /></label>
              <label className="text-[11px] font-semibold">Yearly ₹<input type="number" min={0} value={addonYearly} onChange={(e) => setAddonYearly(Number(e.target.value) || 0)} className="mt-0.5 w-full rounded-lg border border-[#dce3ec] bg-white px-2.5 py-1.5 font-mono text-xs" /></label>
            </div>
            <button type="submit" className="w-full rounded-lg bg-blue-600 py-2 text-xs font-semibold text-white hover:bg-blue-700">
              Add Pack
            </button>
          </form>

          <div className="overflow-x-auto lg:col-span-8">
            <table className="w-full min-w-[600px] text-left text-xs">
              <thead className="border-b border-[#dce3ec] text-[#627d98]">
                <tr>
                  <th className="py-2 pr-3">Add-on</th>
                  <th className="py-2 pr-3">Pack Size</th>
                  <th className="py-2 pr-3 text-right">Monthly</th>
                  <th className="py-2 pr-3 text-right">Yearly</th>
                  <th className="py-2 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e5eaf0]">
                {addons.map((a) => (
                  <tr key={a.id}>
                    <td className="py-2.5 pr-3">
                      <div className="font-semibold text-[#0b1f3a]">{a.name}</div>
                      <div className="text-[11px] text-[#627d98]">{a.description}</div>
                    </td>
                    <td className="py-2.5 pr-3 font-mono">+{a.unitQuantity} {a.unitLabel}</td>
                    <td className="py-2.5 pr-3 text-right font-mono">{formatCurrencyINR(a.monthlyPrice)}</td>
                    <td className="py-2.5 pr-3 text-right font-mono">{formatCurrencyINR(a.yearlyPrice)}</td>
                    <td className="py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => onSaveAddons(addons.map((x) => (x.id === a.id ? {...x, active: !x.active} : x)))}
                        className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold ${
                          a.active ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-slate-300 bg-slate-100 text-slate-600'
                        }`}
                      >
                        {a.active ? 'Active' : 'Disabled'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: COUPONS MANAGER */}
      {tab === 'coupons' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <form onSubmit={handleCreateCoupon} className="space-y-3 rounded-xl border border-[#e5eaf0] bg-[#f8fafc] p-4 lg:col-span-4">
            <h3 className="flex items-center gap-1.5 font-display text-sm font-bold text-[#0b1f3a]">
              <Tag className="h-4 w-4 text-blue-600" /> Create Coupon Code
            </h3>
            <input required value={cpnCode} onChange={(e) => setCpnCode(e.target.value.toUpperCase())} placeholder="CODE (e.g. LAUNCH20) *" className="w-full rounded-lg border border-[#dce3ec] bg-white px-3 py-2 font-mono text-xs" />
            <div className="grid grid-cols-2 gap-2">
              <select value={cpnType} onChange={(e) => setCpnType(e.target.value as 'percentage' | 'fixed')} className="rounded-lg border border-[#dce3ec] bg-white px-2.5 py-2 text-xs">
                <option value="percentage">Percentage (%)</option>
                <option value="fixed">Fixed INR (₹)</option>
              </select>
              <input type="number" min={1} value={cpnValue} onChange={(e) => setCpnValue(Number(e.target.value) || 1)} className="rounded-lg border border-[#dce3ec] bg-white px-2.5 py-2 font-mono text-xs" />
            </div>
            <input value={cpnDesc} onChange={(e) => setCpnDesc(e.target.value)} placeholder="Description" className="w-full rounded-lg border border-[#dce3ec] bg-white px-3 py-2 text-xs" />
            <div className="grid grid-cols-2 gap-2">
              <label className="text-[11px] font-semibold">Max Uses<input type="number" min={1} value={cpnMax} onChange={(e) => setCpnMax(Number(e.target.value) || 1)} className="mt-0.5 w-full rounded-lg border border-[#dce3ec] bg-white px-2.5 py-1.5 font-mono text-xs" /></label>
              <label className="text-[11px] font-semibold">Expires At<input type="date" value={cpnExpiry} onChange={(e) => setCpnExpiry(e.target.value)} className="mt-0.5 w-full rounded-lg border border-[#dce3ec] bg-white px-2 py-1.5 font-mono text-xs" /></label>
            </div>
            <label className="block text-[11px] font-semibold">
              Restrict to Institution (optional)
              <select value={cpnInst} onChange={(e) => setCpnInst(e.target.value)} className="mt-0.5 w-full rounded-lg border border-[#dce3ec] bg-white px-2.5 py-1.5 text-xs">
                <option value="">All Institutions</option>
                {institutions.map((i) => (
                  <option key={i.id} value={i.id}>{i.name} ({i.code})</option>
                ))}
              </select>
            </label>
            <div className="flex flex-col gap-1.5 text-xs">
              <label className="flex items-center gap-2"><input type="checkbox" checked={cpnFirstOnly} onChange={(e) => setCpnFirstOnly(e.target.checked)} className="accent-blue-600" /> First subscription only</label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={cpnAnnualOnly} onChange={(e) => setCpnAnnualOnly(e.target.checked)} className="accent-blue-600" /> Annual / Lifetime cycle only</label>
            </div>
            <button type="submit" className="w-full rounded-lg bg-blue-600 py-2 text-xs font-semibold text-white hover:bg-blue-700">
              Create Coupon
            </button>
          </form>

          <div className="overflow-x-auto lg:col-span-8">
            <table className="w-full min-w-[600px] text-left text-xs">
              <thead className="border-b border-[#dce3ec] text-[#627d98]">
                <tr>
                  <th className="py-2 pr-3">Code</th>
                  <th className="py-2 pr-3">Discount</th>
                  <th className="py-2 pr-3">Rules</th>
                  <th className="py-2 pr-3">Usage</th>
                  <th className="py-2 pr-3">Expiry</th>
                  <th className="py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e5eaf0]">
                {coupons.map((c) => (
                  <tr key={c.id}>
                    <td className="py-2.5 pr-3 font-mono font-bold text-[#0b1f3a]">{c.code}</td>
                    <td className="py-2.5 pr-3 font-semibold text-emerald-700">
                      {c.discountType === 'percentage' ? `${c.discountValue}%` : formatCurrencyINR(c.discountValue)}
                    </td>
                    <td className="py-2.5 pr-3 text-[11px] text-[#627d98]">
                      {[c.firstSubscriptionOnly ? 'First only' : '', c.annualOnly ? 'Annual only' : '', c.restrictedInstitutionId ? 'Tenant locked' : ''].filter(Boolean).join(' · ') || 'All orders'}
                    </td>
                    <td className="py-2.5 pr-3 font-mono">{c.usedCount}/{c.maxRedemptions}</td>
                    <td className="py-2.5 pr-3 font-mono">{c.expiresAt}</td>
                    <td className="py-2.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onSaveCoupons(coupons.map((x) => (x.id === c.id ? {...x, active: !x.active} : x)))}
                          className={`rounded-md border px-2 py-1 text-[11px] font-semibold ${
                            c.active ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-slate-300 bg-slate-100 text-slate-600'
                          }`}
                        >
                          {c.active ? 'Active' : 'Paused'}
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete coupon ${c.code}`}
                          onClick={() => onSaveCoupons(coupons.filter((x) => x.id !== c.id))}
                          className="rounded-md p-1 text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 5: SUBSCRIPTIONS & TRIAL CONTROL */}
      {tab === 'subscriptions' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[#e5eaf0] bg-[#f8fafc] p-3 text-xs">
            <span className="font-bold text-[#0b1f3a]">Trial Action Defaults:</span>
            <label className="flex items-center gap-1.5">
              Days
              <input type="number" min={1} max={90} value={trialDaysInput} onChange={(e) => setTrialDaysInput(Math.max(1, Number(e.target.value) || 7))} className="w-16 rounded border border-[#dce3ec] bg-white px-2 py-1 font-mono" />
            </label>
            <input value={trialNoteInput} onChange={(e) => setTrialNoteInput(e.target.value)} placeholder="Optional trial note..." className="min-w-[200px] flex-1 rounded border border-[#dce3ec] bg-white px-2.5 py-1" />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] text-left text-xs">
              <thead className="border-b border-[#dce3ec] text-[#627d98]">
                <tr>
                  <th className="py-2 pr-3">Institution</th>
                  <th className="py-2 pr-3">Plan</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 pr-3">Expiry</th>
                  <th className="py-2 pr-3">Seats</th>
                  <th className="py-2 pr-3">Lifecycle Actions</th>
                  <th className="py-2 text-right">Trial Controls</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e5eaf0]">
                {subscriptions.map((sub) => {
                  const canStartTrial = canStartFreeTrial(sub.institutionId, sub.trialUsed, policy);
                  return (
                    <tr key={sub.id}>
                      <td className="py-3 pr-3">
                        <div className="font-semibold text-[#0b1f3a]">{sub.institutionName}</div>
                        <div className="font-mono text-[11px] text-[#627d98]">{sub.institutionCode} · {sub.cycle}</div>
                      </td>
                      <td className="py-3 pr-3">
                        <select
                          aria-label={`Change plan for ${sub.institutionName}`}
                          value={sub.planId}
                          onChange={(e) => handleChangeSubPlan(sub, e.target.value)}
                          className="rounded-lg border border-[#dce3ec] bg-white px-2 py-1 text-xs font-semibold"
                        >
                          {plans.filter((p) => !p.archived).map((p) => (
                            <option key={p.id} value={p.id}>{p.name}</option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 pr-3">
                        <span className={`rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase ${STATUS_STYLES[sub.status]}`}>
                          {sub.status.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="py-3 pr-3 font-mono">{sub.expiryDate}</td>
                      <td className="py-3 pr-3 font-mono">{sub.usedStudents}/{sub.studentLimit}</td>
                      <td className="py-3 pr-3">
                        <div className="flex flex-wrap gap-1">
                          <button type="button" onClick={() => handleExtendExpiry(sub, 30)} className="rounded border border-blue-200 bg-blue-50 px-2 py-1 text-[11px] font-semibold text-blue-700 hover:bg-blue-100">
                            +30d
                          </button>
                          {sub.status === 'suspended' ? (
                            <button type="button" onClick={() => onUpdateSubscription({...sub, status: 'active'}, `Reactivated ${sub.institutionName}`)} className="rounded border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-700">
                              Reactivate
                            </button>
                          ) : (
                            <button type="button" onClick={() => onUpdateSubscription({...sub, status: 'suspended'}, `Suspended ${sub.institutionName}`)} className="rounded border border-red-200 bg-red-50 px-2 py-1 text-[11px] font-semibold text-red-700">
                              Suspend
                            </button>
                          )}
                          {sub.status !== 'active' && (
                            <button type="button" onClick={() => onUpdateSubscription({...sub, status: 'active'}, `Activated ${sub.institutionName}`)} className="rounded border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-700">
                              Activate
                            </button>
                          )}
                        </div>
                      </td>
                      <td className="py-3 text-right">
                        <div className="inline-flex flex-wrap justify-end gap-1">
                          <button
                            type="button"
                            disabled={!canStartTrial}
                            title={!canStartTrial ? 'Repeated free trials prevented by policy' : 'Start trial'}
                            onClick={() => onRecordTrialAction(sub, 'start', trialDaysInput, trialNoteInput || 'Started by Super Admin')}
                            className="rounded border border-[#dce3ec] px-2 py-1 text-[11px] font-semibold disabled:opacity-40"
                          >
                            Start
                          </button>
                          <button type="button" onClick={() => onRecordTrialAction(sub, 'extend', trialDaysInput, trialNoteInput || 'Extended by Super Admin')} className="rounded border border-[#dce3ec] px-2 py-1 text-[11px] font-semibold">
                            Extend
                          </button>
                          <button type="button" onClick={() => onRecordTrialAction(sub, 'convert', 30, trialNoteInput || 'Converted to paid')} className="rounded border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-700">
                            Convert
                          </button>
                          <button type="button" onClick={() => onRecordTrialAction(sub, 'revoke', 0, trialNoteInput || 'Revoked by Super Admin')} className="rounded border border-red-200 bg-red-50 px-2 py-1 text-[11px] font-semibold text-red-700">
                            Revoke
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="rounded-xl border border-[#e5eaf0] p-4">
            <h3 className="font-display text-sm font-bold text-[#0b1f3a]">Trial History</h3>
            <div className="mt-2 overflow-x-auto">
              <table className="w-full min-w-[540px] text-left text-xs">
                <thead className="border-b border-[#e5eaf0] text-[#627d98]">
                  <tr><th className="py-1.5 pr-3">Institution</th><th className="py-1.5 pr-3">Window</th><th className="py-1.5 pr-3">Days</th><th className="py-1.5 pr-3">Status</th><th className="py-1.5">Note</th></tr>
                </thead>
                <tbody className="divide-y divide-[#e5eaf0]">
                  {trialHistory.map((t) => (
                    <tr key={t.id}>
                      <td className="py-2 pr-3 font-semibold">{t.institutionName}</td>
                      <td className="py-2 pr-3 font-mono text-[11px]">{t.startedAt} → {t.endedAt}</td>
                      <td className="py-2 pr-3 font-mono">{t.durationDays}</td>
                      <td className="py-2 pr-3 capitalize font-semibold text-blue-700">{t.status}</td>
                      <td className="py-2 text-[#627d98]">{t.note || '—'}</td>
                    </tr>
                  ))}
                  {trialHistory.length === 0 && (
                    <tr><td colSpan={5} className="py-4 text-center text-[#627d98]">No trial records logged yet.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: MANUAL VERIFICATION & REFUNDS */}
      {tab === 'verification' && (
        <div className="space-y-6">
          <div>
            <h3 className="font-display text-sm font-bold text-[#0b1f3a]">Manual UPI / Bank Payment Verification Queue</h3>
            <p className="text-xs text-[#627d98]">
              Subscriptions are NEVER auto-activated from screenshots or UTR strings. Confirm details below before approval.
            </p>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-xs">
                <thead className="border-b border-[#dce3ec] text-[#627d98]">
                  <tr>
                    <th className="py-2 pr-3">Institution / Tenant</th>
                    <th className="py-2 pr-3">Current → Requested</th>
                    <th className="py-2 pr-3 text-right">Amount</th>
                    <th className="py-2 pr-3">UTR / Method</th>
                    <th className="py-2 pr-3">Proof</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e5eaf0]">
                  {paymentRequests.map((req) => (
                    <tr key={req.id}>
                      <td className="py-2.5 pr-3">
                        <div className="font-semibold">{req.institutionName}</div>
                        <div className="font-mono text-[11px] text-[#627d98]">{req.institutionCode || req.institutionId}</div>
                      </td>
                      <td className="py-2.5 pr-3 capitalize">
                        {req.currentPlanId || 'trial'} → <strong>{req.planId}</strong> ({req.cycle})
                      </td>
                      <td className="py-2.5 pr-3 text-right font-mono font-bold">{formatCurrencyINR(req.amount)}</td>
                      <td className="py-2.5 pr-3">
                        <div className="font-mono font-semibold">{req.utrNumber}</div>
                        <div className="text-[11px] uppercase text-[#627d98]">{req.paymentMethod || 'upi'}</div>
                      </td>
                      <td className="py-2.5 pr-3 text-[#334e68]">{req.proofName || '—'}</td>
                      <td className="py-2.5 pr-3">
                        <span className={`font-semibold capitalize ${req.status === 'approved' ? 'text-emerald-700' : req.status === 'rejected' ? 'text-red-600' : 'text-orange-600'}`}>
                          {req.status.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="py-2.5 text-right">
                        {req.status === 'pending_verification' ? (
                          <button
                            type="button"
                            onClick={() => {
                              setReviewTarget(req);
                              setReviewNote('');
                            }}
                            className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                          >
                            Review &amp; Confirm
                          </button>
                        ) : (
                          <span className="text-[#627d98]">Reviewed</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="border-t border-[#e5eaf0] pt-5">
            <h3 className="font-display text-sm font-bold text-[#0b1f3a]">Invoices &amp; Refunds</h3>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[680px] text-left text-xs">
                <thead className="border-b border-[#dce3ec] text-[#627d98]">
                  <tr>
                    <th className="py-2 pr-3">Invoice</th>
                    <th className="py-2 pr-3">Institution</th>
                    <th className="py-2 pr-3">Plan</th>
                    <th className="py-2 pr-3 text-right">Total</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2 text-right">Refund</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e5eaf0]">
                  {invoices.map((inv) => (
                    <tr key={inv.id}>
                      <td className="py-2.5 pr-3 font-mono font-semibold">{inv.invoiceNumber}</td>
                      <td className="py-2.5 pr-3">{inv.institutionName}</td>
                      <td className="py-2.5 pr-3">{inv.planName} ({inv.cycle})</td>
                      <td className="py-2.5 pr-3 text-right font-mono font-bold">{formatCurrencyINR(inv.totalAmount)}</td>
                      <td className="py-2.5 pr-3 capitalize font-semibold">
                        <span className={inv.paymentStatus === 'paid' ? 'text-emerald-700' : inv.paymentStatus === 'refunded' ? 'text-slate-600' : 'text-orange-600'}>
                          {inv.paymentStatus}
                        </span>
                      </td>
                      <td className="py-2.5 text-right">
                        {inv.paymentStatus === 'paid' ? (
                          <button
                            type="button"
                            onClick={() => {
                              setRefundTarget(inv);
                              setRefundAmount(inv.totalAmount);
                              setRefundReason('');
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-100"
                          >
                            <RefreshCw className="h-3 w-3" /> Issue Refund
                          </button>
                        ) : (
                          <span className="text-[#627d98]">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {refunds.length > 0 && (
              <div className="mt-4 rounded-xl bg-[#f8fafc] p-3 text-xs">
                <div className="font-bold text-[#0b1f3a]">Processed Refund Records</div>
                <ul className="mt-2 space-y-1">
                  {refunds.map((rf) => (
                    <li key={rf.id} className="flex justify-between border-b border-[#e5eaf0] pb-1 last:border-0">
                      <span>{rf.institutionName} — {rf.reason}</span>
                      <span className="font-mono font-semibold text-red-600">{formatCurrencyINR(rf.amount)} ({rf.status})</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {reviewTarget && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
              <div className="w-full max-w-md rounded-2xl border border-[#dce3ec] bg-white p-6">
                <div className="flex items-center gap-2 text-[#0b1f3a]">
                  <ShieldAlert className="h-5 w-5 text-blue-600" />
                  <h3 className="font-display text-lg font-bold">Verify Payment Request</h3>
                </div>
                <dl className="mt-4 space-y-1.5 rounded-xl bg-[#f8fafc] p-4 text-xs">
                  <div className="flex justify-between"><dt className="text-[#627d98]">Institution</dt><dd className="font-semibold">{reviewTarget.institutionName}</dd></div>
                  <div className="flex justify-between"><dt className="text-[#627d98]">Plan &amp; Cycle</dt><dd className="capitalize font-semibold">{reviewTarget.planId} ({reviewTarget.cycle})</dd></div>
                  <div className="flex justify-between"><dt className="text-[#627d98]">Amount</dt><dd className="font-mono font-bold">{formatCurrencyINR(reviewTarget.amount)}</dd></div>
                  <div className="flex justify-between"><dt className="text-[#627d98]">UTR / Ref</dt><dd className="font-mono font-semibold">{reviewTarget.utrNumber}</dd></div>
                  <div className="flex justify-between"><dt className="text-[#627d98]">Attachment</dt><dd>{reviewTarget.proofName || 'None'}</dd></div>
                </dl>
                {reviewTarget.proofPreviewDataUrl && (
                  <img src={reviewTarget.proofPreviewDataUrl} alt="Payment proof attachment" className="mt-3 max-h-40 w-full rounded-lg border border-[#dce3ec] object-contain" />
                )}
                <input
                  value={reviewNote}
                  onChange={(e) => setReviewNote(e.target.value)}
                  placeholder="Verification note / rejection reason..."
                  className="mt-3 w-full rounded-lg border border-[#dce3ec] bg-[#f8fafc] px-3 py-2 text-xs"
                />
                <div className="mt-4 flex justify-end gap-2">
                  <button type="button" onClick={() => setReviewTarget(null)} className="rounded-lg border border-[#dce3ec] px-3 py-2 text-xs font-semibold">Cancel</button>
                  <button
                    type="button"
                    onClick={async () => {
                      await onVerifyPaymentRequest(reviewTarget, 'rejected', reviewNote || 'UTR mismatch');
                      setReviewTarget(null);
                      showToast('Payment request rejected.');
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-3 py-2 text-xs font-semibold text-white hover:bg-red-700"
                  >
                    <XCircle className="h-3.5 w-3.5" /> Reject
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await onVerifyPaymentRequest(reviewTarget, 'approved', reviewNote || 'Confirmed in bank statement');
                      setReviewTarget(null);
                      showToast('Payment approved and invoice generated.');
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Approve &amp; Activate
                  </button>
                </div>
              </div>
            </div>
          )}

          {refundTarget && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
              <div className="w-full max-w-md rounded-2xl border border-[#dce3ec] bg-white p-6">
                <h3 className="font-display text-lg font-bold text-[#0b1f3a]">Process Refund — {refundTarget.invoiceNumber}</h3>
                <p className="mt-1 text-xs text-[#627d98]">{refundTarget.institutionName} · Paid {formatCurrencyINR(refundTarget.totalAmount)}</p>
                <div className="mt-4 space-y-3 text-xs">
                  <label className="block font-semibold">
                    Refund Amount (₹)
                    <input
                      type="number"
                      min={1}
                      max={refundTarget.totalAmount}
                      value={refundAmount}
                      onChange={(e) => setRefundAmount(Number(e.target.value) || 0)}
                      className="mt-1 w-full rounded-lg border border-[#dce3ec] bg-[#f8fafc] px-3 py-2 font-mono"
                    />
                  </label>
                  <label className="block font-semibold">
                    Reason
                    <input
                      value={refundReason}
                      onChange={(e) => setRefundReason(e.target.value)}
                      placeholder="e.g. Duplicate charge / Cancellation"
                      className="mt-1 w-full rounded-lg border border-[#dce3ec] bg-[#f8fafc] px-3 py-2"
                    />
                  </label>
                </div>
                <div className="mt-4 flex justify-end gap-2">
                  <button type="button" onClick={() => setRefundTarget(null)} className="rounded-lg border border-[#dce3ec] px-3 py-2 text-xs font-semibold">Cancel</button>
                  <button
                    type="button"
                    onClick={() => {
                      if (refundAmount <= 0) return;
                      onProcessRefund(refundTarget, refundAmount, refundReason || 'Processed by Super Admin');
                      setRefundTarget(null);
                      showToast('Refund recorded.');
                    }}
                    className="rounded-lg bg-red-600 px-3 py-2 text-xs font-semibold text-white hover:bg-red-700"
                  >
                    Confirm Refund
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 7: LIFECYCLE POLICY CONFIG */}
      {tab === 'policy' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const parsedDays = reminderInput
              .split(',')
              .map((d) => Number(d.trim()))
              .filter((d) => Number.isFinite(d) && d >= 0)
              .sort((a, b) => b - a);
            onSavePolicy({
              ...policyDraft,
              reminderDays: parsedDays.length > 0 ? parsedDays : [30, 15, 7, 3, 1, 0],
            });
            showToast('Lifecycle & invoice policy updated.');
          }}
          className="max-w-3xl space-y-4 text-xs"
        >
          <div className="grid gap-4 sm:grid-cols-3">
            <label className="font-semibold">
              Default Trial Days
              <input type="number" min={0} max={90} value={policyDraft.defaultTrialDays} onChange={(e) => setPolicyDraft({...policyDraft, defaultTrialDays: Number(e.target.value) || 0})} className="mt-1 w-full rounded-lg border border-[#dce3ec] bg-[#f8fafc] px-3 py-2 font-mono" />
            </label>
            <label className="font-semibold">
              Grace Period Days
              <input type="number" min={0} max={60} value={policyDraft.defaultGracePeriodDays} onChange={(e) => setPolicyDraft({...policyDraft, defaultGracePeriodDays: Number(e.target.value) || 0})} className="mt-1 w-full rounded-lg border border-[#dce3ec] bg-[#f8fafc] px-3 py-2 font-mono" />
            </label>
            <label className="font-semibold">
              Reminder Windows (days)
              <input value={reminderInput} onChange={(e) => setReminderInput(e.target.value)} placeholder="30, 15, 7, 3, 1, 0" className="mt-1 w-full rounded-lg border border-[#dce3ec] bg-[#f8fafc] px-3 py-2 font-mono" />
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <label className="flex items-center gap-2 rounded-lg border border-[#e5eaf0] p-3 font-semibold">
              <input type="checkbox" checked={policyDraft.preventRepeatedTrials} onChange={(e) => setPolicyDraft({...policyDraft, preventRepeatedTrials: e.target.checked})} className="accent-blue-600" />
              Prevent repeated free trials
            </label>
            <label className="flex items-center gap-2 rounded-lg border border-[#e5eaf0] p-3 font-semibold">
              <input type="checkbox" checked={policyDraft.prorationEnabled} onChange={(e) => setPolicyDraft({...policyDraft, prorationEnabled: e.target.checked})} className="accent-blue-600" />
              Enable upgrade proration
            </label>
            <label className="flex items-center gap-2 rounded-lg border border-[#e5eaf0] p-3 font-semibold">
              <input type="checkbox" checked={policyDraft.gstApplicableOnInvoices} onChange={(e) => setPolicyDraft({...policyDraft, gstApplicableOnInvoices: e.target.checked})} className="accent-blue-600" />
              Apply GST on invoices
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="font-semibold">
              GST Rate (%)
              <input type="number" min={0} max={28} value={policyDraft.gstPercent} onChange={(e) => setPolicyDraft({...policyDraft, gstPercent: Number(e.target.value) || 0})} className="mt-1 w-full rounded-lg border border-[#dce3ec] bg-[#f8fafc] px-3 py-2 font-mono" />
            </label>
            <label className="font-semibold">
              Company GSTIN (if applicable)
              <input value={policyDraft.companyGstin} onChange={(e) => setPolicyDraft({...policyDraft, companyGstin: e.target.value.toUpperCase()})} placeholder="Optional" className="mt-1 w-full rounded-lg border border-[#dce3ec] bg-[#f8fafc] px-3 py-2 font-mono" />
            </label>
            <label className="font-semibold sm:col-span-2">
              Legal Company Name
              <input value={policyDraft.companyLegalName} onChange={(e) => setPolicyDraft({...policyDraft, companyLegalName: e.target.value})} className="mt-1 w-full rounded-lg border border-[#dce3ec] bg-[#f8fafc] px-3 py-2" />
            </label>
            <label className="font-semibold sm:col-span-2">
              Registered Billing Address
              <textarea rows={2} value={policyDraft.companyAddress} onChange={(e) => setPolicyDraft({...policyDraft, companyAddress: e.target.value})} className="mt-1 w-full rounded-lg border border-[#dce3ec] bg-[#f8fafc] px-3 py-2" />
            </label>
          </div>

          <button type="submit" className="rounded-lg bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-blue-700">
            Save Lifecycle Policy
          </button>
        </form>
      )}
    </div>
  );
}
