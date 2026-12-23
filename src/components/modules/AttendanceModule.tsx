import {useMemo, useState} from 'react';
import {MessageCircle, QrCode} from 'lucide-react';
import {AttendanceRecord, AttendanceStatus, Institution, Student} from '../../types/erp';
import {
  buildAttendanceMessage,
  buildWhatsAppLink,
  computeAttendancePercentage,
} from '../../utils/erpLogic';
import {QrCodeCanvas} from '../QrCodeCanvas';

interface AttendanceModuleProps {
  institution: Institution;
  students: Student[];
  attendance: AttendanceRecord[];
  onMarkAttendance: (student: Student, date: string, status: AttendanceStatus) => Promise<void>;
  institutionQrToken: string;
  canViewCampusQr: boolean;
  allowedClasses?: string[];
}

const STATUS_OPTIONS: {value: AttendanceStatus; label: string; activeClass: string}[] = [
  {value: 'present', label: 'Present', activeClass: 'bg-emerald-600 text-white border-emerald-600'},
  {value: 'absent', label: 'Absent', activeClass: 'bg-red-600 text-white border-red-600'},
  {value: 'late', label: 'Late', activeClass: 'bg-orange-500 text-white border-orange-500'},
  {value: 'half_day', label: 'Half-day', activeClass: 'bg-amber-500 text-white border-amber-500'},
  {value: 'leave', label: 'Leave', activeClass: 'bg-blue-600 text-white border-blue-600'},
];

export function AttendanceModule({
  institution,
  students,
  attendance,
  onMarkAttendance,
  institutionQrToken,
  canViewCampusQr,
  allowedClasses,
}: AttendanceModuleProps) {
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().slice(0, 10));
  const [classFilter, setClassFilter] = useState('all');
  const [sharePreview, setSharePreview] = useState<{student: Student; status: AttendanceStatus} | null>(null);

  const visibleStudents = useMemo(() => {
    return students.filter((s) => {
      if (allowedClasses && allowedClasses.length > 0) {
        const key = `${s.className} - ${s.section}`;
        if (!allowedClasses.includes(key) && !allowedClasses.includes(s.className)) return false;
      }
      if (classFilter !== 'all' && s.className !== classFilter) return false;
      return true;
    });
  }, [students, allowedClasses, classFilter]);

  const classOptions = useMemo(
    () => Array.from(new Set(students.map((s) => s.className))).sort(),
    [students]
  );

  const getStatusForDate = (studentId: string): AttendanceStatus | undefined => {
    return attendance.find((a) => a.studentId === studentId && a.date === selectedDate)?.status;
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold">Attendance Management</h1>
          <p className="mt-1 text-xs text-[#627d98] dark:text-[#94a3b8]">
            Daily student attendance with manual WhatsApp parent sharing templates.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            aria-label="Attendance date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="rounded-xl border border-[#dce3ec] bg-white px-3 py-2 text-xs font-medium dark:border-[#223859] dark:bg-[#0f1d32]"
          />
          <select
            value={classFilter}
            aria-label="Filter class"
            onChange={(e) => setClassFilter(e.target.value)}
            className="rounded-xl border border-[#dce3ec] bg-white px-3 py-2 text-xs font-medium dark:border-[#223859] dark:bg-[#0f1d32]"
          >
            <option value="all">All Classes</option>
            {classOptions.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-[#dce3ec] bg-white dark:border-[#223859] dark:bg-[#0f1d32]">
        <table className="w-full min-w-[780px] text-left text-xs">
          <thead className="border-b border-[#dce3ec] text-[#627d98] dark:border-[#223859]">
            <tr>
              <th className="px-4 py-3">Student</th>
              <th className="px-4 py-3">Class</th>
              <th className="px-4 py-3 text-right">Overall %</th>
              <th className="px-4 py-3">Mark Status ({selectedDate})</th>
              <th className="px-4 py-3 text-right">Parent Alert</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#dce3ec] dark:divide-[#223859]">
            {visibleStudents.map((s) => {
              const current = getStatusForDate(s.id);
              const pct = computeAttendancePercentage(attendance, s.id);
              return (
                <tr key={s.id} className="hover:bg-[#f3f5f8] dark:hover:bg-[#162844]">
                  <td className="px-4 py-3">
                    <div className="font-semibold">{s.fullName}</div>
                    <div className="font-mono text-[11px] text-[#627d98]">{s.admissionNo}</div>
                  </td>
                  <td className="px-4 py-3">{s.className} - {s.section}</td>
                  <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums">{pct}%</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      {STATUS_OPTIONS.map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={async () => {
                            await onMarkAttendance(s, selectedDate, opt.value);
                            if (opt.value === 'present' || opt.value === 'absent') {
                              setSharePreview({student: s, status: opt.value});
                            }
                          }}
                          className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
                            current === opt.value
                              ? opt.activeClass
                              : 'border-[#dce3ec] bg-[#f3f5f8] text-[#334e68] hover:border-brand-300 dark:border-[#223859] dark:bg-[#162844] dark:text-[#cbd5e1]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right">
                    {current ? (
                      <button
                        type="button"
                        onClick={() => setSharePreview({student: s, status: current})}
                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
                      >
                        <MessageCircle className="h-3.5 w-3.5" /> Prepare WA
                      </button>
                    ) : (
                      <span className="text-[#627d98]">Mark first</span>
                    )}
                  </td>
                </tr>
              );
            })}
            {visibleStudents.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-[#627d98]">
                  No students assigned or matching the selected class.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {sharePreview && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5 dark:border-emerald-900/60 dark:bg-emerald-950/30">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-sm font-bold text-emerald-900 dark:text-emerald-200">
                WhatsApp Notification Prepared (Manual Sharing Fallback)
              </h2>
              <p className="text-xs text-emerald-800/80 dark:text-emerald-300/80">
                Message is ready to send via your WhatsApp app — it has not been sent automatically.
              </p>
            </div>
            <div className="flex gap-2">
              <a
                href={buildWhatsAppLink(
                  sharePreview.student.guardianPhone,
                  buildAttendanceMessage(institution, sharePreview.student, selectedDate, sharePreview.status)
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                <MessageCircle className="h-3.5 w-3.5" /> Open WhatsApp
              </a>
              <button
                type="button"
                onClick={() => setSharePreview(null)}
                className="rounded-lg border border-emerald-300 px-3 py-1.5 text-xs font-medium text-emerald-800 dark:border-emerald-700 dark:text-emerald-200"
              >
                Dismiss
              </button>
            </div>
          </div>
          <pre className="mt-3 whitespace-pre-wrap rounded-xl bg-white p-3 font-sans text-xs text-[#0b1f3a] dark:bg-[#0f1d32] dark:text-[#f1f5f9]">
            {buildAttendanceMessage(institution, sharePreview.student, selectedDate, sharePreview.status)}
          </pre>
        </div>
      )}

      {/* Common Campus QR Poster for Teachers */}
      {canViewCampusQr && (
        <div className="grid items-center gap-6 rounded-2xl border border-[#dce3ec] bg-white p-6 md:grid-cols-12 dark:border-[#223859] dark:bg-[#0f1d32]">
          <div className="md:col-span-8">
            <div className="inline-flex items-center gap-2 text-brand-700 dark:text-brand-300">
              <QrCode className="h-5 w-5" />
              <h2 className="font-display text-lg font-bold">Common Teacher Attendance QR Code</h2>
            </div>
            <p className="mt-2 text-sm text-[#334e68] dark:text-[#cbd5e1]">
              Display this single QR poster at the staff room entrance. When a teacher scans it, they authenticate with their own Teacher ID &amp; PIN and open only their private check-in/out dashboard. No other teacher&apos;s data is ever exposed.
            </p>
            <div className="mt-3 rounded-lg bg-[#f3f5f8] px-3 py-2 font-mono text-xs text-[#334e68] break-all dark:bg-[#162844] dark:text-[#cbd5e1]">
              Token: {institutionQrToken}
            </div>
          </div>
          <div className="flex justify-center md:col-span-4 md:justify-end">
            <QrCodeCanvas value={institutionQrToken} size={172} label="Institution Teacher QR Code" />
          </div>
        </div>
      )}
    </div>
  );
}
