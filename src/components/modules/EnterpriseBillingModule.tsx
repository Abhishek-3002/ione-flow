import React, {useEffect, useMemo, useState} from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  CreditCard,
  Download,
  ExternalLink,
  HelpCircle,
  Lock,
  Plus,
  Printer,
  RefreshCw,
  ShieldCheck,
  Tag,
  Upload,
  X,
} from 'lucide-react';
import {
  AuthSession,
  BillingCycle,
  BRAND_NAME,
  BRAND_OWNER,
  DynamicSubscriptionPlan,
  Institution,
  InstitutionSubscription,
  IONE_SUPPORT_EMAIL,
  IONE_SUPPORT_PHONE,
  LifecyclePolicyConfig,
  PaymentRequest,
  PLAN_FEATURE_CATALOG,
  PlatformSettings,
  SubscriptionAddon,
  SubscriptionCoupon,
  SubscriptionInvoice,
  SubscriptionNotificationRecord,
  SubscriptionTransaction,
  SupportTicketCategory,
} from '../../types/erp';
import {
  buildUpiPaymentUri,
  calculatePlanChangeQuote,
  evaluateSubscriptionLifecycle,
  formatCurrencyINR,
  getCyclePrice,
  validateCouponForOrder,
} from '../../utils/erpLogic';
import {QrCodeCanvas} from '../QrCodeCanvas';
import {BrandLogo} from '../BrandLogo';
import {SupportContactStrip} from '../SupportContactStrip';

interface EnterpriseBillingModuleProps {
  session: AuthSession;
  institution: Institution;
  platformSettings: PlatformSettings;
  plans: DynamicSubscriptionPlan[];
  addons: SubscriptionAddon[];
  coupons: SubscriptionCoupon[];
  policy: LifecyclePolicyConfig;
  subscription: InstitutionSubscription;
  paymentRequests: PaymentRequest[];
  transactions: SubscriptionTransaction[];
  invoices: SubscriptionInvoice[];
  notifications: SubscriptionNotificationRecord[];
  onSubmitPaymentRequest: (req: Omit<PaymentRequest, 'id' | 'status' | 'createdAt' | 'submittedBy'>) => Promise<void>;
  onToggleAutoRenew: (enabled: boolean) => void;
  onOpenSupportTicket: (category: SupportTicketCategory, subjectPreset?: string) => void;
}

const STATUS_BADGE: Record<InstitutionSubscription['status'], string> = {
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

const QUICK_SUB_HELP: {label: string; category: SupportTicketCategory}[] = [
  {label: 'Plan not activated', category: 'subscription_problems'},
  {label: 'Payment deducted but inactive', category: 'payment_problems'},
  {label: 'Incorrect plan assigned', category: 'plan_upgrade_downgrade'},
  {label: 'Renewal failed', category: 'payment_problems'},
  {label: 'Trial expired', category: 'subscription_expiry'},
  {label: 'Student limit reached', category: 'extra_student_limit'},
  {label: 'Upgrade not working', category: 'plan_upgrade_downgrade'},
  {label: 'Invoice missing', category: 'payment_verification'},
  {label: 'UTR verification pending', category: 'payment_verification'},
  {label: 'Refund request', category: 'payment_problems'},
];

export function EnterpriseBillingModule({
  session,
  institution,
  platformSettings,
  plans,
  addons,
  coupons,
  policy,
  subscription,
  paymentRequests,
  transactions,
  invoices,
  notifications,
  onSubmitPaymentRequest,
  onToggleAutoRenew,
  onOpenSupportTicket,
}: EnterpriseBillingModuleProps) {
  // Security rule: Teachers, Students & Parents cannot access institutional billing management
  if (session.role === 'teacher' || session.role === 'student' || session.role === 'parent') {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-[#dce3ec] bg-white p-10 text-center">
        <Lock className="mx-auto h-8 w-8 text-[#627d98]" />
        <h1 className="mt-3 font-display text-xl font-bold text-[#0b1f3a]">Billing Access Restricted</h1>
        <p className="mt-2 text-sm text-[#627d98]">
          Institutional subscription and billing records are restricted to authorized School/College Administrators and Accountants.
        </p>
      </div>
    );
  }

  const [tab, setTab] = useState<'overview' | 'plans' | 'addons' | 'invoices' | 'help'>('overview');
  const [selectedCycle, setSelectedCycle] = useState<BillingCycle>('yearly');
  const [comparePlan, setComparePlan] = useState<DynamicSubscriptionPlan | null>(null);
  const [checkoutAddon, setCheckoutAddon] = useState<SubscriptionAddon | null>(null);
  const [couponInput, setCouponInput] = useState('');
  const [couponStatus, setCouponStatus] = useState<{valid: boolean; discountAmount: number; reason?: string; code?: string} | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<'upi' | 'razorpay' | 'bank_transfer' | 'cash'>('upi');
  const [utrNumber, setUtrNumber] = useState('');
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().slice(0, 10));
  const [proofName, setProofName] = useState('');
  const [notice, setNotice] = useState('');
  const [activeInvoice, setActiveInvoice] = useState<SubscriptionInvoice | null>(null);
  const [razorpayConfigured, setRazorpayConfigured] = useState(false);

  useEffect(() => {
    fetch('/api/billing/providers/status')
      .then((r) => (r.ok ? r.json() : null))
      .then((d: {razorpayConfigured?: boolean} | null) => {
        if (d) setRazorpayConfigured(Boolean(d.razorpayConfigured));
      })
      .catch(() => undefined);
  }, []);

  const publishedPlans = useMemo(() => plans.filter((p) => p.published && !p.archived), [plans]);
  const activeAddons = useMemo(() => addons.filter((a) => a.active), [addons]);
  const lifecycle = evaluateSubscriptionLifecycle(subscription.expiryDate, subscription.gracePeriodDays, subscription.status);

  const myRequests = paymentRequests.filter((r) => r.institutionId === institution.id);
  const myTransactions = transactions.filter((t) => t.institutionId === institution.id);
  const myInvoices = invoices.filter((i) => i.institutionId === institution.id);
  const myNotifications = notifications.filter((n) => n.institutionId === institution.id);

  const availableSeats = Math.max(0, subscription.studentLimit - subscription.usedStudents);
  const quote = comparePlan
    ? calculatePlanChangeQuote(subscription, comparePlan, selectedCycle, policy, couponStatus?.valid ? couponStatus.discountAmount : 0)
    : null;

  const addonPrice = checkoutAddon ? (selectedCycle === 'yearly' ? checkoutAddon.yearlyPrice : checkoutAddon.monthlyPrice) : 0;
  const effectivePayable = checkoutAddon ? addonPrice : quote?.totalPayable || 0;

  const upiUri = buildUpiPaymentUri(
    platformSettings.platformUpiId,
    platformSettings.platformUpiName,
    Math.max(1, effectivePayable || 999),
    `${institution.code} ${checkoutAddon ? checkoutAddon.name : comparePlan?.name || subscription.planName}`
  );

  const handleApplyCoupon = () => {
    if (!comparePlan || !couponInput.trim()) return;
    const match = coupons.find((c) => c.code.toUpperCase() === couponInput.trim().toUpperCase());
    const base = getCyclePrice(comparePlan, selectedCycle) || 0;
    const res = validateCouponForOrder(match, {
      planId: comparePlan.id,
      cycle: selectedCycle,
      institutionId: institution.id,
      baseAmount: base,
      isFirstSubscription: subscription.status === 'trial',
    });
    setCouponStatus({...res, code: match?.code || couponInput.trim().toUpperCase()});
  };

  const handleRazorpayCheckout = async () => {
    setNotice('');
    try {
      const res = await fetch('/api/billing/razorpay/create-order', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          amountInr: effectivePayable,
          receipt: `${institution.code}-${Date.now()}`,
          institutionId: institution.id,
          planId: comparePlan?.id || subscription.planId,
        }),
      });
      const data = (await res.json()) as {error?: string; orderId?: string};
      if (!res.ok) {
        setNotice(data.error || 'Razorpay checkout unavailable. Please use Manual UPI verification.');
        return;
      }
      setNotice(`Razorpay order ${data.orderId} created on server. Complete checkout to trigger server-side signature verification.`);
    } catch {
      setNotice('Unable to reach payment verification server.');
    }
  };

  const handleSubmitManualVerification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (utrNumber.trim().length < 6) {
      setNotice('Please enter a valid UTR / transaction reference (minimum 6 characters).');
      return;
    }
    await onSubmitPaymentRequest({
      institutionId: institution.id,
      institutionName: institution.name,
      institutionCode: institution.code,
      currentPlanId: subscription.planId,
      planId: comparePlan?.id || subscription.planId,
      cycle: selectedCycle,
      amount: Math.max(1, effectivePayable),
      extraStudents: checkoutAddon?.category === 'extra_students' ? checkoutAddon.unitQuantity : 0,
      utrNumber: utrNumber.trim(),
      paymentDate,
      paymentMethod,
      couponCode: couponStatus?.valid ? couponStatus.code : undefined,
      proofName: proofName || 'manual-payment-proof',
    });
    setNotice('Submitted as Pending Verification. Your subscription activates ONLY after Super Admin verifies payment in the bank statement.');
    setUtrNumber('');
    setProofName('');
    setComparePlan(null);
    setCheckoutAddon(null);
    setCouponInput('');
    setCouponStatus(null);
    setTab('invoices');
  };

  const usagePct = (used: number, limit: number) => (limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0);

  return (
    // Pure White Subscription Surface (No purple/lavender anywhere)
    <div className="mx-auto max-w-7xl space-y-6 rounded-2xl bg-white p-4 text-[#0b1f3a] sm:p-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#e5eaf0] pb-5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-2xl font-bold text-[#0b1f3a]">Subscription &amp; Billing</h1>
            <span className={`rounded-md border px-2.5 py-0.5 text-xs font-bold capitalize ${STATUS_BADGE[lifecycle.status]}`}>
              {lifecycle.status.replace(/_/g, ' ')}
            </span>
          </div>
          <p className="mt-1 text-xs text-[#627d98]">
            {institution.name} ({institution.code}) · All institution records remain safely preserved regardless of subscription status.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setTab('plans')}
            className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
          >
            Upgrade / Change Plan
          </button>
          <button
            type="button"
            onClick={() => setTab('addons')}
            className="rounded-lg border border-[#dce3ec] bg-white px-3 py-2 text-xs font-semibold text-[#0b1f3a] hover:bg-[#f8fafc]"
          >
            Buy Add-ons
          </button>
          <button
            type="button"
            onClick={() => setTab('help')}
            className="inline-flex items-center gap-1 rounded-lg border border-[#dce3ec] bg-white px-3 py-2 text-xs font-semibold text-[#0b1f3a] hover:bg-[#f8fafc]"
          >
            <HelpCircle className="h-3.5 w-3.5 text-blue-600" />
            Subscription Help
          </button>
        </div>
      </div>

      {/* Sub Navigation Tabs */}
      <div className="flex flex-wrap gap-1 rounded-xl border border-[#e5eaf0] bg-[#f8fafc] p-1">
        {(
          [
            {id: 'overview', label: 'My Subscription'},
            {id: 'plans', label: 'Plans & Pricing'},
            {id: 'addons', label: 'Add-ons'},
            {id: 'invoices', label: `Payments & Invoices (${myInvoices.length})`},
            {id: 'help', label: 'Subscription Help'},
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
              tab === t.id ? 'bg-white text-[#0b1f3a] shadow-xs ring-1 ring-[#dce3ec]' : 'text-[#627d98] hover:text-[#0b1f3a]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Expiry / Grace / Trial Reminder Banner */}
      {(lifecycle.status === 'trial' || lifecycle.status === 'expiring_soon' || lifecycle.status === 'grace_period' || lifecycle.status === 'expired') && (
        <div
          className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs ${
            lifecycle.status === 'expired'
              ? 'border-red-200 bg-red-50 text-red-800'
              : 'border-orange-200 bg-orange-50 text-orange-800'
          }`}
        >
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>
              {lifecycle.status === 'trial' && (
                <>Your <strong>{subscription.planName} Trial</strong> ends on <strong>{subscription.expiryDate}</strong> ({lifecycle.daysRemaining} days remaining).</>
              )}
              {lifecycle.status === 'expiring_soon' && (
                <>Your subscription expires in <strong>{lifecycle.daysRemaining} days</strong> ({subscription.expiryDate}). Renew early to avoid interruptions.</>
              )}
              {lifecycle.status === 'grace_period' && (
                <>Grace period active ({subscription.gracePeriodDays} days). Renew now — your school records are completely safe.</>
              )}
              {lifecycle.status === 'expired' && (
                <>Subscription expired. Paid features are paused per policy, and <strong>zero institution records were deleted</strong>.</>
              )}
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              const curr = publishedPlans.find((p) => p.id === subscription.planId) || publishedPlans[1];
              if (curr) setComparePlan(curr);
            }}
            className="rounded-lg bg-blue-600 px-3 py-1.5 font-semibold text-white hover:bg-blue-700"
          >
            Renew Subscription
          </button>
        </div>
      )}

      {notice && (
        <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-xs font-medium text-[#0b1f3a]">
          {notice}
        </div>
      )}

      {/* TAB: OVERVIEW */}
      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-[#dce3ec] bg-[#f8fafc] p-5">
              <div className="text-xs text-[#627d98]">Current Plan</div>
              <div className="mt-1 font-display text-2xl font-bold text-[#0b1f3a]">{subscription.planName}</div>
              <div className="mt-1 text-xs capitalize text-[#334e68]">Cycle: {subscription.cycle.replace('_', ' ')}</div>
            </div>
            <div className="rounded-xl border border-[#dce3ec] bg-[#f8fafc] p-5">
              <div className="text-xs text-[#627d98]">Remaining Days</div>
              <div className={`mt-1 font-mono text-2xl font-bold tabular-nums ${lifecycle.daysRemaining <= 7 ? 'text-orange-600' : 'text-emerald-700'}`}>
                {lifecycle.daysRemaining} days
              </div>
              <div className="mt-1 text-xs text-[#334e68]">Expires {subscription.expiryDate}</div>
            </div>
            <div className="rounded-xl border border-[#dce3ec] bg-[#f8fafc] p-5">
              <div className="text-xs text-[#627d98]">Student Seats</div>
              <div className="mt-1 font-mono text-2xl font-bold text-[#0b1f3a] tabular-nums">
                {subscription.usedStudents} <span className="text-sm font-normal text-[#627d98]">/ {subscription.studentLimit}</span>
              </div>
              <div className="mt-1 text-xs text-emerald-700 font-semibold">{availableSeats} available seats</div>
            </div>
            <div className="rounded-xl border border-[#dce3ec] bg-[#f8fafc] p-5">
              <div className="text-xs text-[#627d98]">Dates &amp; Renewal</div>
              <div className="mt-1.5 space-y-1 text-xs text-[#334e68]">
                <div className="flex justify-between"><span>Started:</span><span className="font-mono font-semibold">{subscription.startDate}</span></div>
                <div className="flex justify-between"><span>Next Renewal:</span><span className="font-mono font-semibold">{subscription.nextRenewalDate}</span></div>
                <label className="mt-1 flex items-center justify-between border-t border-[#dce3ec] pt-1.5 font-semibold">
                  <span>Auto-renew pref.</span>
                  <input type="checkbox" checked={subscription.autoRenew} onChange={(e) => onToggleAutoRenew(e.target.checked)} className="h-4 w-4 accent-blue-600" />
                </label>
              </div>
            </div>
          </div>

          {/* Usage Meters */}
          <div className="rounded-2xl border border-[#dce3ec] bg-white p-5">
            <h2 className="font-display text-base font-bold text-[#0b1f3a]">Resource Utilization</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {[
                {label: 'Students', used: subscription.usedStudents, limit: subscription.studentLimit, suffix: ''},
                {label: 'Teachers', used: subscription.usedTeachers, limit: subscription.teacherLimit, suffix: ''},
                {label: 'Staff', used: subscription.usedStaff, limit: subscription.staffLimit, suffix: ''},
                {label: 'Storage', used: subscription.usedStorageGb, limit: subscription.storageLimitGb, suffix: ' GB'},
                {label: 'AI Credits / Mo', used: subscription.usedAiCredits, limit: subscription.aiCreditsLimit, suffix: ''},
              ].map((m) => {
                const pct = usagePct(m.used, m.limit);
                return (
                  <div key={m.label} className="rounded-xl border border-[#e5eaf0] bg-[#f8fafc] p-3.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#334e68]">{m.label}</span>
                      <span className="font-mono text-[#627d98]">{pct}%</span>
                    </div>
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#e5eaf0]">
                      <div className={`h-full rounded-full ${pct > 85 ? 'bg-orange-500' : 'bg-blue-600'}`} style={{width: `${pct}%`}} />
                    </div>
                    <div className="mt-1.5 font-mono text-xs text-[#0b1f3a] tabular-nums">
                      {m.used}{m.suffix} / {m.limit}{m.suffix}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Enabled Modules + Active Reminders */}
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="rounded-2xl border border-[#dce3ec] bg-white p-5 lg:col-span-8">
              <h2 className="font-display text-base font-bold text-[#0b1f3a]">Enabled Plan Entitlements ({PLAN_FEATURE_CATALOG.filter((f) => subscription.enabledFeatures[f.key]).length} / {PLAN_FEATURE_CATALOG.length})</h2>
              <div className="mt-3 grid gap-2 sm:grid-cols-2 md:grid-cols-3">
                {PLAN_FEATURE_CATALOG.map((f) => {
                  const enabled = Boolean(subscription.enabledFeatures[f.key]);
                  return (
                    <div
                      key={f.key}
                      className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium ${
                        enabled ? 'border-emerald-200 bg-emerald-50/50 text-[#0b1f3a]' : 'border-[#e5eaf0] bg-[#f8fafc] text-[#94a3b8]'
                      }`}
                    >
                      {enabled ? <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600" /> : <X className="h-3.5 w-3.5 shrink-0" />}
                      <span className="truncate">{f.label}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="space-y-4 lg:col-span-4">
              <div className="rounded-2xl border border-[#dce3ec] bg-white p-5">
                <h2 className="font-display text-base font-bold text-[#0b1f3a]">Renewal Notifications</h2>
                <div className="mt-3 space-y-2.5 text-xs">
                  {myNotifications.slice(0, 4).map((n) => (
                    <div key={n.id} className="rounded-lg border border-[#e5eaf0] bg-[#f8fafc] p-3">
                      <div className="font-bold text-[#0b1f3a]">{n.title}</div>
                      <p className="mt-0.5 text-[#627d98]">{n.message}</p>
                      <div className="mt-1 text-[10px] font-mono text-blue-700">
                        {n.channel} · {n.deliveryStatus.replace(/_/g, ' ')} · {n.createdAt}
                      </div>
                    </div>
                  ))}
                  {myNotifications.length === 0 && <p className="text-[#627d98]">No pending reminders.</p>}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setTab('invoices')}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#dce3ec] bg-[#f8fafc] py-2.5 text-xs font-semibold text-[#0b1f3a] hover:bg-[#ebf0f5]"
              >
                <CreditCard className="h-4 w-4 text-blue-600" /> Manage Payment Methods &amp; Invoices
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB: PLANS & PRICING */}
      {tab === 'plans' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold text-[#0b1f3a]">Dynamic Subscription Plans</h2>
              <p className="text-xs text-[#627d98]">Pricing, limits, and module access are loaded directly from platform configuration.</p>
            </div>
            <div className="flex flex-wrap gap-1 rounded-xl border border-[#dce3ec] bg-[#f8fafc] p-1 text-xs">
              {(
                [
                  {id: 'monthly', label: 'Monthly'},
                  {id: 'quarterly', label: 'Quarterly'},
                  {id: 'half_yearly', label: 'Half-Yearly'},
                  {id: 'yearly', label: 'Yearly'},
                  {id: 'lifetime', label: 'Lifetime'},
                ] as const
              ).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedCycle(c.id)}
                  className={`rounded-lg px-3 py-1.5 font-semibold transition ${
                    selectedCycle === c.id ? 'bg-blue-600 text-white' : 'text-[#334e68] hover:bg-white'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            {publishedPlans.map((plan) => {
              const price = getCyclePrice(plan, selectedCycle);
              const isCurrent = plan.id === subscription.planId;
              return (
                <div
                  key={plan.id}
                  className={`flex flex-col rounded-2xl border p-5 transition ${
                    plan.isPopular ? 'border-blue-600 bg-white ring-1 ring-blue-600/20' : 'border-[#dce3ec] bg-white'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-display text-base font-bold text-[#0b1f3a]">{plan.name}</div>
                    {plan.promoBadgeText && (
                      <span className="rounded bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-blue-700">{plan.promoBadgeText}</span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-[#627d98]">{plan.tagline}</p>
                  <div className="mt-4 font-mono text-2xl font-bold text-[#0b1f3a] tabular-nums">
                    {price === null ? (plan.customPriceLabel || 'Custom') : formatCurrencyINR(price)}
                    {price !== null && selectedCycle !== 'lifetime' && (
                      <span className="text-xs font-normal text-[#627d98]">/{selectedCycle.replace('_', ' ')}</span>
                    )}
                  </div>
                  {plan.promoDiscountPercent ? (
                    <div className="mt-0.5 text-[11px] font-bold text-emerald-700">{plan.promoDiscountPercent}% promo discount applied at checkout</div>
                  ) : null}
                  <div className="mt-3 space-y-1 border-t border-[#e5eaf0] pt-3 text-[11px] text-[#334e68]">
                    <div>Students: <strong>{plan.studentLimit.toLocaleString('en-IN')}</strong> · Teachers: <strong>{plan.teacherLimit}</strong></div>
                    <div>Storage: <strong>{plan.storageLimitGb} GB</strong> · AI: <strong>{plan.aiCreditsMonthly}/mo</strong></div>
                    <div>Branches: <strong>{plan.branchLimit}</strong> · Trial: <strong>{plan.trialDays} days</strong></div>
                  </div>
                  <ul className="mt-3 flex-1 space-y-1.5 text-xs text-[#334e68]">
                    {plan.highlights.map((h) => (
                      <li key={h} className="flex items-start gap-1.5">
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                        <span>{h}</span>
                      </li>
                    ))}
                  </ul>
                  <button
                    type="button"
                    onClick={() => {
                      if (price === null) {
                        onOpenSupportTicket('plan_upgrade_downgrade', `Custom Enterprise Quote Request — ${plan.name}`);
                      } else {
                        setCheckoutAddon(null);
                        setComparePlan(plan);
                        setCouponStatus(null);
                      }
                    }}
                    className={`mt-4 w-full rounded-lg py-2 text-xs font-semibold transition ${
                      isCurrent
                        ? 'border border-[#dce3ec] bg-[#f8fafc] text-[#0b1f3a] hover:bg-[#ebf0f5]'
                        : 'bg-blue-600 text-white hover:bg-blue-700'
                    }`}
                  >
                    {price === null ? 'Request Custom Quote' : isCurrent ? 'Renew Current Plan' : 'Select & Compare'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB: ADD-ONS */}
      {tab === 'addons' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold text-[#0b1f3a]">Independent Capacity &amp; Feature Add-ons</h2>
              <p className="text-xs text-[#627d98]">Scale seats, storage, AI credits, or branches without changing your base plan.</p>
            </div>
            <div className="flex gap-1 rounded-lg border border-[#dce3ec] bg-[#f8fafc] p-1 text-xs">
              <button type="button" onClick={() => setSelectedCycle('monthly')} className={`rounded px-3 py-1 font-semibold ${selectedCycle === 'monthly' ? 'bg-blue-600 text-white' : ''}`}>Monthly</button>
              <button type="button" onClick={() => setSelectedCycle('yearly')} className={`rounded px-3 py-1 font-semibold ${selectedCycle === 'yearly' ? 'bg-blue-600 text-white' : ''}`}>Yearly</button>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {activeAddons.map((addon) => (
              <div key={addon.id} className="flex flex-col rounded-2xl border border-[#dce3ec] bg-white p-5">
                <div className="inline-flex w-fit rounded bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-blue-700">{addon.unitLabel}</div>
                <div className="mt-2 font-display text-sm font-bold text-[#0b1f3a]">{addon.name}</div>
                <p className="mt-1 flex-1 text-xs text-[#627d98]">{addon.description}</p>
                <div className="mt-3 font-mono text-lg font-bold text-[#0b1f3a] tabular-nums">
                  {formatCurrencyINR(selectedCycle === 'yearly' ? addon.yearlyPrice : addon.monthlyPrice)}
                  <span className="text-xs font-normal text-[#627d98]">/{selectedCycle === 'yearly' ? 'yr' : 'mo'}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setComparePlan(null);
                    setCheckoutAddon(addon);
                  }}
                  className="mt-3 inline-flex w-full items-center justify-center gap-1 rounded-lg bg-blue-600 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  <Plus className="h-3.5 w-3.5" /> Buy Add-on
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB: PAYMENTS & INVOICES */}
      {tab === 'invoices' && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-[#dce3ec] bg-white p-5">
            <h2 className="font-display text-base font-bold text-[#0b1f3a]">Manual Payment Verification Requests</h2>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[600px] text-left text-xs">
                <thead className="border-b border-[#e5eaf0] text-[#627d98]">
                  <tr>
                    <th className="py-2 pr-3">Date</th>
                    <th className="py-2 pr-3">Plan / Cycle</th>
                    <th className="py-2 pr-3 text-right">Amount</th>
                    <th className="py-2 pr-3">UTR / Ref</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2">Review Note</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e5eaf0]">
                  {myRequests.map((r) => (
                    <tr key={r.id}>
                      <td className="py-2.5 pr-3 font-mono">{r.paymentDate || r.createdAt}</td>
                      <td className="py-2.5 pr-3 capitalize">{r.planId} ({r.cycle.replace('_', ' ')})</td>
                      <td className="py-2.5 pr-3 text-right font-mono font-semibold tabular-nums">{formatCurrencyINR(r.amount)}</td>
                      <td className="py-2.5 pr-3 font-mono">{r.utrNumber}</td>
                      <td className={`py-2.5 pr-3 font-bold capitalize ${r.status === 'approved' ? 'text-emerald-700' : r.status === 'rejected' ? 'text-red-600' : 'text-orange-600'}`}>
                        {r.status.replace('_', ' ')}
                      </td>
                      <td className="py-2.5 text-[#627d98]">{r.reviewNote || 'Awaiting Super Admin review'}</td>
                    </tr>
                  ))}
                  {myRequests.length === 0 && (
                    <tr><td colSpan={6} className="py-6 text-center text-[#627d98]">No verification requests submitted yet.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-[#dce3ec] bg-white p-5">
              <h2 className="font-display text-base font-bold text-[#0b1f3a]">Previous Invoices &amp; Receipts</h2>
              <div className="mt-3 divide-y divide-[#e5eaf0] text-xs">
                {myInvoices.map((inv) => (
                  <div key={inv.id} className="flex items-center justify-between gap-2 py-3">
                    <div>
                      <div className="font-mono font-bold text-[#0b1f3a]">{inv.invoiceNumber}</div>
                      <div className="text-[#627d98]">{inv.planName} · {inv.issuedAt}</div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono font-bold tabular-nums">{formatCurrencyINR(inv.totalAmount)}</span>
                      <button
                        type="button"
                        onClick={() => setActiveInvoice(inv)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#dce3ec] bg-[#f8fafc] px-2.5 py-1.5 font-semibold text-[#0b1f3a] hover:bg-[#ebf0f5]"
                      >
                        <Download className="h-3.5 w-3.5 text-blue-600" /> View PDF
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-[#dce3ec] bg-white p-5">
              <h2 className="font-display text-base font-bold text-[#0b1f3a]">Payment Transaction Ledger</h2>
              <div className="mt-3 divide-y divide-[#e5eaf0] text-xs">
                {myTransactions.map((tx) => (
                  <div key={tx.id} className="flex items-center justify-between gap-2 py-3">
                    <div>
                      <div className="font-mono font-semibold text-[#0b1f3a]">{tx.gatewayTransactionId}</div>
                      <div className="text-[#627d98] uppercase">{tx.gateway.replace('_', ' ')} · {tx.createdAt}</div>
                    </div>
                    <div className="text-right">
                      <div className="font-mono font-bold tabular-nums">{formatCurrencyINR(tx.amount)}</div>
                      <div className={`text-[11px] font-bold capitalize ${tx.status === 'success' ? 'text-emerald-700' : tx.status === 'failed' || tx.status === 'refunded' ? 'text-red-600' : 'text-orange-600'}`}>
                        {tx.status}
                      </div>
                    </div>
                  </div>
                ))}
                {myTransactions.length === 0 && <p className="py-4 text-[#627d98]">No transactions recorded.</p>}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB: SUBSCRIPTION HELP */}
      {tab === 'help' && (
        <div className="space-y-5">
          <SupportContactStrip
            institutionName={institution.name}
            institutionCode={institution.code}
            contextLabel="Subscription & Billing"
            onCreateTicket={() => onOpenSupportTicket('subscription_problems')}
          />
          <div className="rounded-2xl border border-[#dce3ec] bg-white p-5">
            <h2 className="font-display text-base font-bold text-[#0b1f3a]">Quick Subscription Help Topics</h2>
            <p className="mt-0.5 text-xs text-[#627d98]">
              Clicking any topic opens {IONE_SUPPORT_PHONE} / {IONE_SUPPORT_EMAIL} ticket creation with your plan status, student count, and UTR reference auto-attached.
            </p>
            <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
              {QUICK_SUB_HELP.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => onOpenSupportTicket(item.category, item.label)}
                  className="rounded-xl border border-[#dce3ec] bg-[#f8fafc] px-3 py-3 text-left text-xs font-semibold text-[#0b1f3a] transition hover:border-blue-500 hover:bg-blue-50/40"
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* MODAL: PLAN COMPARISON / ADD-ON CHECKOUT */}
      {(comparePlan || checkoutAddon) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
          <div className="w-full max-w-2xl rounded-2xl border border-[#dce3ec] bg-white p-6 text-[#0b1f3a]">
            <div className="flex items-start justify-between gap-2 border-b border-[#e5eaf0] pb-3">
              <div>
                <h3 className="font-display text-lg font-bold">
                  {checkoutAddon ? `Purchase Add-on: ${checkoutAddon.name}` : `Confirm Plan Change: ${subscription.planName} → ${comparePlan?.name}`}
                </h3>
                <p className="text-xs text-[#627d98]">
                  Paid subscriptions activate strictly after verified server/Super Admin confirmation.
                </p>
              </div>
              <button type="button" onClick={() => {setComparePlan(null); setCheckoutAddon(null);}} className="rounded-lg p-1 hover:bg-[#f3f5f8]">
                <X className="h-5 w-5" />
              </button>
            </div>

            {comparePlan && quote && (
              <div className="mt-4 space-y-3 rounded-xl border border-[#e5eaf0] bg-[#f8fafc] p-4 text-xs">
                <div className="grid gap-2 sm:grid-cols-2">
                  <div><strong>Current Plan:</strong> {subscription.planName} ({subscription.studentLimit} students)</div>
                  <div><strong>New Plan:</strong> {comparePlan.name} ({comparePlan.studentLimit} students)</div>
                  <div><strong>Limit Difference:</strong> <span className={quote.studentLimitDiff >= 0 ? 'text-emerald-700 font-bold' : 'text-orange-600 font-bold'}>{quote.studentLimitDiff >= 0 ? `+${quote.studentLimitDiff}` : quote.studentLimitDiff} students</span></div>
                  <div><strong>Effective Date:</strong> Upon verified payment</div>
                </div>
                <div className="flex flex-wrap items-center gap-2 border-t border-[#e5eaf0] pt-3">
                  <Tag className="h-3.5 w-3.5 text-blue-600" />
                  <input
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    placeholder="Coupon code (e.g. IONEWELCOME15)"
                    className="flex-1 rounded-lg border border-[#dce3ec] bg-white px-3 py-1.5 font-mono text-xs"
                  />
                  <button type="button" onClick={handleApplyCoupon} className="rounded-lg bg-[#0b1f3a] px-3 py-1.5 font-semibold text-white">Apply</button>
                </div>
                {couponStatus && (
                  <p className={couponStatus.valid ? 'font-semibold text-emerald-700' : 'text-red-600'}>
                    {couponStatus.valid ? `Applied! Saved ${formatCurrencyINR(couponStatus.discountAmount)}` : couponStatus.reason}
                  </p>
                )}
                <div className="space-y-1 border-t border-[#e5eaf0] pt-2 font-mono">
                  <div className="flex justify-between"><span>Base ({selectedCycle.replace('_', ' ')}):</span><span>{formatCurrencyINR(quote.baseAmount)}</span></div>
                  {quote.prorationCredit > 0 && <div className="flex justify-between text-emerald-700"><span>Proration Credit:</span><span>-{formatCurrencyINR(quote.prorationCredit)}</span></div>}
                  {quote.couponDiscount > 0 && <div className="flex justify-between text-emerald-700"><span>Coupon Discount:</span><span>-{formatCurrencyINR(quote.couponDiscount)}</span></div>}
                  {quote.gstAmount > 0 && <div className="flex justify-between"><span>GST ({policy.gstPercent}%):</span><span>{formatCurrencyINR(quote.gstAmount)}</span></div>}
                  <div className="flex justify-between border-t border-[#dce3ec] pt-1 text-sm font-bold text-[#0b1f3a]">
                    <span>Total Payable:</span><span>{formatCurrencyINR(quote.totalPayable)}</span>
                  </div>
                </div>
              </div>
            )}

            {/* Payment Methods */}
            <div className="mt-4 flex flex-wrap gap-1.5">
              {(['upi', 'razorpay', 'bank_transfer', 'cash'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setPaymentMethod(m)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-semibold capitalize transition ${
                    paymentMethod === m ? 'border-blue-600 bg-blue-50 text-blue-800' : 'border-[#dce3ec] bg-white text-[#334e68]'
                  }`}
                >
                  {m === 'upi' ? 'Manual UPI' : m === 'razorpay' ? 'Razorpay Online' : m.replace('_', ' ')}
                </button>
              ))}
            </div>

            {paymentMethod === 'razorpay' ? (
              <div className="mt-4 space-y-3 rounded-xl border border-[#e5eaf0] bg-[#f8fafc] p-4 text-xs">
                <p className="text-[#334e68]">
                  {razorpayConfigured
                    ? 'Razorpay server-side HMAC verification is active.'
                    : 'Razorpay keys are not configured yet on the server. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in AI Studio Settings > Secrets, or switch to Manual UPI / Bank Transfer.'}
                </p>
                <button type="button" onClick={() => void handleRazorpayCheckout()} className="w-full rounded-xl bg-blue-600 py-2.5 text-sm font-semibold text-white hover:bg-blue-700">
                  Create Verified Razorpay Order ({formatCurrencyINR(effectivePayable)})
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmitManualVerification} className="mt-4 grid gap-4 sm:grid-cols-12">
                {paymentMethod === 'upi' && (
                  <div className="flex flex-col items-center gap-2 rounded-xl border border-[#e5eaf0] bg-[#f8fafc] p-3 sm:col-span-5">
                    <QrCodeCanvas value={upiUri} size={130} label="ione flow UPI QR" />
                    <div className="font-mono text-[11px] font-semibold">{platformSettings.platformUpiId}</div>
                    <a href={upiUri} className="inline-flex items-center gap-1 rounded bg-blue-600 px-2.5 py-1 text-[11px] font-semibold text-white">
                      Open UPI App <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                )}
                <div className={`space-y-3 ${paymentMethod === 'upi' ? 'sm:col-span-7' : 'sm:col-span-12'}`}>
                  <input
                    value={utrNumber}
                    onChange={(e) => setUtrNumber(e.target.value)}
                    required
                    placeholder="UTR / Reference / Receipt Number *"
                    className="w-full rounded-lg border border-[#dce3ec] bg-[#f8fafc] px-3 py-2 font-mono text-xs"
                  />
                  <input
                    type="date"
                    value={paymentDate}
                    onChange={(e) => setPaymentDate(e.target.value)}
                    className="w-full rounded-lg border border-[#dce3ec] bg-[#f8fafc] px-3 py-2 text-xs"
                  />
                  <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-blue-400 bg-blue-50/40 py-2 text-xs font-semibold text-blue-800">
                    <Upload className="h-3.5 w-3.5" />
                    {proofName || 'Attach Payment Screenshot (PNG/JPG)'}
                    <input type="file" accept="image/*" className="hidden" onChange={(e) => setProofName(e.target.files?.[0]?.name || '')} />
                  </label>
                  <button type="submit" className="w-full rounded-xl bg-blue-600 py-2.5 text-xs font-semibold text-white hover:bg-blue-700">
                    Submit for Verification ({formatCurrencyINR(effectivePayable)})
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* MODAL: PRINTABLE INVOICE PDF */}
      {activeInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
          <div className="w-full max-w-2xl rounded-2xl border border-[#dce3ec] bg-white p-8 text-[#0b1f3a]">
            <div className="flex items-start justify-between border-b border-[#e5eaf0] pb-4">
              <div>
                <BrandLogo variant="full" size="md" />
                <div className="mt-1 text-xs text-[#627d98]">{policy.companyLegalName} ({BRAND_NAME})</div>
                <div className="text-[11px] text-[#627d98]">{policy.companyAddress}</div>
                {policy.companyGstin && <div className="font-mono text-[11px]">GSTIN: {policy.companyGstin}</div>}
              </div>
              <div className="text-right">
                <div className="font-display text-lg font-bold text-[#0b1f3a]">TAX INVOICE</div>
                <div className="font-mono text-xs font-bold text-blue-700">{activeInvoice.invoiceNumber}</div>
                <div className="text-xs text-[#627d98]">Issued: {activeInvoice.issuedAt}</div>
              </div>
            </div>
            <div className="mt-4 grid gap-4 text-xs sm:grid-cols-2">
              <div>
                <div className="font-bold text-[#627d98]">BILLED TO</div>
                <div className="mt-0.5 font-bold">{activeInvoice.institutionName}</div>
                <div className="text-[#334e68]">{activeInvoice.institutionAddress}</div>
              </div>
              <div className="sm:text-right">
                <div className="font-bold text-[#627d98]">TRANSACTION REF</div>
                <div className="mt-0.5 font-mono font-bold">{activeInvoice.transactionRef}</div>
                <div className="mt-1 inline-flex items-center gap-1 font-bold uppercase text-emerald-700">
                  <ShieldCheck className="h-3.5 w-3.5" /> {activeInvoice.paymentStatus}
                </div>
              </div>
            </div>
            <table className="mt-6 w-full text-left text-xs">
              <thead className="border-y border-[#0b1f3a] text-[#0b1f3a]">
                <tr>
                  <th className="py-2">Description</th>
                  <th className="py-2">Period</th>
                  <th className="py-2 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e5eaf0]">
                <tr>
                  <td className="py-3 font-semibold">{activeInvoice.planName} ({activeInvoice.cycle.replace('_', ' ')})</td>
                  <td className="py-3 font-mono">{activeInvoice.billingPeriodLabel}</td>
                  <td className="py-3 text-right font-mono">{formatCurrencyINR(activeInvoice.subtotal)}</td>
                </tr>
              </tbody>
            </table>
            <div className="mt-4 ml-auto max-w-xs space-y-1 text-xs font-mono">
              <div className="flex justify-between"><span>Discount:</span><span>-{formatCurrencyINR(activeInvoice.discountAmount)}</span></div>
              {activeInvoice.gstApplicable && (
                <div className="flex justify-between"><span>GST ({activeInvoice.gstPercent}%):</span><span>{formatCurrencyINR(activeInvoice.gstAmount)}</span></div>
              )}
              <div className="flex justify-between border-t border-[#0b1f3a] pt-2 text-sm font-bold">
                <span>Total Payable:</span><span>{formatCurrencyINR(activeInvoice.totalAmount)}</span>
              </div>
            </div>
            <div className="no-print mt-6 flex items-center justify-between border-t border-[#e5eaf0] pt-4 text-xs">
              <span className="text-[#627d98]">Issued by {BRAND_OWNER} · Official Support: {IONE_SUPPORT_PHONE}</span>
              <div className="flex gap-2">
                <button type="button" onClick={() => setActiveInvoice(null)} className="rounded-lg border border-[#dce3ec] px-3 py-1.5 font-semibold">Close</button>
                <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 font-semibold text-white">
                  <Printer className="h-3.5 w-3.5" /> Print / Save PDF
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Subtle Footer Reminder */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#e5eaf0] pt-4 text-[11px] text-[#627d98]">
        <span><CheckCircle2 className="mr-1 inline h-3.5 w-3.5 text-emerald-600" /> Secure multi-tenant subscription managed by {BRAND_OWNER}</span>
        <span className="inline-flex items-center gap-1"><RefreshCw className="h-3 w-3" /> Official Billing Support: {IONE_SUPPORT_PHONE} · {IONE_SUPPORT_EMAIL}</span>
      </div>
    </div>
  );
}
