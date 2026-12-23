import React, {useMemo, useState} from 'react';
import {MessageCircle, Printer} from 'lucide-react';
import {BRAND_NAME, ExamMark, Institution, Student} from '../../types/erp';
import {
  buildResultMessage,
  buildWhatsAppLink,
  computeRankedResults,
  StudentResultSummary,
} from '../../utils/erpLogic';

interface ExamsModuleProps {
  institution: Institution;
  students: Student[];
  marks: ExamMark[];
  onSaveMark: (mark: ExamMark) => Promise<void>;
  allowedSubjects?: string[];
}

export function ExamsModule({institution, students, marks, onSaveMark, allowedSubjects}: ExamsModuleProps) {
  const [examTitle, setExamTitle] = useState('Midterm Examination 2026');
  const [examId, setExamId] = useState('ex-mid-2026');
  const [studentId, setStudentId] = useState(students[0]?.id || '');
  const [subject, setSubject] = useState(allowedSubjects?.[0] || 'Mathematics');
  const [maxMarks, setMaxMarks] = useState('100');
  const [obtainedMarks, setObtainedMarks] = useState('');
  const [error, setError] = useState('');
  const [selectedSummary, setSelectedSummary] = useState<StudentResultSummary | null>(null);

  const ranked = useMemo(() => computeRankedResults(marks, examId), [marks, examId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const stu = students.find((s) => s.id === studentId);
    const max = Number(maxMarks);
    const obt = Number(obtainedMarks);
    if (!stu || !Number.isFinite(max) || max <= 0 || !Number.isFinite(obt) || obt < 0 || obt > max) {
      setError('Obtained marks must be between 0 and maximum marks.');
      return;
    }
    await onSaveMark({
      id: `mk-${Date.now()}`,
      institutionId: institution.id,
      examId: examId.trim() || 'ex-mid-2026',
      examTitle: examTitle.trim() || 'Midterm Examination',
      studentId: stu.id,
      studentName: stu.fullName,
      className: stu.className,
      subject: subject.trim(),
      maxMarks: max,
      obtainedMarks: obt,
    });
    setObtainedMarks('');
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold">Examinations, Marks &amp; Marksheets</h1>
        <p className="mt-1 text-xs text-[#627d98] dark:text-[#94a3b8]">
          Automatic percentage, grade, pass/fail, and rank calculation with printable marksheets.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleSubmit}
          className="space-y-3 rounded-2xl border border-[#dce3ec] bg-white p-5 lg:col-span-5 dark:border-[#223859] dark:bg-[#0f1d32]"
        >
          <h2 className="font-display text-base font-bold">Enter Subject Marks</h2>
          <input value={examTitle} onChange={(e) => { setExamTitle(e.target.value); setExamId(`ex-${e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 20)}`); }} placeholder="Exam name" className="w-full rounded-xl border border-[#dce3ec] bg-[#f3f5f8] px-3 py-2 text-sm dark:border-[#223859] dark:bg-[#162844]" />
          <select value={studentId} onChange={(e) => setStudentId(e.target.value)} aria-label="Select student for marks" className="w-full rounded-xl border border-[#dce3ec] bg-[#f3f5f8] px-3 py-2 text-sm dark:border-[#223859] dark:bg-[#162844]">
            {students.map((s) => (
              <option key={s.id} value={s.id}>{s.fullName} ({s.className})</option>
            ))}
          </select>
          <input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Subject" required className="w-full rounded-xl border border-[#dce3ec] bg-[#f3f5f8] px-3 py-2 text-sm dark:border-[#223859] dark:bg-[#162844]" />
          <div className="grid grid-cols-2 gap-3">
            <input type="number" min={1} max={1000} value={maxMarks} onChange={(e) => setMaxMarks(e.target.value)} placeholder="Max marks" required className="rounded-xl border border-[#dce3ec] bg-[#f3f5f8] px-3 py-2 font-mono text-sm dark:border-[#223859] dark:bg-[#162844]" />
            <input type="number" min={0} max={Number(maxMarks) || 1000} value={obtainedMarks} onChange={(e) => setObtainedMarks(e.target.value)} placeholder="Obtained" required className="rounded-xl border border-[#dce3ec] bg-[#f3f5f8] px-3 py-2 font-mono text-sm dark:border-[#223859] dark:bg-[#162844]" />
          </div>
          {error && <p className="text-xs font-medium text-red-600">{error}</p>}
          <button type="submit" className="w-full rounded-xl bg-brand-700 py-2.5 text-sm font-semibold text-white hover:bg-brand-800">
            Save Marks Entry
          </button>
        </form>

        <div className="rounded-2xl border border-[#dce3ec] bg-white p-5 lg:col-span-7 dark:border-[#223859] dark:bg-[#0f1d32]">
          <h2 className="font-display text-base font-bold">Ranked Results — {examTitle}</h2>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[540px] text-left text-xs">
              <thead className="border-b border-[#dce3ec] text-[#627d98] dark:border-[#223859]">
                <tr>
                  <th className="py-2 pr-2">Rank</th>
                  <th className="py-2 pr-2">Student</th>
                  <th className="py-2 pr-2 text-right">Score</th>
                  <th className="py-2 pr-2 text-right">%</th>
                  <th className="py-2 pr-2">Grade</th>
                  <th className="py-2 text-right">Marksheet</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#dce3ec] dark:divide-[#223859]">
                {ranked.map((r) => (
                  <tr key={r.studentId}>
                    <td className="py-2.5 pr-2 font-mono font-bold text-brand-700 dark:text-brand-300">#{r.rank}</td>
                    <td className="py-2.5 pr-2 font-semibold">{r.studentName}</td>
                    <td className="py-2.5 pr-2 text-right font-mono tabular-nums">{r.totalObtained}/{r.totalMax}</td>
                    <td className="py-2.5 pr-2 text-right font-mono tabular-nums">{r.percentage}%</td>
                    <td className={`py-2.5 pr-2 font-semibold ${r.pass ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-600'}`}>
                      {r.grade} · {r.pass ? 'Pass' : 'Fail'}
                    </td>
                    <td className="py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedSummary(r)}
                        className="rounded-lg border border-[#dce3ec] px-2.5 py-1 text-[11px] font-medium hover:bg-[#ebf0f5] dark:border-[#223859]"
                      >
                        View / Print
                      </button>
                    </td>
                  </tr>
                ))}
                {ranked.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-[#627d98]">
                      Enter marks to compute class ranks and printable marksheets.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Printable Marksheet Modal */}
      {selectedSummary && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="print-only-surface w-full max-w-lg rounded-2xl border border-[#dce3ec] bg-white p-8 text-[#0b1f3a]">
            <div className="border-b-2 border-brand-700 pb-4 text-center">
              <h3 className="font-display text-xl font-bold text-brand-800">{institution.name}</h3>
              <p className="text-xs text-[#627d98]">{examTitle} · Session {institution.academicYear}</p>
            </div>
            <div className="mt-4 flex justify-between text-xs">
              <div><strong>Student:</strong> {selectedSummary.studentName}</div>
              <div><strong>Class:</strong> {selectedSummary.className}</div>
              <div><strong>Rank:</strong> #{selectedSummary.rank}</div>
            </div>
            <table className="mt-4 w-full border-collapse text-xs">
              <thead>
                <tr className="border-y border-[#dce3ec] text-left">
                  <th className="py-2">Subject</th>
                  <th className="py-2 text-right">Max</th>
                  <th className="py-2 text-right">Obtained</th>
                </tr>
              </thead>
              <tbody>
                {marks
                  .filter((m) => m.studentId === selectedSummary.studentId && m.examId === examId)
                  .map((m) => (
                    <tr key={m.id} className="border-b border-[#ebf0f5]">
                      <td className="py-2">{m.subject}</td>
                      <td className="py-2 text-right font-mono tabular-nums">{m.maxMarks}</td>
                      <td className="py-2 text-right font-mono font-semibold tabular-nums">{m.obtainedMarks}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
            <div className="mt-4 flex justify-between rounded-xl bg-[#f3f5f8] p-3 text-xs font-bold">
              <span>Total: {selectedSummary.totalObtained}/{selectedSummary.totalMax}</span>
              <span>{selectedSummary.percentage}%</span>
              <span>Grade: {selectedSummary.grade} ({selectedSummary.pass ? 'PASS' : 'FAIL'})</span>
            </div>
            <div className="mt-8 flex items-end justify-between text-[11px] text-[#627d98]">
              <span>Generated by {BRAND_NAME}</span>
              <span className="border-t border-[#0b1f3a] pt-1">Controller of Examinations</span>
            </div>
            <div className="no-print mt-5 flex flex-wrap justify-end gap-2">
              <a
                href={buildWhatsAppLink(
                  students.find((s) => s.id === selectedSummary.studentId)?.guardianPhone || '',
                  buildResultMessage(institution, selectedSummary, examTitle)
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white"
              >
                <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
              </a>
              <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1 rounded-lg bg-brand-700 px-3 py-1.5 text-xs font-semibold text-white">
                <Printer className="h-3.5 w-3.5" /> Print Marksheet
              </button>
              <button type="button" onClick={() => setSelectedSummary(null)} className="rounded-lg border border-[#dce3ec] px-3 py-1.5 text-xs">
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
