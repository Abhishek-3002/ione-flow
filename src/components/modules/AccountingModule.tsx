import React, {useMemo, useState} from 'react';
import {
  CheckCircle2,
  Download,
  Landmark,
  Plus,
  RotateCcw,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import {AccountGroup, JournalEntry, JournalLine, LedgerAccount, VoucherType} from '../../types/erp';
import {
  computeBalanceSheet,
  computeProfitAndLoss,
  computeTrialBalance,
  escapeCsvCell,
  formatCurrencyINR,
  validateBalancedJournalEntry,
} from '../../utils/erpLogic';

interface AccountingModuleProps {
  institutionId: string;
  actorName: string;
  accounts: LedgerAccount[];
  entries: JournalEntry[];
  onAddAccount: (account: LedgerAccount) => void;
  onPostJournalEntry: (entry: Omit<JournalEntry, 'id' | 'voucherNumber' | 'createdAt' | 'status'>) => void;
  onReverseEntry: (entryId: string, reason: string) => void;
}

const VOUCHER_TYPES: {id: VoucherType; label: string}[] = [
  {id: 'journal', label: 'Journal'},
  {id: 'payment', label: 'Payment'},
  {id: 'receipt', label: 'Receipt'},
  {id: 'contra', label: 'Contra'},
  {id: 'sales', label: 'Sales'},
  {id: 'purchase', label: 'Purchase'},
  {id: 'credit_note', label: 'Credit Note'},
  {id: 'debit_note', label: 'Debit Note'},
];

export function AccountingModule({
  institutionId,
  actorName,
  accounts,
  entries,
  onAddAccount,
  onPostJournalEntry,
  onReverseEntry,
}: AccountingModuleProps) {
  const [tab, setTab] = useState<'coa' | 'journal' | 'trial' | 'pnl' | 'balance' | 'cashbook' | 'gst'>('trial');
  const [toast, setToast] = useState('');

  // New Account form
  const [accCode, setAccCode] = useState('');
  const [accName, setAccName] = useState('');
  const [accGroup, setAccGroup] = useState<AccountGroup>('expense');
  const [accSub, setAccSub] = useState('Operating Expense');

  // New Journal Entry builder
  const [voucherType, setVoucherType] = useState<VoucherType>('payment');
  const [voucherDate, setVoucherDate] = useState(new Date().toISOString().slice(0, 10));
  const [narration, setNarration] = useState('');
  const [lines, setLines] = useState<JournalLine[]>([
    {accountId: accounts[0]?.id ?? '', accountCode: accounts[0]?.code ?? '', accountName: accounts[0]?.name ?? '', debit: 0, credit: 0},
    {accountId: accounts[1]?.id ?? '', accountCode: accounts[1]?.code ?? '', accountName: accounts[1]?.name ?? '', debit: 0, credit: 0},
  ]);

  // Reversal modal
  const [reversingEntry, setReversingEntry] = useState<JournalEntry | null>(null);
  const [reverseReason, setReverseReason] = useState('');

  const showNotice = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3200);
  };

  const trialBalance = useMemo(() => computeTrialBalance(accounts, entries), [accounts, entries]);
  const pnl = useMemo(() => computeProfitAndLoss(accounts, entries), [accounts, entries]);
  const balanceSheet = useMemo(() => computeBalanceSheet(accounts, entries), [accounts, entries]);
  const entryCheck = useMemo(() => validateBalancedJournalEntry(lines), [lines]);

  const cashBankRows = useMemo(() => {
    const cashAccIds = new Set(accounts.filter((a) => a.code === '1001' || a.code === '1002').map((a) => a.id));
    return entries.flatMap((e) =>
      e.lines
        .filter((l) => cashAccIds.has(l.accountId))
        .map((l) => ({
          date: e.date,
          voucherNumber: e.voucherNumber,
          accountName: l.accountName,
          narration: e.narration,
          debit: l.debit,
          credit: l.credit,
          status: e.status,
        }))
    );
  }, [accounts, entries]);

  const gstSummary = useMemo(() => {
    let outputGst = 0;
    let inputGst = 0;
    let exemptEntries = 0;
    let taxableEntries = 0;
    for (const e of entries) {
      if (e.gstTaxable) {
        taxableEntries += 1;
        for (const l of e.lines) {
          if (l.accountCode === '2001') outputGst += l.credit - l.debit;
          if (l.accountCode === '1004') inputGst += l.debit - l.credit;
        }
      } else {
        exemptEntries += 1;
      }
    }
    return {
      outputGst: Math.round(outputGst * 100) / 100,
      inputGst: Math.round(inputGst * 100) / 100,
      netPayable: Math.round((outputGst - inputGst) * 100) / 100,
      taxableEntries,
      exemptEntries,
    };
  }, [entries]);

  const handleAccountChange = (idx: number, accountId: string) => {
    const acc = accounts.find((a) => a.id === accountId);
    if (!acc) return;
    setLines((prev) =>
      prev.map((l, i) => (i === idx ? {...l, accountId: acc.id, accountCode: acc.code, accountName: acc.name} : l))
    );
  };

  const handlePost = (e: React.FormEvent) => {
    e.preventDefault();
    if (!entryCheck.valid) {
      showNotice(entryCheck.error || 'Voucher must balance (Debit = Credit).');
      return;
    }
    onPostJournalEntry({
      institutionId,
      voucherType,
      date: voucherDate,
      narration: narration.trim() || `${voucherType.toUpperCase()} voucher entry`,
      lines: lines.filter((l) => l.debit > 0 || l.credit > 0),
      totalDebit: entryCheck.totalDebit,
      totalCredit: entryCheck.totalCredit,
      sourceModule: 'manual',
      createdBy: actorName,
    });
    setNarration('');
    setLines((prev) => prev.map((l) => ({...l, debit: 0, credit: 0})));
    showNotice('Balanced double-entry voucher posted (immutable).');
  };

  const exportTrialBalanceCsv = () => {
    const headers = ['Code', 'Ledger Account', 'Group', 'Sub-Group', 'Debit Balance', 'Credit Balance'];
    const csvRows = [
      headers.join(','),
      ...trialBalance.rows.map((r) =>
        [r.code, r.name, r.group, r.subGroup, r.debitBalance, r.creditBalance].map(escapeCsvCell).join(',')
      ),
      ['', 'TOTAL', '', '', trialBalance.totalDebit, trialBalance.totalCredit].map(escapeCsvCell).join(','),
    ];
    const blob = new Blob([csvRows.join('\n')], {type: 'text/csv;charset=utf-8;'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'trial_balance.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0b1f3a] dark:text-[#f1f5f9]">
            Double-Entry Accounting &amp; Ledger
          </h1>
          <p className="mt-1 text-xs text-[#5f7a96] dark:text-[#94a3b8]">
            Strict Dr = Cr validation, immutable posted entries (reversal-only corrections), and automatic POS/Fee sync.
          </p>
        </div>
        <button
          type="button"
          onClick={exportTrialBalanceCsv}
          className="glass-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold w-fit"
        >
          <Download className="h-3.5 w-3.5" /> Export Trial Balance CSV
        </button>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1.5 rounded-xl border border-blue-100 bg-white/70 p-1 backdrop-blur dark:border-[#223859] dark:bg-[#0f1d32]/70">
        {(
          [
            {id: 'trial', label: 'Trial Balance'},
            {id: 'journal', label: 'Journal & Vouchers'},
            {id: 'coa', label: 'Chart of Accounts'},
            {id: 'pnl', label: 'Profit & Loss'},
            {id: 'balance', label: 'Balance Sheet'},
            {id: 'cashbook', label: 'Cash & Bank Book'},
            {id: 'gst', label: 'GST Summary'},
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition whitespace-nowrap ${
              tab === t.id
                ? 'glass-btn-primary text-white'
                : 'text-[#334e68] hover:bg-blue-50 dark:text-[#cbd5e1] dark:hover:bg-[#162844]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {toast && (
        <div className="glass-card rounded-xl border-blue-200 bg-blue-50/90 px-4 py-2.5 text-xs font-semibold text-blue-800 dark:bg-blue-950/60 dark:text-blue-200">
          {toast}
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {label: 'Total Income', val: formatCurrencyINR(pnl.totalIncome), tone: 'text-emerald-700 dark:text-emerald-400'},
          {label: 'Total Expenses', val: formatCurrencyINR(pnl.totalExpense), tone: 'text-[#0b1f3a] dark:text-white'},
          {label: 'Net Surplus / Profit', val: formatCurrencyINR(pnl.netProfit), tone: pnl.netProfit >= 0 ? 'text-blue-700 dark:text-blue-300' : 'text-red-600'},
          {label: 'Trial Balance', val: trialBalance.isBalanced ? 'BALANCED ✓' : 'CHECK DIFF', tone: trialBalance.isBalanced ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-600'},
        ].map((k) => (
          <div key={k.label} className="glass-card rounded-2xl p-4">
            <div className="text-[11px] font-medium text-[#5f7a96]">{k.label}</div>
            <div className={`mt-1 font-mono text-xl font-extrabold tabular-nums ${k.tone}`}>{k.val}</div>
          </div>
        ))}
      </div>

      {/* TRIAL BALANCE */}
      {tab === 'trial' && (
        <div className="glass-card overflow-x-auto rounded-2xl p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-base font-bold flex items-center gap-2">
              <Landmark className="h-4 w-4 text-blue-600" />
              Trial Balance
            </h2>
            <span className={`inline-flex items-center gap-1 text-xs font-semibold ${trialBalance.isBalanced ? 'text-emerald-700' : 'text-red-600'}`}>
              {trialBalance.isBalanced ? <CheckCircle2 className="h-4 w-4" /> : <ShieldAlert className="h-4 w-4" />}
              {trialBalance.isBalanced ? 'Total Dr matches Total Cr' : 'Out of balance'}
            </span>
          </div>
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead>
              <tr className="border-b border-blue-100 text-[11px] text-[#5f7a96] dark:border-[#223859]">
                <th className="py-2 pr-3">Code</th>
                <th className="py-2 pr-3">Ledger Account</th>
                <th className="py-2 pr-3">Group</th>
                <th className="py-2 pr-3 text-right">Debit (₹)</th>
                <th className="py-2 text-right">Credit (₹)</th>
              </tr>
            </thead>
            <tbody>
              {trialBalance.rows.map((r) => (
                <tr key={r.accountId} className="border-b border-blue-50/80 dark:border-[#1e3150]">
                  <td className="py-2 pr-3 font-mono text-[#5f7a96]">{r.code}</td>
                  <td className="py-2 pr-3 font-semibold">{r.name}</td>
                  <td className="py-2 pr-3 capitalize text-[#5f7a96]">{r.group}</td>
                  <td className="py-2 pr-3 text-right font-mono tabular-nums">{r.debitBalance > 0 ? formatCurrencyINR(r.debitBalance) : '—'}</td>
                  <td className="py-2 text-right font-mono tabular-nums">{r.creditBalance > 0 ? formatCurrencyINR(r.creditBalance) : '—'}</td>
                </tr>
              ))}
              <tr className="bg-blue-50/75 font-mono font-extrabold dark:bg-[#162844]/80">
                <td colSpan={3} className="py-2.5 pl-2">TOTAL</td>
                <td className="py-2.5 pr-3 text-right tabular-nums">{formatCurrencyINR(trialBalance.totalDebit)}</td>
                <td className="py-2.5 pr-2 text-right tabular-nums">{formatCurrencyINR(trialBalance.totalCredit)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      )}

      {/* JOURNAL & VOUCHERS */}
      {tab === 'journal' && (
        <div className="space-y-6">
          <form onSubmit={handlePost} className="glass-card space-y-4 rounded-2xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold">Post New Voucher (Dr = Cr Enforced)</h2>
              <span className={`font-mono text-xs font-bold ${entryCheck.valid ? 'text-emerald-700' : 'text-amber-700'}`}>
                Dr {formatCurrencyINR(entryCheck.totalDebit)} · Cr {formatCurrencyINR(entryCheck.totalCredit)}
              </span>
            </div>
            <div className="grid gap-3 sm:grid-cols-3 text-xs">
              <select value={voucherType} onChange={(e) => setVoucherType(e.target.value as VoucherType)} className="rounded-xl border border-[#cbd9ec] bg-white/85 px-3 py-2 dark:border-[#223859] dark:bg-[#162844]">
                {VOUCHER_TYPES.map((v) => <option key={v.id} value={v.id}>{v.label} Voucher</option>)}
              </select>
              <input type="date" value={voucherDate} onChange={(e) => setVoucherDate(e.target.value)} className="rounded-xl border border-[#cbd9ec] bg-white/85 px-3 py-2 dark:border-[#223859] dark:bg-[#162844]" />
              <input value={narration} onChange={(e) => setNarration(e.target.value)} placeholder="Narration / Memo" required className="rounded-xl border border-[#cbd9ec] bg-white/85 px-3 py-2 dark:border-[#223859] dark:bg-[#162844]" />
            </div>

            <div className="space-y-2">
              {lines.map((line, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-center text-xs">
                  <select
                    value={line.accountId}
                    onChange={(e) => handleAccountChange(idx, e.target.value)}
                    className="col-span-6 rounded-xl border border-[#cbd9ec] bg-white/85 px-3 py-2 dark:border-[#223859] dark:bg-[#162844]"
                  >
                    {accounts.map((a) => (
                      <option key={a.id} value={a.id}>{a.code} — {a.name} ({a.group})</option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={line.debit}
                    onChange={(e) =>
                      setLines((prev) => prev.map((r, i) => (i === idx ? {...r, debit: Math.max(0, Number(e.target.value) || 0), credit: Number(e.target.value) > 0 ? 0 : r.credit} : r)))
                    }
                    placeholder="Debit"
                    className="col-span-2 rounded-xl border border-[#cbd9ec] bg-white/85 px-2 py-2 text-right font-mono dark:border-[#223859] dark:bg-[#162844]"
                  />
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={line.credit}
                    onChange={(e) =>
                      setLines((prev) => prev.map((r, i) => (i === idx ? {...r, credit: Math.max(0, Number(e.target.value) || 0), debit: Number(e.target.value) > 0 ? 0 : r.debit} : r)))
                    }
                    placeholder="Credit"
                    className="col-span-3 rounded-xl border border-[#cbd9ec] bg-white/85 px-2 py-2 text-right font-mono dark:border-[#223859] dark:bg-[#162844]"
                  />
                  <button
                    type="button"
                    disabled={lines.length <= 2}
                    onClick={() => setLines((prev) => prev.filter((_, i) => i !== idx))}
                    className="col-span-1 flex justify-center text-red-500 disabled:opacity-30"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() =>
                  setLines((prev) => [
                    ...prev,
                    {accountId: accounts[0]?.id ?? '', accountCode: accounts[0]?.code ?? '', accountName: accounts[0]?.name ?? '', debit: 0, credit: 0},
                  ])
                }
                className="text-xs font-semibold text-blue-600 hover:underline"
              >
                + Add Line
              </button>
              <button type="submit" disabled={!entryCheck.valid} className="glass-btn-primary rounded-xl px-5 py-2 text-xs font-semibold disabled:opacity-50">
                Post Balanced Voucher
              </button>
            </div>
            {!entryCheck.valid && entryCheck.error && (
              <p className="text-[11px] font-medium text-amber-700">{entryCheck.error}</p>
            )}
          </form>

          {/* Posted Entries Register (NO silent delete — reversal only) */}
          <div className="glass-card overflow-x-auto rounded-2xl p-5">
            <h3 className="font-display text-base font-bold mb-3">Posted Journal Register (Immutable)</h3>
            <table className="w-full min-w-[720px] text-left text-xs">
              <thead>
                <tr className="border-b border-blue-100 text-[11px] text-[#5f7a96] dark:border-[#223859]">
                  <th className="py-2 pr-3">Voucher</th>
                  <th className="py-2 pr-3">Date</th>
                  <th className="py-2 pr-3">Narration &amp; Lines</th>
                  <th className="py-2 pr-3 text-right">Amount</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 text-right">Audit Action</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((entry) => (
                  <tr key={entry.id} className="border-b border-blue-50/80 align-top dark:border-[#1e3150]">
                    <td className="py-2.5 pr-3">
                      <div className="font-mono font-bold text-blue-700 dark:text-blue-300">{entry.voucherNumber}</div>
                      <div className="text-[10px] uppercase text-[#5f7a96]">{entry.voucherType} · {entry.sourceModule || 'manual'}</div>
                    </td>
                    <td className="py-2.5 pr-3 whitespace-nowrap">{entry.date}</td>
                    <td className="py-2.5 pr-3">
                      <div className="font-semibold">{entry.narration}</div>
                      <div className="mt-1 space-y-0.5 font-mono text-[10px] text-[#5f7a96]">
                        {entry.lines.map((l, idx) => (
                          <div key={idx}>
                            {l.debit > 0 ? `Dr ${l.accountCode} ${l.accountName}: ${formatCurrencyINR(l.debit)}` : `Cr ${l.accountCode} ${l.accountName}: ${formatCurrencyINR(l.credit)}`}
                          </div>
                        ))}
                      </div>
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono font-bold tabular-nums">{formatCurrencyINR(entry.totalDebit)}</td>
                    <td className="py-2.5 pr-3">
                      <span className={`font-semibold capitalize ${entry.status === 'reversed' ? 'text-red-600' : 'text-emerald-700'}`}>
                        {entry.status}
                      </span>
                    </td>
                    <td className="py-2.5 text-right">
                      {entry.status === 'posted' && entry.sourceModule !== 'reversal' && (
                        <button
                          type="button"
                          onClick={() => { setReversingEntry(entry); setReverseReason(''); }}
                          className="inline-flex items-center gap-1 rounded-lg border border-amber-200 px-2.5 py-1 text-[11px] font-semibold text-amber-800 hover:bg-amber-50"
                        >
                          <RotateCcw className="h-3 w-3" /> Reverse
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* CHART OF ACCOUNTS */}
      {tab === 'coa' && (
        <div className="grid gap-6 lg:grid-cols-3">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!accCode.trim() || !accName.trim()) return;
              onAddAccount({
                id: `acc-${Date.now()}`,
                institutionId,
                code: accCode.trim(),
                name: accName.trim(),
                group: accGroup,
                subGroup: accSub.trim() || accGroup,
                openingBalance: 0,
                active: true,
              });
              setAccCode('');
              setAccName('');
              showNotice('Ledger account added.');
            }}
            className="glass-card space-y-3 rounded-2xl p-5 lg:col-span-1 h-fit"
          >
            <h3 className="font-display text-base font-bold flex items-center gap-1.5">
              <Plus className="h-4 w-4 text-blue-600" /> Add Ledger Account
            </h3>
            <input value={accCode} onChange={(e) => setAccCode(e.target.value)} placeholder="Account Code (e.g. 5004)" required className="w-full rounded-xl border border-[#cbd9ec] bg-white/85 px-3 py-2 text-xs font-mono dark:border-[#223859] dark:bg-[#162844]" />
            <input value={accName} onChange={(e) => setAccName(e.target.value)} placeholder="Account Name *" required className="w-full rounded-xl border border-[#cbd9ec] bg-white/85 px-3 py-2 text-xs dark:border-[#223859] dark:bg-[#162844]" />
            <select value={accGroup} onChange={(e) => setAccGroup(e.target.value as AccountGroup)} className="w-full rounded-xl border border-[#cbd9ec] bg-white/85 px-3 py-2 text-xs dark:border-[#223859] dark:bg-[#162844]">
              <option value="asset">Asset</option>
              <option value="liability">Liability</option>
              <option value="equity">Equity / Corpus</option>
              <option value="income">Income</option>
              <option value="expense">Expense</option>
            </select>
            <input value={accSub} onChange={(e) => setAccSub(e.target.value)} placeholder="Sub-Group" className="w-full rounded-xl border border-[#cbd9ec] bg-white/85 px-3 py-2 text-xs dark:border-[#223859] dark:bg-[#162844]" />
            <button type="submit" className="glass-btn-primary w-full rounded-xl py-2 text-xs font-semibold">Create Account</button>
          </form>

          <div className="glass-card overflow-x-auto rounded-2xl p-5 lg:col-span-2">
            <h3 className="font-display text-base font-bold mb-3">Chart of Accounts ({accounts.length})</h3>
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-blue-100 text-[11px] text-[#5f7a96] dark:border-[#223859]">
                  <th className="py-2 pr-3">Code</th>
                  <th className="py-2 pr-3">Name</th>
                  <th className="py-2 pr-3">Group</th>
                  <th className="py-2 pr-3">Sub-Group</th>
                  <th className="py-2 text-right">Opening</th>
                </tr>
              </thead>
              <tbody>
                {accounts.map((a) => (
                  <tr key={a.id} className="border-b border-blue-50/80 dark:border-[#1e3150]">
                    <td className="py-2 pr-3 font-mono font-bold text-blue-700 dark:text-blue-300">{a.code}</td>
                    <td className="py-2 pr-3 font-semibold">{a.name}</td>
                    <td className="py-2 pr-3 capitalize">{a.group}</td>
                    <td className="py-2 pr-3 text-[#5f7a96]">{a.subGroup}</td>
                    <td className="py-2 text-right font-mono">{formatCurrencyINR(a.openingBalance)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* PROFIT & LOSS */}
      {tab === 'pnl' && (
        <div className="grid gap-6 md:grid-cols-2">
          <div className="glass-card rounded-2xl p-5">
            <h3 className="font-display text-base font-bold text-emerald-700 mb-3">Income</h3>
            <div className="space-y-2 text-xs">
              {pnl.incomeRows.map((r) => (
                <div key={r.accountId} className="flex justify-between border-b border-blue-50 pb-1.5 dark:border-[#1e3150]">
                  <span>{r.code} · {r.name}</span>
                  <span className="font-mono font-bold tabular-nums">{formatCurrencyINR(r.amount)}</span>
                </div>
              ))}
              <div className="flex justify-between pt-2 font-mono text-sm font-extrabold">
                <span>Total Income</span>
                <span>{formatCurrencyINR(pnl.totalIncome)}</span>
              </div>
            </div>
          </div>
          <div className="glass-card rounded-2xl p-5">
            <h3 className="font-display text-base font-bold text-[#0b1f3a] dark:text-white mb-3">Expenses</h3>
            <div className="space-y-2 text-xs">
              {pnl.expenseRows.map((r) => (
                <div key={r.accountId} className="flex justify-between border-b border-blue-50 pb-1.5 dark:border-[#1e3150]">
                  <span>{r.code} · {r.name}</span>
                  <span className="font-mono font-bold tabular-nums">{formatCurrencyINR(r.amount)}</span>
                </div>
              ))}
              <div className="flex justify-between pt-2 font-mono text-sm font-extrabold">
                <span>Total Expenses</span>
                <span>{formatCurrencyINR(pnl.totalExpense)}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* BALANCE SHEET */}
      {tab === 'balance' && (
        <div className="space-y-4">
          <div className={`glass-card flex items-center justify-between rounded-xl px-4 py-2.5 text-xs font-semibold ${balanceSheet.isBalanced ? 'text-emerald-700' : 'text-red-600'}`}>
            <span>Balance Sheet Equation: Assets = Liabilities + Equity + Current Surplus</span>
            <span>{balanceSheet.isBalanced ? 'MATCHED ✓' : 'CHECK ENTRIES'}</span>
          </div>
          <div className="grid gap-6 md:grid-cols-2">
            <div className="glass-card rounded-2xl p-5">
              <h3 className="font-display text-base font-bold mb-3">Assets</h3>
              <div className="space-y-2 text-xs">
                {balanceSheet.assetRows.map((r) => (
                  <div key={r.accountId} className="flex justify-between border-b border-blue-50 pb-1.5 dark:border-[#1e3150]">
                    <span>{r.code} · {r.name}</span>
                    <span className="font-mono font-bold tabular-nums">{formatCurrencyINR(r.amount)}</span>
                  </div>
                ))}
                <div className="flex justify-between pt-2 font-mono text-sm font-extrabold text-blue-700 dark:text-blue-300">
                  <span>Total Assets</span>
                  <span>{formatCurrencyINR(balanceSheet.totalAssets)}</span>
                </div>
              </div>
            </div>
            <div className="glass-card rounded-2xl p-5">
              <h3 className="font-display text-base font-bold mb-3">Liabilities &amp; Equity</h3>
              <div className="space-y-2 text-xs">
                {balanceSheet.liabilityRows.map((r) => (
                  <div key={r.accountId} className="flex justify-between border-b border-blue-50 pb-1.5 dark:border-[#1e3150]">
                    <span>{r.code} · {r.name}</span>
                    <span className="font-mono font-bold tabular-nums">{formatCurrencyINR(r.amount)}</span>
                  </div>
                ))}
                {balanceSheet.equityRows.map((r) => (
                  <div key={r.accountId} className="flex justify-between border-b border-blue-50 pb-1.5 dark:border-[#1e3150]">
                    <span>{r.code} · {r.name}</span>
                    <span className="font-mono font-bold tabular-nums">{formatCurrencyINR(r.amount)}</span>
                  </div>
                ))}
                <div className="flex justify-between border-b border-blue-50 pb-1.5 dark:border-[#1e3150]">
                  <span>Current Period Surplus / Profit</span>
                  <span className="font-mono font-bold tabular-nums">{formatCurrencyINR(balanceSheet.currentSurplus)}</span>
                </div>
                <div className="flex justify-between pt-2 font-mono text-sm font-extrabold text-blue-700 dark:text-blue-300">
                  <span>Total Liabilities &amp; Equity</span>
                  <span>{formatCurrencyINR(balanceSheet.totalLiabilitiesAndEquity)}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* CASHBOOK & BANKBOOK */}
      {tab === 'cashbook' && (
        <div className="glass-card overflow-x-auto rounded-2xl p-5">
          <h3 className="font-display text-base font-bold mb-3">Cashbook &amp; Bankbook</h3>
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead>
              <tr className="border-b border-blue-100 text-[11px] text-[#5f7a96] dark:border-[#223859]">
                <th className="py-2 pr-3">Date</th>
                <th className="py-2 pr-3">Voucher</th>
                <th className="py-2 pr-3">Account</th>
                <th className="py-2 pr-3">Particulars</th>
                <th className="py-2 pr-3 text-right">In (Dr)</th>
                <th className="py-2 text-right">Out (Cr)</th>
              </tr>
            </thead>
            <tbody>
              {cashBankRows.map((r, i) => (
                <tr key={i} className="border-b border-blue-50/80 dark:border-[#1e3150]">
                  <td className="py-2 pr-3">{r.date}</td>
                  <td className="py-2 pr-3 font-mono font-semibold text-blue-700 dark:text-blue-300">{r.voucherNumber}</td>
                  <td className="py-2 pr-3">{r.accountName}</td>
                  <td className="py-2 pr-3">{r.narration}</td>
                  <td className="py-2 pr-3 text-right font-mono text-emerald-700">{r.debit > 0 ? formatCurrencyINR(r.debit) : '—'}</td>
                  <td className="py-2 text-right font-mono text-red-600">{r.credit > 0 ? formatCurrencyINR(r.credit) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* GST SUMMARY */}
      {tab === 'gst' && (
        <div className="grid gap-4 md:grid-cols-3">
          <div className="glass-card rounded-2xl p-5">
            <div className="text-xs text-[#5f7a96]">Output GST (Sales)</div>
            <div className="mt-1 font-mono text-2xl font-extrabold">{formatCurrencyINR(gstSummary.outputGst)}</div>
            <div className="mt-1 text-[11px] text-[#5f7a96]">{gstSummary.taxableEntries} taxable vouchers</div>
          </div>
          <div className="glass-card rounded-2xl p-5">
            <div className="text-xs text-[#5f7a96]">Input GST Credit (Purchases)</div>
            <div className="mt-1 font-mono text-2xl font-extrabold text-emerald-700">{formatCurrencyINR(gstSummary.inputGst)}</div>
            <div className="mt-1 text-[11px] text-[#5f7a96]">{gstSummary.exemptEntries} GST-exempt fee/sale vouchers</div>
          </div>
          <div className="glass-card rounded-2xl p-5">
            <div className="text-xs text-[#5f7a96]">Net GST Payable / (Credit)</div>
            <div className="mt-1 font-mono text-2xl font-extrabold text-blue-700 dark:text-blue-300">{formatCurrencyINR(gstSummary.netPayable)}</div>
            <div className="mt-1 text-[11px] text-[#5f7a96]">Educational tuition fees are kept exempt by default.</div>
          </div>
        </div>
      )}

      {/* REVERSAL MODAL */}
      {reversingEntry && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#06101e]/55 p-4 backdrop-blur-sm">
          <div className="glass-card w-full max-w-md space-y-3 rounded-2xl bg-white/95 p-6 dark:bg-[#0f1d32]/95">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold">Reverse {reversingEntry.voucherNumber}</h3>
              <button type="button" onClick={() => setReversingEntry(null)}><X className="h-4 w-4" /></button>
            </div>
            <p className="text-xs text-[#5f7a96]">
              Posted entries are never silently deleted. Confirming creates an equal and opposite reversal voucher preserving the full audit trail.
            </p>
            <input
              value={reverseReason}
              onChange={(e) => setReverseReason(e.target.value)}
              placeholder="Reason for reversal (required)"
              className="w-full rounded-xl border border-[#cbd9ec] px-3 py-2 text-xs dark:bg-[#162844]"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setReversingEntry(null)} className="rounded-xl border border-[#cbd9ec] px-3 py-1.5 text-xs">Cancel</button>
              <button
                type="button"
                disabled={!reverseReason.trim()}
                onClick={() => {
                  onReverseEntry(reversingEntry.id, reverseReason.trim());
                  setReversingEntry(null);
                  showNotice(`Reversal voucher posted for ${reversingEntry.voucherNumber}.`);
                }}
                className="glass-btn-primary rounded-xl px-4 py-1.5 text-xs font-semibold disabled:opacity-50"
              >
                Post Reversal Voucher
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
