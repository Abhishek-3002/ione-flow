import {useEffect, useState} from 'react';
import {
  Sparkles,
  Copy,
  Check,
  AlertTriangle,
  Send,
  BookOpen,
  FileQuestion,
  MessageSquareText,
  TrendingUp,
  Loader2,
  ShieldAlert,
} from 'lucide-react';
import {Institution, Student} from '../../types/erp';

interface AiAssistantModuleProps {
  institution: Institution;
  students: Student[];
  attendancePercent: number;
  feeCollected: number;
  feePending: number;
  onDraftNotice: (title: string, body: string) => void;
}

type AiTask =
  | 'lesson_plan'
  | 'homework'
  | 'question_paper'
  | 'quiz'
  | 'explain_topic'
  | 'student_summary'
  | 'improvement_plan'
  | 'parent_message'
  | 'report_summary'
  | 'admin_insight';

const TASK_CARDS: {id: AiTask; label: string; group: string; icon: typeof BookOpen; sample: string}[] = [
  {id: 'lesson_plan', label: 'Lesson Plan', group: 'Teaching', icon: BookOpen, sample: '45-minute lesson on Quadratic Equations using real-world projectile motion examples.'},
  {id: 'homework', label: 'Homework Sheet', group: 'Teaching', icon: BookOpen, sample: 'Practice set on Ohm\'s Law and series/parallel resistors with numerical problems.'},
  {id: 'question_paper', label: 'Question Paper', group: 'Assessment', icon: FileQuestion, sample: '40-mark Class 10 Mathematics unit test covering Trigonometry & Quadratic Equations.'},
  {id: 'quiz', label: 'Objective Quiz', group: 'Assessment', icon: FileQuestion, sample: '5 MCQ questions on Light Reflection and Refraction with answer key.'},
  {id: 'explain_topic', label: 'Explain Topic', group: 'Teaching', icon: Sparkles, sample: 'Explain Photosynthesis light and dark reactions simply for Class 9 students.'},
  {id: 'student_summary', label: 'Student Summary', group: 'Reports', icon: TrendingUp, sample: 'Draft a supportive midterm progress summary for parent-teacher review.'},
  {id: 'improvement_plan', label: 'Improvement Plan', group: 'Reports', icon: TrendingUp, sample: '4-week study improvement plan for a student scoring 58% in Physics.'},
  {id: 'parent_message', label: 'Parent Message', group: 'Comms', icon: MessageSquareText, sample: 'Reminder about Term 2 PTM on Saturday 9 AM to 1 PM in Main Auditorium.'},
  {id: 'report_summary', label: 'Report Summary', group: 'Admin', icon: TrendingUp, sample: 'Summarize key compliance readiness findings and next human-reviewed steps.'},
  {id: 'admin_insight', label: 'Leadership Insight', group: 'Admin', icon: TrendingUp, sample: 'Analyze current attendance rate and fee collection balance to suggest priorities.'},
];

export function AiAssistantModule({
  institution,
  students,
  attendancePercent,
  feeCollected,
  feePending,
  onDraftNotice,
}: AiAssistantModuleProps) {
  const [task, setTask] = useState<AiTask>('lesson_plan');
  const [language, setLanguage] = useState<'en' | 'hi'>('en');
  const [gradeLevel, setGradeLevel] = useState('Class 10');
  const [subject, setSubject] = useState('Mathematics');
  const [prompt, setPrompt] = useState(TASK_CARDS[0].sample);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState('');
  const [disclaimer, setDisclaimer] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [copied, setCopied] = useState(false);
  const [usage, setUsage] = useState<{used: number; limit: number; configured: boolean}>({
    used: 0,
    limit: institution.aiMonthlyLimit ?? 150,
    configured: true,
  });

  useEffect(() => {
    fetch(`/api/ai/usage/${encodeURIComponent(institution.code)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) setUsage({used: d.used ?? 0, limit: d.limit ?? 150, configured: Boolean(d.configured)});
      })
      .catch(() => {
        // Leave initial quota state untouched
      });
  }, [institution.code]);

  const selectTask = (t: (typeof TASK_CARDS)[number]) => {
    setTask(t.id);
    setPrompt(t.sample);
    setErrorMsg('');
  };

  const generate = async () => {
    setLoading(true);
    setErrorMsg('');
    setResult('');
    try {
      const context =
        task === 'admin_insight' || task === 'report_summary'
          ? `Institution: ${institution.name}. Students: ${students.length}. Attendance: ${attendancePercent}%. Fee Collected: INR ${feeCollected}. Fee Pending: INR ${feePending}.`
          : `Institution: ${institution.name}.`;

      const res = await fetch('/api/ai/generate', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          task,
          prompt,
          language,
          gradeLevel,
          subject,
          institutionCode: institution.code,
          context,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || `Request failed with status ${res.status}`);
      } else {
        setResult(data.text || '');
        setDisclaimer(data.disclaimer || '');
        if (data.usage) {
          setUsage((prev) => ({...prev, used: data.usage.used, limit: data.usage.limit}));
        }
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Network error reaching server AI endpoint.');
    } finally {
      setLoading(false);
    }
  };

  const copyResult = () => {
    if (!result) return;
    navigator.clipboard.writeText(result);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const usagePct = usage.limit > 0 ? Math.min(100, Math.round((usage.used / usage.limit) * 100)) : 100;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#0b1f3a] dark:text-white">
            AI Smart Academic Assistant
          </h1>
          <p className="text-sm text-[#627d98] dark:text-[#94a3b8]">
            Permission-controlled drafting workspace for lesson plans, papers, quizzes, parent notices, and leadership summaries.
          </p>
        </div>
        <div className="min-w-[200px] rounded-xl border border-[#dce3ec] bg-white px-4 py-2.5 dark:border-[#223859] dark:bg-[#0f1d32]">
          <div className="flex items-center justify-between text-xs font-semibold">
            <span className="text-[#334e68] dark:text-[#cbd5e1]">Monthly Quota</span>
            <span className="tabular-nums text-[#0b1f3a] dark:text-white">{usage.used} / {usage.limit}</span>
          </div>
          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#ebf0f5] dark:bg-[#162844]">
            <div className="h-full rounded-full bg-brand-600 transition-all" style={{width: `${usagePct}%`}} />
          </div>
        </div>
      </div>

      {/* Mandatory Human Review Notice */}
      <div className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950 dark:border-amber-800/70 dark:bg-amber-950/30 dark:text-amber-200">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300" />
        <p>
          <strong>Human Review Required:</strong> All outputs are drafts only. AI cannot publish official marks, modify student records, issue certificates, or record disciplinary decisions without authorized staff approval.
        </p>
      </div>

      {/* Task Selector */}
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
        {TASK_CARDS.map((t) => {
          const Icon = t.icon;
          const active = task === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => selectTask(t)}
              className={`flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition ${
                active
                  ? 'border-[#0b1f3a] bg-[#0b1f3a] text-white dark:border-brand-500 dark:bg-brand-600'
                  : 'border-[#dce3ec] bg-white text-[#0b1f3a] hover:border-brand-400 dark:border-[#223859] dark:bg-[#0f1d32] dark:text-white'
              }`}
            >
              <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-brand-300' : 'text-brand-600'}`} />
              <div>
                <p className="text-xs font-bold">{t.label}</p>
                <p className={`text-[10px] ${active ? 'text-slate-200' : 'text-[#627d98]'}`}>{t.group}</p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Prompt Studio & Output */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-3 rounded-2xl border border-[#dce3ec] bg-white p-5 dark:border-[#223859] dark:bg-[#0f1d32]">
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#334e68] dark:text-[#cbd5e1]">Language</label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value as 'en' | 'hi')}
                className="w-full rounded-lg border border-[#dce3ec] bg-white px-2.5 py-2 text-xs font-semibold dark:border-[#223859] dark:bg-[#081221]"
              >
                <option value="en">English</option>
                <option value="hi">हिंदी (Hindi)</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#334e68] dark:text-[#cbd5e1]">Class / Grade</label>
              <input
                value={gradeLevel}
                onChange={(e) => setGradeLevel(e.target.value)}
                className="w-full rounded-lg border border-[#dce3ec] bg-white px-2.5 py-2 text-xs dark:border-[#223859] dark:bg-[#081221]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#334e68] dark:text-[#cbd5e1]">Subject</label>
              <input
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full rounded-lg border border-[#dce3ec] bg-white px-2.5 py-2 text-xs dark:border-[#223859] dark:bg-[#081221]"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#334e68] dark:text-[#cbd5e1]">
              Instructions / Topic Prompt
            </label>
            <textarea
              rows={6}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Describe the lesson plan, quiz, notice, or insight you want to draft..."
              className="font-hindi w-full rounded-xl border border-[#dce3ec] bg-white p-3 text-sm outline-none transition focus:border-brand-600 focus:ring-2 focus:ring-brand-500/20 dark:border-[#223859] dark:bg-[#081221]"
            />
          </div>

          <button
            type="button"
            disabled={loading || !prompt.trim()}
            onClick={generate}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#0b1f3a] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#102a43] disabled:opacity-50 dark:bg-brand-600 dark:hover:bg-brand-500"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            {loading ? 'Drafting via Server AI...' : 'Generate Draft'}
          </button>

          {!usage.configured && (
            <p className="text-xs text-amber-700 dark:text-amber-300">
              Note: Server environment key GEMINI_API_KEY is not set yet. Configure it in workspace secrets to enable live responses.
            </p>
          )}
        </div>

        <div className="flex flex-col rounded-2xl border border-[#dce3ec] bg-white p-5 dark:border-[#223859] dark:bg-[#0f1d32]">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-[#0b1f3a] dark:text-white">Generated Draft</h3>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={!result}
                onClick={copyResult}
                className="inline-flex items-center gap-1 rounded-lg border border-[#dce3ec] px-2.5 py-1 text-xs font-semibold text-[#334e68] hover:border-brand-500 disabled:opacity-40 dark:border-[#223859] dark:text-[#cbd5e1]"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
              <button
                type="button"
                disabled={!result}
                onClick={() => onDraftNotice(`Draft: ${TASK_CARDS.find((c) => c.id === task)?.label} (${subject})`, result.slice(0, 1200))}
                className="inline-flex items-center gap-1 rounded-lg border border-brand-500/40 bg-brand-50 px-2.5 py-1 text-xs font-semibold text-brand-700 hover:bg-brand-100 disabled:opacity-40 dark:bg-brand-900/30 dark:text-brand-200"
              >
                <Send className="h-3.5 w-3.5" /> Save to Notices
              </button>
            </div>
          </div>

          {errorMsg && (
            <div className="mb-3 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800 dark:border-red-900 dark:bg-red-950/30 dark:text-red-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="font-hindi min-h-[240px] flex-1 overflow-y-auto whitespace-pre-wrap rounded-xl border border-[#ebf0f5] bg-[#f3f5f8] p-4 text-sm leading-relaxed text-[#0b1f3a] dark:border-[#162844] dark:bg-[#081221] dark:text-[#f1f5f9]">
            {result || (
              <span className="text-[#627d98] dark:text-[#94a3b8]">
                Select a task on the top row, refine your prompt, and click <strong>Generate Draft</strong>. Output will appear here for human review.
              </span>
            )}
          </div>

          {disclaimer && (
            <p className="mt-2.5 text-[11px] text-[#627d98] dark:text-[#94a3b8]">{disclaimer}</p>
          )}
        </div>
      </div>
    </div>
  );
}
