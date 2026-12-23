import React, {useState} from 'react';
import {MessageCircle, Plus} from 'lucide-react';
import {CommunicationItem, Institution, TimetableSlot} from '../../types/erp';
import {buildWhatsAppLink} from '../../utils/erpLogic';

interface AcademicsModuleProps {
  institution: Institution;
  communications: CommunicationItem[];
  timetable: TimetableSlot[];
  onAddCommunication: (item: CommunicationItem) => Promise<void>;
  createdByName: string;
}

export function AcademicsModule({
  institution,
  communications,
  timetable,
  onAddCommunication,
  createdByName,
}: AcademicsModuleProps) {
  const [kind, setKind] = useState<CommunicationItem['kind']>('homework');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [className, setClassName] = useState('Class 10');
  const [subject, setSubject] = useState('Mathematics');
  const [dueDate, setDueDate] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) return;
    await onAddCommunication({
      id: `cm-${Date.now()}`,
      institutionId: institution.id,
      kind,
      title: title.trim(),
      body: body.trim(),
      className: kind === 'homework' ? className.trim() : undefined,
      subject: kind === 'homework' ? subject.trim() : undefined,
      dueDate: dueDate || undefined,
      createdBy: createdByName,
      createdAt: new Date().toISOString().slice(0, 10),
    });
    setTitle('');
    setBody('');
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold">Homework, Timetable &amp; Notices</h1>
        <p className="mt-1 text-xs text-[#627d98] dark:text-[#94a3b8]">
          Assign class homework, review weekly schedules, and broadcast school announcements.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleSubmit}
          className="space-y-3 rounded-2xl border border-[#dce3ec] bg-white p-5 lg:col-span-5 dark:border-[#223859] dark:bg-[#0f1d32]"
        >
          <h2 className="font-display text-base font-bold">Post Homework or Notice</h2>
          <select value={kind} onChange={(e) => setKind(e.target.value as CommunicationItem['kind'])} className="w-full rounded-xl border border-[#dce3ec] bg-[#f3f5f8] px-3 py-2 text-sm dark:border-[#223859] dark:bg-[#162844]">
            <option value="homework">Homework Assignment</option>
            <option value="notice">School Notice</option>
            <option value="exam">Exam Announcement</option>
            <option value="holiday">Holiday Announcement</option>
            <option value="fee_reminder">Fee Reminder</option>
            <option value="emergency">Emergency Alert</option>
          </select>
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title *" required className="w-full rounded-xl border border-[#dce3ec] bg-[#f3f5f8] px-3 py-2 text-sm dark:border-[#223859] dark:bg-[#162844]" />
          {kind === 'homework' && (
            <div className="grid grid-cols-3 gap-2">
              <input value={className} onChange={(e) => setClassName(e.target.value)} placeholder="Class" className="rounded-xl border border-[#dce3ec] bg-[#f3f5f8] px-2.5 py-2 text-xs dark:border-[#223859] dark:bg-[#162844]" />
              <input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Subject" className="rounded-xl border border-[#dce3ec] bg-[#f3f5f8] px-2.5 py-2 text-xs dark:border-[#223859] dark:bg-[#162844]" />
              <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="rounded-xl border border-[#dce3ec] bg-[#f3f5f8] px-2 py-2 text-xs dark:border-[#223859] dark:bg-[#162844]" />
            </div>
          )}
          <textarea rows={3} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Details / instructions *" required className="w-full rounded-xl border border-[#dce3ec] bg-[#f3f5f8] px-3 py-2 text-sm dark:border-[#223859] dark:bg-[#162844]" />
          <button type="submit" className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-brand-700 py-2.5 text-sm font-semibold text-white hover:bg-brand-800">
            <Plus className="h-4 w-4" /> Publish Update
          </button>
        </form>

        <div className="rounded-2xl border border-[#dce3ec] bg-white p-5 lg:col-span-7 dark:border-[#223859] dark:bg-[#0f1d32]">
          <h2 className="font-display text-base font-bold">Recent Communications</h2>
          <div className="mt-3 divide-y divide-[#dce3ec] dark:divide-[#223859]">
            {communications.map((c) => (
              <div key={c.id} className="py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-semibold text-sm">{c.title}</div>
                  <div className="flex items-center gap-2 text-xs text-[#627d98]">
                    <span className="capitalize">{c.kind.replace('_', ' ')}</span>
                    <span>·</span>
                    <span>{c.createdAt}</span>
                    <a
                      href={buildWhatsAppLink(
                        institution.whatsappNumber,
                        `${institution.name} (ione flow) — ${c.title}\n\n${c.body}`
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-emerald-700 hover:underline dark:text-emerald-400"
                    >
                      <MessageCircle className="h-3 w-3" /> Share
                    </a>
                  </div>
                </div>
                <p className="mt-1 text-xs text-[#334e68] dark:text-[#cbd5e1]">{c.body}</p>
                {(c.className || c.subject || c.dueDate) && (
                  <div className="mt-1 text-[11px] text-[#627d98]">
                    {[c.className, c.subject, c.dueDate ? `Due ${c.dueDate}` : ''].filter(Boolean).join(' · ')}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Weekly Timetable */}
      <div className="rounded-2xl border border-[#dce3ec] bg-white p-5 dark:border-[#223859] dark:bg-[#0f1d32]">
        <h2 className="font-display text-base font-bold">Weekly Timetable</h2>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[600px] text-left text-xs">
            <thead className="border-b border-[#dce3ec] text-[#627d98] dark:border-[#223859]">
              <tr>
                <th className="py-2 pr-3">Day</th>
                <th className="py-2 pr-3">Period</th>
                <th className="py-2 pr-3">Class</th>
                <th className="py-2 pr-3">Subject</th>
                <th className="py-2 pr-3">Teacher</th>
                <th className="py-2">Room</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#dce3ec] dark:divide-[#223859]">
              {timetable.map((slot) => (
                <tr key={slot.id}>
                  <td className="py-2.5 pr-3 font-semibold">{slot.day}</td>
                  <td className="py-2.5 pr-3 font-mono">{slot.period}</td>
                  <td className="py-2.5 pr-3">{slot.className}</td>
                  <td className="py-2.5 pr-3">{slot.subject}</td>
                  <td className="py-2.5 pr-3">{slot.teacherName}</td>
                  <td className="py-2.5 font-mono">{slot.room}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
