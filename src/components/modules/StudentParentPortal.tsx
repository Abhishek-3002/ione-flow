import {Printer} from 'lucide-react';
import {
  AttendanceRecord,
  BRAND_NAME,
  CommunicationItem,
  ExamMark,
  FeePayment,
  Institution,
  Student,
  TimetableSlot,
} from '../../types/erp';
import {
  computeAttendancePercentage,
  computeRankedResults,
  formatCurrencyINR,
} from '../../utils/erpLogic';
import {SupportContactStrip} from '../SupportContactStrip';

interface StudentParentPortalProps {
  role: 'student' | 'parent';
  institution: Institution;
  student: Student | undefined;
  attendance: AttendanceRecord[];
  payments: FeePayment[];
  marks: ExamMark[];
  communications: CommunicationItem[];
  timetable: TimetableSlot[];
  onOpenSupport?: (view?: 'tickets' | 'create' | 'help') => void;
}

export function StudentParentPortal({
  role,
  institution,
  student,
  attendance,
  payments,
  marks,
  communications,
  timetable,
  onOpenSupport,
}: StudentParentPortalProps) {
  if (!student) {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-[#dce3ec] bg-white p-8 text-center dark:border-[#223859] dark:bg-[#0f1d32]">
        <h1 className="font-display text-xl font-bold">No linked student profile</h1>
        <p className="mt-2 text-sm text-[#334e68] dark:text-[#cbd5e1]">
          Ask your institution administrator to link your account to a student record.
        </p>
      </div>
    );
  }

  const myAttPct = computeAttendancePercentage(attendance, student.id);
  const myPayments = payments.filter((p) => p.studentId === student.id);
  const totalPaid = myPayments.reduce((s, p) => (p.mode === 'refund' ? s - p.amount : s + p.amount), 0);
  const feePending = Math.max(0, student.annualFeeDue - totalPaid);
  const myResult = computeRankedResults(marks).find((r) => r.studentId === student.id);
  const myMarks = marks.filter((m) => m.studentId === student.id);
  const myHomework = communications.filter(
    (c) => !c.className || c.className === student.className
  );

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs text-brand-700 dark:text-brand-300">
            {role === 'parent' ? 'Parent Portal' : 'Student Portal'} · {institution.name}
          </p>
          <h1 className="font-display text-2xl font-bold">{student.fullName}</h1>
          <p className="text-xs text-[#627d98] dark:text-[#94a3b8]">
            {student.className} - {student.section} · Admission {student.admissionNo} · Roll {student.rollNo}
          </p>
        </div>
        <button type="button" onClick={() => window.print()} className="no-print inline-flex items-center gap-1.5 rounded-xl bg-brand-700 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-800">
          <Printer className="h-3.5 w-3.5" /> Print Summary
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-[#dce3ec] bg-white p-5 dark:border-[#223859] dark:bg-[#0f1d32]">
          <div className="text-xs text-[#627d98]">Attendance</div>
          <div className="mt-1 font-mono text-3xl font-bold text-emerald-700 tabular-nums dark:text-emerald-400">
            {myAttPct}%
          </div>
        </div>
        <div className="rounded-2xl border border-[#dce3ec] bg-white p-5 dark:border-[#223859] dark:bg-[#0f1d32]">
          <div className="text-xs text-[#627d98]">Fee Pending</div>
          <div className="mt-1 font-mono text-3xl font-bold text-orange-600 tabular-nums dark:text-orange-400">
            {formatCurrencyINR(feePending)}
          </div>
          <div className="mt-1 text-xs text-[#627d98]">Paid {formatCurrencyINR(totalPaid)}</div>
        </div>
        <div className="rounded-2xl border border-[#dce3ec] bg-white p-5 dark:border-[#223859] dark:bg-[#0f1d32]">
          <div className="text-xs text-[#627d98]">Latest Result</div>
          <div className="mt-1 font-mono text-3xl font-bold text-brand-700 tabular-nums dark:text-brand-300">
            {myResult ? `${myResult.percentage}%` : '—'}
          </div>
          <div className="mt-1 text-xs text-[#627d98]">
            {myResult ? `Grade ${myResult.grade} · Rank #${myResult.rank}` : 'Pending publish'}
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#dce3ec] bg-white p-5 dark:border-[#223859] dark:bg-[#0f1d32]">
          <h2 className="font-display text-base font-bold">Examination Marks</h2>
          <table className="mt-3 w-full text-left text-xs">
            <thead className="border-b border-[#dce3ec] text-[#627d98] dark:border-[#223859]">
              <tr><th className="py-2">Subject</th><th className="py-2 text-right">Max</th><th className="py-2 text-right">Obtained</th></tr>
            </thead>
            <tbody className="divide-y divide-[#dce3ec] dark:divide-[#223859]">
              {myMarks.map((m) => (
                <tr key={m.id}>
                  <td className="py-2.5 font-medium">{m.subject}</td>
                  <td className="py-2.5 text-right font-mono tabular-nums">{m.maxMarks}</td>
                  <td className="py-2.5 text-right font-mono font-semibold tabular-nums">{m.obtainedMarks}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="rounded-2xl border border-[#dce3ec] bg-white p-5 dark:border-[#223859] dark:bg-[#0f1d32]">
          <h2 className="font-display text-base font-bold">Homework &amp; Notices</h2>
          <div className="mt-3 divide-y divide-[#dce3ec] text-xs dark:divide-[#223859]">
            {myHomework.map((c) => (
              <div key={c.id} className="py-2.5">
                <div className="font-semibold">{c.title}</div>
                <p className="mt-0.5 text-[#334e68] dark:text-[#cbd5e1]">{c.body}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#dce3ec] bg-white p-5 dark:border-[#223859] dark:bg-[#0f1d32]">
          <h2 className="font-display text-base font-bold">Fee Receipts</h2>
          <div className="mt-3 divide-y divide-[#dce3ec] text-xs dark:divide-[#223859]">
            {myPayments.map((p) => (
              <div key={p.id} className="flex items-center justify-between py-2.5">
                <div>
                  <div className="font-mono font-semibold">{p.receiptNo}</div>
                  <div className="text-[#627d98] capitalize">{p.category} · {p.date}</div>
                </div>
                <span className="font-mono font-bold text-emerald-700 tabular-nums dark:text-emerald-400">
                  {formatCurrencyINR(p.amount)}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-[#dce3ec] bg-white p-5 dark:border-[#223859] dark:bg-[#0f1d32]">
          <h2 className="font-display text-base font-bold">Class Timetable</h2>
          <div className="mt-3 divide-y divide-[#dce3ec] text-xs dark:divide-[#223859]">
            {timetable
              .filter((t) => t.className.startsWith(student.className))
              .map((t) => (
                <div key={t.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <div className="font-semibold">{t.subject}</div>
                    <div className="text-[#627d98]">{t.day} · {t.teacherName}</div>
                  </div>
                  <span className="font-mono">{t.period}</span>
                </div>
              ))}
          </div>
        </div>
      </div>

      {(role === 'parent' ? institution.parentSupportEnabled !== false : institution.studentSupportEnabled !== false) && (
        <div className="no-print">
          <SupportContactStrip
            compact
            institutionName={institution.name}
            institutionCode={institution.code}
            contextLabel={role === 'parent' ? 'Parent Portal' : 'Student Portal'}
            onCreateTicket={onOpenSupport ? () => onOpenSupport('create') : undefined}
            onOpenHelpCenter={onOpenSupport ? () => onOpenSupport('help') : undefined}
          />
        </div>
      )}

      <p className="text-center text-xs text-[#627d98]">
        Records restricted strictly to {student.fullName} · Powered by {BRAND_NAME}
      </p>
    </div>
  );
}
