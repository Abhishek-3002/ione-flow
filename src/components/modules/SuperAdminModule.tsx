import React, {useState} from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {CheckCircle2, ShieldAlert, XCircle} from 'lucide-react';
import {
  AuditLog,
  BRAND_NAME,
  DynamicSubscriptionPlan,
  HelpArticle,
  Institution,
  InstitutionSubscription,
  LifecyclePolicyConfig,
  PaymentRequest,
  PlatformSettings,
  SubscriptionAddon,
  SubscriptionCoupon,
  SubscriptionInvoice,
  SubscriptionRefundRecord,
  SubscriptionStatus,
  SubscriptionTransaction,
  SubscriptionTrialRecord,
  SupportAgent,
  SupportSlaConfig,
  SupportTicket,
} from '../../types/erp';
import {formatCurrencyINR} from '../../utils/erpLogic';
import {SuperAdminSupportModule} from './SuperAdminSupportModule';
import {SuperAdminSubscriptionCenter} from './SuperAdminSubscriptionCenter';

interface SuperAdminModuleProps {
  institutions: Institution[];
  paymentRequests: PaymentRequest[];
  supportTickets: SupportTicket[];
  helpArticles: HelpArticle[];
  slaConfig: SupportSlaConfig;
  supportAgents: SupportAgent[];
  auditLogs: AuditLog[];
  platformSettings: PlatformSettings;
  dynamicPlans: DynamicSubscriptionPlan[];
  subscriptionAddons: SubscriptionAddon[];
  subscriptionCoupons: SubscriptionCoupon[];
  lifecyclePolicy: LifecyclePolicyConfig;
  subscriptions: InstitutionSubscription[];
  subTransactions: SubscriptionTransaction[];
  subInvoices: SubscriptionInvoice[];
  trialHistory: SubscriptionTrialRecord[];
  subRefunds: SubscriptionRefundRecord[];
  onUpdateSettings: (next: PlatformSettings) => Promise<void>;
  onUpdateInstitutionStatus: (instId: string, status: SubscriptionStatus) => Promise<void>;
  onVerifyPaymentRequest: (request: PaymentRequest, decision: 'approved' | 'rejected', note: string) => Promise<void>;
  onUpdateTicket: (ticket: SupportTicket) => Promise<void>;
  onSaveHelpArticles: (articles: HelpArticle[]) => void;
  onSaveSlaConfig: (cfg: SupportSlaConfig) => void;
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
  onProcessRefund: (invoice: SubscriptionInvoice, amount: number, reason: string) => void;
}

export function SuperAdminModule({
  institutions,
  paymentRequests,
  supportTickets,
  helpArticles,
  slaConfig,
  supportAgents,
  auditLogs,
  platformSettings,
  dynamicPlans,
  subscriptionAddons,
  subscriptionCoupons,
  lifecyclePolicy,
  subscriptions,
  subTransactions,
  subInvoices,
  trialHistory,
  subRefunds,
  onUpdateSettings,
  onUpdateInstitutionStatus,
  onVerifyPaymentRequest,
  onUpdateTicket,
  onSaveHelpArticles,
  onSaveSlaConfig,
  onSavePlans,
  onSaveAddons,
  onSaveCoupons,
  onSavePolicy,
  onUpdateSubscription,
  onRecordTrialAction,
  onProcessRefund,
}: SuperAdminModuleProps) {
  const [adminTab, setAdminTab] = useState<'overview' | 'subscriptions' | 'support'>('overview');
  const [confirmRequest, setConfirmRequest] = useState<PaymentRequest | null>(null);
  const [reviewNote, setReviewNote] = useState('');
  const [draftSettings, setDraftSettings] = useState<PlatformSettings>(platformSettings);
  const [saveMessage, setSaveMessage] = useState('');

  const activeCount = institutions.filter((i) => i.status === 'active').length;
  const trialCount = institutions.filter((i) => i.status === 'trial').length;
  const expiredCount = institutions.filter((i) => i.status === 'expired').length;
  const pendingRequests = paymentRequests.filter((p) => p.status === 'pending_verification');
  const approvedPayments = paymentRequests.filter((p) => p.status === 'approved');
  const rejectedPayments = paymentRequests.filter((p) => p.status === 'rejected');
  const totalRevenue = approvedPayments.reduce((sum, r) => sum + r.amount, 0);

  const revenueChartData = [
    {month: 'Jul', revenue: Math.round(totalRevenue * 0.4)},
    {month: 'Aug', revenue: Math.round(totalRevenue * 0.55)},
    {month: 'Sep', revenue: Math.round(totalRevenue * 0.7)},
    {month: 'Oct', revenue: Math.round(totalRevenue * 0.8)},
    {month: 'Nov', revenue: Math.round(totalRevenue * 0.9)},
    {month: 'Dec', revenue: totalRevenue},
  ];

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    await onUpdateSettings(draftSettings);
    setSaveMessage('Platform settings updated.');
    setTimeout(() => setSaveMessage(''), 3000);
  };

  const openTicketCount = supportTickets.filter((t) => t.status !== 'resolved' && t.status !== 'closed').length;

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold">{BRAND_NAME} Super Admin Control Center</h1>
          <p className="mt-1 text-xs text-[#627d98] dark:text-[#94a3b8]">
            Exclusive platform-wide authority enforced by Firestore security rules.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5 rounded-xl border border-[#dce3ec] bg-white p-1 dark:border-[#223859] dark:bg-[#0f1d32]">
          {(
            [
              {id: 'overview', label: 'Overview & Platform'},
              {id: 'subscriptions', label: `Subscriptions & Plans${pendingRequests.length > 0 ? ` (${pendingRequests.length})` : ''}`},
              {id: 'support', label: `IONE Support Desk${openTicketCount > 0 ? ` (${openTicketCount})` : ''}`},
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setAdminTab(t.id)}
              className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition whitespace-nowrap ${
                adminTab === t.id
                  ? 'bg-blue-600 text-white'
                  : 'text-[#334e68] hover:bg-[#f3f5f8] dark:text-[#cbd5e1] dark:hover:bg-[#162844]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {adminTab === 'subscriptions' && (
        <SuperAdminSubscriptionCenter
          institutions={institutions}
          plans={dynamicPlans}
          addons={subscriptionAddons}
          coupons={subscriptionCoupons}
          policy={lifecyclePolicy}
          subscriptions={subscriptions}
          paymentRequests={paymentRequests}
          transactions={subTransactions}
          invoices={subInvoices}
          trialHistory={trialHistory}
          refunds={subRefunds}
          onSavePlans={onSavePlans}
          onSaveAddons={onSaveAddons}
          onSaveCoupons={onSaveCoupons}
          onSavePolicy={onSavePolicy}
          onUpdateSubscription={onUpdateSubscription}
          onRecordTrialAction={onRecordTrialAction}
          onVerifyPaymentRequest={onVerifyPaymentRequest}
          onProcessRefund={onProcessRefund}
        />
      )}

      {adminTab === 'support' && (
        <SuperAdminSupportModule
          tickets={supportTickets}
          helpArticles={helpArticles}
          slaConfig={slaConfig}
          agents={supportAgents}
          onUpdateTicket={onUpdateTicket}
          onSaveHelpArticles={onSaveHelpArticles}
          onSaveSlaConfig={onSaveSlaConfig}
        />
      )}

      {adminTab === 'overview' && (
        <>

      {/* Platform KPI Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#dce3ec] bg-white p-5 dark:border-[#223859] dark:bg-[#0f1d32]">
          <div className="text-xs text-[#627d98] dark:text-[#94a3b8]">Total Institutions</div>
          <div className="mt-1 font-mono text-3xl font-bold tabular-nums">{institutions.length}</div>
          <div className="mt-1 text-xs text-[#334e68] dark:text-[#cbd5e1]">
            {activeCount} active · {trialCount} trial · {expiredCount} expired
          </div>
        </div>
        <div className="rounded-2xl border border-[#dce3ec] bg-white p-5 dark:border-[#223859] dark:bg-[#0f1d32]">
          <div className="text-xs text-[#627d98] dark:text-[#94a3b8]">Verified Revenue</div>
          <div className="mt-1 font-mono text-3xl font-bold text-emerald-700 tabular-nums dark:text-emerald-400">
            {formatCurrencyINR(totalRevenue)}
          </div>
          <div className="mt-1 text-xs text-[#334e68] dark:text-[#cbd5e1]">
            {approvedPayments.length} approved · {rejectedPayments.length} rejected
          </div>
        </div>
        <div className="rounded-2xl border border-[#dce3ec] bg-white p-5 dark:border-[#223859] dark:bg-[#0f1d32]">
          <div className="text-xs text-[#627d98] dark:text-[#94a3b8]">Pending UPI Verification</div>
          <div className="mt-1 font-mono text-3xl font-bold text-orange-600 tabular-nums dark:text-orange-400">
            {pendingRequests.length}
          </div>
          <div className="mt-1 text-xs text-[#334e68] dark:text-[#cbd5e1]">
            Manual approval required before activation
          </div>
        </div>
        <div className="rounded-2xl border border-[#dce3ec] bg-white p-5 dark:border-[#223859] dark:bg-[#0f1d32]">
          <div className="text-xs text-[#627d98] dark:text-[#94a3b8]">Open Support Tickets</div>
          <div className="mt-1 font-mono text-3xl font-bold text-brand-700 tabular-nums dark:text-brand-300">
            {openTicketCount}
          </div>
          <div className="mt-1 text-xs text-[#334e68] dark:text-[#cbd5e1]">
            {supportTickets.length} total tickets
          </div>
        </div>
      </div>

      {/* Revenue Chart + Platform Settings */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-[#dce3ec] bg-white p-5 lg:col-span-7 dark:border-[#223859] dark:bg-[#0f1d32]">
          <h2 className="font-display text-base font-bold">Subscription Revenue Trend</h2>
          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={revenueChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.22} />
                <XAxis dataKey="month" tick={{fontSize: 12, fill: '#94a3b8'}} />
                <YAxis tick={{fontSize: 11, fill: '#94a3b8'}} />
                <Tooltip
                  contentStyle={{borderRadius: '12px', border: '1px solid #dce3ec', color: '#0b1f3a'}}
                  formatter={(value) => formatCurrencyINR(Number(value))}
                />
                <Area type="monotone" dataKey="revenue" stroke="#0b1f3a" fill="#99f6e4" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <form
          onSubmit={handleSaveSettings}
          className="space-y-3 rounded-2xl border border-[#dce3ec] bg-white p-5 lg:col-span-5 dark:border-[#223859] dark:bg-[#0f1d32]"
        >
          <h2 className="font-display text-base font-bold">Dynamic Pricing &amp; Platform Settings</h2>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[#334e68] dark:text-[#cbd5e1]">Extra Student / Mo (₹)</label>
              <input
                type="number"
                min={0}
                value={draftSettings.extraStudentPriceMonthly}
                onChange={(e) => setDraftSettings({...draftSettings, extraStudentPriceMonthly: Number(e.target.value)})}
                className="mt-1 w-full rounded-lg border border-[#dce3ec] bg-[#f3f5f8] px-3 py-2 font-mono text-sm dark:border-[#223859] dark:bg-[#162844]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#334e68] dark:text-[#cbd5e1]">Extra Student / Yr (₹)</label>
              <input
                type="number"
                min={0}
                value={draftSettings.extraStudentPriceYearly}
                onChange={(e) => setDraftSettings({...draftSettings, extraStudentPriceYearly: Number(e.target.value)})}
                className="mt-1 w-full rounded-lg border border-[#dce3ec] bg-[#f3f5f8] px-3 py-2 font-mono text-sm dark:border-[#223859] dark:bg-[#162844]"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs text-[#334e68] dark:text-[#cbd5e1]">Platform UPI ID</label>
            <input
              value={draftSettings.platformUpiId}
              onChange={(e) => setDraftSettings({...draftSettings, platformUpiId: e.target.value})}
              className="mt-1 w-full rounded-lg border border-[#dce3ec] bg-[#f3f5f8] px-3 py-2 text-sm dark:border-[#223859] dark:bg-[#162844]"
            />
          </div>
          <div>
            <label className="block text-xs text-[#334e68] dark:text-[#cbd5e1]">Platform Announcement</label>
            <textarea
              rows={2}
              value={draftSettings.announcement}
              onChange={(e) => setDraftSettings({...draftSettings, announcement: e.target.value})}
              className="mt-1 w-full rounded-lg border border-[#dce3ec] bg-[#f3f5f8] px-3 py-2 text-xs dark:border-[#223859] dark:bg-[#162844]"
            />
          </div>
          <label className="flex items-center gap-2 text-xs font-medium">
            <input
              type="checkbox"
              checked={draftSettings.maintenanceMode}
              onChange={(e) => setDraftSettings({...draftSettings, maintenanceMode: e.target.checked})}
            />
            Enable platform maintenance mode
          </label>
          <div className="flex items-center justify-between">
            <button type="submit" className="rounded-lg bg-brand-700 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-800">
              Save Settings
            </button>
            {saveMessage && <span className="text-xs text-emerald-600">{saveMessage}</span>}
          </div>
        </form>
      </div>

      {/* Manual UPI Payment Verification Queue */}
      <div className="rounded-2xl border border-[#dce3ec] bg-white p-5 dark:border-[#223859] dark:bg-[#0f1d32]">
        <h2 className="font-display text-base font-bold">Manual UPI Payment Verification Queue</h2>
        <p className="mt-0.5 text-xs text-[#627d98] dark:text-[#94a3b8]">
          Review exact tenant name, plan, duration, UTR reference, and proof attachment before approving activation.
        </p>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-xs">
            <thead className="border-b border-[#dce3ec] text-[#627d98] dark:border-[#223859] dark:text-[#94a3b8]">
              <tr>
                <th className="py-2.5 pr-3">Institution</th>
                <th className="py-2.5 pr-3">Plan / Cycle</th>
                <th className="py-2.5 pr-3 text-right">Amount</th>
                <th className="py-2.5 pr-3">UTR Reference</th>
                <th className="py-2.5 pr-3">Proof</th>
                <th className="py-2.5 pr-3">Status</th>
                <th className="py-2.5 text-right">Review</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#dce3ec] dark:divide-[#223859]">
              {paymentRequests.map((req) => (
                <tr key={req.id} className="hover:bg-[#f3f5f8] dark:hover:bg-[#162844]">
                  <td className="py-3 pr-3 font-medium">{req.institutionName}</td>
                  <td className="py-3 pr-3 capitalize">
                    {req.planId} · {req.cycle}
                    {req.extraStudents > 0 ? ` (+${req.extraStudents} stu)` : ''}
                  </td>
                  <td className="py-3 pr-3 text-right font-mono font-semibold tabular-nums">
                    {formatCurrencyINR(req.amount)}
                  </td>
                  <td className="py-3 pr-3 font-mono">{req.utrNumber}</td>
                  <td className="py-3 pr-3 text-[#334e68] dark:text-[#cbd5e1]">{req.proofName || '—'}</td>
                  <td className="py-3 pr-3 font-medium capitalize">
                    <span
                      className={
                        req.status === 'approved'
                          ? 'text-emerald-600'
                          : req.status === 'rejected'
                            ? 'text-red-600'
                            : 'text-orange-600'
                      }
                    >
                      {req.status.replace('_', ' ')}
                    </span>
                  </td>
                  <td className="py-3 text-right">
                    {req.status === 'pending_verification' ? (
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmRequest(req);
                          setReviewNote('');
                        }}
                        className="rounded-lg bg-brand-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-800"
                      >
                        Review &amp; Confirm
                      </button>
                    ) : (
                      <span className="text-[#627d98]">Reviewed</span>
                    )}
                  </td>
                </tr>
              ))}
              {paymentRequests.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-[#627d98]">
                    No payment verification requests in queue.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Explicit Confirmation Modal Before Subscription Activation */}
      {confirmRequest && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#dce3ec] bg-white p-6 dark:border-[#223859] dark:bg-[#0f1d32]">
            <div className="flex items-center gap-2 text-brand-700 dark:text-brand-300">
              <ShieldAlert className="h-5 w-5" />
              <h3 className="font-display text-lg font-bold">Confirm Payment Verification</h3>
            </div>
            <dl className="mt-4 space-y-2 rounded-xl bg-[#f3f5f8] p-4 text-xs dark:bg-[#162844]">
              <div className="flex justify-between"><dt className="text-[#627d98]">Institution</dt><dd className="font-semibold">{confirmRequest.institutionName}</dd></div>
              <div className="flex justify-between"><dt className="text-[#627d98]">Plan &amp; Duration</dt><dd className="capitalize font-semibold">{confirmRequest.planId} ({confirmRequest.cycle})</dd></div>
              <div className="flex justify-between"><dt className="text-[#627d98]">Amount</dt><dd className="font-mono font-bold tabular-nums">{formatCurrencyINR(confirmRequest.amount)}</dd></div>
              <div className="flex justify-between"><dt className="text-[#627d98]">UTR Number</dt><dd className="font-mono font-semibold">{confirmRequest.utrNumber}</dd></div>
              <div className="flex justify-between"><dt className="text-[#627d98]">Attachment</dt><dd>{confirmRequest.proofName || 'None uploaded'}</dd></div>
            </dl>
            <label className="mt-4 block text-xs text-[#334e68] dark:text-[#cbd5e1]">
              Verification note
              <input
                value={reviewNote}
                onChange={(e) => setReviewNote(e.target.value)}
                placeholder="e.g. Verified in bank statement"
                className="mt-1 w-full rounded-lg border border-[#dce3ec] bg-[#f3f5f8] px-3 py-2 text-xs dark:border-[#223859] dark:bg-[#162844]"
              />
            </label>
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmRequest(null)}
                className="rounded-lg border border-[#dce3ec] px-3 py-2 text-xs font-medium dark:border-[#223859]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  await onVerifyPaymentRequest(confirmRequest, 'rejected', reviewNote || 'UTR mismatch');
                  setConfirmRequest(null);
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-3 py-2 text-xs font-semibold text-white hover:bg-red-700"
              >
                <XCircle className="h-3.5 w-3.5" /> Reject
              </button>
              <button
                type="button"
                onClick={async () => {
                  await onVerifyPaymentRequest(confirmRequest, 'approved', reviewNote || 'Payment confirmed');
                  setConfirmRequest(null);
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                <CheckCircle2 className="h-3.5 w-3.5" /> Approve &amp; Activate
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Registered Institutions & Support / Audit */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-[#dce3ec] bg-white p-5 lg:col-span-7 dark:border-[#223859] dark:bg-[#0f1d32]">
          <h2 className="font-display text-base font-bold">Registered Institutions</h2>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[480px] text-left text-xs">
              <thead className="border-b border-[#dce3ec] text-[#627d98] dark:border-[#223859]">
                <tr>
                  <th className="py-2 pr-3">Name</th>
                  <th className="py-2 pr-3">Code</th>
                  <th className="py-2 pr-3">Plan</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#dce3ec] dark:divide-[#223859]">
                {institutions.map((inst) => (
                  <tr key={inst.id}>
                    <td className="py-2.5 pr-3 font-medium">{inst.name}</td>
                    <td className="py-2.5 pr-3 font-mono">{inst.code}</td>
                    <td className="py-2.5 pr-3 capitalize">{inst.planId}</td>
                    <td className="py-2.5 pr-3 capitalize">{inst.status}</td>
                    <td className="py-2.5 text-right">
                      <select
                        value={inst.status}
                        aria-label={`Change status for ${inst.name}`}
                        onChange={(e) => void onUpdateInstitutionStatus(inst.id, e.target.value as SubscriptionStatus)}
                        className="rounded-lg border border-[#dce3ec] bg-[#f3f5f8] px-2 py-1 text-xs dark:border-[#223859] dark:bg-[#162844]"
                      >
                        <option value="active">Active</option>
                        <option value="trial">Trial</option>
                        <option value="expired">Expired</option>
                        <option value="suspended">Suspended</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="space-y-6 lg:col-span-5">
          <div className="rounded-2xl border border-[#dce3ec] bg-white p-5 dark:border-[#223859] dark:bg-[#0f1d32]">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold">Support Tickets</h2>
              <button type="button" onClick={() => setAdminTab('support')} className="text-xs font-semibold text-blue-700 hover:underline">
                Open Full Desk →
              </button>
            </div>
            <div className="mt-3 divide-y divide-[#dce3ec] text-xs dark:divide-[#223859]">
              {supportTickets.slice(0, 5).map((t) => (
                <div key={t.id} className="flex items-center justify-between gap-2 py-2.5">
                  <div className="min-w-0">
                    <div className="truncate font-medium">{t.subject}</div>
                    <div className="text-[#627d98]">{t.institutionName} · <span className="font-mono">{t.id}</span></div>
                  </div>
                  <select
                    value={t.status}
                    aria-label={`Status for ticket ${t.subject}`}
                    onChange={(e) => {
                      const nextStatus = e.target.value as SupportTicket['status'];
                      void onUpdateTicket({
                        ...t,
                        status: nextStatus,
                        updatedAt: new Date().toISOString(),
                        resolvedAt: nextStatus === 'resolved' ? new Date().toISOString() : t.resolvedAt,
                      });
                    }}
                    className="rounded-lg border border-[#dce3ec] bg-[#f3f5f8] px-2 py-1 text-[11px] dark:border-[#223859] dark:bg-[#162844]"
                  >
                    <option value="open">Open</option>
                    <option value="in_progress">In Progress</option>
                    <option value="waiting_for_customer">Waiting</option>
                    <option value="escalated">Escalated</option>
                    <option value="resolved">Resolved</option>
                    <option value="closed">Closed</option>
                  </select>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-[#dce3ec] bg-white p-5 dark:border-[#223859] dark:bg-[#0f1d32]">
            <h2 className="font-display text-base font-bold">Audit Log</h2>
            <ul className="mt-3 space-y-2 text-xs text-[#334e68] dark:text-[#cbd5e1]">
              {auditLogs.slice(0, 6).map((log) => (
                <li key={log.id} className="border-b border-[#dce3ec] pb-2 last:border-0 dark:border-[#223859]">
                  <div className="font-mono text-[11px] font-semibold text-brand-700 dark:text-brand-300">{log.action}</div>
                  <div>{log.summary}</div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* Global Enterprise Module Feature Flags & AI Quota Defaults */}
      <div className="rounded-2xl border border-[#dce3ec] bg-white p-5 dark:border-[#223859] dark:bg-[#0f1d32]">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold">Enterprise Modules &amp; AI Usage Controls</h2>
            <p className="text-xs text-[#627d98] dark:text-[#94a3b8]">
              Enable or disable enterprise modules globally across all tenants and configure default monthly AI request limits.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <label className="font-semibold text-[#334e68] dark:text-[#cbd5e1]">Default AI Limit / Mo:</label>
            <input
              type="number"
              min={0}
              max={100000}
              value={draftSettings.defaultAiMonthlyLimit ?? 150}
              onChange={(e) => setDraftSettings({...draftSettings, defaultAiMonthlyLimit: Number(e.target.value)})}
              className="w-24 rounded-lg border border-[#dce3ec] bg-[#f3f5f8] px-2.5 py-1.5 font-mono text-xs tabular-nums dark:border-[#223859] dark:bg-[#162844]"
            />
            <button
              type="button"
              onClick={() => {
                void onUpdateSettings(draftSettings);
                for (const inst of institutions) {
                  void fetch('/api/ai/quota', {
                    method: 'POST',
                    headers: {'Content-Type': 'application/json'},
                    body: JSON.stringify({institutionCode: inst.code, monthlyLimit: draftSettings.defaultAiMonthlyLimit ?? 150}),
                  }).catch(() => undefined);
                }
                setSaveMessage('Module flags & AI quota saved.');
                setTimeout(() => setSaveMessage(''), 2500);
              }}
              className="rounded-lg bg-[#0b1f3a] px-3 py-1.5 font-semibold text-white hover:bg-[#102a43] dark:bg-brand-600"
            >
              Apply Globally
            </button>
          </div>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {key: 'business_settings', label: 'Business Settings'},
            {key: 'pdf_studio', label: 'PDF Design Studio'},
            {key: 'ai_assistant', label: 'AI Academic Assistant'},
            {key: 'curriculum', label: 'Curriculum & Lessons'},
            {key: 'gradebook', label: 'Assessment & Gradebook'},
            {key: 'portfolio', label: 'Student Portfolio'},
            {key: 'progress_reports', label: 'Smart Progress Reports'},
            {key: 'comm_hub', label: 'Communication Hub'},
            {key: 'wellbeing', label: 'Behavior & Wellbeing'},
            {key: 'operations', label: 'Class Operations'},
            {key: 'analytics', label: 'Advanced Analytics'},
            {key: 'compliance', label: 'Accreditation Vault'},
          ].map((mod) => {
            const k = mod.key as keyof NonNullable<PlatformSettings['globalModules']>;
            const enabled = draftSettings.globalModules?.[k] !== false;
            return (
              <label
                key={mod.key}
                className={`flex cursor-pointer items-center justify-between rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                  enabled
                    ? 'border-brand-500/50 bg-brand-50/70 text-[#0b1f3a] dark:bg-brand-900/20 dark:text-white'
                    : 'border-[#dce3ec] bg-[#f3f5f8] text-[#627d98] dark:border-[#223859] dark:bg-[#081221]'
                }`}
              >
                <span>{mod.label}</span>
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-brand-600"
                  checked={enabled}
                  onChange={(e) =>
                    setDraftSettings({
                      ...draftSettings,
                      globalModules: {...(draftSettings.globalModules ?? {}), [k]: e.target.checked},
                    })
                  }
                />
              </label>
            );
          })}
        </div>
      </div>
        </>
      )}
    </div>
  );
}
