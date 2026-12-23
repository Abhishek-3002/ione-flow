import {useState} from 'react';
import {Award, FolderKanban, Plus, Printer, TrendingUp, AlertCircle, CheckCircle2} from 'lucide-react';
import {AttendanceRecord, ExamMark, PortfolioEntry, Student} from '../../types/erp';
import {computeAttendancePercentage, computeRankedResults} from '../../utils/erpLogic';

interface PortfolioProgressModuleProps {
  initialTab?: 'portfolio' | 'progress';
  students: Student[];
  marks: ExamMark[];
  attendance: AttendanceRecord[];
  portfolio: PortfolioEntry[];
  institutionId: string;
  institutionName: string;
  onSavePortfolio: (next: PortfolioEntry[]) => void;
}

export function PortfolioProgressModule({
  initialTab = 'portfolio',
  students,
  marks,
  attendance,
  portfolio,
  institutionId,
  institutionName,
  onSavePortfolio,
}: PortfolioProgressModuleProps) {
  const [tab, setTab] = useState<'portfolio' | 'progress'>(initialTab);
  const [selectedStudentId, setSelectedStudentId] = useState<string>(students[0]?.id ?? '');
  const [draft, setDraft] = useState({
    category: 'project' as PortfolioEntry['category'],
    title: '',
    description: '',
    skillTags: 'STEM, Leadership',
  });

  const activeStudent = students.find((s) => s.id === selectedStudentId) ?? students[0];
  const studentPortfolio = activeStudent ? portfolio.filter((p) => p.studentId === activeStudent.id) : portfolio;
  const studentMarks = activeStudent ? marks.filter((m) => m.studentId === activeStudent.id) : [];
  const ranked = computeRankedResults(marks);
  const studentRank = ranked.find((r) => r.studentId === activeStudent?.id);
  const attPct = activeStudent ? computeAttendancePercentage(attendance, activeStudent.id) : 0;

  const strengths = studentMarks.filter((m) => (m.obtainedMarks / m.maxMarks) * 100 >= 85).map((m) => m.subject);
  const growthAreas = studentMarks.filter((m) => (m.obtainedMarks / m.maxMarks) * 100 < 75).map((m) => m.subject);

  const addEntry = () => {
    if (!activeStudent || !draft.title.trim()) return;
    const entry: PortfolioEntry = {
      id: `pf-${Date.now()}`,
      institutionId,
      studentId: activeStudent.id,
      studentName: activeStudent.fullName,
      className: activeStudent.className,
      category: draft.category,
      title: draft.title,
      description: draft.description,
      skillTags: draft.skillTags.split(',').map((t) => t.trim()).filter(Boolean),
      awardedDate: new Date().toISOString().slice(0, 10),
    };
    onSavePortfolio([entry, ...portfolio]);
    setDraft({...draft, title: '', description: ''});
  };

  const inputClass =
    'w-full rounded-lg border border-[#dce3ec] bg-white px-3 py-2 text-xs text-[#0b1f3a] outline-none focus:border-brand-600 dark:border-[#223859] dark:bg-[#081221] dark:text-white';

  return (
    <div className="space-y-5">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#0b1f3a] dark:text-white">
            Student Portfolio &amp; Smart Progress Reports
          </h1>
          <p className="text-sm text-[#627d98] dark:text-[#94a3b8]">
            Showcase student projects, skills, certificates, and personalized parent-ready academic reports.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedStudentId}
            onChange={(e) => setSelectedStudentId(e.target.value)}
            className="rounded-xl border border-[#dce3ec] bg-white px-3 py-2 text-xs font-semibold text-[#0b1f3a] dark:border-[#223859] dark:bg-[#0f1d32] dark:text-white"
          >
            {students.map((s) => (
              <option key={s.id} value={s.id}>{s.fullName} ({s.className})</option>
            ))}
          </select>
          <div className="flex gap-1 rounded-xl border border-[#dce3ec] bg-white p-1 dark:border-[#223859] dark:bg-[#0f1d32]">
            <button type="button" onClick={() => setTab('portfolio')} className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold ${tab === 'portfolio' ? 'bg-[#0b1f3a] text-white dark:bg-brand-600' : 'text-[#334e68] dark:text-[#cbd5e1]'}`}>
              <FolderKanban className="h-3.5 w-3.5" /> Portfolio
            </button>
            <button type="button" onClick={() => setTab('progress')} className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold ${tab === 'progress' ? 'bg-[#0b1f3a] text-white dark:bg-brand-600' : 'text-[#334e68] dark:text-[#cbd5e1]'}`}>
              <TrendingUp className="h-3.5 w-3.5" /> Smart Report
            </button>
          </div>
        </div>
      </div>

      {tab === 'portfolio' && (
        <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
          <div className="space-y-3">
            {studentPortfolio.length === 0 ? (
              <div className="rounded-2xl border border-[#dce3ec] bg-white p-8 text-center text-sm text-[#627d98] dark:border-[#223859] dark:bg-[#0f1d32]">
                No portfolio entries for {activeStudent?.fullName || 'this student'} yet. Add one on the right.
              </div>
            ) : (
              studentPortfolio.map((entry) => (
                <div key={entry.id} className="rounded-2xl border border-[#dce3ec] bg-white p-4 dark:border-[#223859] dark:bg-[#0f1d32]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-brand-700 dark:text-brand-300">
                      <Award className="h-3.5 w-3.5" /> {entry.category}
                    </span>
                    <span className="text-xs tabular-nums text-[#627d98]">{entry.awardedDate}</span>
                  </div>
                  <h3 className="mt-1 text-base font-bold text-[#0b1f3a] dark:text-white">{entry.title}</h3>
                  <p className="mt-1 text-xs text-[#334e68] dark:text-[#cbd5e1]">{entry.description}</p>
                  <div className="mt-2.5 flex flex-wrap gap-1.5 text-[11px] font-semibold text-[#334e68] dark:text-[#cbd5e1]">
                    {entry.skillTags.map((tag) => (
                      <span key={tag} className="rounded-md bg-[#ebf0f5] px-2 py-0.5 dark:bg-[#162844]">{tag}</span>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="space-y-3 rounded-2xl border border-[#dce3ec] bg-white p-5 dark:border-[#223859] dark:bg-[#0f1d32]">
            <h3 className="text-sm font-bold text-[#0b1f3a] dark:text-white">Add Portfolio Evidence</h3>
            <select className={inputClass} value={draft.category} onChange={(e) => setDraft({...draft, category: e.target.value as PortfolioEntry['category']})}>
              <option value="project">Project</option>
              <option value="achievement">Achievement</option>
              <option value="certificate">Certificate</option>
              <option value="activity">Activity</option>
              <option value="skill">Skill Milestone</option>
            </select>
            <input className={inputClass} placeholder="Title (e.g. Science Olympiad Gold)" value={draft.title} onChange={(e) => setDraft({...draft, title: e.target.value})} />
            <textarea rows={3} className={inputClass} placeholder="Summary of learning outcome or award..." value={draft.description} onChange={(e) => setDraft({...draft, description: e.target.value})} />
            <input className={inputClass} placeholder="Skill tags (comma-separated)" value={draft.skillTags} onChange={(e) => setDraft({...draft, skillTags: e.target.value})} />
            <button type="button" onClick={addEntry} className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#0b1f3a] py-2 text-xs font-semibold text-white hover:bg-[#102a43] dark:bg-brand-600">
              <Plus className="h-3.5 w-3.5" /> Add to Portfolio
            </button>
          </div>
        </div>
      )}

      {tab === 'progress' && activeStudent && (
        <div className="print-only-surface space-y-5 rounded-2xl border border-[#dce3ec] bg-white p-6 dark:border-[#223859] dark:bg-[#0f1d32]">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#dce3ec] pb-4 dark:border-[#223859]">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-brand-700 dark:text-brand-300">{institutionName}</p>
              <h2 className="font-display text-xl font-bold text-[#0b1f3a] dark:text-white">
                Smart Progress Report — {activeStudent.fullName}
              </h2>
              <p className="text-xs text-[#627d98]">
                {activeStudent.className} - {activeStudent.section} · Adm No: {activeStudent.admissionNo} · Guardian: {activeStudent.guardianName}
              </p>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="no-print inline-flex items-center gap-1.5 rounded-xl bg-[#0b1f3a] px-3.5 py-2 text-xs font-semibold text-white"
            >
              <Printer className="h-3.5 w-3.5" /> Print Report
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl bg-[#f3f5f8] p-4 dark:bg-[#081221]">
              <p className="text-xs font-semibold text-[#627d98]">Overall Score</p>
              <p className="mt-1 font-display text-2xl font-bold tabular-nums text-[#0b1f3a] dark:text-white">
                {studentRank ? `${studentRank.percentage}%` : 'Pending'}
              </p>
              <p className="text-xs text-brand-700 dark:text-brand-300">
                {studentRank ? `Grade ${studentRank.grade} · Rank #${studentRank.rank}` : 'Marks not entered yet'}
              </p>
            </div>
            <div className="rounded-xl bg-[#f3f5f8] p-4 dark:bg-[#081221]">
              <p className="text-xs font-semibold text-[#627d98]">Attendance Rate</p>
              <p className="mt-1 font-display text-2xl font-bold tabular-nums text-emerald-600">{attPct}%</p>
              <p className="text-xs text-[#627d98]">{attPct >= 75 ? 'Meets minimum requirement' : 'Needs attendance follow-up'}</p>
            </div>
            <div className="rounded-xl bg-[#f3f5f8] p-4 dark:bg-[#081221]">
              <p className="text-xs font-semibold text-[#627d98]">Portfolio Evidence</p>
              <p className="mt-1 font-display text-2xl font-bold tabular-nums text-[#0b1f3a] dark:text-white">{studentPortfolio.length}</p>
              <p className="text-xs text-[#627d98]">Projects, awards &amp; certificates</p>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 dark:border-emerald-900 dark:bg-emerald-950/20">
              <h3 className="flex items-center gap-1.5 text-sm font-bold text-emerald-800 dark:text-emerald-200">
                <CheckCircle2 className="h-4 w-4" /> Academic Strengths
              </h3>
              <p className="mt-1.5 text-xs text-emerald-900 dark:text-emerald-100">
                {strengths.length > 0 ? `Strong mastery demonstrated in ${strengths.join(', ')}. Keep encouraging project-based extension work.` : 'Consistent foundational progress. Continue regular practice sets.'}
              </p>
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 dark:border-amber-900 dark:bg-amber-950/20">
              <h3 className="flex items-center gap-1.5 text-sm font-bold text-amber-800 dark:text-amber-200">
                <AlertCircle className="h-4 w-4" /> Recommended Focus Areas
              </h3>
              <p className="mt-1.5 text-xs text-amber-900 dark:text-amber-100">
                {growthAreas.length > 0 ? `Schedule guided revision sessions in ${growthAreas.join(', ')} prior to final term exams.` : 'No critical academic gaps flagged based on current exam records.'}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
