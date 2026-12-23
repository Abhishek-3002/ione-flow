import React, {useState} from 'react';
import {
  Building2,
  Check,
  ExternalLink,
  GraduationCap,
  KeyRound,
  Moon,
  ShieldCheck,
  Sun,
  UserCheck,
} from 'lucide-react';
import {
  AuthSession,
  BRAND_NAME,
  BRAND_OWNER,
  Institution,
  InstitutionType,
  IONE_ERP_URL,
  PlatformSettings,
  SUBSCRIPTION_PLANS,
  UserRole,
} from '../types/erp';
import {formatCurrencyINR} from '../utils/erpLogic';
import {PWAInstallButton} from './SidebarShell';
import {BrandLogo} from './BrandLogo';
import {SupportContactStrip} from './SupportContactStrip';

interface AuthPortalProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  platformSettings: PlatformSettings;
  authBusy: boolean;
  authError: string;
  onGoogleSignIn: () => Promise<void>;
  onTeacherLogin: (institutionCode: string, employeeId: string, pin: string) => Promise<void>;
  onRegisterInstitution: (payload: {
    name: string;
    type: InstitutionType;
    code: string;
    ownerName: string;
    email: string;
    phone: string;
    address: string;
    academicYear: string;
    upiId: string;
  }) => Promise<void>;
  onEnterSandbox: (role: Exclude<UserRole, 'super_admin' | 'teacher'>) => void;
  currentFirebaseUser: {uid: string; email: string; displayName: string; emailVerified: boolean} | null;
  existingInstitution: Institution | null;
}

export function AuthPortal({
  theme,
  onToggleTheme,
  platformSettings,
  authBusy,
  authError,
  onGoogleSignIn,
  onTeacherLogin,
  onRegisterInstitution,
  onEnterSandbox,
  currentFirebaseUser,
  existingInstitution,
}: AuthPortalProps) {
  const [entryMode, setEntryMode] = useState<'portal' | 'teacher' | 'register'>('portal');
  const [instCode, setInstCode] = useState('IONE-DEMO');
  const [empId, setEmpId] = useState('TCH-101');
  const [pin, setPin] = useState('');
  const [localError, setLocalError] = useState('');

  // Registration form
  const [regName, setRegName] = useState('');
  const [regType, setRegType] = useState<InstitutionType>('school');
  const [regCode, setRegCode] = useState('');
  const [regOwner, setRegOwner] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regAddress, setRegAddress] = useState('');
  const [regYear, setRegYear] = useState('2026-27');
  const [regUpi, setRegUpi] = useState('');

  const handleTeacherSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError('');
    if (!instCode.trim() || !empId.trim() || !/^\d{4}$|^\d{6}$/.test(pin.trim())) {
      setLocalError('Enter institution code, teacher ID, and a 4 or 6 digit PIN.');
      return;
    }
    await onTeacherLogin(instCode.trim(), empId.trim(), pin.trim());
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError('');
    const normalizedCode = regCode.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
    if (regName.trim().length < 2 || normalizedCode.length < 2 || !regEmail.trim() || !regOwner.trim()) {
      setLocalError('Please complete institution name, code, owner name, and email.');
      return;
    }
    await onRegisterInstitution({
      name: regName.trim(),
      type: regType,
      code: normalizedCode,
      ownerName: regOwner.trim(),
      email: regEmail.trim(),
      phone: regPhone.trim(),
      address: regAddress.trim(),
      academicYear: regYear.trim() || '2026-27',
      upiId: regUpi.trim(),
    });
  };

  const displayError = localError || authError;

  return (
    <div className="min-h-screen text-[#0b1f3a] dark:text-[#f1f5f9]">
      {/* Strict 3-zone Frosted Glass Top Bar */}
      <header className="glass-header sticky top-0 z-30">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-4 py-3.5 lg:px-8">
          <a href="#top" className="flex items-center shrink-0">
            <BrandLogo variant="full" size="md" />
          </a>

          <nav className="hidden items-center gap-6 text-sm font-medium text-[#334e68] md:flex dark:text-[#cbd5e1]">
            <a href="#access" className="hover:text-[#0b1f3a] whitespace-nowrap shrink-0 dark:hover:text-white">
              Access
            </a>
            <a href="#modules" className="hover:text-[#0b1f3a] whitespace-nowrap shrink-0 dark:hover:text-white">
              Modules
            </a>
            <a href="#pricing" className="hover:text-[#0b1f3a] whitespace-nowrap shrink-0 dark:hover:text-white">
              Pricing
            </a>
            <a href="#offline" className="hover:text-[#0b1f3a] whitespace-nowrap shrink-0 dark:hover:text-white">
              Desktop &amp; App
            </a>
          </nav>

          <a
            href={IONE_ERP_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="glass-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0"
          >
            IONE ERP
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </header>

      {/* Hero Split */}
      <section id="top" className="mx-auto grid max-w-7xl items-stretch gap-8 px-4 py-10 lg:grid-cols-12 lg:px-8 lg:py-14">
        <div className="flex flex-col justify-between gap-6 lg:col-span-6">
          <div>
            <p className="text-xs font-semibold tracking-wide text-blue-600 dark:text-blue-400">
              {BRAND_OWNER} · Schools, Colleges &amp; Coaching Centers
            </p>
            <h1 className="mt-3 max-w-xl font-display text-4xl leading-tight font-extrabold tracking-tight text-balance lg:text-5xl">
              Run schools, colleges and coaching centers cleanly in {BRAND_NAME}.
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-[#334e68] dark:text-[#cbd5e1]">
              One isolated workspace per institution for admissions, batches, attendance, fee collection, offline store POS, double-entry accounting, and marksheets — engineered to stay usable even offline.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <a
                href="#access"
                className="glass-btn-primary rounded-xl px-5 py-2.5 text-sm font-semibold whitespace-nowrap"
              >
                Open Workspace
              </a>
              <PWAInstallButton />
              <button
                type="button"
                onClick={onToggleTheme}
                aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#dce3ec] bg-white px-3.5 py-2.5 text-xs font-medium text-[#334e68] hover:bg-[#ebf0f5] dark:border-[#223859] dark:bg-[#0f1d32] dark:text-[#cbd5e1]"
              >
                {theme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
                {theme === 'dark' ? 'Light' : 'Dark'}
              </button>
            </div>
          </div>

          <div className="relative overflow-hidden rounded-2xl border border-[#dce3ec] dark:border-[#223859]">
            <img
              src="/src/assets/images/hero_campus_erp_1798050217085.jpg"
              alt="Modern school and college campus using ione flow"
              referrerPolicy="no-referrer"
              className="h-56 w-full object-cover lg:h-64"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0b1f3a]/80 via-[#0b1f3a]/20 to-transparent" />
            <div className="absolute right-4 bottom-4 left-4 flex items-end justify-between gap-4 text-white">
              <div>
                <div className="font-display text-sm font-semibold">Strict tenant isolation</div>
                <div className="text-xs text-white/80">
                  Separate students, staff, fees, UPI settings, and backup archives per institution.
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Frosted Glass Access Card */}
        <div
          id="access"
          className="glass-card flex flex-col rounded-2xl p-6 lg:col-span-6 lg:p-8"
        >
          <div className="flex flex-wrap items-center gap-1 rounded-xl bg-blue-50/80 p-1 backdrop-blur-sm dark:bg-[#162844]/80">
            {(
              [
                {id: 'portal', label: 'Google / Roles'},
                {id: 'teacher', label: 'Teacher ID & PIN'},
                {id: 'register', label: 'New Institution'},
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setEntryMode(tab.id);
                  setLocalError('');
                }}
                className={`flex-1 rounded-lg px-3 py-2 text-xs font-semibold transition whitespace-nowrap ${
                  entryMode === tab.id
                    ? 'bg-white text-brand-800 shadow-xs dark:bg-[#0f1d32] dark:text-brand-300'
                    : 'text-[#334e68] hover:text-[#0b1f3a] dark:text-[#cbd5e1]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {displayError && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300"
            >
              {displayError}
            </div>
          )}

          {entryMode === 'portal' && (
            <div className="mt-6 flex flex-1 flex-col justify-between gap-6">
              <div className="space-y-4">
                <div>
                  <h2 className="font-display text-xl font-bold">Sign in to {BRAND_NAME}</h2>
                  <p className="mt-1 text-sm text-[#334e68] dark:text-[#cbd5e1]">
                    Use Google Sign-In for Institution Admin, staff, student/parent portals, and exclusive Super Admin access.
                  </p>
                </div>

                <button
                  type="button"
                  disabled={authBusy}
                  onClick={() => void onGoogleSignIn()}
                  className="glass-btn-primary flex w-full items-center justify-center gap-2.5 rounded-xl px-4 py-3 text-sm font-semibold disabled:opacity-60"
                >
                  <ShieldCheck className="h-4 w-4" />
                  {authBusy ? 'Connecting to Firebase...' : 'Continue with Google'}
                </button>

                {currentFirebaseUser && !existingInstitution && (
                  <p className="rounded-xl bg-brand-50 px-3.5 py-2.5 text-xs text-brand-800 dark:bg-brand-900/30 dark:text-brand-200">
                    Signed in as {currentFirebaseUser.email}. Switch to <strong>New Institution</strong> to launch your 7-day trial workspace.
                  </p>
                )}

                <div className="border-t border-[#dce3ec] pt-5 dark:border-[#223859]">
                  <div className="text-xs font-semibold text-[#334e68] dark:text-[#cbd5e1]">
                    Explore offline sandbox workspace (no real customer data)
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {(
                      [
                        {role: 'school_admin', label: 'School Admin', icon: Building2},
                        {role: 'accountant', label: 'Accountant', icon: UserCheck},
                        {role: 'receptionist', label: 'Receptionist', icon: UserCheck},
                        {role: 'student', label: 'Student Portal', icon: GraduationCap},
                        {role: 'parent', label: 'Parent Portal', icon: UserCheck},
                      ] as const
                    ).map((opt) => {
                      const Icon = opt.icon;
                      return (
                        <button
                          key={opt.role}
                          type="button"
                          onClick={() => onEnterSandbox(opt.role)}
                          className="flex items-center justify-center gap-1.5 rounded-xl border border-[#dce3ec] bg-[#f3f5f8] px-3 py-2 text-xs font-medium text-[#0b1f3a] transition hover:border-brand-400 hover:bg-brand-50 whitespace-nowrap dark:border-[#223859] dark:bg-[#162844] dark:text-[#f1f5f9] dark:hover:border-brand-600"
                        >
                          <Icon className="h-3.5 w-3.5 text-brand-700 dark:text-brand-300" />
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="text-xs text-[#627d98] dark:text-[#94a3b8]">
                Super Admin controls are locked at the database rule layer exclusively to the verified platform owner account.
              </div>
            </div>
          )}

          {entryMode === 'teacher' && (
            <form onSubmit={handleTeacherSubmit} className="mt-6 flex flex-1 flex-col justify-between gap-4">
              <div className="space-y-4">
                <div>
                  <h2 className="font-display text-xl font-bold">Teacher ID &amp; PIN Sign-In</h2>
                  <p className="mt-1 text-sm text-[#334e68] dark:text-[#cbd5e1]">
                    No Gmail account needed. Sign in with your institution code, employee ID, and 4 or 6 digit PIN to mark QR attendance and manage assigned classes.
                  </p>
                </div>

                <div>
                  <label htmlFor="t-code" className="block text-xs font-medium text-[#334e68] dark:text-[#cbd5e1]">
                    Institution Code
                  </label>
                  <input
                    id="t-code"
                    value={instCode}
                    onChange={(e) => setInstCode(e.target.value.toUpperCase())}
                    placeholder="e.g. IONE-DEMO"
                    className="mt-1 w-full rounded-xl border border-[#dce3ec] bg-[#f3f5f8] px-3.5 py-2.5 text-sm outline-none focus:border-brand-600 dark:border-[#223859] dark:bg-[#162844]"
                    required
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="t-emp" className="block text-xs font-medium text-[#334e68] dark:text-[#cbd5e1]">
                      Teacher / Employee ID
                    </label>
                    <input
                      id="t-emp"
                      value={empId}
                      onChange={(e) => setEmpId(e.target.value.toUpperCase())}
                      placeholder="e.g. TCH-101"
                      className="mt-1 w-full rounded-xl border border-[#dce3ec] bg-[#f3f5f8] px-3.5 py-2.5 text-sm outline-none focus:border-brand-600 dark:border-[#223859] dark:bg-[#162844]"
                      required
                    />
                  </div>
                  <div>
                    <label htmlFor="t-pin" className="block text-xs font-medium text-[#334e68] dark:text-[#cbd5e1]">
                      4 or 6 Digit PIN
                    </label>
                    <input
                      id="t-pin"
                      type="password"
                      inputMode="numeric"
                      maxLength={6}
                      value={pin}
                      onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
                      placeholder="••••"
                      className="mt-1 w-full rounded-xl border border-[#dce3ec] bg-[#f3f5f8] px-3.5 py-2.5 text-sm font-mono outline-none focus:border-brand-600 dark:border-[#223859] dark:bg-[#162844]"
                      required
                    />
                  </div>
                </div>

                <p className="rounded-xl bg-[#ebf0f5] px-3.5 py-2.5 text-xs text-[#334e68] dark:bg-[#162844] dark:text-[#cbd5e1]">
                  Sandbox Teacher credentials: Code <span className="font-mono font-semibold">IONE-DEMO</span> · ID{' '}
                  <span className="font-mono font-semibold">TCH-101</span> · PIN{' '}
                  <span className="font-mono font-semibold">1234</span>
                </p>
              </div>

              <button
                type="submit"
                disabled={authBusy}
                className="glass-btn-primary inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold disabled:opacity-60"
              >
                <KeyRound className="h-4 w-4" />
                {authBusy ? 'Verifying PIN...' : 'Open Teacher Dashboard'}
              </button>
            </form>
          )}

          {entryMode === 'register' && (
            <form onSubmit={handleRegisterSubmit} className="mt-5 space-y-3">
              <div>
                <h2 className="font-display text-xl font-bold">Register Institution (7-Day Trial)</h2>
                <p className="mt-0.5 text-xs text-[#334e68] dark:text-[#cbd5e1]">
                  Creates an isolated tenant workspace with academic defaults. Sign in with Google first to save directly to cloud Firestore.
                </p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  value={regName}
                  onChange={(e) => setRegName(e.target.value)}
                  placeholder="School or college name *"
                  className="rounded-xl border border-[#dce3ec] bg-[#f3f5f8] px-3 py-2 text-sm outline-none focus:border-brand-600 dark:border-[#223859] dark:bg-[#162844]"
                  required
                />
                <select
                  value={regType}
                  onChange={(e) => setRegType(e.target.value as InstitutionType)}
                  aria-label="Institution type"
                  className="rounded-xl border border-[#dce3ec] bg-[#f3f5f8] px-3 py-2 text-sm outline-none focus:border-brand-600 dark:border-[#223859] dark:bg-[#162844]"
                >
                  <option value="school">School (K-12)</option>
                  <option value="college">College</option>
                  <option value="coaching">Coaching Center</option>
                  <option value="university">University</option>
                  <option value="institute">Institute / Academy</option>
                </select>
                <input
                  value={regCode}
                  onChange={(e) => setRegCode(e.target.value.toUpperCase())}
                  placeholder="Unique Code (e.g. DPS-PUNE) *"
                  className="rounded-xl border border-[#dce3ec] bg-[#f3f5f8] px-3 py-2 text-sm font-mono outline-none focus:border-brand-600 dark:border-[#223859] dark:bg-[#162844]"
                  required
                />
                <input
                  value={regOwner}
                  onChange={(e) => setRegOwner(e.target.value)}
                  placeholder="Admin / Owner name *"
                  className="rounded-xl border border-[#dce3ec] bg-[#f3f5f8] px-3 py-2 text-sm outline-none focus:border-brand-600 dark:border-[#223859] dark:bg-[#162844]"
                  required
                />
                <input
                  type="email"
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  placeholder="Official email *"
                  className="rounded-xl border border-[#dce3ec] bg-[#f3f5f8] px-3 py-2 text-sm outline-none focus:border-brand-600 dark:border-[#223859] dark:bg-[#162844]"
                  required
                />
                <input
                  value={regPhone}
                  onChange={(e) => setRegPhone(e.target.value)}
                  placeholder="Mobile / WhatsApp number"
                  className="rounded-xl border border-[#dce3ec] bg-[#f3f5f8] px-3 py-2 text-sm outline-none focus:border-brand-600 dark:border-[#223859] dark:bg-[#162844]"
                />
                <input
                  value={regYear}
                  onChange={(e) => setRegYear(e.target.value)}
                  placeholder="Academic year (2026-27)"
                  className="rounded-xl border border-[#dce3ec] bg-[#f3f5f8] px-3 py-2 text-sm outline-none focus:border-brand-600 dark:border-[#223859] dark:bg-[#162844]"
                />
                <input
                  value={regUpi}
                  onChange={(e) => setRegUpi(e.target.value)}
                  placeholder="Institution UPI ID (optional)"
                  className="rounded-xl border border-[#dce3ec] bg-[#f3f5f8] px-3 py-2 text-sm outline-none focus:border-brand-600 dark:border-[#223859] dark:bg-[#162844]"
                />
              </div>
              <input
                value={regAddress}
                onChange={(e) => setRegAddress(e.target.value)}
                placeholder="Campus address"
                className="w-full rounded-xl border border-[#dce3ec] bg-[#f3f5f8] px-3 py-2 text-sm outline-none focus:border-brand-600 dark:border-[#223859] dark:bg-[#162844]"
              />
              <button
                type="submit"
                disabled={authBusy}
                className="glass-btn-primary w-full rounded-xl px-4 py-2.5 text-sm font-semibold disabled:opacity-60"
              >
                {authBusy ? 'Creating Workspace...' : 'Create 7-Day Trial Workspace'}
              </button>
            </form>
          )}
        </div>
      </section>

      {/* Core Modules Strip */}
      <section id="modules" className="mx-auto max-w-7xl px-4 py-12 lg:px-8">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-bold">Everything inside {BRAND_NAME}</h2>
            <p className="mt-1 text-sm text-[#334e68] dark:text-[#cbd5e1]">
              Purpose-built workflows for every department and stakeholder.
            </p>
          </div>
        </div>
        <div className="grid gap-6 md:grid-cols-3">
          {[
            {
              title: '01. POS Counter & Offline Store',
              body: 'Physical counter billing with barcode/SKU search, split cash/UPI/card payments, optional GST, stock alerts, suppliers, and thermal/A4 receipts.',
            },
            {
              title: '02. Double-Entry Accounting',
              body: 'Chart of Accounts, balanced Journal Entries (Dr = Cr enforced), Vouchers, Trial Balance, P&L, Balance Sheet, and reversal-only audit safety.',
            },
            {
              title: '03. Academics, Fees & Support',
              body: 'Tailored workflows for Schools, Colleges & Coaching Centers with PDF Studio, Teacher ID/PIN login, offline sync, and IONE Support.',
            },
          ].map((card) => (
            <div
              key={card.title}
              className="glass-card rounded-2xl p-6 transition hover:-translate-y-0.5"
            >
              <h3 className="font-display text-base font-bold">{card.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#334e68] dark:text-[#cbd5e1]">{card.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Subscription Pricing Plans */}
      <section id="pricing" className="mx-auto max-w-7xl px-4 py-12 lg:px-8">
        <div className="mb-8">
          <h2 className="font-display text-2xl font-bold">Transparent subscription plans</h2>
          <p className="mt-1 text-sm text-[#334e68] dark:text-[#cbd5e1]">
            Every new institution starts with a 7-day free trial. Extra-student pricing is configured dynamically by {BRAND_OWNER} ({formatCurrencyINR(platformSettings.extraStudentPriceMonthly)}/student monthly or {formatCurrencyINR(platformSettings.extraStudentPriceYearly)}/student yearly).
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {SUBSCRIPTION_PLANS.map((plan) => (
            <div
              key={plan.id}
              className={`glass-card flex flex-col rounded-2xl p-5 transition hover:-translate-y-0.5 ${
                plan.id === 'growth'
                  ? 'ring-2 ring-blue-500/70'
                  : ''
              }`}
            >
              <div className="font-display text-base font-bold">{plan.name}</div>
              <div className="mt-1 text-xs text-[#627d98] dark:text-[#94a3b8]">{plan.tagline}</div>
              <div className="mt-4 font-mono text-2xl font-bold tabular-nums">
                {plan.monthlyPrice === null ? 'Custom' : formatCurrencyINR(plan.monthlyPrice)}
                {plan.monthlyPrice !== null && <span className="text-xs font-normal text-[#627d98]">/mo</span>}
              </div>
              <div className="mt-1 font-mono text-xs text-[#334e68] tabular-nums dark:text-[#cbd5e1]">
                {plan.yearlyPrice === null
                  ? 'Tailored billing'
                  : `${formatCurrencyINR(plan.yearlyPrice)}/yr · ${plan.studentLimit?.toLocaleString('en-IN')} students`}
              </div>
              <ul className="mt-4 flex-1 space-y-2 text-xs text-[#334e68] dark:text-[#cbd5e1]">
                {plan.highlights.map((h) => (
                  <li key={h} className="flex items-start gap-2">
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                    <span>{h}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      {/* Offline & Multi-Platform Footer Banner */}
      <section id="offline" className="mx-auto max-w-7xl px-4 pb-16 lg:px-8">
        <div className="glass-card grid gap-6 rounded-2xl p-6 md:grid-cols-2 lg:p-8">
          <div>
            <h2 className="font-display text-xl font-bold">Offline + online hybrid across Web, Android &amp; Windows</h2>
            <p className="mt-2 text-sm text-[#334e68] dark:text-[#cbd5e1]">
              Install {BRAND_NAME} directly from Chrome or Edge as a standalone app on Android phones and Windows PCs. Cached IndexedDB persistence keeps admissions, attendance, fees, and marksheets accessible even during campus internet outages.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 md:justify-end">
            <PWAInstallButton />
            <a
              href={IONE_ERP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-brand-300 px-4 py-2 text-xs font-semibold text-brand-700 hover:bg-brand-50 dark:border-brand-700 dark:text-brand-300"
            >
              Open IONE ERP
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      </section>

      <section id="support" className="mx-auto max-w-7xl px-4 pb-10 lg:px-8">
        <SupportContactStrip contextLabel="General Enquiry / Onboarding" />
      </section>

      <footer className="border-t border-[#dce3ec] bg-white py-6 dark:border-[#223859] dark:bg-[#0f1d32]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 text-xs text-[#627d98] lg:px-8 dark:text-[#94a3b8]">
          <span>
            {BRAND_NAME} · Owned &amp; operated by {BRAND_OWNER}
          </span>
          <a href={IONE_ERP_URL} target="_blank" rel="noopener noreferrer" className="hover:text-brand-700 dark:hover:text-brand-300">
            Related product: IONE ERP ({IONE_ERP_URL})
          </a>
        </div>
      </footer>
    </div>
  );
}
