import {useState} from 'react';
import {
  CalendarClock,
  BarChart3,
  ShieldCheck,
  Plus,
  Printer,
  Sparkles,
  CheckCircle2,
  MapPin,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import {
  CampusEvent,
  ComplianceItem,
  ExamMark,
  FeePayment,
  Student,
  SubstitutionEvent,
  TimetableSlot,
} from '../../types/erp';
import {computeClassFeeReport, computeComplianceScore, formatCurrencyINR} from '../../utils/erpLogic';

interface OperationsAnalyticsComplianceProps {
  initialTab?: 'operations' | 'analytics' | 'compliance';
  institutionId: string;
  students: Student[];
  payments: FeePayment[];
  marks: ExamMark[];
  timetable: TimetableSlot[];
  substitutions: SubstitutionEvent[];
  events: CampusEvent[];
  compliance: ComplianceItem[];
  onSaveSubstitutions: (next: SubstitutionEvent[]) => void;
  onSaveEvents: (next: CampusEvent[]) => void;
  onSaveCompliance: (next: ComplianceItem[]) => void;
  onOpenAiAssistant: () => void;
}

export function OperationsAnalyticsComplianceModule({
  initialTab = 'operations',
  institutionId,
  students,
  payments,
  marks,
  timetable,
  substitutions,
  events,
  compliance,
  onSaveSubstitutions,
  onSaveEvents,
  onSaveCompliance,
  onOpenAiAssistant,
}: OperationsAnalyticsComplianceProps) {
  const [tab, setTab] = useState<'operations' | 'analytics' | 'compliance'>(initialTab);
  const [newSub, setNewSub] = useState({period: '10:15 – 11:00', className: 'Class 10 - A', subject: 'Physics', absentTeacher: 'Rohan Deshmukh', substituteTeacher: 'Ananya Verma', room: 'Lab-1'});
  const [newEvent, setNewEvent] = useState({title: '', date: '2027-02-15', category: 'academic' as CampusEvent['category'], location: 'Main Hall'});
  const [newCmp, setNewCmp] = useState({standardCode: 'ACA-08', framework: 'CBSE / State Board', title: '', owner: 'Admin Office', evidenceNote: ''});

  const feeReport = computeClassFeeReport(students, payments);
  const cmpScore = computeComplianceScore(compliance);

  // Subject average chart data
  const subjectAgg = new Map<string, {sum: number; max: number}>();
  for (const m of marks) {
    const prev = subjectAgg.get(m.subject) ?? {sum: 0, max: 0};
    prev.sum += m.obtainedMarks;
    prev.max += m.maxMarks;
    subjectAgg.set(m.subject, prev);
  }
  const subjectChart = Array.from(subjectAgg.entries()).map(([subject, v]) => ({
    subject,
    average: v.max > 0 ? Math.round((v.sum / v.max) * 100) : 0,
  }));

  const addSubstitution = () => {
    const entry: SubstitutionEvent = {
      id: `sub-${Date.now()}`,
      date: new Date().toISOString().slice(0, 10),
      ...newSub,
      status: 'assigned',
    };
    onSaveSubstitutions([entry, ...substitutions]);
  };

  const addEvent = () => {
    if (!newEvent.title.trim()) return;
    onSaveEvents([{id: `evt-${Date.now()}`, ...newEvent}, ...events]);
    setNewEvent({...newEvent, title: ''});
  };

  const addCompliance = () => {
    if (!newCmp.title.trim()) return;
    onSaveCompliance([
      {
        id: `cmp-${Date.now()}`,
        institutionId,
        ...newCmp,
        status: 'in_review',
        lastAuditedAt: new Date().toISOString().slice(0, 10),
      },
      ...compliance,
    ]);
    setNewCmp({...newCmp, title: '', evidenceNote: ''});
  };

  const cycleComplianceStatus = (id: string) => {
    const order: ComplianceItem['status'][] = ['action_required', 'in_review', 'compliant'];
    onSaveCompliance(
      compliance.map((c) => {
        if (c.id !== id) return c;
        const next = order[(order.indexOf(c.status) + 1) % order.length];
        return {...c, status: next, lastAuditedAt: new Date().toISOString().slice(0, 10)};
      })
    );
  };

  const inputClass =
    'w-full rounded-lg border border-[#dce3ec] bg-white px-3 py-2 text-xs text-[#0b1f3a] outline-none focus:border-brand-600 dark:border-[#223859] dark:bg-[#081221] dark:text-white';

  return (
    <div className="space-y-5">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#0b1f3a] dark:text-white">
            Operations, Analytics &amp; Compliance
          </h1>
          <p className="text-sm text-[#627d98] dark:text-[#94a3b8]">
            Manage teacher substitutions, campus rooms &amp; events, leadership analytics, and accreditation readiness.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5 rounded-xl border border-[#dce3ec] bg-white p-1 dark:border-[#223859] dark:bg-[#0f1d32]">
          <button type="button" onClick={() => setTab('operations')} className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${tab === 'operations' ? 'bg-[#0b1f3a] text-white dark:bg-brand-600' : 'text-[#334e68] dark:text-[#cbd5e1]'}`}>
            <CalendarClock className="h-3.5 w-3.5" /> Class Operations
          </button>
          <button type="button" onClick={() => setTab('analytics')} className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${tab === 'analytics' ? 'bg-[#0b1f3a] text-white dark:bg-brand-600' : 'text-[#334e68] dark:text-[#cbd5e1]'}`}>
            <BarChart3 className="h-3.5 w-3.5" /> School Analytics
          </button>
          <button type="button" onClick={() => setTab('compliance')} className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${tab === 'compliance' ? 'bg-[#0b1f3a] text-white dark:bg-brand-600' : 'text-[#334e68] dark:text-[#cbd5e1]'}`}>
            <ShieldCheck className="h-3.5 w-3.5" /> Accreditation
          </button>
        </div>
      </div>

      {/* Module 8: Smart Class Operations */}
      {tab === 'operations' && (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-4 rounded-2xl border border-[#dce3ec] bg-white p-5 dark:border-[#223859] dark:bg-[#0f1d32]">
            <h2 className="text-base font-bold text-[#0b1f3a] dark:text-white">Substitution &amp; Room Allocation</h2>
            <div className="grid gap-2 sm:grid-cols-3">
              <input className={inputClass} value={newSub.className} onChange={(e) => setNewSub({...newSub, className: e.target.value})} placeholder="Class" />
              <input className={inputClass} value={newSub.absentTeacher} onChange={(e) => setNewSub({...newSub, absentTeacher: e.target.value})} placeholder="Absent Teacher" />
              <input className={inputClass} value={newSub.substituteTeacher} onChange={(e) => setNewSub({...newSub, substituteTeacher: e.target.value})} placeholder="Substitute" />
            </div>
            <button type="button" onClick={addSubstitution} className="inline-flex items-center gap-1.5 rounded-lg bg-[#0b1f3a] px-3 py-1.5 text-xs font-semibold text-white dark:bg-brand-600">
              <Plus className="h-3.5 w-3.5" /> Assign Substitution
            </button>
            <div className="space-y-2">
              {substitutions.map((s) => (
                <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#f3f5f8] p-3 text-xs dark:bg-[#081221]">
                  <div>
                    <p className="font-bold text-[#0b1f3a] dark:text-white">{s.className} · {s.subject} ({s.room})</p>
                    <p className="text-[#627d98]">{s.absentTeacher} → <strong className="text-brand-700 dark:text-brand-300">{s.substituteTeacher}</strong> · {s.period}</p>
                  </div>
                  <span className={`font-bold uppercase ${s.status === 'completed' ? 'text-emerald-600' : 'text-amber-600'}`}>{s.status}</span>
                </div>
              ))}
            </div>
            <div className="border-t border-[#dce3ec] pt-3 dark:border-[#223859]">
              <p className="mb-2 text-xs font-bold uppercase text-[#627d98]">Active Rooms ({timetable.length} periods)</p>
              <div className="flex flex-wrap gap-1.5">
                {Array.from(new Set(timetable.map((t) => t.room))).map((room) => (
                  <span key={room} className="rounded-lg bg-[#ebf0f5] px-2.5 py-1 text-xs font-semibold text-[#0b1f3a] dark:bg-[#162844] dark:text-white">{room}</span>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-4 rounded-2xl border border-[#dce3ec] bg-white p-5 dark:border-[#223859] dark:bg-[#0f1d32]">
            <h2 className="text-base font-bold text-[#0b1f3a] dark:text-white">Campus Events Calendar</h2>
            <div className="grid gap-2 sm:grid-cols-3">
              <input className={`${inputClass} sm:col-span-2`} placeholder="Event title..." value={newEvent.title} onChange={(e) => setNewEvent({...newEvent, title: e.target.value})} />
              <input type="date" className={inputClass} value={newEvent.date} onChange={(e) => setNewEvent({...newEvent, date: e.target.value})} />
            </div>
            <button type="button" onClick={addEvent} className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white">
              <Plus className="h-3.5 w-3.5" /> Add Event
            </button>
            <div className="space-y-2.5">
              {events.map((ev) => (
                <div key={ev.id} className="flex items-start justify-between gap-2 rounded-xl border border-[#ebf0f5] bg-[#f3f5f8] p-3 text-xs dark:border-[#162844] dark:bg-[#081221]">
                  <div>
                    <p className="font-bold text-[#0b1f3a] dark:text-white">{ev.title}</p>
                    <p className="mt-0.5 flex items-center gap-1 text-[#627d98]"><MapPin className="h-3 w-3" />{ev.location} · <span className="capitalize">{ev.category}</span></p>
                  </div>
                  <span className="shrink-0 font-mono text-[11px] font-semibold text-brand-700 dark:text-brand-300">{ev.date}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Module 9: Advanced School Analytics */}
      {tab === 'analytics' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#dce3ec] bg-[#0b1f3a] p-5 text-white dark:border-[#223859]">
            <div>
              <h2 className="font-display text-lg font-bold">Executive Insights &amp; Performance Analytics</h2>
              <p className="text-xs text-slate-300">Live fee recovery, class averages, and AI-assisted leadership summaries.</p>
            </div>
            <button
              type="button"
              onClick={onOpenAiAssistant}
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand-500 px-4 py-2 text-xs font-bold text-white hover:bg-brand-400"
            >
              <Sparkles className="h-4 w-4" /> Draft AI Leadership Summary
            </button>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-2xl border border-[#dce3ec] bg-white p-5 dark:border-[#223859] dark:bg-[#0f1d32]">
              <h3 className="mb-3 text-sm font-bold text-[#0b1f3a] dark:text-white">Class-wise Fee Recovery (INR)</h3>
              <div className="h-[260px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={feeReport}>
                    <CartesianGrid stroke="#94a3b8" strokeOpacity={0.2} vertical={false} />
                    <XAxis dataKey="className" tick={{fontSize: 11, fill: '#627d98'}} />
                    <YAxis tick={{fontSize: 11, fill: '#627d98'}} />
                    <Tooltip
                      formatter={(val) => formatCurrencyINR(Number(val ?? 0))}
                      contentStyle={{backgroundColor: '#0b1f3a', borderColor: '#223859', color: '#fff', borderRadius: 10, fontSize: 12}}
                    />
                    <Bar dataKey="collected" name="Collected" fill="#0d9488" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="pending" name="Pending" fill="#0b1f3a" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-2xl border border-[#dce3ec] bg-white p-5 dark:border-[#223859] dark:bg-[#0f1d32]">
              <h3 className="mb-3 text-sm font-bold text-[#0b1f3a] dark:text-white">Subject Average Performance (%)</h3>
              <div className="h-[260px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={subjectChart}>
                    <CartesianGrid stroke="#94a3b8" strokeOpacity={0.2} vertical={false} />
                    <XAxis dataKey="subject" tick={{fontSize: 11, fill: '#627d98'}} />
                    <YAxis domain={[0, 100]} tick={{fontSize: 11, fill: '#627d98'}} />
                    <Tooltip
                      formatter={(val) => `${Number(val ?? 0)}%`}
                      contentStyle={{backgroundColor: '#0b1f3a', borderColor: '#223859', color: '#fff', borderRadius: 10, fontSize: 12}}
                    />
                    <Bar dataKey="average" name="Avg Score" fill="#14b8a6" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Module 10: Accreditation & Compliance */}
      {tab === 'compliance' && (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-4">
            <div className="rounded-2xl border border-[#dce3ec] bg-white p-4 dark:border-[#223859] dark:bg-[#0f1d32]">
              <p className="text-xs font-semibold text-[#627d98]">Readiness Score</p>
              <p className="mt-1 font-display text-2xl font-bold tabular-nums text-brand-600">{cmpScore.scorePercent}%</p>
            </div>
            <div className="rounded-2xl border border-[#dce3ec] bg-white p-4 dark:border-[#223859] dark:bg-[#0f1d32]">
              <p className="text-xs font-semibold text-[#627d98]">Compliant</p>
              <p className="mt-1 font-display text-2xl font-bold tabular-nums text-emerald-600">{cmpScore.compliant}</p>
            </div>
            <div className="rounded-2xl border border-[#dce3ec] bg-white p-4 dark:border-[#223859] dark:bg-[#0f1d32]">
              <p className="text-xs font-semibold text-[#627d98]">In Review</p>
              <p className="mt-1 font-display text-2xl font-bold tabular-nums text-amber-600">{cmpScore.inReview}</p>
            </div>
            <div className="rounded-2xl border border-[#dce3ec] bg-white p-4 dark:border-[#223859] dark:bg-[#0f1d32]">
              <p className="text-xs font-semibold text-[#627d98]">Action Required</p>
              <p className="mt-1 font-display text-2xl font-bold tabular-nums text-red-600">{cmpScore.actionRequired}</p>
            </div>
          </div>

          <div className="no-print grid gap-2 rounded-2xl border border-[#dce3ec] bg-white p-4 md:grid-cols-5 dark:border-[#223859] dark:bg-[#0f1d32]">
            <input className={inputClass} placeholder="Code (e.g. ACA-08)" value={newCmp.standardCode} onChange={(e) => setNewCmp({...newCmp, standardCode: e.target.value})} />
            <input className={inputClass} placeholder="Framework" value={newCmp.framework} onChange={(e) => setNewCmp({...newCmp, framework: e.target.value})} />
            <input className={`${inputClass} md:col-span-2`} placeholder="Standard title & evidence note..." value={newCmp.title} onChange={(e) => setNewCmp({...newCmp, title: e.target.value})} />
            <div className="flex gap-2">
              <button type="button" onClick={addCompliance} className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-[#0b1f3a] px-3 py-2 text-xs font-semibold text-white dark:bg-brand-600"><Plus className="h-3.5 w-3.5" /> Add</button>
              <button type="button" onClick={() => window.print()} className="inline-flex items-center justify-center rounded-lg border border-[#dce3ec] px-2.5 py-2 text-xs font-semibold dark:border-[#223859]" title="Print compliance report"><Printer className="h-3.5 w-3.5" /></button>
            </div>
          </div>

          <div className="print-only-surface overflow-x-auto rounded-2xl border border-[#dce3ec] bg-white p-4 dark:border-[#223859] dark:bg-[#0f1d32]">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead>
                <tr className="border-b border-[#dce3ec] uppercase text-[#627d98] dark:border-[#223859]">
                  <th className="py-2 pr-3">Code</th>
                  <th className="py-2 pr-3">Standard</th>
                  <th className="py-2 pr-3">Evidence Note</th>
                  <th className="py-2 pr-3">Last Audited</th>
                  <th className="py-2">Status (Click to cycle)</th>
                </tr>
              </thead>
              <tbody>
                {compliance.map((c) => (
                  <tr key={c.id} className="border-b border-[#ebf0f5] dark:border-[#162844]">
                    <td className="py-2.5 pr-3 font-mono font-bold text-[#0b1f3a] dark:text-white">{c.standardCode}</td>
                    <td className="py-2.5 pr-3">
                      <p className="font-semibold text-[#0b1f3a] dark:text-white">{c.title}</p>
                      <p className="text-[11px] text-[#627d98]">{c.framework} · {c.owner}</p>
                    </td>
                    <td className="py-2.5 pr-3 text-[#334e68] dark:text-[#cbd5e1]">{c.evidenceNote || 'Pending upload'}</td>
                    <td className="py-2.5 pr-3 tabular-nums">{c.lastAuditedAt}</td>
                    <td className="py-2.5">
                      <button
                        type="button"
                        onClick={() => cycleComplianceStatus(c.id)}
                        className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold capitalize ${
                          c.status === 'compliant'
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200'
                            : c.status === 'in_review'
                            ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-200'
                            : 'bg-red-100 text-red-800 dark:bg-red-950/40 dark:text-red-200'
                        }`}
                      >
                        <CheckCircle2 className="h-3 w-3" /> {c.status.replace('_', ' ')}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
