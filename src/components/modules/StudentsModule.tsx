import React, {useMemo, useState} from 'react';
import {Download, IdCard, Plus, Printer, Search, Trash2, Upload} from 'lucide-react';
import {BRAND_NAME, Institution, Student, Teacher} from '../../types/erp';
import {formatCurrencyINR, parseStudentsCsv} from '../../utils/erpLogic';

interface StudentsModuleProps {
  institution: Institution;
  students: Student[];
  teachers: Teacher[];
  onAddStudent: (student: Student) => Promise<void>;
  onBulkImportStudents: (rows: Student[]) => Promise<void>;
  onDeleteStudent: (studentId: string) => Promise<void>;
  onAddTeacher: (teacher: Teacher, initialPin: string) => Promise<void>;
}

export function StudentsModule({
  institution,
  students,
  teachers,
  onAddStudent,
  onBulkImportStudents,
  onDeleteStudent,
  onAddTeacher,
}: StudentsModuleProps) {
  const [subTab, setSubTab] = useState<'students' | 'teachers'>('students');
  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState('all');
  const [showAddForm, setShowAddForm] = useState(false);
  const [showTeacherForm, setShowTeacherForm] = useState(false);
  const [idCardStudent, setIdCardStudent] = useState<Student | null>(null);
  const [tcStudent, setTcStudent] = useState<Student | null>(null);
  const [notice, setNotice] = useState('');

  // Student form fields
  const [fullName, setFullName] = useState('');
  const [admissionNo, setAdmissionNo] = useState('');
  const [rollNo, setRollNo] = useState('');
  const [className, setClassName] = useState('Class 10');
  const [section, setSection] = useState('A');
  const [guardianName, setGuardianName] = useState('');
  const [guardianPhone, setGuardianPhone] = useState('');
  const [address, setAddress] = useState('');
  const [annualFeeDue, setAnnualFeeDue] = useState('32000');

  // Teacher form fields
  const [tEmpId, setTEmpId] = useState('');
  const [tName, setTName] = useState('');
  const [tPhone, setTPhone] = useState('');
  const [tDept, setTDept] = useState('Mathematics');
  const [tClasses, setTClasses] = useState('Class 10 - A');
  const [tSubjects, setTSubjects] = useState('Mathematics');
  const [tPin, setTPin] = useState('1234');

  const classes = useMemo(
    () => Array.from(new Set(students.map((s) => s.className))).sort(),
    [students]
  );

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter((s) => {
      if (classFilter !== 'all' && s.className !== classFilter) return false;
      if (!q) return true;
      return (
        s.fullName.toLowerCase().includes(q) ||
        s.admissionNo.toLowerCase().includes(q) ||
        s.guardianName.toLowerCase().includes(q)
      );
    });
  }, [students, search, classFilter]);

  const handleSubmitStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !guardianName.trim()) return;
    const student: Student = {
      id: `stu-${Date.now()}`,
      institutionId: institution.id,
      admissionNo: admissionNo.trim() || `ADM-${Math.floor(1000 + Math.random() * 9000)}`,
      rollNo: rollNo.trim() || String(students.length + 1).padStart(2, '0'),
      fullName: fullName.trim(),
      className: className.trim(),
      section: section.trim().toUpperCase(),
      academicYear: institution.academicYear,
      guardianName: guardianName.trim(),
      guardianPhone: guardianPhone.trim(),
      address: address.trim(),
      annualFeeDue: Math.max(0, Number(annualFeeDue) || 0),
      status: 'active',
      createdAt: new Date().toISOString().slice(0, 10),
    };
    await onAddStudent(student);
    setFullName('');
    setAdmissionNo('');
    setRollNo('');
    setGuardianName('');
    setGuardianPhone('');
    setAddress('');
    setShowAddForm(false);
    setNotice(`Admitted ${student.fullName}.`);
    setTimeout(() => setNotice(''), 3000);
  };

  const handleSubmitTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tName.trim() || !tEmpId.trim() || !/^\d{4}$|^\d{6}$/.test(tPin.trim())) {
      setNotice('Teacher PIN must be exactly 4 or 6 digits.');
      return;
    }
    const teacher: Teacher = {
      id: `tch-${Date.now()}`,
      institutionId: institution.id,
      employeeId: tEmpId.trim().toUpperCase(),
      fullName: tName.trim(),
      phone: tPhone.trim(),
      department: tDept.trim(),
      assignedClasses: tClasses.split(',').map((c) => c.trim()).filter(Boolean),
      assignedSubjects: tSubjects.split(',').map((s) => s.trim()).filter(Boolean),
      status: 'active',
      createdAt: new Date().toISOString().slice(0, 10),
    };
    await onAddTeacher(teacher, tPin.trim());
    setTEmpId('');
    setTName('');
    setTPhone('');
    setShowTeacherForm(false);
    setNotice(`Added ${teacher.fullName} with secure ID/PIN credentials.`);
    setTimeout(() => setNotice(''), 3500);
  };

  const handleExportCsv = () => {
    const header = 'FullName,AdmissionNo,RollNo,ClassName,Section,GuardianName,GuardianPhone,AnnualFee,Address\n';
    const body = filteredStudents
      .map(
        (s) =>
          `${s.fullName},${s.admissionNo},${s.rollNo},${s.className},${s.section},${s.guardianName},${s.guardianPhone},${s.annualFeeDue},${s.address.replace(/,/g, ' ')}`
      )
      .join('\n');
    const blob = new Blob([header + body], {type: 'text/csv;charset=utf-8;'});
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${institution.code}-students.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const parsed = parseStudentsCsv(text, institution.id, institution.academicYear);
    if (parsed.length > 0) {
      await onBulkImportStudents(parsed);
      setNotice(`Imported ${parsed.length} students from CSV.`);
      setTimeout(() => setNotice(''), 3500);
    } else {
      setNotice('No valid student rows found in CSV file.');
    }
    e.target.value = '';
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold">Students, Admissions &amp; Faculty</h1>
          <p className="mt-1 text-xs text-[#627d98] dark:text-[#94a3b8]">
            {students.length} students enrolled · {teachers.length} teaching staff · Bulk CSV import/export
          </p>
        </div>
        <div className="flex items-center gap-1 rounded-xl bg-[#ebf0f5] p-1 dark:bg-[#162844]">
          <button
            type="button"
            onClick={() => setSubTab('students')}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold ${
              subTab === 'students' ? 'bg-white text-brand-800 dark:bg-[#0f1d32] dark:text-brand-300' : 'text-[#334e68] dark:text-[#cbd5e1]'
            }`}
          >
            Students ({students.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('teachers')}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold ${
              subTab === 'teachers' ? 'bg-white text-brand-800 dark:bg-[#0f1d32] dark:text-brand-300' : 'text-[#334e68] dark:text-[#cbd5e1]'
            }`}
          >
            Teachers ({teachers.length})
          </button>
        </div>
      </div>

      {notice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-medium text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300">
          {notice}
        </div>
      )}

      {subTab === 'students' && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-1 flex-wrap items-center gap-2">
              <div className="relative min-w-[220px] flex-1 max-w-sm">
                <Search className="absolute top-2.5 left-3 h-4 w-4 text-[#627d98]" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search student, admission no, parent..."
                  className="w-full rounded-xl border border-[#dce3ec] bg-white py-2 pr-3 pl-9 text-sm outline-none focus:border-brand-600 dark:border-[#223859] dark:bg-[#0f1d32]"
                />
              </div>
              <select
                value={classFilter}
                aria-label="Filter by class"
                onChange={(e) => setClassFilter(e.target.value)}
                className="rounded-xl border border-[#dce3ec] bg-white px-3 py-2 text-xs font-medium dark:border-[#223859] dark:bg-[#0f1d32]"
              >
                <option value="all">All Classes</option>
                {classes.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#dce3ec] bg-white px-3 py-2 text-xs font-semibold hover:bg-[#ebf0f5] dark:border-[#223859] dark:bg-[#0f1d32]">
                <Upload className="h-3.5 w-3.5" /> Import CSV
                <input type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => void handleImportFile(e)} />
              </label>
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#dce3ec] bg-white px-3 py-2 text-xs font-semibold hover:bg-[#ebf0f5] dark:border-[#223859] dark:bg-[#0f1d32]"
              >
                <Download className="h-3.5 w-3.5" /> Export CSV
              </button>
              <button
                type="button"
                onClick={() => setShowAddForm((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-brand-700 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-800"
              >
                <Plus className="h-3.5 w-3.5" /> New Admission
              </button>
            </div>
          </div>

          {showAddForm && (
            <form
              onSubmit={handleSubmitStudent}
              className="grid gap-3 rounded-2xl border border-brand-200 bg-white p-5 sm:grid-cols-3 dark:border-brand-800 dark:bg-[#0f1d32]"
            >
              <input value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Student full name *" required className="rounded-lg border border-[#dce3ec] bg-[#f3f5f8] px-3 py-2 text-sm dark:border-[#223859] dark:bg-[#162844]" />
              <input value={admissionNo} onChange={(e) => setAdmissionNo(e.target.value)} placeholder="Admission no (auto if blank)" className="rounded-lg border border-[#dce3ec] bg-[#f3f5f8] px-3 py-2 text-sm dark:border-[#223859] dark:bg-[#162844]" />
              <input value={rollNo} onChange={(e) => setRollNo(e.target.value)} placeholder="Roll number" className="rounded-lg border border-[#dce3ec] bg-[#f3f5f8] px-3 py-2 text-sm dark:border-[#223859] dark:bg-[#162844]" />
              <input value={className} onChange={(e) => setClassName(e.target.value)} placeholder="Class (e.g. Class 10) *" required className="rounded-lg border border-[#dce3ec] bg-[#f3f5f8] px-3 py-2 text-sm dark:border-[#223859] dark:bg-[#162844]" />
              <input value={section} onChange={(e) => setSection(e.target.value)} placeholder="Section (e.g. A) *" required className="rounded-lg border border-[#dce3ec] bg-[#f3f5f8] px-3 py-2 text-sm dark:border-[#223859] dark:bg-[#162844]" />
              <input type="number" min={0} value={annualFeeDue} onChange={(e) => setAnnualFeeDue(e.target.value)} placeholder="Annual fee (₹)" className="rounded-lg border border-[#dce3ec] bg-[#f3f5f8] px-3 py-2 text-sm font-mono dark:border-[#223859] dark:bg-[#162844]" />
              <input value={guardianName} onChange={(e) => setGuardianName(e.target.value)} placeholder="Parent / guardian name *" required className="rounded-lg border border-[#dce3ec] bg-[#f3f5f8] px-3 py-2 text-sm dark:border-[#223859] dark:bg-[#162844]" />
              <input value={guardianPhone} onChange={(e) => setGuardianPhone(e.target.value)} placeholder="Parent WhatsApp / phone *" required className="rounded-lg border border-[#dce3ec] bg-[#f3f5f8] px-3 py-2 text-sm dark:border-[#223859] dark:bg-[#162844]" />
              <input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Residential address" className="rounded-lg border border-[#dce3ec] bg-[#f3f5f8] px-3 py-2 text-sm dark:border-[#223859] dark:bg-[#162844]" />
              <div className="flex gap-2 sm:col-span-3">
                <button type="submit" className="rounded-lg bg-brand-700 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-800">
                  Save Admission
                </button>
                <button type="button" onClick={() => setShowAddForm(false)} className="rounded-lg border border-[#dce3ec] px-4 py-2 text-xs font-medium dark:border-[#223859]">
                  Cancel
                </button>
              </div>
            </form>
          )}

          <div className="overflow-x-auto rounded-2xl border border-[#dce3ec] bg-white dark:border-[#223859] dark:bg-[#0f1d32]">
            <table className="w-full min-w-[780px] text-left text-xs">
              <thead className="border-b border-[#dce3ec] text-[#627d98] dark:border-[#223859] dark:text-[#94a3b8]">
                <tr>
                  <th className="px-4 py-3">Admission No</th>
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3">Class / Sec</th>
                  <th className="px-4 py-3">Parent Contact</th>
                  <th className="px-4 py-3 text-right">Annual Fee</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Documents</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#dce3ec] dark:divide-[#223859]">
                {filteredStudents.map((s) => (
                  <tr key={s.id} className="hover:bg-[#f3f5f8] dark:hover:bg-[#162844]">
                    <td className="px-4 py-3 font-mono font-medium">{s.admissionNo}</td>
                    <td className="px-4 py-3 font-semibold">{s.fullName}</td>
                    <td className="px-4 py-3">{s.className} - {s.section} · Roll {s.rollNo}</td>
                    <td className="px-4 py-3">
                      <div>{s.guardianName}</div>
                      <div className="font-mono text-[11px] text-[#627d98]">{s.guardianPhone}</div>
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">{formatCurrencyINR(s.annualFeeDue)}</td>
                    <td className="px-4 py-3 capitalize text-emerald-700 dark:text-emerald-400">{s.status}</td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setIdCardStudent(s)}
                          title="ID Card"
                          aria-label={`View ID card for ${s.fullName}`}
                          className="rounded-lg border border-[#dce3ec] px-2 py-1 text-[11px] font-medium hover:bg-[#ebf0f5] dark:border-[#223859]"
                        >
                          <IdCard className="inline h-3.5 w-3.5" /> ID
                        </button>
                        <button
                          type="button"
                          onClick={() => setTcStudent(s)}
                          aria-label={`View transfer certificate for ${s.fullName}`}
                          className="rounded-lg border border-[#dce3ec] px-2 py-1 text-[11px] font-medium hover:bg-[#ebf0f5] dark:border-[#223859]"
                        >
                          TC
                        </button>
                        <button
                          type="button"
                          onClick={() => void onDeleteStudent(s.id)}
                          aria-label={`Delete ${s.fullName}`}
                          className="rounded-lg p-1 text-[#627d98] hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredStudents.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-[#627d98]">
                      No students match this filter. Click New Admission to enroll your first student.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}

      {subTab === 'teachers' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setShowTeacherForm((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand-700 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-800"
            >
              <Plus className="h-3.5 w-3.5" /> Add Teacher &amp; PIN
            </button>
          </div>
          {showTeacherForm && (
            <form
              onSubmit={handleSubmitTeacher}
              className="grid gap-3 rounded-2xl border border-brand-200 bg-white p-5 sm:grid-cols-3 dark:border-brand-800 dark:bg-[#0f1d32]"
            >
              <input value={tEmpId} onChange={(e) => setTEmpId(e.target.value.toUpperCase())} placeholder="Employee ID (e.g. TCH-104) *" required className="rounded-lg border border-[#dce3ec] bg-[#f3f5f8] px-3 py-2 text-sm font-mono dark:border-[#223859] dark:bg-[#162844]" />
              <input value={tName} onChange={(e) => setTName(e.target.value)} placeholder="Teacher full name *" required className="rounded-lg border border-[#dce3ec] bg-[#f3f5f8] px-3 py-2 text-sm dark:border-[#223859] dark:bg-[#162844]" />
              <input value={tPhone} onChange={(e) => setTPhone(e.target.value)} placeholder="Phone number" className="rounded-lg border border-[#dce3ec] bg-[#f3f5f8] px-3 py-2 text-sm dark:border-[#223859] dark:bg-[#162844]" />
              <input value={tDept} onChange={(e) => setTDept(e.target.value)} placeholder="Department" className="rounded-lg border border-[#dce3ec] bg-[#f3f5f8] px-3 py-2 text-sm dark:border-[#223859] dark:bg-[#162844]" />
              <input value={tClasses} onChange={(e) => setTClasses(e.target.value)} placeholder="Assigned classes (comma-separated)" className="rounded-lg border border-[#dce3ec] bg-[#f3f5f8] px-3 py-2 text-sm dark:border-[#223859] dark:bg-[#162844]" />
              <input value={tSubjects} onChange={(e) => setTSubjects(e.target.value)} placeholder="Assigned subjects (comma-separated)" className="rounded-lg border border-[#dce3ec] bg-[#f3f5f8] px-3 py-2 text-sm dark:border-[#223859] dark:bg-[#162844]" />
              <input value={tPin} onChange={(e) => setTPin(e.target.value.replace(/\D/g, ''))} maxLength={6} placeholder="4 or 6 digit PIN *" required className="rounded-lg border border-[#dce3ec] bg-[#f3f5f8] px-3 py-2 font-mono text-sm dark:border-[#223859] dark:bg-[#162844]" />
              <div className="flex items-center gap-2 sm:col-span-2">
                <button type="submit" className="rounded-lg bg-brand-700 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-800">
                  Save Teacher (scrypt-hashed PIN)
                </button>
                <button type="button" onClick={() => setShowTeacherForm(false)} className="rounded-lg border border-[#dce3ec] px-4 py-2 text-xs dark:border-[#223859]">
                  Cancel
                </button>
              </div>
            </form>
          )}
          <div className="overflow-x-auto rounded-2xl border border-[#dce3ec] bg-white dark:border-[#223859] dark:bg-[#0f1d32]">
            <table className="w-full min-w-[640px] text-left text-xs">
              <thead className="border-b border-[#dce3ec] text-[#627d98] dark:border-[#223859]">
                <tr>
                  <th className="px-4 py-3">Employee ID</th>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Department</th>
                  <th className="px-4 py-3">Assigned Classes</th>
                  <th className="px-4 py-3">Assigned Subjects</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#dce3ec] dark:divide-[#223859]">
                {teachers.map((t) => (
                  <tr key={t.id}>
                    <td className="px-4 py-3 font-mono font-semibold">{t.employeeId}</td>
                    <td className="px-4 py-3 font-medium">{t.fullName}</td>
                    <td className="px-4 py-3">{t.department}</td>
                    <td className="px-4 py-3">{t.assignedClasses.join(', ')}</td>
                    <td className="px-4 py-3">{t.assignedSubjects.join(', ')}</td>
                    <td className="px-4 py-3 capitalize text-emerald-600">{t.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Printable Student ID Card Modal */}
      {idCardStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="print-only-surface w-full max-w-sm rounded-2xl border border-[#dce3ec] bg-white p-6 text-[#0b1f3a]">
            <div className="border-b border-brand-200 pb-3 text-center">
              <div className="font-display text-lg font-bold text-brand-800">{institution.name}</div>
              <div className="text-xs text-[#627d98]">Student Identity Card · {institution.academicYear}</div>
            </div>
            <div className="mt-4 space-y-2 text-xs">
              <div className="flex justify-between"><span className="text-[#627d98]">Name</span><span className="font-bold">{idCardStudent.fullName}</span></div>
              <div className="flex justify-between"><span className="text-[#627d98]">Admission No</span><span className="font-mono font-semibold">{idCardStudent.admissionNo}</span></div>
              <div className="flex justify-between"><span className="text-[#627d98]">Class / Section</span><span>{idCardStudent.className} - {idCardStudent.section}</span></div>
              <div className="flex justify-between"><span className="text-[#627d98]">Roll No</span><span className="font-mono">{idCardStudent.rollNo}</span></div>
              <div className="flex justify-between"><span className="text-[#627d98]">Guardian</span><span>{idCardStudent.guardianName}</span></div>
              <div className="flex justify-between"><span className="text-[#627d98]">Emergency</span><span className="font-mono">{idCardStudent.guardianPhone}</span></div>
            </div>
            <div className="mt-6 flex items-end justify-between border-t border-dashed border-[#d8d2ee] pt-3 text-[11px] text-[#627d98]">
              <span>Powered by {BRAND_NAME}</span>
              <span>Authorized Signatory</span>
            </div>
            <div className="no-print mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1 rounded-lg bg-brand-700 px-3 py-1.5 text-xs font-semibold text-white">
                <Printer className="h-3.5 w-3.5" /> Print
              </button>
              <button type="button" onClick={() => setIdCardStudent(null)} className="rounded-lg border border-[#dce3ec] px-3 py-1.5 text-xs">
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Printable Transfer Certificate Modal */}
      {tcStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="print-only-surface w-full max-w-lg rounded-2xl border border-[#dce3ec] bg-white p-8 text-[#0b1f3a]">
            <div className="border-b-2 border-brand-700 pb-4 text-center">
              <h2 className="font-display text-xl font-bold text-brand-800">{institution.name}</h2>
              <p className="text-xs text-[#627d98]">{institution.address}</p>
              <div className="mt-2 font-display text-sm font-bold tracking-wide">TRANSFER CERTIFICATE</div>
            </div>
            <p className="mt-6 text-sm leading-relaxed">
              This is to certify that <strong>{tcStudent.fullName}</strong> (Admission No.{' '}
              <span className="font-mono">{tcStudent.admissionNo}</span>), ward of{' '}
              <strong>{tcStudent.guardianName}</strong>, was enrolled in{' '}
              <strong>{tcStudent.className} - {tcStudent.section}</strong> during academic session{' '}
              <strong>{institution.academicYear}</strong>. Conduct and character have been satisfactory.
            </p>
            <div className="mt-10 flex items-end justify-between text-xs text-[#334e68]">
              <div>Date: {new Date().toISOString().slice(0, 10)}<br />Issued via {BRAND_NAME}</div>
              <div className="border-t border-[#0b1f3a] pt-1">Principal / Authorized Signature</div>
            </div>
            <div className="no-print mt-6 flex justify-end gap-2">
              <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1 rounded-lg bg-brand-700 px-3 py-1.5 text-xs font-semibold text-white">
                <Printer className="h-3.5 w-3.5" /> Print PDF
              </button>
              <button type="button" onClick={() => setTcStudent(null)} className="rounded-lg border border-[#dce3ec] px-3 py-1.5 text-xs">
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
