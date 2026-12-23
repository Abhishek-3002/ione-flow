import React, {useState} from 'react';
import {
  CheckCircle2,
  DatabaseBackup,
  ExternalLink,
  Printer,
  RefreshCw,
  Upload,
} from 'lucide-react';
import {
  APP_VERSION,
  BackupRecord,
  BillingCycle,
  BRAND_NAME,
  Institution,
  PaymentRequest,
  PlanId,
  PlatformSettings,
  SUBSCRIPTION_PLANS,
  SupportTicket,
  SyncQueueItem,
} from '../../types/erp';
import {
  buildUpiPaymentUri,
  calculateSubscriptionAmount,
  formatCurrencyINR,
} from '../../utils/erpLogic';
import {QrCodeCanvas} from '../QrCodeCanvas';

export function BillingModule({
  institution,
  platformSettings,
  paymentRequests,
  onSubmitPaymentRequest,
}: {
  institution: Institution;
  platformSettings: PlatformSettings;
  paymentRequests: PaymentRequest[];
  onSubmitPaymentRequest: (req: Omit<PaymentRequest, 'id' | 'status' | 'createdAt' | 'submittedBy'>) => Promise<void>;
}) {
  const [planId, setPlanId] = useState<Exclude<PlanId, 'trial'>>('growth');
  const [cycle, setCycle] = useState<BillingCycle>('yearly');
  const [extraStudents, setExtraStudents] = useState(0);
  const [utrNumber, setUtrNumber] = useState('');
  const [proofName, setProofName] = useState('');
  const [message, setMessage] = useState('');

  const quote = calculateSubscriptionAmount(planId, cycle, extraStudents, platformSettings);
  const upiUri = buildUpiPaymentUri(
    platformSettings.platformUpiId,
    platformSettings.platformUpiName,
    quote.total || 999,
    `${institution.code} ${planId} ${cycle}`
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (utrNumber.trim().length < 6) {
      setMessage('Enter a valid UTR / reference number (at least 6 characters).');
      return;
    }
    await onSubmitPaymentRequest({
      institutionId: institution.id,
      institutionName: institution.name,
      planId,
      cycle,
      amount: quote.total,
      extraStudents,
      utrNumber: utrNumber.trim(),
      proofName: proofName || 'manual-transfer-note',
    });
    setUtrNumber('');
    setProofName('');
    setMessage('Submitted for Pending Verification. Plan activates ONLY after Super Admin approval.');
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold">Subscription &amp; Manual UPI Billing</h1>
        <p className="mt-1 text-xs text-[#627d98] dark:text-[#94a3b8]">
          Current plan: <strong className="capitalize">{institution.planId}</strong> ({institution.status}) · Student capacity: {institution.studentLimit}
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-4 rounded-2xl border border-[#dce3ec] bg-white p-6 lg:col-span-7 dark:border-[#223859] dark:bg-[#0f1d32]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-base font-bold">Choose Plan &amp; Extra Students</h2>
            <div className="flex items-center gap-1 rounded-lg bg-[#ebf0f5] p-1 text-xs dark:bg-[#162844]">
              <button type="button" onClick={() => setCycle('monthly')} className={`rounded-md px-3 py-1 font-semibold ${cycle === 'monthly' ? 'bg-white text-brand-800 dark:bg-[#0f1d32] dark:text-brand-300' : ''}`}>Monthly</button>
              <button type="button" onClick={() => setCycle('yearly')} className={`rounded-md px-3 py-1 font-semibold ${cycle === 'yearly' ? 'bg-white text-brand-800 dark:bg-[#0f1d32] dark:text-brand-300' : ''}`}>Yearly</button>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {SUBSCRIPTION_PLANS.filter((p) => p.monthlyPrice !== null).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPlanId(p.id)}
                className={`rounded-xl border p-4 text-left transition ${
                  planId === p.id ? 'border-brand-700 bg-brand-50/70 dark:border-brand-500 dark:bg-brand-900/20' : 'border-[#dce3ec] dark:border-[#223859]'
                }`}
              >
                <div className="font-display text-sm font-bold">{p.name}</div>
                <div className="mt-1 font-mono text-lg font-bold tabular-nums">
                  {formatCurrencyINR(cycle === 'yearly' ? p.yearlyPrice || 0 : p.monthlyPrice || 0)}
                </div>
                <div className="text-xs text-[#627d98]">Up to {p.studentLimit?.toLocaleString('en-IN')} students</div>
              </button>
            ))}
          </div>

          <div className="rounded-xl bg-[#f3f5f8] p-4 dark:bg-[#162844]">
            <label className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium">
              <span>
                Extra student add-on ({formatCurrencyINR(cycle === 'yearly' ? platformSettings.extraStudentPriceYearly : platformSettings.extraStudentPriceMonthly)}/student {cycle})
              </span>
              <input
                type="number"
                min={0}
                value={extraStudents}
                onChange={(e) => setExtraStudents(Math.max(0, Number(e.target.value) || 0))}
                className="w-24 rounded-lg border border-[#dce3ec] bg-white px-2.5 py-1 text-right font-mono dark:border-[#223859] dark:bg-[#0f1d32]"
              />
            </label>
            <div className="mt-3 flex items-center justify-between border-t border-[#dce3ec] pt-3 text-sm font-bold dark:border-[#223859]">
              <span>Total Payable ({quote.studentLimit} students)</span>
              <span className="font-mono text-brand-800 tabular-nums dark:text-brand-300">{formatCurrencyINR(quote.total)}</span>
            </div>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-2xl border border-[#dce3ec] bg-white p-6 lg:col-span-5 dark:border-[#223859] dark:bg-[#0f1d32]"
        >
          <h2 className="font-display text-base font-bold">Pay via {BRAND_NAME} UPI</h2>
          <div className="flex flex-col items-center gap-3 rounded-xl bg-[#f3f5f8] p-4 dark:bg-[#162844]">
            <QrCodeCanvas value={upiUri} size={150} label="ione flow subscription UPI QR" />
            <div className="text-xs font-mono">{platformSettings.platformUpiId}</div>
            <a
              href={upiUri}
              className="inline-flex items-center gap-1.5 rounded-lg bg-brand-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-800"
            >
              Open UPI App <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
          <input
            value={utrNumber}
            onChange={(e) => setUtrNumber(e.target.value)}
            placeholder="Enter 12-digit UTR / Reference No *"
            required
            className="w-full rounded-xl border border-[#dce3ec] bg-[#f3f5f8] px-3 py-2 font-mono text-sm dark:border-[#223859] dark:bg-[#162844]"
          />
          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-brand-300 py-2.5 text-xs font-medium text-brand-800 dark:border-brand-700 dark:text-brand-300">
            <Upload className="h-3.5 w-3.5" />
            {proofName || 'Attach Payment Screenshot (PNG/JPG)'}
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => setProofName(e.target.files?.[0]?.name || '')}
            />
          </label>
          <button type="submit" className="w-full rounded-xl bg-brand-700 py-2.5 text-sm font-semibold text-white hover:bg-brand-800">
            Submit Payment Verification Request
          </button>
          {message && <p className="text-xs font-medium text-orange-600 dark:text-orange-400">{message}</p>}
        </form>
      </div>

      {/* Request History */}
      <div className="rounded-2xl border border-[#dce3ec] bg-white p-5 dark:border-[#223859] dark:bg-[#0f1d32]">
        <h2 className="font-display text-base font-bold">Payment Verification History</h2>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[540px] text-left text-xs">
            <thead className="border-b border-[#dce3ec] text-[#627d98] dark:border-[#223859]">
              <tr>
                <th className="py-2 pr-3">Date</th>
                <th className="py-2 pr-3">Plan</th>
                <th className="py-2 pr-3 text-right">Amount</th>
                <th className="py-2 pr-3">UTR</th>
                <th className="py-2">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#dce3ec] dark:divide-[#223859]">
              {paymentRequests.map((r) => (
                <tr key={r.id}>
                  <td className="py-2.5 pr-3 font-mono">{r.createdAt}</td>
                  <td className="py-2.5 pr-3 capitalize">{r.planId} ({r.cycle})</td>
                  <td className="py-2.5 pr-3 text-right font-mono tabular-nums">{formatCurrencyINR(r.amount)}</td>
                  <td className="py-2.5 pr-3 font-mono">{r.utrNumber}</td>
                  <td className={`py-2.5 font-semibold capitalize ${r.status === 'approved' ? 'text-emerald-600' : r.status === 'rejected' ? 'text-red-600' : 'text-orange-600'}`}>
                    {r.status.replace('_', ' ')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function SupportModule({
  institution,
  platformSettings,
  tickets,
  onCreateTicket,
}: {
  institution: Institution;
  platformSettings: PlatformSettings;
  tickets: SupportTicket[];
  onCreateTicket: (subject: string, category: SupportTicket['category'], message: string) => Promise<void>;
}) {
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState<SupportTicket['category']>('technical_bugs');
  const [message, setMessage] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !message.trim()) return;
    await onCreateTicket(subject.trim(), category, message.trim());
    setSubject('');
    setMessage('');
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold">IONE Support</h1>
          <p className="mt-1 text-xs text-[#627d98] dark:text-[#94a3b8]">
            {platformSettings.announcement}
          </p>
        </div>
        <a
          href={`https://wa.me/${platformSettings.supportWhatsapp}?text=${encodeURIComponent(`Hello ione flow Support, institution: ${institution.name} (${institution.code})`)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
        >
          WhatsApp Support
        </a>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <form onSubmit={handleSubmit} className="space-y-3 rounded-2xl border border-[#dce3ec] bg-white p-5 lg:col-span-5 dark:border-[#223859] dark:bg-[#0f1d32]">
          <h2 className="font-display text-base font-bold">Open Support Ticket</h2>
          <input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Subject *" required className="w-full rounded-xl border border-[#dce3ec] bg-[#f3f5f8] px-3 py-2 text-sm dark:border-[#223859] dark:bg-[#162844]" />
          <select value={category} onChange={(e) => setCategory(e.target.value as SupportTicket['category'])} className="w-full rounded-xl border border-[#dce3ec] bg-[#f3f5f8] px-3 py-2 text-sm dark:border-[#223859] dark:bg-[#162844]">
            <option value="technical_bugs">Technical Issue</option>
            <option value="subscription_problems">Subscription &amp; Billing</option>
            <option value="attendance">Attendance / QR</option>
            <option value="fee_management">Fees &amp; Receipts</option>
            <option value="pdf_and_printing">PDF &amp; Printing</option>
            <option value="other_issues">Onboarding Help</option>
          </select>
          <textarea rows={3} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Describe your request *" required className="w-full rounded-xl border border-[#dce3ec] bg-[#f3f5f8] px-3 py-2 text-sm dark:border-[#223859] dark:bg-[#162844]" />
          <button type="submit" className="w-full rounded-xl bg-brand-700 py-2.5 text-sm font-semibold text-white hover:bg-brand-800">
            Submit Ticket
          </button>
        </form>

        <div className="rounded-2xl border border-[#dce3ec] bg-white p-5 lg:col-span-7 dark:border-[#223859] dark:bg-[#0f1d32]">
          <h2 className="font-display text-base font-bold">Your Tickets</h2>
          <div className="mt-3 divide-y divide-[#dce3ec] text-xs dark:divide-[#223859]">
            {tickets.map((t) => (
              <div key={t.id} className="py-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-sm">{t.subject}</span>
                  <span className="capitalize font-semibold text-brand-700 dark:text-brand-300">{t.status.replace('_', ' ')}</span>
                </div>
                <p className="mt-1 text-[#334e68] dark:text-[#cbd5e1]">{t.message}</p>
                <div className="mt-1 text-[11px] text-[#627d98]">{t.category} · {t.createdAt}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function SettingsSyncModule({
  institution,
  syncQueue,
  backups,
  onSyncNow,
  onBackupNow,
  onRestoreBackupFile,
}: {
  institution: Institution;
  syncQueue: SyncQueueItem[];
  backups: BackupRecord[];
  onSyncNow: () => void;
  onBackupNow: () => void;
  onRestoreBackupFile: (file: File) => Promise<string>;
}) {
  const [restoreMsg, setRestoreMsg] = useState('');
  const [updateInfo, setUpdateInfo] = useState<{latestVersion: string; notes: string[]} | null>(null);

  const checkUpdates = async () => {
    try {
      const res = await fetch('/api/updates/latest');
      if (res.ok) {
        setUpdateInfo((await res.json()) as {latestVersion: string; notes: string[]});
      }
    } catch {
      setUpdateInfo({latestVersion: APP_VERSION, notes: ['Offline mode active — current build continues running locally.']});
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold">Settings, Backup &amp; Offline Sync</h1>
          <p className="mt-1 text-xs text-[#627d98] dark:text-[#94a3b8]">
            Manage local backups, verify checksums, reconcile offline queues, and check updates for {BRAND_NAME}.
          </p>
        </div>
        <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1.5 rounded-xl border border-[#dce3ec] bg-white px-3 py-2 text-xs font-semibold dark:border-[#223859] dark:bg-[#0f1d32]">
          <Printer className="h-3.5 w-3.5" /> Print Summary
        </button>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Backup & Restore */}
        <div className="space-y-4 rounded-2xl border border-[#dce3ec] bg-white p-6 dark:border-[#223859] dark:bg-[#0f1d32]">
          <div className="flex items-center gap-2 text-brand-700 dark:text-brand-300">
            <DatabaseBackup className="h-5 w-5" />
            <h2 className="font-display text-base font-bold">Backup &amp; Restore</h2>
          </div>
          <p className="text-xs text-[#334e68] dark:text-[#cbd5e1]">
            Save a checksum-verified JSON snapshot for {institution.name}. Restoring validates file integrity before applying.
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={onBackupNow} className="rounded-xl bg-brand-700 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-800">
              Backup Now
            </button>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#dce3ec] px-4 py-2 text-xs font-semibold hover:bg-[#ebf0f5] dark:border-[#223859]">
              <Upload className="h-3.5 w-3.5" /> Restore Backup
              <input
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    const msg = await onRestoreBackupFile(file);
                    setRestoreMsg(msg);
                  }
                  e.target.value = '';
                }}
              />
            </label>
          </div>
          {restoreMsg && <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">{restoreMsg}</p>}
          <div className="divide-y divide-[#dce3ec] text-xs dark:divide-[#223859]">
            {backups.slice(0, 4).map((b) => (
              <div key={b.id} className="flex items-center justify-between py-2">
                <div>
                  <div className="font-semibold">{b.label}</div>
                  <div className="font-mono text-[11px] text-[#627d98]">{b.checksum} · {b.recordCount} records</div>
                </div>
                <span className="text-[#627d98]">{b.sizeKb} KB</span>
              </div>
            ))}
          </div>
        </div>

        {/* Offline Sync & Updates */}
        <div className="space-y-4 rounded-2xl border border-[#dce3ec] bg-white p-6 dark:border-[#223859] dark:bg-[#0f1d32]">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold">Offline Sync Queue</h2>
            <button type="button" onClick={onSyncNow} className="inline-flex items-center gap-1 rounded-lg bg-brand-700 px-3 py-1.5 text-xs font-semibold text-white">
              <RefreshCw className="h-3.5 w-3.5" /> Sync Now
            </button>
          </div>
          <div className="divide-y divide-[#dce3ec] text-xs dark:divide-[#223859]">
            {syncQueue.slice(0, 5).map((q) => (
              <div key={q.id} className="flex items-center justify-between py-2">
                <span>{q.summary}</span>
                <span className={q.status === 'synced' ? 'text-emerald-600 font-semibold' : 'text-orange-600 font-semibold'}>
                  {q.status}
                </span>
              </div>
            ))}
            {syncQueue.length === 0 && (
              <p className="py-4 text-[#627d98]">All local records are synchronized.</p>
            )}
          </div>

          <div className="border-t border-[#dce3ec] pt-4 dark:border-[#223859]">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm font-bold">App Version &amp; Updates</div>
                <div className="font-mono text-xs text-[#627d98]">Installed v{APP_VERSION}</div>
              </div>
              <button type="button" onClick={() => void checkUpdates()} className="rounded-lg border border-[#dce3ec] px-3 py-1.5 text-xs font-semibold hover:bg-[#ebf0f5] dark:border-[#223859]">
                Check for Updates
              </button>
            </div>
            {updateInfo && (
              <div className="mt-3 rounded-xl bg-[#f3f5f8] p-3 text-xs dark:bg-[#162844]">
                <div className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Latest version: v{updateInfo.latestVersion}
                </div>
                <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[#334e68] dark:text-[#cbd5e1]">
                  {updateInfo.notes.map((n) => (
                    <li key={n}>{n}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
