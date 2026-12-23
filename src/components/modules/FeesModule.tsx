import React, {useMemo, useState} from 'react';
import {Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis} from 'recharts';
import {MessageCircle, Printer} from 'lucide-react';
import {
  BRAND_NAME,
  FeeCategory,
  FeePayment,
  FeeStructure,
  Institution,
  PaymentMode,
  Student,
} from '../../types/erp';
import {
  buildFeeReceiptMessage,
  buildFeeReminderMessage,
  buildUpiPaymentUri,
  buildWhatsAppLink,
  computeClassFeeReport,
  formatCurrencyINR,
} from '../../utils/erpLogic';
import {QrCodeCanvas} from '../QrCodeCanvas';

interface FeesModuleProps {
  institution: Institution;
  students: Student[];
  payments: FeePayment[];
  feeStructures: FeeStructure[];
  onRecordPayment: (payment: FeePayment) => Promise<void>;
  onUpdateInstitutionPaymentSettings: (patch: Partial<Institution>) => Promise<void>;
}

export function FeesModule({
  institution,
  students,
  payments,
  feeStructures,
  onRecordPayment,
  onUpdateInstitutionPaymentSettings,
}: FeesModuleProps) {
  const [tab, setTab] = useState<'overview' | 'collect' | 'settings'>('overview');
  const [receiptModal, setReceiptModal] = useState<FeePayment | null>(null);
  const [selectedStudentId, setSelectedStudentId] = useState(students[0]?.id || '');
  const [category, setCategory] = useState<FeeCategory>('tuition');
  const [amount, setAmount] = useState('5000');
  const [discount, setDiscount] = useState('0');
  const [lateFee, setLateFee] = useState('0');
  const [mode, setMode] = useState<PaymentMode>('upi');
  const [reference, setReference] = useState('');
  const [savedNotice, setSavedNotice] = useState('');

  // Institution payment config draft
  const [payDraft, setPayDraft] = useState({
    upiId: institution.upiId,
    bankName: institution.bankName,
    accountHolder: institution.accountHolder,
    accountNumber: institution.accountNumber,
    ifscCode: institution.ifscCode,
    whatsappNumber: institution.whatsappNumber,
    paymentInstructions: institution.paymentInstructions,
  });

  const classReport = useMemo(() => computeClassFeeReport(students, payments), [students, payments]);
  const totalFees = students.reduce((s, x) => s + (Number(x.annualFeeDue) || 0), 0);
  const totalCollected = payments.reduce((s, p) => {
    if (p.mode === 'refund') return s - p.amount;
    return s + p.amount + p.lateFee - p.discount;
  }, 0);
  const totalPending = Math.max(0, totalFees - totalCollected);
  const today = new Date().toISOString().slice(0, 10);
  const todayCollection = payments
    .filter((p) => p.date === today && p.mode !== 'refund')
    .reduce((s, p) => s + p.amount, 0);

  const handlePaymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const stu = students.find((s) => s.id === selectedStudentId);
    const numAmount = Number(amount);
    if (!stu || !Number.isFinite(numAmount) || numAmount <= 0) return;

    const payment: FeePayment = {
      id: `pay-${Date.now()}`,
      institutionId: institution.id,
      studentId: stu.id,
      studentName: stu.fullName,
      className: stu.className,
      receiptNo: `RCP-${Math.floor(10000 + Math.random() * 89999)}`,
      category,
      amount: numAmount,
      discount: Math.max(0, Number(discount) || 0),
      lateFee: Math.max(0, Number(lateFee) || 0),
      mode,
      reference: reference.trim() || mode.toUpperCase(),
      date: today,
    };
    await onRecordPayment(payment);
    setReceiptModal(payment);
    setReference('');
    setSavedNotice(`Recorded ${payment.receiptNo} for ${stu.fullName}.`);
    setTimeout(() => setSavedNotice(''), 3500);
  };

  const handleSavePaymentSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    await onUpdateInstitutionPaymentSettings(payDraft);
    setSavedNotice('Institution payment & UPI settings saved securely for this tenant.');
    setTimeout(() => setSavedNotice(''), 3500);
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold">Fees &amp; Financial Management</h1>
          <p className="mt-1 text-xs text-[#627d98] dark:text-[#94a3b8]">
            Isolated payment configuration for {institution.name}
          </p>
        </div>
        <div className="flex max-w-full flex-wrap items-center gap-1 rounded-xl bg-[#ebf0f5] p-1 dark:bg-[#162844]">
          {(
            [
              {id: 'overview', label: 'Overview'},
              {id: 'collect', label: 'Collect / Refund'},
              {id: 'settings', label: 'UPI & Bank'},
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                tab === t.id ? 'bg-white text-brand-800 dark:bg-[#0f1d32] dark:text-brand-300' : 'text-[#334e68] dark:text-[#cbd5e1]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {savedNotice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-medium text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300">
          {savedNotice}
        </div>
      )}

      {/* KPI Row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {label: 'Total Fees', val: formatCurrencyINR(totalFees), cls: ''},
          {label: 'Total Collected', val: formatCurrencyINR(totalCollected), cls: 'text-emerald-700 dark:text-emerald-400'},
          {label: 'Total Pending', val: formatCurrencyINR(totalPending), cls: 'text-orange-600 dark:text-orange-400'},
          {label: "Today's Collection", val: formatCurrencyINR(todayCollection), cls: 'text-blue-700 dark:text-blue-400'},
        ].map((k) => (
          <div key={k.label} className="rounded-2xl border border-[#dce3ec] bg-white p-5 dark:border-[#223859] dark:bg-[#0f1d32]">
            <div className="text-xs text-[#627d98] dark:text-[#94a3b8]">{k.label}</div>
            <div className={`mt-1.5 font-mono text-2xl font-bold tabular-nums ${k.cls}`}>{k.val}</div>
          </div>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="rounded-2xl border border-[#dce3ec] bg-white p-5 lg:col-span-6 dark:border-[#223859] dark:bg-[#0f1d32]">
              <h2 className="font-display text-base font-bold">Class-wise Collection Chart</h2>
              <div className="mt-4 h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={classReport}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.22} />
                    <XAxis dataKey="className" tick={{fontSize: 12, fill: '#94a3b8'}} />
                    <YAxis tick={{fontSize: 11, fill: '#94a3b8'}} />
                    <Tooltip
                      cursor={{fill: 'rgba(13, 148, 136, 0.08)'}}
                      contentStyle={{borderRadius: '12px', border: '1px solid #dce3ec', color: '#0b1f3a'}}
                      formatter={(value) => formatCurrencyINR(Number(value))}
                    />
                    <Bar dataKey="collected" name="Collected" fill="#16a34a" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="pending" name="Pending" fill="#f97316" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-2xl border border-[#dce3ec] bg-white p-5 lg:col-span-6 dark:border-[#223859] dark:bg-[#0f1d32]">
              <h2 className="font-display text-base font-bold">Class-wise Fee Report</h2>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#dce3ec] text-[#627d98] dark:border-[#223859]">
                    <tr>
                      <th className="py-2 pr-2">Class</th>
                      <th className="py-2 pr-2 text-right">Students</th>
                      <th className="py-2 pr-2 text-right">Total</th>
                      <th className="py-2 pr-2 text-right">Collected</th>
                      <th className="py-2 text-right">Pending</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#dce3ec] dark:divide-[#223859]">
                    {classReport.map((r) => (
                      <tr key={r.className}>
                        <td className="py-2.5 pr-2 font-medium">{r.className}</td>
                        <td className="py-2.5 pr-2 text-right font-mono tabular-nums">{r.studentCount}</td>
                        <td className="py-2.5 pr-2 text-right font-mono tabular-nums">{formatCurrencyINR(r.totalFees)}</td>
                        <td className="py-2.5 pr-2 text-right font-mono text-emerald-700 tabular-nums dark:text-emerald-400">
                          {formatCurrencyINR(r.collected)}
                        </td>
                        <td className="py-2.5 text-right font-mono text-orange-600 tabular-nums dark:text-orange-400">
                          {formatCurrencyINR(r.pending)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Student-wise Dues & Payment Reminders */}
          <div className="rounded-2xl border border-[#dce3ec] bg-white p-5 dark:border-[#223859] dark:bg-[#0f1d32]">
            <h2 className="font-display text-base font-bold">Student-wise Dues &amp; Reminders</h2>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[660px] text-left text-xs">
                <thead className="border-b border-[#dce3ec] text-[#627d98] dark:border-[#223859]">
                  <tr>
                    <th className="py-2 pr-3">Student</th>
                    <th className="py-2 pr-3">Class</th>
                    <th className="py-2 pr-3 text-right">Total Fee</th>
                    <th className="py-2 pr-3 text-right">Paid</th>
                    <th className="py-2 pr-3 text-right">Pending</th>
                    <th className="py-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#dce3ec] dark:divide-[#223859]">
                  {students.map((stu) => {
                    const paid = payments
                      .filter((p) => p.studentId === stu.id)
                      .reduce((s, p) => (p.mode === 'refund' ? s - p.amount : s + p.amount - p.discount + p.lateFee), 0);
                    const pending = Math.max(0, stu.annualFeeDue - paid);
                    return (
                      <tr key={stu.id}>
                        <td className="py-2.5 pr-3 font-medium">{stu.fullName}</td>
                        <td className="py-2.5 pr-3">{stu.className} - {stu.section}</td>
                        <td className="py-2.5 pr-3 text-right font-mono tabular-nums">{formatCurrencyINR(stu.annualFeeDue)}</td>
                        <td className="py-2.5 pr-3 text-right font-mono text-emerald-700 tabular-nums dark:text-emerald-400">{formatCurrencyINR(paid)}</td>
                        <td className="py-2.5 pr-3 text-right font-mono text-orange-600 tabular-nums dark:text-orange-400">{formatCurrencyINR(pending)}</td>
                        <td className="py-2.5 text-right">
                          {pending > 0 ? (
                            <a
                              href={buildWhatsAppLink(stu.guardianPhone, buildFeeReminderMessage(institution, stu, pending))}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
                            >
                              <MessageCircle className="h-3 w-3" /> Share Reminder
                            </a>
                          ) : (
                            <span className="font-semibold text-emerald-600">Cleared</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'collect' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <form
            onSubmit={handlePaymentSubmit}
            className="space-y-3 rounded-2xl border border-[#dce3ec] bg-white p-5 lg:col-span-5 dark:border-[#223859] dark:bg-[#0f1d32]"
          >
            <h2 className="font-display text-base font-bold">Record Fee Payment or Refund</h2>
            <select
              value={selectedStudentId}
              aria-label="Select student"
              onChange={(e) => setSelectedStudentId(e.target.value)}
              className="w-full rounded-xl border border-[#dce3ec] bg-[#f3f5f8] px-3 py-2 text-sm dark:border-[#223859] dark:bg-[#162844]"
              required
            >
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.fullName} ({s.className} - {s.section})
                </option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-3">
              <select value={category} onChange={(e) => setCategory(e.target.value as FeeCategory)} className="rounded-xl border border-[#dce3ec] bg-[#f3f5f8] px-3 py-2 text-sm dark:border-[#223859] dark:bg-[#162844]">
                <option value="tuition">Tuition</option>
                <option value="admission">Admission</option>
                <option value="transport">Transport</option>
                <option value="exam">Examination</option>
                <option value="other">Other</option>
              </select>
              <select value={mode} onChange={(e) => setMode(e.target.value as PaymentMode)} className="rounded-xl border border-[#dce3ec] bg-[#f3f5f8] px-3 py-2 text-sm dark:border-[#223859] dark:bg-[#162844]">
                <option value="upi">UPI</option>
                <option value="cash">Cash</option>
                <option value="bank_transfer">Bank Transfer</option>
                <option value="cheque">Cheque</option>
                <option value="refund">Refund</option>
              </select>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <input type="number" min={1} value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Amount ₹" required className="rounded-xl border border-[#dce3ec] bg-[#f3f5f8] px-3 py-2 font-mono text-sm dark:border-[#223859] dark:bg-[#162844]" />
              <input type="number" min={0} value={discount} onChange={(e) => setDiscount(e.target.value)} placeholder="Discount ₹" className="rounded-xl border border-[#dce3ec] bg-[#f3f5f8] px-3 py-2 font-mono text-sm dark:border-[#223859] dark:bg-[#162844]" />
              <input type="number" min={0} value={lateFee} onChange={(e) => setLateFee(e.target.value)} placeholder="Late Fee ₹" className="rounded-xl border border-[#dce3ec] bg-[#f3f5f8] px-3 py-2 font-mono text-sm dark:border-[#223859] dark:bg-[#162844]" />
            </div>
            <input value={reference} onChange={(e) => setReference(e.target.value)} placeholder="Reference / UTR / Cheque No" className="w-full rounded-xl border border-[#dce3ec] bg-[#f3f5f8] px-3 py-2 text-sm dark:border-[#223859] dark:bg-[#162844]" />
            <button type="submit" className="w-full rounded-xl bg-brand-700 py-2.5 text-sm font-semibold text-white hover:bg-brand-800">
              Save &amp; Generate Receipt
            </button>
          </form>

          <div className="rounded-2xl border border-[#dce3ec] bg-white p-5 lg:col-span-7 dark:border-[#223859] dark:bg-[#0f1d32]">
            <h2 className="font-display text-base font-bold">Payment History &amp; Receipts</h2>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[560px] text-left text-xs">
                <thead className="border-b border-[#dce3ec] text-[#627d98] dark:border-[#223859]">
                  <tr>
                    <th className="py-2 pr-2">Receipt</th>
                    <th className="py-2 pr-2">Student</th>
                    <th className="py-2 pr-2">Category</th>
                    <th className="py-2 pr-2 text-right">Amount</th>
                    <th className="py-2 pr-2">Mode</th>
                    <th className="py-2 text-right">Print</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#dce3ec] dark:divide-[#223859]">
                  {payments.map((p) => (
                    <tr key={p.id}>
                      <td className="py-2.5 pr-2 font-mono">{p.receiptNo}</td>
                      <td className="py-2.5 pr-2 font-medium">{p.studentName}</td>
                      <td className="py-2.5 pr-2 capitalize">{p.category}</td>
                      <td className={`py-2.5 pr-2 text-right font-mono tabular-nums ${p.mode === 'refund' ? 'text-red-600' : 'text-emerald-700 dark:text-emerald-400'}`}>
                        {p.mode === 'refund' ? '-' : ''}{formatCurrencyINR(p.amount)}
                      </td>
                      <td className="py-2.5 pr-2 uppercase">{p.mode}</td>
                      <td className="py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => setReceiptModal(p)}
                          className="rounded-lg border border-[#dce3ec] px-2.5 py-1 text-[11px] font-medium hover:bg-[#ebf0f5] dark:border-[#223859]"
                        >
                          Receipt
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'settings' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleSavePaymentSettings}
            className="space-y-3 rounded-2xl border border-[#dce3ec] bg-white p-6 lg:col-span-7 dark:border-[#223859] dark:bg-[#0f1d32]"
          >
            <h2 className="font-display text-base font-bold">Institution UPI &amp; Bank Details</h2>
            <p className="text-xs text-[#627d98] dark:text-[#94a3b8]">
              Payment info is strictly isolated to {institution.name} and never shared across tenants.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <input value={payDraft.upiId} onChange={(e) => setPayDraft({...payDraft, upiId: e.target.value})} placeholder="Institution UPI ID" className="rounded-xl border border-[#dce3ec] bg-[#f3f5f8] px-3 py-2 text-sm dark:border-[#223859] dark:bg-[#162844]" />
              <input value={payDraft.whatsappNumber} onChange={(e) => setPayDraft({...payDraft, whatsappNumber: e.target.value})} placeholder="WhatsApp Contact Number" className="rounded-xl border border-[#dce3ec] bg-[#f3f5f8] px-3 py-2 text-sm dark:border-[#223859] dark:bg-[#162844]" />
              <input value={payDraft.bankName} onChange={(e) => setPayDraft({...payDraft, bankName: e.target.value})} placeholder="Bank Name" className="rounded-xl border border-[#dce3ec] bg-[#f3f5f8] px-3 py-2 text-sm dark:border-[#223859] dark:bg-[#162844]" />
              <input value={payDraft.accountHolder} onChange={(e) => setPayDraft({...payDraft, accountHolder: e.target.value})} placeholder="Account Holder Name" className="rounded-xl border border-[#dce3ec] bg-[#f3f5f8] px-3 py-2 text-sm dark:border-[#223859] dark:bg-[#162844]" />
              <input value={payDraft.accountNumber} onChange={(e) => setPayDraft({...payDraft, accountNumber: e.target.value})} placeholder="Account Number" className="rounded-xl border border-[#dce3ec] bg-[#f3f5f8] px-3 py-2 font-mono text-sm dark:border-[#223859] dark:bg-[#162844]" />
              <input value={payDraft.ifscCode} onChange={(e) => setPayDraft({...payDraft, ifscCode: e.target.value.toUpperCase()})} placeholder="IFSC Code" className="rounded-xl border border-[#dce3ec] bg-[#f3f5f8] px-3 py-2 font-mono text-sm dark:border-[#223859] dark:bg-[#162844]" />
            </div>
            <textarea rows={2} value={payDraft.paymentInstructions} onChange={(e) => setPayDraft({...payDraft, paymentInstructions: e.target.value})} placeholder="Payment instructions for parents" className="w-full rounded-xl border border-[#dce3ec] bg-[#f3f5f8] px-3 py-2 text-sm dark:border-[#223859] dark:bg-[#162844]" />
            <button type="submit" className="rounded-xl bg-brand-700 px-5 py-2 text-xs font-semibold text-white hover:bg-brand-800">
              Save Institution Payment Info
            </button>
          </form>

          <div className="flex flex-col items-center justify-center rounded-2xl border border-[#dce3ec] bg-white p-6 text-center lg:col-span-5 dark:border-[#223859] dark:bg-[#0f1d32]">
            <h3 className="font-display text-base font-bold">Parent Fee Payment QR</h3>
            <p className="mt-1 text-xs text-[#627d98] dark:text-[#94a3b8]">
              {payDraft.upiId || 'Configure a UPI ID to generate your QR'}
            </p>
            <div className="mt-4">
              <QrCodeCanvas
                value={buildUpiPaymentUri(payDraft.upiId || 'fees@upi', institution.name, 1000, `${institution.code} School Fee`)}
                size={180}
                label="Institution fee payment UPI QR"
              />
            </div>
            <div className="mt-4 w-full text-left text-xs text-[#334e68] dark:text-[#cbd5e1]">
              <div className="font-semibold">Class Fee Structures ({feeStructures.length})</div>
              <ul className="mt-1.5 space-y-1">
                {feeStructures.map((f) => (
                  <li key={f.id} className="flex justify-between">
                    <span>{f.className}</span>
                    <span className="font-mono tabular-nums">
                      {formatCurrencyINR(f.admissionFee + f.tuitionFee + f.transportFee + f.examFee + f.otherFee)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Printable Fee Receipt Modal */}
      {receiptModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="print-only-surface w-full max-w-md rounded-2xl border border-[#dce3ec] bg-white p-6 text-[#0b1f3a]">
            <div className="border-b-2 border-brand-700 pb-3 text-center">
              <h3 className="font-display text-lg font-bold text-brand-800">{institution.name}</h3>
              <p className="text-xs text-[#627d98]">Official Fee Receipt · {receiptModal.receiptNo}</p>
            </div>
            <dl className="mt-4 space-y-2 text-xs">
              <div className="flex justify-between"><dt className="text-[#627d98]">Student</dt><dd className="font-semibold">{receiptModal.studentName}</dd></div>
              <div className="flex justify-between"><dt className="text-[#627d98]">Class</dt><dd>{receiptModal.className}</dd></div>
              <div className="flex justify-between"><dt className="text-[#627d98]">Category</dt><dd className="capitalize">{receiptModal.category}</dd></div>
              <div className="flex justify-between"><dt className="text-[#627d98]">Mode / Ref</dt><dd className="font-mono uppercase">{receiptModal.mode} · {receiptModal.reference}</dd></div>
              <div className="flex justify-between"><dt className="text-[#627d98]">Discount / Late Fee</dt><dd className="font-mono">{formatCurrencyINR(receiptModal.discount)} / {formatCurrencyINR(receiptModal.lateFee)}</dd></div>
              <div className="flex justify-between border-t border-[#dce3ec] pt-2 text-sm font-bold"><dt>Amount Paid</dt><dd className="font-mono tabular-nums">{formatCurrencyINR(receiptModal.amount)}</dd></div>
            </dl>
            <div className="mt-6 flex items-center justify-between text-[11px] text-[#627d98]">
              <span>Date: {receiptModal.date} · {BRAND_NAME}</span>
              <span>Accounts Signatory</span>
            </div>
            <div className="no-print mt-5 flex flex-wrap justify-end gap-2">
              <a
                href={buildWhatsAppLink(
                  students.find((s) => s.id === receiptModal.studentId)?.guardianPhone || '',
                  buildFeeReceiptMessage(institution, receiptModal)
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white"
              >
                <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
              </a>
              <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1 rounded-lg bg-brand-700 px-3 py-1.5 text-xs font-semibold text-white">
                <Printer className="h-3.5 w-3.5" /> Print PDF
              </button>
              <button type="button" onClick={() => setReceiptModal(null)} className="rounded-lg border border-[#dce3ec] px-3 py-1.5 text-xs">
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
