import {useState} from 'react';
import {
  MessageSquare,
  HeartHandshake,
  Lock,
  Send,
  Plus,
  ExternalLink,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
} from 'lucide-react';
import {BehaviorRecord, CommThread, Student, UserRole} from '../../types/erp';
import {buildWhatsAppLink, computeBehaviorSummary} from '../../utils/erpLogic';

interface CommWellbeingModuleProps {
  initialTab?: 'comm' | 'wellbeing';
  userRole: UserRole;
  userName: string;
  institutionId: string;
  students: Student[];
  threads: CommThread[];
  behaviorRecords: BehaviorRecord[];
  onSaveThreads: (next: CommThread[]) => void;
  onSaveBehavior: (next: BehaviorRecord[]) => void;
}

export function CommWellbeingModule({
  initialTab = 'comm',
  userRole,
  userName,
  institutionId,
  students,
  threads,
  behaviorRecords,
  onSaveThreads,
  onSaveBehavior,
}: CommWellbeingModuleProps) {
  const [tab, setTab] = useState<'comm' | 'wellbeing'>(initialTab);
  const [activeThreadId, setActiveThreadId] = useState<string>(threads[0]?.id ?? '');
  const [replyText, setReplyText] = useState('');
  const [newLog, setNewLog] = useState({
    studentId: students[0]?.id ?? '',
    type: 'positive' as BehaviorRecord['type'],
    title: '',
    notes: '',
  });

  const canViewCounseling = userRole === 'super_admin' || userRole === 'school_admin';
  const visibleBehavior = canViewCounseling
    ? behaviorRecords
    : behaviorRecords.filter((b) => !b.restricted);
  const bSummary = computeBehaviorSummary(visibleBehavior);
  const activeThread = threads.find((t) => t.id === activeThreadId) ?? threads[0];

  const sendReply = () => {
    if (!activeThread || !replyText.trim()) return;
    const msg = {
      id: `m-${Date.now()}`,
      sender: userName,
      body: replyText.trim(),
      sentAt: new Date().toLocaleTimeString('en-IN', {hour: '2-digit', minute: '2-digit'}),
    };
    onSaveThreads(
      threads.map((t) =>
        t.id === activeThread.id ? {...t, messages: [...t.messages, msg]} : t
      )
    );
    setReplyText('');
  };

  const addBehaviorRecord = () => {
    const stu = students.find((s) => s.id === newLog.studentId) ?? students[0];
    if (!stu || !newLog.title.trim()) return;
    if (newLog.type === 'counseling' && !canViewCounseling) return;
    const entry: BehaviorRecord = {
      id: `bh-${Date.now()}`,
      institutionId,
      studentId: stu.id,
      studentName: stu.fullName,
      className: stu.className,
      type: newLog.type,
      title: newLog.title,
      notes: newLog.notes,
      recordedBy: userName,
      recordedAt: new Date().toISOString().slice(0, 10),
      restricted: newLog.type === 'counseling',
    };
    onSaveBehavior([entry, ...behaviorRecords]);
    setNewLog({...newLog, title: '', notes: ''});
  };

  const inputClass =
    'w-full rounded-lg border border-[#dce3ec] bg-white px-3 py-2 text-xs text-[#0b1f3a] outline-none focus:border-brand-600 dark:border-[#223859] dark:bg-[#081221] dark:text-white';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#0b1f3a] dark:text-white">
            Communication Hub &amp; Student Wellbeing
          </h1>
          <p className="text-sm text-[#627d98] dark:text-[#94a3b8]">
            Manage parent-teacher threads, WhatsApp handoffs, achievements, discipline logs, and restricted counseling notes.
          </p>
        </div>
        <div className="flex gap-1.5 rounded-xl border border-[#dce3ec] bg-white p-1 dark:border-[#223859] dark:bg-[#0f1d32]">
          <button
            type="button"
            onClick={() => setTab('comm')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
              tab === 'comm' ? 'bg-[#0b1f3a] text-white dark:bg-brand-600' : 'text-[#334e68] dark:text-[#cbd5e1]'
            }`}
          >
            <MessageSquare className="h-3.5 w-3.5" /> Messaging Hub
          </button>
          <button
            type="button"
            onClick={() => setTab('wellbeing')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
              tab === 'wellbeing' ? 'bg-[#0b1f3a] text-white dark:bg-brand-600' : 'text-[#334e68] dark:text-[#cbd5e1]'
            }`}
          >
            <HeartHandshake className="h-3.5 w-3.5" /> Behavior &amp; Wellbeing
          </button>
        </div>
      </div>

      {tab === 'comm' && (
        <div className="grid gap-4 lg:grid-cols-[300px_1fr]">
          <div className="space-y-2 rounded-2xl border border-[#dce3ec] bg-white p-3 dark:border-[#223859] dark:bg-[#0f1d32]">
            {threads.map((t) => {
              const active = activeThread?.id === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveThreadId(t.id)}
                  className={`w-full rounded-xl p-3 text-left transition ${
                    active ? 'bg-[#0b1f3a] text-white dark:bg-brand-600' : 'hover:bg-[#ebf0f5] dark:hover:bg-[#162844]'
                  }`}
                >
                  <p className="text-xs font-bold">{t.subject}</p>
                  <p className={`mt-0.5 text-[11px] ${active ? 'text-brand-200' : 'text-[#627d98]'}`}>
                    {t.participantName} · {t.studentName}
                  </p>
                  <p className={`mt-1 text-[10px] font-semibold uppercase ${active ? 'text-slate-200' : t.status === 'resolved' ? 'text-emerald-600' : 'text-amber-600'}`}>
                    {t.status} · {t.messages.length} msgs
                  </p>
                </button>
              );
            })}
          </div>

          {activeThread && (
            <div className="flex flex-col rounded-2xl border border-[#dce3ec] bg-white p-5 dark:border-[#223859] dark:bg-[#0f1d32]">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#dce3ec] pb-3 dark:border-[#223859]">
                <div>
                  <h3 className="text-sm font-bold text-[#0b1f3a] dark:text-white">{activeThread.subject}</h3>
                  <p className="text-xs text-[#627d98]">{activeThread.participantName} ({activeThread.participantRole})</p>
                </div>
                <a
                  href={buildWhatsAppLink('919820011223', `Regarding ${activeThread.subject}: ${activeThread.messages[activeThread.messages.length - 1]?.body || ''}`)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-200"
                >
                  Open WhatsApp Draft <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>

              <div className="mb-4 max-h-[300px] flex-1 space-y-2.5 overflow-y-auto pr-1">
                {activeThread.messages.map((m) => (
                  <div key={m.id} className="rounded-xl bg-[#f3f5f8] p-3 dark:bg-[#081221]">
                    <div className="flex items-center justify-between text-[11px] font-semibold text-[#627d98]">
                      <span className="text-[#0b1f3a] dark:text-brand-300">{m.sender}</span>
                      <span>{m.sentAt}</span>
                    </div>
                    <p className="mt-1 text-xs text-[#334e68] dark:text-[#cbd5e1]">{m.body}</p>
                  </div>
                ))}
              </div>

              <div className="flex gap-2">
                <input
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && sendReply()}
                  placeholder="Write a reply to parent/teacher..."
                  className={inputClass}
                />
                <button
                  type="button"
                  onClick={sendReply}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#0b1f3a] px-4 py-2 text-xs font-semibold text-white hover:bg-[#102a43] dark:bg-brand-600"
                >
                  <Send className="h-3.5 w-3.5" /> Send
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'wellbeing' && (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-[#dce3ec] bg-white p-4 dark:border-[#223859] dark:bg-[#0f1d32]">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300"><Sparkles className="h-3.5 w-3.5" /> Positive Achievements</p>
              <p className="mt-1 font-display text-2xl font-bold tabular-nums text-[#0b1f3a] dark:text-white">{bSummary.positive}</p>
            </div>
            <div className="rounded-2xl border border-[#dce3ec] bg-white p-4 dark:border-[#223859] dark:bg-[#0f1d32]">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-300"><AlertTriangle className="h-3.5 w-3.5" /> Discipline Follow-ups</p>
              <p className="mt-1 font-display text-2xl font-bold tabular-nums text-[#0b1f3a] dark:text-white">{bSummary.discipline}</p>
            </div>
            <div className="rounded-2xl border border-[#dce3ec] bg-white p-4 dark:border-[#223859] dark:bg-[#0f1d32]">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-brand-700 dark:text-brand-300"><Lock className="h-3.5 w-3.5" /> Restricted Counseling</p>
              <p className="mt-1 font-display text-2xl font-bold tabular-nums text-[#0b1f3a] dark:text-white">{canViewCounseling ? bSummary.counseling : 'Restricted'}</p>
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
            <div className="space-y-3">
              {visibleBehavior.map((rec) => (
                <div key={rec.id} className="rounded-2xl border border-[#dce3ec] bg-white p-4 dark:border-[#223859] dark:bg-[#0f1d32]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className={`inline-flex items-center gap-1 text-xs font-bold uppercase ${rec.type === 'positive' ? 'text-emerald-600' : rec.type === 'discipline' ? 'text-amber-600' : 'text-brand-600'}`}>
                      {rec.restricted && <Lock className="h-3 w-3" />}
                      {rec.type} · {rec.studentName} ({rec.className})
                    </span>
                    <span className="text-xs tabular-nums text-[#627d98]">{rec.recordedAt}</span>
                  </div>
                  <h3 className="mt-1 text-sm font-bold text-[#0b1f3a] dark:text-white">{rec.title}</h3>
                  <p className="mt-0.5 text-xs text-[#334e68] dark:text-[#cbd5e1]">{rec.notes}</p>
                  <p className="mt-1.5 text-[11px] text-[#627d98]">Logged by {rec.recordedBy}</p>
                </div>
              ))}
            </div>

            <div className="space-y-3 rounded-2xl border border-[#dce3ec] bg-white p-5 dark:border-[#223859] dark:bg-[#0f1d32]">
              <h3 className="text-sm font-bold text-[#0b1f3a] dark:text-white">Log Student Record</h3>
              <select className={inputClass} value={newLog.studentId} onChange={(e) => setNewLog({...newLog, studentId: e.target.value})}>
                {students.map((s) => <option key={s.id} value={s.id}>{s.fullName} ({s.className})</option>)}
              </select>
              <select className={inputClass} value={newLog.type} onChange={(e) => setNewLog({...newLog, type: e.target.value as BehaviorRecord['type']})}>
                <option value="positive">Positive Recognition</option>
                <option value="discipline">Discipline Follow-up</option>
                {canViewCounseling && <option value="counseling">Counseling (Admin Restricted)</option>}
              </select>
              <input className={inputClass} placeholder="Title" value={newLog.title} onChange={(e) => setNewLog({...newLog, title: e.target.value})} />
              <textarea rows={3} className={inputClass} placeholder="Objective observation notes..." value={newLog.notes} onChange={(e) => setNewLog({...newLog, notes: e.target.value})} />
              <button type="button" onClick={addBehaviorRecord} className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#0b1f3a] py-2 text-xs font-semibold text-white hover:bg-[#102a43] dark:bg-brand-600">
                <Plus className="h-3.5 w-3.5" /> Save Entry
              </button>
              <p className="flex items-start gap-1.5 text-[11px] text-[#627d98]">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                Counseling entries are restricted by Firestore security rules to School Admin &amp; Super Admin only.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
