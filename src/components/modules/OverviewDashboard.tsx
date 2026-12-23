import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowRight,
  CalendarCheck,
  GraduationCap,
  ReceiptIndianRupee,
  Users,
} from 'lucide-react';
import {
  AttendanceRecord,
  CommunicationItem,
  FeePayment,
  Institution,
  INSTITUTION_TYPE_META,
  Student,
  Teacher,
} from '../../types/erp';
import {computeAttendancePercentage, computeClassFeeReport, formatCurrencyINR} from '../../utils/erpLogic';
import {NavTabId} from '../SidebarShell';

interface OverviewDashboardProps {
  institution: Institution;
  students: Student[];
  teachers: Teacher[];
  attendance: AttendanceRecord[];
  payments: FeePayment[];
  communications: CommunicationItem[];
  onNavigate: (tab: NavTabId) => void;
}

export function OverviewDashboard({
  institution,
  students,
  teachers,
  attendance,
  payments,
  communications,
  onNavigate,
}: OverviewDashboardProps) {
  const activeStudents = students.filter((s) => s.status === 'active').length;
  const totalFeeExpected = students.reduce((acc, s) => acc + (Number(s.annualFeeDue) || 0), 0);
  const totalCollected = payments.reduce((acc, p) => {
    if (p.mode === 'refund') return acc - (Number(p.amount) || 0);
    return acc + (Number(p.amount) || 0) + (Number(p.lateFee) || 0) - (Number(p.discount) || 0);
  }, 0);
  const totalPending = Math.max(0, totalFeeExpected - totalCollected);
  const attendancePct = computeAttendancePercentage(attendance);

  const classFeeData = computeClassFeeReport(students, payments);

  const presentCount = attendance.filter((a) => a.status === 'present').length;
  const absentCount = attendance.filter((a) => a.status === 'absent').length;
  const otherCount = attendance.length - presentCount - absentCount;
  const attendancePie = [
    {name: 'Present', value: presentCount, color: '#16a34a'},
    {name: 'Absent', value: absentCount, color: '#dc2626'},
    {name: 'Late / Leave', value: otherCount, color: '#ea580c'},
  ].filter((d) => d.value > 0);

  const onboardingSteps = [
    {label: 'Institution profile', done: Boolean(institution.name && institution.address)},
    {label: 'UPI / bank settings', done: Boolean(institution.upiId || institution.accountNumber)},
    {label: 'Students enrolled', done: students.length > 0},
    {label: 'Teachers added', done: teachers.length > 0},
  ];
  const onboardingDone = onboardingSteps.filter((s) => s.done).length;

  const typeMeta = INSTITUTION_TYPE_META[institution.type] || INSTITUTION_TYPE_META.school;

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">{institution.name}</h1>
          <p className="mt-1 text-xs text-[#5f7a96] dark:text-[#94a3b8]">
            {typeMeta.label} · {typeMeta.cohortLabel} · Code {institution.code} · Session {institution.academicYear} · Plan{' '}
            <span className="capitalize">{institution.planId}</span> ({institution.status})
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onNavigate('students')}
            className="glass-btn-primary rounded-xl px-4 py-2 text-xs font-semibold whitespace-nowrap"
          >
            Add Student
          </button>
          <button
            type="button"
            onClick={() => onNavigate('pos_store')}
            className="glass-btn-secondary rounded-xl px-4 py-2 text-xs font-semibold whitespace-nowrap"
          >
            POS Counter
          </button>
          <button
            type="button"
            onClick={() => onNavigate('accounting')}
            className="glass-btn-secondary rounded-xl px-4 py-2 text-xs font-semibold whitespace-nowrap"
          >
            Accounting
          </button>
          <button
            type="button"
            onClick={() => onNavigate('fees')}
            className="glass-btn-secondary rounded-xl px-4 py-2 text-xs font-semibold whitespace-nowrap"
          >
            Collect Fee
          </button>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="glass-card rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[#5f7a96] dark:text-[#94a3b8]">
            <span>Active Students</span>
            <Users className="h-4 w-4 text-blue-600 dark:text-blue-400" />
          </div>
          <div className="mt-2 font-mono text-3xl font-bold tabular-nums">{activeStudents}</div>
          <div className="mt-1 text-xs text-[#5f7a96] dark:text-[#94a3b8]">
            Limit {institution.studentLimit} · {teachers.length} teachers
          </div>
        </div>

        <div className="glass-card rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[#5f7a96] dark:text-[#94a3b8]">
            <span>Attendance Rate</span>
            <CalendarCheck className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 font-mono text-3xl font-bold text-emerald-700 tabular-nums dark:text-emerald-400">
            {attendancePct}%
          </div>
          <div className="mt-1 text-xs text-[#5f7a96] dark:text-[#94a3b8]">
            {presentCount} present · {absentCount} absent today
          </div>
        </div>

        <div className="glass-card rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[#5f7a96] dark:text-[#94a3b8]">
            <span>Fees Collected</span>
            <ReceiptIndianRupee className="h-4 w-4 text-blue-600" />
          </div>
          <div className="mt-2 font-mono text-3xl font-bold text-blue-700 tabular-nums dark:text-blue-400">
            {formatCurrencyINR(totalCollected)}
          </div>
          <div className="mt-1 text-xs text-[#5f7a96] dark:text-[#94a3b8]">
            {payments.length} receipts recorded
          </div>
        </div>

        <div className="glass-card rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[#5f7a96] dark:text-[#94a3b8]">
            <span>Pending Dues</span>
            <GraduationCap className="h-4 w-4 text-orange-600" />
          </div>
          <div className="mt-2 font-mono text-3xl font-bold text-orange-600 tabular-nums dark:text-orange-400">
            {formatCurrencyINR(totalPending)}
          </div>
          <div className="mt-1 text-xs text-[#5f7a96] dark:text-[#94a3b8]">
            Of {formatCurrencyINR(totalFeeExpected)} annual target
          </div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-[#dce3ec] bg-white p-5 lg:col-span-8 dark:border-[#223859] dark:bg-[#0f1d32]">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="font-display text-base font-bold">Class-wise Fee Collection vs Pending</h2>
              <p className="text-xs text-[#627d98] dark:text-[#94a3b8]">Real-time totals from enrolled students &amp; payments</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('fees')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:underline dark:text-brand-300"
            >
              Details <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="h-64 w-full">
            {classFeeData.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-[#627d98]">
                Add students and fee payments to view class-wise analytics.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={classFeeData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.22} />
                  <XAxis dataKey="className" tick={{fontSize: 12, fill: '#94a3b8'}} />
                  <YAxis tick={{fontSize: 11, fill: '#94a3b8'}} />
                  <Tooltip
                    cursor={{fill: 'rgba(13, 148, 136, 0.08)'}}
                    contentStyle={{borderRadius: '12px', border: '1px solid #dce3ec', color: '#0b1f3a'}}
                    formatter={(value) => formatCurrencyINR(Number(value))}
                  />
                  <Bar dataKey="collected" name="Collected" fill="#2563eb" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="pending" name="Pending" fill="#f97316" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-[#dce3ec] bg-white p-5 lg:col-span-4 dark:border-[#223859] dark:bg-[#0f1d32]">
          <h2 className="font-display text-base font-bold">Today&apos;s Attendance Mix</h2>
          <p className="text-xs text-[#627d98] dark:text-[#94a3b8]">{attendance.length} student records logged</p>
          <div className="mt-2 h-48 w-full">
            {attendancePie.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-[#627d98]">
                No attendance marked yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={attendancePie} dataKey="value" nameKey="name" innerRadius={48} outerRadius={72} paddingAngle={3}>
                    {attendancePie.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
          <div className="flex flex-wrap justify-center gap-4 text-xs text-[#334e68] dark:text-[#cbd5e1]">
            <span className="text-emerald-700 dark:text-emerald-400">Present: {presentCount}</span>
            <span className="text-red-600 dark:text-red-400">Absent: {absentCount}</span>
            <span className="text-orange-600 dark:text-orange-400">Other: {otherCount}</span>
          </div>
        </div>
      </div>

      {/* Onboarding Progress + Recent Notices */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-[#dce3ec] bg-white p-5 lg:col-span-5 dark:border-[#223859] dark:bg-[#0f1d32]">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold">Onboarding Progress</h2>
            <span className="font-mono text-xs font-semibold text-brand-700 tabular-nums dark:text-brand-300">
              {onboardingDone}/{onboardingSteps.length} complete
            </span>
          </div>
          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#ebf0f5] dark:bg-[#162844]">
            <div
              className="h-full rounded-full bg-brand-700 transition-all"
              style={{width: `${(onboardingDone / onboardingSteps.length) * 100}%`}}
            />
          </div>
          <ul className="mt-4 divide-y divide-[#dce3ec] text-sm dark:divide-[#223859]">
            {onboardingSteps.map((st) => (
              <li key={st.label} className="flex items-center justify-between py-2.5">
                <span>{st.label}</span>
                <span className={`text-xs font-semibold ${st.done ? 'text-emerald-600' : 'text-orange-600'}`}>
                  {st.done ? 'Ready' : 'Pending'}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-2xl border border-[#dce3ec] bg-white p-5 lg:col-span-7 dark:border-[#223859] dark:bg-[#0f1d32]">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-base font-bold">Recent Notices &amp; Homework</h2>
            <button
              type="button"
              onClick={() => onNavigate('academics')}
              className="text-xs font-semibold text-brand-700 hover:underline dark:text-brand-300"
            >
              View All
            </button>
          </div>
          <div className="divide-y divide-[#dce3ec] dark:divide-[#223859]">
            {communications.slice(0, 4).map((item) => (
              <div key={item.id} className="py-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="font-medium text-sm">{item.title}</div>
                  <span className="shrink-0 text-xs text-[#627d98] capitalize dark:text-[#94a3b8]">
                    {item.kind.replace('_', ' ')} · {item.createdAt}
                  </span>
                </div>
                <p className="mt-1 text-xs text-[#334e68] line-clamp-2 dark:text-[#cbd5e1]">{item.body}</p>
              </div>
            ))}
            {communications.length === 0 && (
              <p className="py-6 text-center text-xs text-[#627d98]">No notices posted yet.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
