import React, {useState} from 'react';
import {
  BarChart3,
  BookMarked,
  BookOpen,
  Building2,
  CalendarCheck,
  CalendarClock,
  CreditCard,
  Download,
  ExternalLink,
  FilePenLine,
  FolderKanban,
  GraduationCap,
  HeartHandshake,
  HelpCircle,
  Landmark,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  QrCode,
  ReceiptIndianRupee,
  Settings,
  ShieldCheck,
  Sparkles,
  Store,
  Sun,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import {
  AuthSession,
  BRAND_NAME,
  BRAND_OWNER,
  EnterpriseModuleKey,
  Institution,
  IONE_ERP_URL,
  PlatformSettings,
} from '../types/erp';
import {isModuleEnabled} from '../utils/erpLogic';
import {useOnlineStatus, usePWAInstall} from '../hooks/usePWAInstall';
import {BrandLogo} from './BrandLogo';

export type NavTabId =
  | 'overview'
  | 'super_admin'
  | 'students'
  | 'attendance'
  | 'teacher_portal'
  | 'fees'
  | 'pos_store'
  | 'accounting'
  | 'exams'
  | 'academics'
  | 'business_settings'
  | 'pdf_studio'
  | 'ai_assistant'
  | 'curriculum'
  | 'portfolio'
  | 'comm_hub'
  | 'operations'
  | 'billing'
  | 'reports'
  | 'support'
  | 'settings'
  | 'student_portal';

interface NavItem {
  id: NavTabId;
  label: string;
  shortLabel?: string;
  group: 'Core' | 'Enterprise' | 'Admin';
  moduleKey?: EnterpriseModuleKey;
  icon: React.ComponentType<{className?: string}>;
}

export function getNavItemsForRole(
  role: AuthSession['role'],
  institution?: Pick<Institution, 'enabledModules' | 'planId'>,
  platformSettings?: Pick<PlatformSettings, 'globalModules'>
): NavItem[] {
  let items: NavItem[];
  if (role === 'super_admin') {
    items = [
      {id: 'super_admin', label: 'Platform Control', shortLabel: 'Control', group: 'Core', icon: ShieldCheck},
      {id: 'overview', label: 'Workspace View', shortLabel: 'Overview', group: 'Core', icon: LayoutDashboard},
      {id: 'business_settings', label: 'Business Settings', shortLabel: 'Business', group: 'Enterprise', icon: Building2},
      {id: 'pdf_studio', label: 'PDF Design Studio', shortLabel: 'PDF', group: 'Enterprise', icon: FilePenLine},
      {id: 'ai_assistant', label: 'AI Assistant', shortLabel: 'AI', group: 'Enterprise', icon: Sparkles},
      {id: 'operations', label: 'Analytics & Compliance', shortLabel: 'Analytics', group: 'Enterprise', icon: BarChart3},
      {id: 'billing', label: 'Plans & Billing', shortLabel: 'Billing', group: 'Admin', icon: CreditCard},
      {id: 'support', label: 'Support Desk', shortLabel: 'Support', group: 'Admin', icon: HelpCircle},
      {id: 'settings', label: 'Sync & Backups', shortLabel: 'Sync', group: 'Admin', icon: Settings},
    ];
  } else if (role === 'teacher') {
    items = [
      {id: 'teacher_portal', label: 'My Dashboard', shortLabel: 'Home', group: 'Core', icon: QrCode},
      {id: 'attendance', label: 'Student Attendance', shortLabel: 'Attend', group: 'Core', icon: CalendarCheck},
      {id: 'academics', label: 'Homework & Notices', shortLabel: 'Homework', group: 'Core', icon: BookOpen},
      {id: 'exams', label: 'Marks Entry', shortLabel: 'Marks', group: 'Core', icon: GraduationCap},
      {id: 'ai_assistant', label: 'AI Assistant', shortLabel: 'AI', group: 'Enterprise', moduleKey: 'ai_assistant', icon: Sparkles},
      {id: 'curriculum', label: 'Curriculum & Gradebook', shortLabel: 'Syllabus', group: 'Enterprise', moduleKey: 'curriculum', icon: BookMarked},
      {id: 'portfolio', label: 'Portfolio & Reports', shortLabel: 'Portfolio', group: 'Enterprise', moduleKey: 'portfolio', icon: FolderKanban},
      {id: 'comm_hub', label: 'Comms & Wellbeing', shortLabel: 'Messages', group: 'Enterprise', moduleKey: 'comm_hub', icon: MessageSquare},
      {id: 'support', label: 'Support', shortLabel: 'Support', group: 'Admin', icon: HelpCircle},
    ];
  } else if (role === 'student' || role === 'parent') {
    items = [
      {id: 'student_portal', label: role === 'parent' ? 'Child Portal' : 'My Portal', shortLabel: 'Portal', group: 'Core', icon: LayoutDashboard},
      {id: 'portfolio', label: 'Portfolio & Reports', shortLabel: 'Portfolio', group: 'Enterprise', moduleKey: 'portfolio', icon: FolderKanban},
      {id: 'comm_hub', label: 'Messages', shortLabel: 'Messages', group: 'Enterprise', moduleKey: 'comm_hub', icon: MessageSquare},
      {id: 'support', label: 'Contact School', shortLabel: 'Support', group: 'Admin', icon: HelpCircle},
    ];
  } else if (role === 'accountant') {
    items = [
      {id: 'overview', label: 'Overview', shortLabel: 'Home', group: 'Core', icon: LayoutDashboard},
      {id: 'fees', label: 'Fees & Finance', shortLabel: 'Fees', group: 'Core', icon: ReceiptIndianRupee},
      {id: 'pos_store', label: 'POS & Offline Store', shortLabel: 'POS', group: 'Core', icon: Store},
      {id: 'accounting', label: 'Accounting & Ledger', shortLabel: 'Accounts', group: 'Core', icon: Landmark},
      {id: 'pdf_studio', label: 'PDF Design Studio', shortLabel: 'PDF', group: 'Enterprise', moduleKey: 'pdf_studio', icon: FilePenLine},
      {id: 'business_settings', label: 'Business Settings', shortLabel: 'Business', group: 'Enterprise', moduleKey: 'business_settings', icon: Building2},
      {id: 'reports', label: 'Reports', shortLabel: 'Reports', group: 'Admin', icon: BarChart3},
      {id: 'billing', label: 'Subscription', shortLabel: 'Plan', group: 'Admin', icon: CreditCard},
      {id: 'support', label: 'IONE Support', shortLabel: 'Support', group: 'Admin', icon: HelpCircle},
      {id: 'settings', label: 'Sync & Backups', shortLabel: 'Sync', group: 'Admin', icon: Settings},
    ];
  } else if (role === 'receptionist') {
    items = [
      {id: 'overview', label: 'Overview', shortLabel: 'Home', group: 'Core', icon: LayoutDashboard},
      {id: 'students', label: 'Admissions', shortLabel: 'Students', group: 'Core', icon: Users},
      {id: 'attendance', label: 'Attendance', shortLabel: 'Attend', group: 'Core', icon: CalendarCheck},
      {id: 'academics', label: 'Notices', shortLabel: 'Notices', group: 'Core', icon: BookOpen},
      {id: 'pdf_studio', label: 'ID Cards & PDFs', shortLabel: 'PDF', group: 'Enterprise', moduleKey: 'pdf_studio', icon: FilePenLine},
      {id: 'comm_hub', label: 'Messaging Hub', shortLabel: 'Messages', group: 'Enterprise', moduleKey: 'comm_hub', icon: MessageSquare},
      {id: 'support', label: 'Support', shortLabel: 'Support', group: 'Admin', icon: HelpCircle},
    ];
  } else {
    items = [
      {id: 'overview', label: 'Overview', shortLabel: 'Home', group: 'Core', icon: LayoutDashboard},
      {id: 'students', label: 'Students & Staff', shortLabel: 'Students', group: 'Core', icon: Users},
      {id: 'attendance', label: 'Attendance', shortLabel: 'Attend', group: 'Core', icon: CalendarCheck},
      {id: 'fees', label: 'Fees & Finance', shortLabel: 'Fees', group: 'Core', icon: ReceiptIndianRupee},
      {id: 'pos_store', label: 'POS & Offline Store', shortLabel: 'POS', group: 'Core', icon: Store},
      {id: 'accounting', label: 'Accounting & Ledger', shortLabel: 'Accounts', group: 'Core', icon: Landmark},
      {id: 'exams', label: 'Exams & Results', shortLabel: 'Exams', group: 'Core', icon: GraduationCap},
      {id: 'academics', label: 'Homework & Timetable', shortLabel: 'Timetable', group: 'Core', icon: BookOpen},
      {id: 'business_settings', label: 'Business Settings', shortLabel: 'Business', group: 'Enterprise', moduleKey: 'business_settings', icon: Building2},
      {id: 'pdf_studio', label: 'PDF Design Studio', shortLabel: 'PDF', group: 'Enterprise', moduleKey: 'pdf_studio', icon: FilePenLine},
      {id: 'ai_assistant', label: 'AI Assistant', shortLabel: 'AI', group: 'Enterprise', moduleKey: 'ai_assistant', icon: Sparkles},
      {id: 'curriculum', label: 'Curriculum & Gradebook', shortLabel: 'Syllabus', group: 'Enterprise', moduleKey: 'curriculum', icon: BookMarked},
      {id: 'portfolio', label: 'Portfolio & Reports', shortLabel: 'Portfolio', group: 'Enterprise', moduleKey: 'portfolio', icon: FolderKanban},
      {id: 'comm_hub', label: 'Comms & Wellbeing', shortLabel: 'Wellbeing', group: 'Enterprise', moduleKey: 'comm_hub', icon: HeartHandshake},
      {id: 'operations', label: 'Ops, Analytics & Audit', shortLabel: 'Analytics', group: 'Enterprise', moduleKey: 'operations', icon: CalendarClock},
      {id: 'reports', label: 'Fee Reports', shortLabel: 'Reports', group: 'Admin', icon: BarChart3},
      {id: 'billing', label: 'Subscription', shortLabel: 'Billing', group: 'Admin', icon: CreditCard},
      {id: 'support', label: 'IONE Support', shortLabel: 'Support', group: 'Admin', icon: HelpCircle},
      {id: 'settings', label: 'Sync & Backups', shortLabel: 'Sync', group: 'Admin', icon: Settings},
    ];
  }

  if (role === 'super_admin' || !institution || !platformSettings) return items;
  return items.filter((item) => !item.moduleKey || isModuleEnabled(item.moduleKey, institution, platformSettings));
}

export function PWAInstallButton({compact = false}: {compact?: boolean}) {
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showIOS, setShowIOS] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={`inline-flex items-center gap-1.5 rounded-lg border border-brand-300 bg-brand-50 font-semibold text-brand-800 transition hover:bg-brand-100 whitespace-nowrap shrink-0 dark:border-brand-700 dark:bg-brand-900/40 dark:text-brand-200 dark:hover:bg-brand-900/70 ${
          compact ? 'px-2.5 py-1.5 text-xs' : 'px-3 py-2 text-xs'
        }`}
      >
        <Download className="h-3.5 w-3.5" />
        Install App
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOS(true)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-brand-300 bg-brand-50 px-2.5 py-1.5 text-xs font-semibold text-brand-800 whitespace-nowrap shrink-0 dark:border-brand-700 dark:bg-brand-900/40 dark:text-brand-200"
        >
          <Download className="h-3.5 w-3.5" />
          Install on iOS
        </button>
        {showIOS && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="w-full max-w-sm rounded-2xl border border-[#dce3ec] bg-white p-6 dark:border-[#223859] dark:bg-[#0f1d32]">
              <h3 className="font-display text-base font-bold">Install {BRAND_NAME} on iPhone/iPad</h3>
              <p className="mt-2 text-sm text-[#334e68] dark:text-[#cbd5e1]">
                1. Tap the <strong>Share</strong> icon in Safari.<br />
                2. Select <strong>Add to Home Screen</strong>.
              </p>
              <button
                type="button"
                onClick={() => setShowIOS(false)}
                className="mt-4 w-full rounded-lg bg-[#0b1f3a] py-2 text-sm font-semibold text-white dark:bg-brand-600"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}

interface SidebarShellProps {
  session: AuthSession;
  institution: Institution;
  platformSettings: PlatformSettings;
  institutionName: string;
  activeTab: NavTabId;
  onSelectTab: (tab: NavTabId) => void;
  pendingSyncCount: number;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onSignOut: () => void;
  children: React.ReactNode;
}

export function SidebarShell({
  session,
  institution,
  platformSettings,
  institutionName,
  activeTab,
  onSelectTab,
  pendingSyncCount,
  theme,
  onToggleTheme,
  onSignOut,
  children,
}: SidebarShellProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const isOnline = useOnlineStatus();
  const navItems = getNavItemsForRole(session.role, institution, platformSettings);
  const activeLabel = navItems.find((n) => n.id === activeTab)?.label ?? 'Dashboard';

  const roleLabels: Record<AuthSession['role'], string> = {
    super_admin: 'Super Admin',
    school_admin: 'Institution Admin',
    teacher: 'Teacher',
    accountant: 'Accountant',
    receptionist: 'Receptionist',
    student: 'Student',
    parent: 'Parent',
    staff: 'Staff',
  };

  const groups: ('Core' | 'Enterprise' | 'Admin')[] = ['Core', 'Enterprise', 'Admin'];

  const renderNav = () => (
    <nav className="flex flex-col gap-4 px-3 py-4" aria-label="Workspace navigation">
      {groups.map((grp) => {
        const list = navItems.filter((i) => i.group === grp);
        if (list.length === 0) return null;
        return (
          <div key={grp} className="space-y-0.5">
            <div className="mb-1 px-3 text-[10px] font-bold uppercase tracking-wider text-[#627d98] dark:text-[#94a3b8]">
              {grp}
            </div>
            {list.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSelectTab(item.id);
                    setDrawerOpen(false);
                  }}
                  className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold transition-all whitespace-nowrap ${
                    active
                      ? 'glass-btn-primary text-white'
                      : 'text-[#334e68] hover:bg-blue-50/80 hover:text-blue-700 dark:text-[#cbd5e1] dark:hover:bg-blue-950/40 dark:hover:text-blue-200'
                  }`}
                >
                  <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-white' : 'text-[#5f7a96] dark:text-[#94a3b8]'}`} />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>
        );
      })}
    </nav>
  );

  // Mobile bottom nav picks up to 5 top priority items
  const mobileBottomItems = navItems.slice(0, 4);

  return (
    <div className="flex min-h-screen text-[#0b1f3a] dark:text-[#f1f5f9]">
      {/* Desktop Frosted Glass Sidebar */}
      <aside className="no-print glass-sidebar hidden w-64 shrink-0 flex-col lg:flex">
        <div className="flex flex-col gap-0.5 border-b border-blue-100/80 px-5 py-3.5 dark:border-[#223859]/60">
          <BrandLogo variant="full" size="md" />
          <div className="pl-0.5 text-[11px] font-medium text-[#5f7a96] dark:text-[#94a3b8]">
            {BRAND_OWNER} · Enterprise ERP
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">{renderNav()}</div>

        <div className="border-t border-blue-100/80 p-4 dark:border-[#223859]/60">
          <a
            href={IONE_ERP_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="glass-btn-primary mb-3 flex w-full items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold whitespace-nowrap"
          >
            IONE ERP
            <ExternalLink className="h-3.5 w-3.5" />
          </a>

          <div className="flex items-center gap-2.5">
            <img
              src="/src/assets/images/admin_portrait_avatar_1798050217577.jpg"
              alt={session.displayName}
              referrerPolicy="no-referrer"
              className="h-8 w-8 rounded-full border border-[#dce3ec] object-cover dark:border-[#223859]"
            />
            <div className="min-w-0 flex-1">
              <div className="truncate text-xs font-semibold">{session.displayName}</div>
              <div className="truncate text-[11px] text-[#627d98] dark:text-[#94a3b8]">
                {roleLabels[session.role]}
                {session.mode === 'sandbox' ? ' · Sandbox' : ''}
              </div>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              aria-label="Sign out"
              title="Sign out"
              className="rounded-lg p-1.5 text-[#627d98] hover:bg-[#ebf0f5] hover:text-red-600 dark:text-[#94a3b8] dark:hover:bg-[#162844]"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {drawerOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <button
            type="button"
            aria-label="Close navigation menu"
            className="fixed inset-0 bg-black/45"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative z-10 flex w-72 flex-col bg-white dark:bg-[#0f1d32]">
            <div className="flex items-center justify-between border-b border-[#dce3ec] px-4 py-3.5 dark:border-[#223859]">
              <BrandLogo variant="full" size="sm" />
              <button
                type="button"
                aria-label="Close menu"
                onClick={() => setDrawerOpen(false)}
                className="rounded-lg p-1.5 hover:bg-[#ebf0f5] dark:hover:bg-[#162844]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">{renderNav()}</div>
            <div className="border-t border-[#dce3ec] p-4 dark:border-[#223859]">
              <a
                href={IONE_ERP_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="mb-2 flex w-full items-center justify-center gap-2 rounded-lg bg-[#0b1f3a] px-3 py-2 text-xs font-semibold text-white dark:bg-brand-600"
              >
                IONE ERP <ExternalLink className="h-3.5 w-3.5" />
              </a>
              <button
                type="button"
                onClick={onSignOut}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#dce3ec] py-2 text-xs font-medium text-red-600 dark:border-[#223859]"
              >
                <LogOut className="h-3.5 w-3.5" /> Sign Out
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print glass-header sticky top-0 z-30 flex items-center justify-between gap-4 px-4 py-3 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setDrawerOpen(true)}
              className="rounded-lg p-1.5 text-[#334e68] hover:bg-blue-50 lg:hidden dark:text-[#cbd5e1] dark:hover:bg-[#162844]"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs text-[#627d98] dark:text-[#94a3b8]">
                <span className="truncate">{institutionName}</span>
                <span aria-hidden="true">/</span>
                <span className="font-semibold text-[#0b1f3a] dark:text-[#f1f5f9] whitespace-nowrap">
                  {activeLabel}
                </span>
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {!isOnline && (
              <span className="inline-flex items-center gap-1 rounded-lg bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-800 whitespace-nowrap dark:bg-amber-900/40 dark:text-amber-200">
                <WifiOff className="h-3.5 w-3.5" />
                Offline{pendingSyncCount > 0 ? ` · ${pendingSyncCount}` : ''}
              </span>
            )}
            <PWAInstallButton compact />
            <a
              href={IONE_ERP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden items-center gap-1.5 rounded-lg border border-brand-500/40 px-3 py-1.5 text-xs font-semibold text-brand-700 hover:bg-brand-50 whitespace-nowrap sm:inline-flex dark:border-brand-700 dark:text-brand-300 dark:hover:bg-brand-900/30"
            >
              IONE ERP
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
              className="rounded-lg border border-[#dce3ec] p-2 text-[#334e68] hover:bg-[#ebf0f5] dark:border-[#223859] dark:text-[#cbd5e1] dark:hover:bg-[#162844]"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 pb-24 lg:p-8 lg:pb-8">{children}</main>
      </div>

      {/* Mobile Frosted Glass Bottom Navigation Bar */}
      <nav
        aria-label="Quick mobile navigation"
        className="no-print glass-header fixed inset-x-0 bottom-0 z-40 flex h-16 items-center justify-around border-t border-b-0 border-blue-100/80 px-2 lg:hidden dark:border-[#223859]/60"
      >
        {mobileBottomItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 py-1 text-[10px] font-semibold transition ${
                active ? 'text-brand-600 dark:text-brand-300' : 'text-[#627d98] dark:text-[#94a3b8]'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span className="truncate">{item.shortLabel || item.label}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          className="flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 py-1 text-[10px] font-semibold text-[#627d98] dark:text-[#94a3b8]"
        >
          <Menu className="h-4 w-4" />
          <span>More</span>
        </button>
      </nav>
    </div>
  );
}
