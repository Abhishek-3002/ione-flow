import {useEffect, useState} from 'react';
import {CheckCircle2, Clock, LogIn, LogOut, QrCode} from 'lucide-react';
import {AuthSession, TeacherAttendanceEntry, TimetableSlot} from '../../types/erp';
import {QrCodeCanvas} from '../QrCodeCanvas';
import {SupportContactStrip} from '../SupportContactStrip';

interface TeacherPortalModuleProps {
  session: AuthSession;
  timetable: TimetableSlot[];
  onOpenSupport?: (view?: 'tickets' | 'create' | 'help') => void;
}

export function TeacherPortalModule({session, timetable, onOpenSupport}: TeacherPortalModuleProps) {
  const [qrToken, setQrToken] = useState('');
  const [qrInput, setQrInput] = useState('');
  const [logs, setLogs] = useState<TeacherAttendanceEntry[]>([]);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const loadTeacherData = async () => {
    if (!session.teacherToken) return;
    try {
      const res = await fetch('/api/teacher/me', {
        headers: {Authorization: `Bearer ${session.teacherToken}`},
      });
      if (!res.ok) return;
      const data = (await res.json()) as {qrToken: string; attendance: TeacherAttendanceEntry[]};
      setQrToken(data.qrToken);
      setQrInput(data.qrToken);
      setLogs(data.attendance);
    } catch {
      // Offline fallback keeps view usable
    }
  };

  useEffect(() => {
    void loadTeacherData();
  }, [session.teacherToken]);

  const handleQrAction = async (action: 'check_in' | 'check_out') => {
    setErrorMessage('');
    setStatusMessage('');
    if (!session.teacherToken) {
      setErrorMessage('Teacher session token unavailable. Please sign in again.');
      return;
    }
    setBusy(true);
    try {
      const res = await fetch('/api/teacher/qr-attendance', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.teacherToken}`,
        },
        body: JSON.stringify({qrToken: qrInput.trim(), action}),
      });
      const data = (await res.json()) as {error?: string; record?: TeacherAttendanceEntry};
      if (!res.ok) {
        setErrorMessage(data.error || 'Could not record attendance.');
      } else {
        setStatusMessage(
          action === 'check_in'
            ? `Checked in successfully at ${data.record?.checkInTime}.`
            : `Checked out successfully at ${data.record?.checkOutTime}.`
        );
        await loadTeacherData();
      }
    } catch {
      setErrorMessage('Network unreachable. Check your connection to submit QR attendance.');
    } finally {
      setBusy(false);
    }
  };

  const myTimetable = timetable.filter((slot) =>
    slot.teacherName.toLowerCase().includes(session.displayName.split(' ')[0].toLowerCase())
  );

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold">Welcome, {session.displayName}</h1>
        <p className="mt-1 text-xs text-[#627d98] dark:text-[#94a3b8]">
          Employee ID {session.employeeId} · Workspace {session.institutionCode} · Private Teacher Portal
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* QR Check-in / Check-out Panel */}
        <div className="rounded-2xl border border-[#dce3ec] bg-white p-6 lg:col-span-7 dark:border-[#223859] dark:bg-[#0f1d32]">
          <div className="flex items-center gap-2 text-brand-700 dark:text-brand-300">
            <QrCode className="h-5 w-5" />
            <h2 className="font-display text-lg font-bold">Campus QR Check-in &amp; Check-out</h2>
          </div>
          <p className="mt-1 text-xs text-[#334e68] dark:text-[#cbd5e1]">
            Scan or verify your institution&apos;s common QR token below. Duplicate check-ins on the same day are blocked automatically by the server.
          </p>

          <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-center">
            {qrToken && <QrCodeCanvas value={qrToken} size={136} label="Campus attendance QR" />}
            <div className="flex-1 space-y-3">
              <div>
                <label htmlFor="qr-token-input" className="block text-xs font-medium text-[#334e68] dark:text-[#cbd5e1]">
                  Scanned Institution QR Token
                </label>
                <input
                  id="qr-token-input"
                  value={qrInput}
                  onChange={(e) => setQrInput(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#dce3ec] bg-[#f3f5f8] px-3 py-2 font-mono text-xs dark:border-[#223859] dark:bg-[#162844]"
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleQrAction('check_in')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                  <LogIn className="h-3.5 w-3.5" /> Check-in
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleQrAction('check_out')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-brand-700 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-800 disabled:opacity-60"
                >
                  <LogOut className="h-3.5 w-3.5" /> Check-out
                </button>
              </div>
              {statusMessage && (
                <div className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="h-4 w-4" /> {statusMessage}
                </div>
              )}
              {errorMessage && (
                <div className="text-xs font-medium text-red-600 dark:text-red-400">{errorMessage}</div>
              )}
            </div>
          </div>
        </div>

        {/* Assigned Scope Card */}
        <div className="rounded-2xl border border-[#dce3ec] bg-white p-6 lg:col-span-5 dark:border-[#223859] dark:bg-[#0f1d32]">
          <h2 className="font-display text-base font-bold">My Assigned Scope</h2>
          <p className="mt-1 text-xs text-[#627d98] dark:text-[#94a3b8]">
            Access is restricted strictly to these admin-assigned classes and subjects.
          </p>
          <div className="mt-4 space-y-3 text-xs">
            <div>
              <div className="font-semibold text-[#334e68] dark:text-[#cbd5e1]">Assigned Classes</div>
              <div className="mt-1 text-sm font-medium">{(session.assignedClasses || []).join(' · ') || 'None assigned'}</div>
            </div>
            <div>
              <div className="font-semibold text-[#334e68] dark:text-[#cbd5e1]">Assigned Subjects</div>
              <div className="mt-1 text-sm font-medium">{(session.assignedSubjects || []).join(' · ') || 'None assigned'}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Personal Attendance Log */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#dce3ec] bg-white p-5 dark:border-[#223859] dark:bg-[#0f1d32]">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-brand-700 dark:text-brand-300" />
            <h2 className="font-display text-base font-bold">My Attendance History</h2>
          </div>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#dce3ec] text-[#627d98] dark:border-[#223859]">
                <tr>
                  <th className="py-2 pr-3">Date</th>
                  <th className="py-2 pr-3">Check-in</th>
                  <th className="py-2 pr-3">Check-out</th>
                  <th className="py-2">Method</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#dce3ec] dark:divide-[#223859]">
                {logs.map((l) => (
                  <tr key={l.id}>
                    <td className="py-2.5 pr-3 font-mono">{l.date}</td>
                    <td className="py-2.5 pr-3 text-emerald-700 dark:text-emerald-400">{l.checkInTime}</td>
                    <td className="py-2.5 pr-3">{l.checkOutTime || '—'}</td>
                    <td className="py-2.5 uppercase">{l.method}</td>
                  </tr>
                ))}
                {logs.length === 0 && (
                  <tr>
                    <td colSpan={4} className="py-6 text-center text-[#627d98]">
                      No check-ins recorded yet. Use Check-in above to log today&apos;s attendance.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-2xl border border-[#dce3ec] bg-white p-5 dark:border-[#223859] dark:bg-[#0f1d32]">
          <h2 className="font-display text-base font-bold">My Timetable</h2>
          <div className="mt-3 divide-y divide-[#dce3ec] text-xs dark:divide-[#223859]">
            {myTimetable.map((slot) => (
              <div key={slot.id} className="flex items-center justify-between py-2.5">
                <div>
                  <div className="font-semibold">{slot.subject} · {slot.className}</div>
                  <div className="text-[#627d98]">{slot.day} · Room {slot.room}</div>
                </div>
                <span className="font-mono text-[#334e68] dark:text-[#cbd5e1]">{slot.period}</span>
              </div>
            ))}
            {myTimetable.length === 0 && (
              <p className="py-6 text-center text-[#627d98]">No timetable slots assigned.</p>
            )}
          </div>
        </div>
      </div>
      <SupportContactStrip
        compact
        institutionCode={session.institutionCode}
        contextLabel="Teacher Portal"
        onCreateTicket={onOpenSupport ? () => onOpenSupport('create') : undefined}
        onOpenHelpCenter={onOpenSupport ? () => onOpenSupport('help') : undefined}
      />
    </div>
  );
}
