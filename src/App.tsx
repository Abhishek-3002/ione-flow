import {useEffect, useMemo, useState} from 'react';
import {onAuthStateChanged, signInWithPopup, signOut} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {Download, Printer} from 'lucide-react';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from './lib/firebase';
import {
  AttendanceRecord,
  AttendanceStatus,
  AuditLog,
  AuthSession,
  BackupRecord,
  BehaviorRecord,
  BRAND_NAME,
  BusinessSettings,
  CampusEvent,
  CommThread,
  CommunicationItem,
  ComplianceItem,
  CurriculumItem,
  DynamicSubscriptionPlan,
  ExamMark,
  FeePayment,
  HelpArticle,
  Institution,
  InstitutionSubscription,
  InstitutionType,
  JournalEntry,
  LedgerAccount,
  LifecyclePolicyConfig,
  PaymentRequest,
  PdfTemplate,
  PlatformSettings,
  PortfolioEntry,
  PosBill,
  PosCounterSession,
  PurchaseInvoice,
  QuestionBankItem,
  StockMovement,
  StoreProduct,
  StoreSupplier,
  Student,
  SubscriptionAddon,
  SubscriptionCoupon,
  SubscriptionInvoice,
  SubscriptionNotificationRecord,
  SubscriptionRefundRecord,
  SubscriptionStatus,
  SubscriptionTransaction,
  SubscriptionTrialRecord,
  SubstitutionEvent,
  SUPER_ADMIN_EMAIL,
  SupportAgent,
  SupportSlaConfig,
  SupportTicket,
  SupportTicketCategory,
  SyncQueueItem,
  Teacher,
  TimetableSlot,
  UserRole,
} from './types/erp';
import {
  INITIAL_DYNAMIC_PLANS,
  INITIAL_HELP_ARTICLES,
  INITIAL_LIFECYCLE_POLICY,
  INITIAL_PLATFORM_SETTINGS,
  INITIAL_SLA_CONFIG,
  INITIAL_SUBSCRIPTION_ADDONS,
  INITIAL_SUBSCRIPTION_COUPONS,
  INITIAL_SUPPORT_AGENTS,
  SANDBOX_ATTENDANCE,
  SANDBOX_AUDIT_LOGS,
  SANDBOX_BEHAVIOR,
  SANDBOX_BUSINESS_SETTINGS,
  SANDBOX_COMM_THREADS,
  SANDBOX_COMMUNICATIONS,
  SANDBOX_COMPLIANCE,
  SANDBOX_CURRICULUM,
  SANDBOX_EVENTS,
  SANDBOX_FEE_STRUCTURES,
  SANDBOX_INSTITUTION,
  SANDBOX_INVOICES,
  SANDBOX_JOURNAL_ENTRIES,
  SANDBOX_LEDGER_ACCOUNTS,
  SANDBOX_MARKS,
  SANDBOX_PAYMENT_REQUESTS,
  SANDBOX_PAYMENTS,
  SANDBOX_PORTFOLIO,
  SANDBOX_POS_BILLS,
  SANDBOX_COUNTER_SESSIONS,
  SANDBOX_PURCHASE_INVOICES,
  SANDBOX_QUESTION_BANK,
  SANDBOX_REFUNDS,
  SANDBOX_STOCK_MOVEMENTS,
  SANDBOX_STORE_PRODUCTS,
  SANDBOX_STORE_SUPPLIERS,
  SANDBOX_STUDENTS,
  SANDBOX_SUB_NOTIFICATIONS,
  SANDBOX_SUBSCRIPTIONS,
  SANDBOX_SUBSTITUTIONS,
  SANDBOX_TEACHERS,
  SANDBOX_TICKETS,
  SANDBOX_TIMETABLE,
  SANDBOX_TRANSACTIONS,
  SANDBOX_TRIAL_HISTORY,
} from './data/demoWorkspace';
import {
  buildDefaultPdfTemplates,
  buildJournalFromFeePayment,
  buildJournalFromPosSale,
  buildJournalFromPurchaseInvoice,
  computeAttendancePercentage,
  computeChecksum,
  computeClassFeeReport,
  createReversalJournalEntry,
  formatCurrencyINR,
  stripInternalNotesForRole,
} from './utils/erpLogic';
import {useOnlineStatus, useTheme} from './hooks/usePWAInstall';
import {ErrorBoundary} from './components/ErrorBoundary';
import {AuthPortal} from './components/AuthPortal';
import {getNavItemsForRole, NavTabId, SidebarShell} from './components/SidebarShell';
import {OverviewDashboard} from './components/modules/OverviewDashboard';
import {SuperAdminModule} from './components/modules/SuperAdminModule';
import {StudentsModule} from './components/modules/StudentsModule';
import {AttendanceModule} from './components/modules/AttendanceModule';
import {TeacherPortalModule} from './components/modules/TeacherPortalModule';
import {FeesModule} from './components/modules/FeesModule';
import {ExamsModule} from './components/modules/ExamsModule';
import {AcademicsModule} from './components/modules/AcademicsModule';
import {BusinessSettingsModule} from './components/modules/BusinessSettingsModule';
import {PdfDesignStudio} from './components/modules/PdfDesignStudio';
import {AiAssistantModule} from './components/modules/AiAssistantModule';
import {CurriculumGradebookModule} from './components/modules/CurriculumGradebookModule';
import {PortfolioProgressModule} from './components/modules/PortfolioProgressModule';
import {CommWellbeingModule} from './components/modules/CommWellbeingModule';
import {OperationsAnalyticsComplianceModule} from './components/modules/OperationsAnalyticsComplianceModule';
import {SettingsSyncModule} from './components/modules/BillingSupportSettings';
import {EnterpriseBillingModule} from './components/modules/EnterpriseBillingModule';
import {SupportCenterModule} from './components/modules/SupportCenterModule';
import {StudentParentPortal} from './components/modules/StudentParentPortal';
import {PosStoreModule} from './components/modules/PosStoreModule';
import {AccountingModule} from './components/modules/AccountingModule';

const LOCAL_CACHE_PREFIX = 'ione-flow-offline-';

function getDefaultTabForRole(role: UserRole): NavTabId {
  if (role === 'super_admin') return 'super_admin';
  if (role === 'teacher') return 'teacher_portal';
  if (role === 'student' || role === 'parent') return 'student_portal';
  return 'overview';
}

export default function App() {
  const {theme, toggleTheme} = useTheme();
  const isOnline = useOnlineStatus();

  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<{
    uid: string;
    email: string;
    displayName: string;
    emailVerified: boolean;
  } | null>(null);
  const [session, setSession] = useState<AuthSession | null>(null);
  const [activeTab, setActiveTab] = useState<NavTabId>('overview');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');

  // Workspace data states
  const [platformSettings, setPlatformSettings] = useState<PlatformSettings>(INITIAL_PLATFORM_SETTINGS);
  const [allInstitutions, setAllInstitutions] = useState<Institution[]>([SANDBOX_INSTITUTION]);
  const [institution, setInstitution] = useState<Institution>(SANDBOX_INSTITUTION);
  const [students, setStudents] = useState<Student[]>(SANDBOX_STUDENTS);
  const [teachers, setTeachers] = useState<Teacher[]>(SANDBOX_TEACHERS);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>(SANDBOX_ATTENDANCE);
  const [payments, setPayments] = useState<FeePayment[]>(SANDBOX_PAYMENTS);
  const [marks, setMarks] = useState<ExamMark[]>(SANDBOX_MARKS);
  const [communications, setCommunications] = useState<CommunicationItem[]>(SANDBOX_COMMUNICATIONS);
  const [timetable] = useState<TimetableSlot[]>(SANDBOX_TIMETABLE);
  const [paymentRequests, setPaymentRequests] = useState<PaymentRequest[]>(SANDBOX_PAYMENT_REQUESTS);
  const [supportTickets, setSupportTickets] = useState<SupportTicket[]>(SANDBOX_TICKETS);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>(SANDBOX_AUDIT_LOGS);
  const [syncQueue, setSyncQueue] = useState<SyncQueueItem[]>([]);
  const [backups, setBackups] = useState<BackupRecord[]>([
    {
      id: 'bkp-init',
      label: 'Initial local snapshot',
      createdAt: new Date().toISOString().slice(0, 10),
      recordCount: SANDBOX_STUDENTS.length + SANDBOX_PAYMENTS.length,
      checksum: computeChecksum(JSON.stringify(SANDBOX_STUDENTS)),
      sizeKb: 12,
    },
  ]);
  const [institutionQrToken, setInstitutionQrToken] = useState('ione-flow-qr-IONE-DEMO-2026');

  // Enterprise upgrade states (Business Settings + 15 PDF templates + 10 Enterprise Modules)
  const [businessSettings, setBusinessSettings] = useState<BusinessSettings>(() => {
    try {
      const saved = localStorage.getItem(`${LOCAL_CACHE_PREFIX}biz-settings`);
      if (saved) return JSON.parse(saved) as BusinessSettings;
    } catch {
      // Fallback to defaults
    }
    return SANDBOX_BUSINESS_SETTINGS;
  });
  const [pdfTemplates, setPdfTemplates] = useState<PdfTemplate[]>(() => {
    try {
      const saved = localStorage.getItem(`${LOCAL_CACHE_PREFIX}pdf-templates`);
      if (saved) {
        const parsed = JSON.parse(saved) as PdfTemplate[];
        if (Array.isArray(parsed) && parsed.length >= 15) return parsed;
      }
    } catch {
      // Fallback to defaults
    }
    return buildDefaultPdfTemplates();
  });
  const [curriculum, setCurriculum] = useState<CurriculumItem[]>(SANDBOX_CURRICULUM);
  const [questionBank, setQuestionBank] = useState<QuestionBankItem[]>(SANDBOX_QUESTION_BANK);
  const [portfolio, setPortfolio] = useState<PortfolioEntry[]>(SANDBOX_PORTFOLIO);
  const [commThreads, setCommThreads] = useState<CommThread[]>(SANDBOX_COMM_THREADS);
  const [behaviorRecords, setBehaviorRecords] = useState<BehaviorRecord[]>(SANDBOX_BEHAVIOR);
  const [substitutions, setSubstitutions] = useState<SubstitutionEvent[]>(SANDBOX_SUBSTITUTIONS);
  const [campusEvents, setCampusEvents] = useState<CampusEvent[]>(SANDBOX_EVENTS);
  const [complianceItems, setComplianceItems] = useState<ComplianceItem[]>(SANDBOX_COMPLIANCE);

  // IONE Support Center states
  const [helpArticles, setHelpArticles] = useState<HelpArticle[]>(() => {
    try {
      const saved = localStorage.getItem(`${LOCAL_CACHE_PREFIX}help-articles`);
      if (saved) return JSON.parse(saved) as HelpArticle[];
    } catch { /* fallback */ }
    return INITIAL_HELP_ARTICLES;
  });
  const [slaConfig, setSlaConfig] = useState<SupportSlaConfig>(() => {
    try {
      const saved = localStorage.getItem(`${LOCAL_CACHE_PREFIX}sla-config`);
      if (saved) return JSON.parse(saved) as SupportSlaConfig;
    } catch { /* fallback */ }
    return INITIAL_SLA_CONFIG;
  });
  const [supportAgents] = useState<SupportAgent[]>(INITIAL_SUPPORT_AGENTS);
  const [supportInitialView, setSupportInitialView] = useState<'tickets' | 'create' | 'help'>('tickets');
  const [supportInitialCategory, setSupportInitialCategory] = useState<SupportTicketCategory | undefined>(undefined);

  // Offline School Store, POS Billing & Double-Entry Accounting states
  const [storeProducts, setStoreProducts] = useState<StoreProduct[]>(() => {
    try {
      const saved = localStorage.getItem(`${LOCAL_CACHE_PREFIX}store-products`);
      if (saved) return JSON.parse(saved) as StoreProduct[];
    } catch { /* fallback */ }
    return SANDBOX_STORE_PRODUCTS;
  });
  const [storeSuppliers, setStoreSuppliers] = useState<StoreSupplier[]>(() => {
    try {
      const saved = localStorage.getItem(`${LOCAL_CACHE_PREFIX}store-suppliers`);
      if (saved) return JSON.parse(saved) as StoreSupplier[];
    } catch { /* fallback */ }
    return SANDBOX_STORE_SUPPLIERS;
  });
  const [purchaseInvoices, setPurchaseInvoices] = useState<PurchaseInvoice[]>(() => {
    try {
      const saved = localStorage.getItem(`${LOCAL_CACHE_PREFIX}purchase-invoices`);
      if (saved) return JSON.parse(saved) as PurchaseInvoice[];
    } catch { /* fallback */ }
    return SANDBOX_PURCHASE_INVOICES;
  });
  const [stockMovements, setStockMovements] = useState<StockMovement[]>(() => {
    try {
      const saved = localStorage.getItem(`${LOCAL_CACHE_PREFIX}stock-movements`);
      if (saved) return JSON.parse(saved) as StockMovement[];
    } catch { /* fallback */ }
    return SANDBOX_STOCK_MOVEMENTS;
  });
  const [posBills, setPosBills] = useState<PosBill[]>(() => {
    try {
      const saved = localStorage.getItem(`${LOCAL_CACHE_PREFIX}pos-bills`);
      if (saved) return JSON.parse(saved) as PosBill[];
    } catch { /* fallback */ }
    return SANDBOX_POS_BILLS;
  });
  const [counterSessions, setCounterSessions] = useState<PosCounterSession[]>(() => {
    try {
      const saved = localStorage.getItem(`${LOCAL_CACHE_PREFIX}counter-sessions`);
      if (saved) return JSON.parse(saved) as PosCounterSession[];
    } catch { /* fallback */ }
    return SANDBOX_COUNTER_SESSIONS;
  });
  const [ledgerAccounts, setLedgerAccounts] = useState<LedgerAccount[]>(() => {
    try {
      const saved = localStorage.getItem(`${LOCAL_CACHE_PREFIX}ledger-accounts`);
      if (saved) return JSON.parse(saved) as LedgerAccount[];
    } catch { /* fallback */ }
    return SANDBOX_LEDGER_ACCOUNTS;
  });
  const [journalEntries, setJournalEntries] = useState<JournalEntry[]>(() => {
    try {
      const saved = localStorage.getItem(`${LOCAL_CACHE_PREFIX}journal-entries`);
      if (saved) return JSON.parse(saved) as JournalEntry[];
    } catch { /* fallback */ }
    return SANDBOX_JOURNAL_ENTRIES;
  });

  // Enterprise Subscription & Billing states
  const [dynamicPlans, setDynamicPlans] = useState<DynamicSubscriptionPlan[]>(() => {
    try {
      const saved = localStorage.getItem(`${LOCAL_CACHE_PREFIX}dynamic-plans`);
      if (saved) return JSON.parse(saved) as DynamicSubscriptionPlan[];
    } catch { /* fallback */ }
    return INITIAL_DYNAMIC_PLANS;
  });
  const [subscriptionAddons, setSubscriptionAddons] = useState<SubscriptionAddon[]>(() => {
    try {
      const saved = localStorage.getItem(`${LOCAL_CACHE_PREFIX}sub-addons`);
      if (saved) return JSON.parse(saved) as SubscriptionAddon[];
    } catch { /* fallback */ }
    return INITIAL_SUBSCRIPTION_ADDONS;
  });
  const [subscriptionCoupons, setSubscriptionCoupons] = useState<SubscriptionCoupon[]>(() => {
    try {
      const saved = localStorage.getItem(`${LOCAL_CACHE_PREFIX}sub-coupons`);
      if (saved) return JSON.parse(saved) as SubscriptionCoupon[];
    } catch { /* fallback */ }
    return INITIAL_SUBSCRIPTION_COUPONS;
  });
  const [lifecyclePolicy, setLifecyclePolicy] = useState<LifecyclePolicyConfig>(() => {
    try {
      const saved = localStorage.getItem(`${LOCAL_CACHE_PREFIX}lifecycle-policy`);
      if (saved) return JSON.parse(saved) as LifecyclePolicyConfig;
    } catch { /* fallback */ }
    return INITIAL_LIFECYCLE_POLICY;
  });
  const [subscriptions, setSubscriptions] = useState<InstitutionSubscription[]>(SANDBOX_SUBSCRIPTIONS);
  const [subTransactions, setSubTransactions] = useState<SubscriptionTransaction[]>(SANDBOX_TRANSACTIONS);
  const [subInvoices, setSubInvoices] = useState<SubscriptionInvoice[]>(SANDBOX_INVOICES);
  const [trialHistory, setTrialHistory] = useState<SubscriptionTrialRecord[]>(SANDBOX_TRIAL_HISTORY);
  const [subRefunds, setSubRefunds] = useState<SubscriptionRefundRecord[]>(SANDBOX_REFUNDS);
  const [subNotifications] = useState<SubscriptionNotificationRecord[]>(SANDBOX_SUB_NOTIFICATIONS);

  const persistLocal = (key: string, value: unknown) => {
    try {
      localStorage.setItem(`${LOCAL_CACHE_PREFIX}${key}`, JSON.stringify(value));
    } catch { /* ignore quota errors */ }
  };

  const persistHelpArticles = (next: HelpArticle[]) => {
    setHelpArticles(next);
    persistLocal('help-articles', next);
  };
  const persistSlaConfig = (next: SupportSlaConfig) => {
    setSlaConfig(next);
    persistLocal('sla-config', next);
  };
  const persistDynamicPlans = (next: DynamicSubscriptionPlan[]) => {
    setDynamicPlans(next);
    persistLocal('dynamic-plans', next);
  };
  const persistAddons = (next: SubscriptionAddon[]) => {
    setSubscriptionAddons(next);
    persistLocal('sub-addons', next);
  };
  const persistCoupons = (next: SubscriptionCoupon[]) => {
    setSubscriptionCoupons(next);
    persistLocal('sub-coupons', next);
  };
  const persistLifecyclePolicy = (next: LifecyclePolicyConfig) => {
    setLifecyclePolicy(next);
    persistLocal('lifecycle-policy', next);
  };

  const openSupportWith = (view: 'tickets' | 'create' | 'help' = 'tickets', category?: SupportTicketCategory) => {
    setSupportInitialView(view);
    setSupportInitialCategory(category);
    setActiveTab('support');
  };

  const persistBusinessSettings = (next: BusinessSettings) => {
    setBusinessSettings(next);
    setInstitution((prev) => ({
      ...prev,
      name: next.identity.displayName || prev.name,
      upiId: next.banking.upiId || prev.upiId,
      bankName: next.banking.bankName || prev.bankName,
      accountHolder: next.banking.accountHolder || prev.accountHolder,
      accountNumber: next.banking.accountNumber || prev.accountNumber,
      ifscCode: next.banking.ifscCode || prev.ifscCode,
      whatsappNumber: next.contact.whatsappNumber || prev.whatsappNumber,
      paymentInstructions: next.banking.paymentInstructions || prev.paymentInstructions,
    }));
    try {
      localStorage.setItem(`${LOCAL_CACHE_PREFIX}biz-settings`, JSON.stringify(next));
    } catch {
      // Ignore quota errors
    }
    queueSync('business_settings', 'update', 'Updated Business Settings configuration');
    if (session?.mode === 'firebase') {
      void setDoc(doc(db, 'institutions', institution.id, 'business_settings', 'default'), next);
    }
  };

  const persistPdfTemplates = (next: PdfTemplate[]) => {
    setPdfTemplates(next);
    try {
      localStorage.setItem(`${LOCAL_CACHE_PREFIX}pdf-templates`, JSON.stringify(next));
    } catch {
      // Ignore quota errors
    }
    queueSync('pdf_templates', 'update', `Saved PDF template configuration (${next.length} templates)`);
  };

  // Observe Firebase Auth state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (user) {
        const fbUser = {
          uid: user.uid,
          email: user.email || '',
          displayName: user.displayName || user.email || 'User',
          emailVerified: user.emailVerified,
        };
        setFirebaseUser(fbUser);

        // Super Admin verification (matches Firestore rule gate)
        if (user.emailVerified && user.email === SUPER_ADMIN_EMAIL) {
          const saSession: AuthSession = {
            mode: 'firebase',
            uid: user.uid,
            email: fbUser.email,
            emailVerified: true,
            displayName: fbUser.displayName,
            role: 'super_admin',
            institutionId: 'platform',
            institutionCode: 'FIXBYTE',
          };
          setSession(saSession);
          setActiveTab('super_admin');
          await loadSuperAdminCloudData();
        } else {
          // Try loading user membership & owned institution
          try {
            const memberSnap = await getDoc(doc(db, 'users', user.uid));
            if (memberSnap.exists()) {
              const data = memberSnap.data() as {role: UserRole; institutionId: string};
              const instSnap = await getDoc(doc(db, 'institutions', data.institutionId));
              if (instSnap.exists()) {
                const instData = {id: instSnap.id, ...(instSnap.data() as Omit<Institution, 'id'>)};
                setInstitution(instData);
                setSession({
                  mode: 'firebase',
                  uid: user.uid,
                  email: fbUser.email,
                  emailVerified: user.emailVerified,
                  displayName: fbUser.displayName,
                  role: data.role,
                  institutionId: instData.id,
                  institutionCode: instData.code,
                });
                setActiveTab(getDefaultTabForRole(data.role));
                await loadInstitutionCloudData(instData.id);
              }
            }
          } catch (error) {
            console.warn('No existing institution membership found:', error);
          }
        }
      } else {
        setFirebaseUser(null);
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  // Load QR token from server for active institution
  useEffect(() => {
    if (!institution.code) return;
    fetch(`/api/teacher/qr-token/${encodeURIComponent(institution.code)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: {qrToken?: string} | null) => {
        if (data?.qrToken) setInstitutionQrToken(data.qrToken);
      })
      .catch(() => {
        // Offline safe
      });
  }, [institution.code]);

  // Auto-mark pending offline queue items synced when connection returns
  useEffect(() => {
    if (isOnline && syncQueue.some((q) => q.status === 'pending')) {
      setSyncQueue((prev) => prev.map((item) => ({...item, status: 'synced'})));
    }
  }, [isOnline]);

  const queueSync = (entity: string, operation: SyncQueueItem['operation'], summary: string) => {
    setSyncQueue((prev) => [
      {
        id: `sq-${Date.now()}-${Math.floor(Math.random() * 999)}`,
        entity,
        operation,
        summary,
        queuedAt: new Date().toLocaleTimeString('en-IN', {hour: '2-digit', minute: '2-digit'}),
        status: isOnline ? 'synced' : 'pending',
      },
      ...prev.slice(0, 29),
    ]);
  };

  async function loadSuperAdminCloudData() {
    try {
      const settingsSnap = await getDoc(doc(db, 'platform_settings', 'global'));
      if (settingsSnap.exists()) {
        setPlatformSettings((prev) => ({...prev, ...(settingsSnap.data() as Partial<PlatformSettings>)}));
      }
      const instsSnap = await getDocs(query(collection(db, 'institutions'), limit(100)));
      const loadedInsts = instsSnap.docs.map((d) => ({id: d.id, ...(d.data() as Omit<Institution, 'id'>)}));
      if (loadedInsts.length > 0) setAllInstitutions(loadedInsts);

      const prSnap = await getDocs(query(collection(db, 'payment_requests'), limit(100)));
      setPaymentRequests(prSnap.docs.map((d) => ({id: d.id, ...(d.data() as Omit<PaymentRequest, 'id'>)})));

      const tktSnap = await getDocs(query(collection(db, 'support_tickets'), limit(100)));
      setSupportTickets(tktSnap.docs.map((d) => ({id: d.id, ...(d.data() as Omit<SupportTicket, 'id'>)})));

      const audSnap = await getDocs(query(collection(db, 'audit_logs'), limit(50)));
      setAuditLogs(audSnap.docs.map((d) => ({id: d.id, ...(d.data() as Omit<AuditLog, 'id'>)})));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'platform_super_admin');
    }
  }

  async function loadInstitutionCloudData(instId: string) {
    try {
      const [stuS, tchS, attS, payS, mkS, cmS, prS, tktS] = await Promise.all([
        getDocs(query(collection(db, 'institutions', instId, 'students'), limit(150))),
        getDocs(query(collection(db, 'institutions', instId, 'teachers'), limit(100))),
        getDocs(query(collection(db, 'institutions', instId, 'attendance'), limit(200))),
        getDocs(query(collection(db, 'institutions', instId, 'payments'), limit(150))),
        getDocs(query(collection(db, 'institutions', instId, 'marks'), limit(200))),
        getDocs(query(collection(db, 'institutions', instId, 'communications'), limit(100))),
        getDocs(query(collection(db, 'payment_requests'), where('submittedBy', '==', auth.currentUser?.uid || ''), limit(50))),
        getDocs(query(collection(db, 'support_tickets'), where('createdBy', '==', auth.currentUser?.uid || ''), limit(50))),
      ]);
      setStudents(stuS.docs.map((d) => ({id: d.id, ...(d.data() as Omit<Student, 'id'>)})));
      setTeachers(tchS.docs.map((d) => ({id: d.id, ...(d.data() as Omit<Teacher, 'id'>)})));
      setAttendance(attS.docs.map((d) => ({id: d.id, ...(d.data() as Omit<AttendanceRecord, 'id'>)})));
      setPayments(payS.docs.map((d) => ({id: d.id, ...(d.data() as Omit<FeePayment, 'id'>)})));
      setMarks(mkS.docs.map((d) => ({id: d.id, ...(d.data() as Omit<ExamMark, 'id'>)})));
      setCommunications(cmS.docs.map((d) => ({id: d.id, ...(d.data() as Omit<CommunicationItem, 'id'>)})));
      setPaymentRequests(prS.docs.map((d) => ({id: d.id, ...(d.data() as Omit<PaymentRequest, 'id'>)})));
      setSupportTickets(tktS.docs.map((d) => ({id: d.id, ...(d.data() as Omit<SupportTicket, 'id'>)})));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, `institutions/${instId}`);
    }
  }

  const handleGoogleSignIn = async () => {
    setAuthError('');
    setAuthBusy(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : 'Google Sign-In cancelled or blocked.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleTeacherLogin = async (institutionCode: string, employeeId: string, pin: string) => {
    setAuthError('');
    setAuthBusy(true);
    try {
      const res = await fetch('/api/teacher/login', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({institutionCode, employeeId, pin}),
      });
      const data = (await res.json()) as {
        error?: string;
        token?: string;
        teacher?: {
          teacherId: string;
          institutionCode: string;
          employeeId: string;
          fullName: string;
          assignedClasses: string[];
          assignedSubjects: string[];
        };
      };
      if (!res.ok || !data.token || !data.teacher) {
        setAuthError(data.error || 'Invalid Teacher ID or PIN.');
        return;
      }
      setSession({
        mode: 'teacher_api',
        uid: data.teacher.teacherId,
        email: '',
        emailVerified: false,
        displayName: data.teacher.fullName,
        role: 'teacher',
        institutionId: institution.id,
        institutionCode: data.teacher.institutionCode,
        teacherToken: data.token, // Held strictly in memory
        employeeId: data.teacher.employeeId,
        assignedClasses: data.teacher.assignedClasses,
        assignedSubjects: data.teacher.assignedSubjects,
      });
      setActiveTab('teacher_portal');
    } catch {
      setAuthError('Unable to reach authentication server.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleRegisterInstitution = async (payload: {
    name: string;
    type: InstitutionType;
    code: string;
    ownerName: string;
    email: string;
    phone: string;
    address: string;
    academicYear: string;
    upiId: string;
  }) => {
    setAuthError('');
    setAuthBusy(true);
    try {
      const instId = `inst-${payload.code.toLowerCase()}-${Date.now().toString(36)}`;
      const newInst: Institution = {
        id: instId,
        name: payload.name,
        type: payload.type,
        code: payload.code,
        ownerUid: firebaseUser?.uid || 'sandbox-admin',
        ownerName: payload.ownerName,
        email: payload.email,
        phone: payload.phone,
        address: payload.address,
        academicYear: payload.academicYear,
        status: 'trial',
        planId: 'trial',
        studentLimit: 100,
        extraStudents: 0,
        trialEndsAt: new Date(Date.now() + 7 * 86400_000).toISOString().slice(0, 10),
        upiId: payload.upiId,
        bankName: '',
        accountHolder: payload.name,
        accountNumber: '',
        ifscCode: '',
        whatsappNumber: payload.phone,
        paymentInstructions: 'Share UTR after fee payment.',
        createdAt: new Date().toISOString().slice(0, 10),
      };

      if (firebaseUser && firebaseUser.emailVerified) {
        await setDoc(doc(db, 'institutions', instId), {
          name: newInst.name,
          type: newInst.type,
          code: newInst.code,
          ownerUid: firebaseUser.uid,
          ownerName: newInst.ownerName,
          email: newInst.email,
          phone: newInst.phone,
          address: newInst.address,
          academicYear: newInst.academicYear,
          status: 'trial',
          planId: 'trial',
          studentLimit: 100,
          extraStudents: 0,
          upiId: newInst.upiId,
          whatsappNumber: newInst.whatsappNumber,
          paymentInstructions: newInst.paymentInstructions,
          createdAt: serverTimestamp(),
        });
        await setDoc(doc(db, 'users', firebaseUser.uid), {
          uid: firebaseUser.uid,
          email: firebaseUser.email,
          displayName: firebaseUser.displayName,
          role: 'school_admin',
          institutionId: instId,
          createdAt: serverTimestamp(),
        });
        setInstitution(newInst);
        setStudents([]);
        setTeachers([]);
        setAttendance([]);
        setPayments([]);
        setMarks([]);
        setCommunications([]);
        setSession({
          mode: 'firebase',
          uid: firebaseUser.uid,
          email: firebaseUser.email,
          emailVerified: true,
          displayName: firebaseUser.displayName,
          role: 'school_admin',
          institutionId: instId,
          institutionCode: newInst.code,
        });
      } else {
        // Offline sandbox onboarding preview
        setInstitution(newInst);
        setAllInstitutions((prev) => [newInst, ...prev]);
        setSession({
          mode: 'sandbox',
          uid: 'sandbox-admin',
          email: newInst.email,
          emailVerified: false,
          displayName: newInst.ownerName,
          role: 'school_admin',
          institutionId: newInst.id,
          institutionCode: newInst.code,
        });
        queueSync('institutions', 'create', `Created trial workspace ${newInst.name}`);
      }
      setActiveTab('overview');
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : 'Institution registration failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleEnterSandbox = (role: Exclude<UserRole, 'super_admin' | 'teacher'>) => {
    setInstitution(SANDBOX_INSTITUTION);
    setStudents(SANDBOX_STUDENTS);
    setTeachers(SANDBOX_TEACHERS);
    setAttendance(SANDBOX_ATTENDANCE);
    setPayments(SANDBOX_PAYMENTS);
    setMarks(SANDBOX_MARKS);
    setCommunications(SANDBOX_COMMUNICATIONS);
    setSession({
      mode: 'sandbox',
      uid: `sandbox-${role}`,
      email: SANDBOX_INSTITUTION.email,
      emailVerified: false,
      displayName:
        role === 'student'
          ? SANDBOX_STUDENTS[0].fullName
          : role === 'parent'
            ? SANDBOX_STUDENTS[0].guardianName
            : SANDBOX_INSTITUTION.ownerName,
      role,
      institutionId: SANDBOX_INSTITUTION.id,
      institutionCode: SANDBOX_INSTITUTION.code,
      linkedStudentId: SANDBOX_STUDENTS[0].id,
    });
    setActiveTab(getDefaultTabForRole(role));
  };

  const handleSignOut = async () => {
    if (session?.mode === 'teacher_api' && session.teacherToken) {
      void fetch('/api/teacher/logout', {
        method: 'POST',
        headers: {Authorization: `Bearer ${session.teacherToken}`},
      });
    }
    if (firebaseUser) {
      await signOut(auth);
    }
    setSession(null);
    setAuthError('');
  };

  // --- Data Mutation Handlers (Cloud Firestore + Offline Queue) ---
  const handleAddStudent = async (student: Student) => {
    setStudents((prev) => [student, ...prev]);
    queueSync('students', 'create', `Admitted ${student.fullName}`);
    if (session?.mode === 'firebase') {
      try {
        await setDoc(doc(db, 'institutions', institution.id, 'students', student.id), {
          institutionId: institution.id,
          admissionNo: student.admissionNo,
          rollNo: student.rollNo,
          fullName: student.fullName,
          className: student.className,
          section: student.section,
          academicYear: student.academicYear,
          guardianName: student.guardianName,
          guardianPhone: student.guardianPhone,
          address: student.address,
          status: student.status,
          createdAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `institutions/${institution.id}/students/${student.id}`);
      }
    }
  };

  const handleBulkImportStudents = async (rows: Student[]) => {
    setStudents((prev) => [...rows, ...prev]);
    queueSync('students', 'create', `Imported ${rows.length} students via CSV`);
    if (session?.mode === 'firebase') {
      for (const s of rows.slice(0, 25)) {
        await setDoc(doc(db, 'institutions', institution.id, 'students', s.id), {
          institutionId: institution.id,
          admissionNo: s.admissionNo,
          rollNo: s.rollNo,
          fullName: s.fullName,
          className: s.className,
          section: s.section,
          academicYear: s.academicYear,
          guardianName: s.guardianName,
          guardianPhone: s.guardianPhone,
          address: s.address,
          status: s.status,
          createdAt: serverTimestamp(),
        });
      }
    }
  };

  const handleDeleteStudent = async (studentId: string) => {
    setStudents((prev) => prev.filter((s) => s.id !== studentId));
    queueSync('students', 'delete', `Removed student record ${studentId}`);
    if (session?.mode === 'firebase') {
      await deleteDoc(doc(db, 'institutions', institution.id, 'students', studentId));
    }
  };

  const handleAddTeacher = async (teacher: Teacher, initialPin: string) => {
    setTeachers((prev) => [teacher, ...prev]);
    queueSync('teachers', 'create', `Added teacher ${teacher.fullName}`);
    try {
      await fetch('/api/teacher/credentials', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          institutionCode: institution.code,
          employeeId: teacher.employeeId,
          fullName: teacher.fullName,
          department: teacher.department,
          assignedClasses: teacher.assignedClasses,
          assignedSubjects: teacher.assignedSubjects,
          pin: initialPin,
        }),
      });
    } catch {
      // Offline queued
    }
    if (session?.mode === 'firebase') {
      await setDoc(doc(db, 'institutions', institution.id, 'teachers', teacher.id), {
        institutionId: institution.id,
        employeeId: teacher.employeeId,
        fullName: teacher.fullName,
        phone: teacher.phone,
        department: teacher.department,
        assignedClasses: teacher.assignedClasses,
        assignedSubjects: teacher.assignedSubjects,
        status: teacher.status,
        createdAt: serverTimestamp(),
      });
    }
  };

  const handleMarkAttendance = async (student: Student, date: string, status: AttendanceStatus) => {
    const recId = `att-${student.id}-${date}`;
    const record: AttendanceRecord = {
      id: recId,
      institutionId: institution.id,
      studentId: student.id,
      studentName: student.fullName,
      className: student.className,
      section: student.section,
      date,
      status,
      markedBy: session?.displayName || 'Staff',
    };
    setAttendance((prev) => {
      const rest = prev.filter((a) => !(a.studentId === student.id && a.date === date));
      return [record, ...rest];
    });
    queueSync('attendance', 'update', `${student.fullName} marked ${status} (${date})`);
    if (session?.mode === 'firebase') {
      await setDoc(doc(db, 'institutions', institution.id, 'attendance', recId), {
        institutionId: institution.id,
        studentId: student.id,
        studentName: student.fullName,
        className: student.className,
        section: student.section,
        date,
        status,
        markedBy: session.uid,
        createdAt: serverTimestamp(),
      });
    }
  };

  const nextVoucherNumber = (existing: JournalEntry[]) =>
    `VCH-${new Date().getFullYear()}-${String(existing.length + 1).padStart(4, '0')}`;

  const persistStoreAndAccounting = (patch: {
    products?: StoreProduct[];
    suppliers?: StoreSupplier[];
    purchases?: PurchaseInvoice[];
    movements?: StockMovement[];
    bills?: PosBill[];
    sessions?: PosCounterSession[];
    accounts?: LedgerAccount[];
    entries?: JournalEntry[];
  }) => {
    try {
      if (patch.products) localStorage.setItem(`${LOCAL_CACHE_PREFIX}store-products`, JSON.stringify(patch.products));
      if (patch.suppliers) localStorage.setItem(`${LOCAL_CACHE_PREFIX}store-suppliers`, JSON.stringify(patch.suppliers));
      if (patch.purchases) localStorage.setItem(`${LOCAL_CACHE_PREFIX}purchase-invoices`, JSON.stringify(patch.purchases));
      if (patch.movements) localStorage.setItem(`${LOCAL_CACHE_PREFIX}stock-movements`, JSON.stringify(patch.movements));
      if (patch.bills) localStorage.setItem(`${LOCAL_CACHE_PREFIX}pos-bills`, JSON.stringify(patch.bills));
      if (patch.sessions) localStorage.setItem(`${LOCAL_CACHE_PREFIX}counter-sessions`, JSON.stringify(patch.sessions));
      if (patch.accounts) localStorage.setItem(`${LOCAL_CACHE_PREFIX}ledger-accounts`, JSON.stringify(patch.accounts));
      if (patch.entries) localStorage.setItem(`${LOCAL_CACHE_PREFIX}journal-entries`, JSON.stringify(patch.entries));
    } catch { /* storage quota fallback */ }
  };

  const handleSaveStoreProduct = (product: StoreProduct) => {
    setStoreProducts((prev) => {
      const exists = prev.some((p) => p.id === product.id);
      const next = exists ? prev.map((p) => (p.id === product.id ? product : p)) : [product, ...prev];
      persistStoreAndAccounting({products: next});
      return next;
    });
  };

  const handleAdjustStock = (
    productId: string,
    delta: number,
    movementType: StockMovement['movementType'],
    note: string,
    refId?: string
  ) => {
    setStoreProducts((prev) => {
      const nextProds = prev.map((p) => {
        if (p.id !== productId || p.kind === 'service') return p;
        const previousQty = p.stockQty;
        const newQty = Math.max(0, previousQty + delta);
        const move: StockMovement = {
          id: `sm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          institutionId: institution.id,
          productId: p.id,
          productName: p.name,
          movementType,
          quantityDelta: newQty - previousQty,
          previousQty,
          newQty,
          referenceId: refId,
          note,
          actorName: session?.displayName || 'Staff',
          createdAt: new Date().toISOString(),
        };
        setStockMovements((mPrev) => {
          const nextMoves = [move, ...mPrev];
          persistStoreAndAccounting({movements: nextMoves});
          return nextMoves;
        });
        return {...p, stockQty: newQty, updatedAt: new Date().toISOString().slice(0, 10)};
      });
      persistStoreAndAccounting({products: nextProds});
      return nextProds;
    });
  };

  const handleSaveSupplier = (supplier: StoreSupplier) => {
    setStoreSuppliers((prev) => {
      const next = [supplier, ...prev];
      persistStoreAndAccounting({suppliers: next});
      return next;
    });
  };

  const handleRecordPurchase = (invoice: PurchaseInvoice) => {
    setPurchaseInvoices((prev) => {
      const next = [invoice, ...prev];
      persistStoreAndAccounting({purchases: next});
      return next;
    });
    for (const item of invoice.items) {
      handleAdjustStock(item.productId, item.qty, 'purchase_in', `Purchase ${invoice.invoiceNumber}`, invoice.invoiceNumber);
    }
    setJournalEntries((prev) => {
      const je = buildJournalFromPurchaseInvoice(
        invoice,
        ledgerAccounts,
        prev,
        nextVoucherNumber(prev),
        session?.displayName || 'Accountant'
      );
      if (!je) return prev;
      const next = [je, ...prev];
      persistStoreAndAccounting({entries: next});
      return next;
    });
  };

  const handleCompletePosSale = (bill: PosBill) => {
    let postedJeId: string | undefined;
    setJournalEntries((prev) => {
      const je = buildJournalFromPosSale(bill, ledgerAccounts, prev, nextVoucherNumber(prev));
      if (!je) return prev;
      postedJeId = je.id;
      const next = [je, ...prev];
      persistStoreAndAccounting({entries: next});
      return next;
    });
    const billWithJournal: PosBill = postedJeId ? {...bill, journalEntryId: postedJeId} : bill;
    setPosBills((prev) => {
      const next = [billWithJournal, ...prev];
      persistStoreAndAccounting({bills: next});
      return next;
    });
    for (const item of bill.items) {
      if (item.kind === 'product') {
        handleAdjustStock(item.productId, -item.qty, 'sale_out', `POS Sale ${bill.billNumber}`, bill.billNumber);
      }
    }
    queueSync('pos_bills', 'create', `POS Bill ${bill.billNumber} (${formatCurrencyINR(bill.grandTotal)})`);
  };

  const handleRefundOrCancelBill = (billId: string, action: 'refunded' | 'cancelled', reason: string) => {
    const target = posBills.find((b) => b.id === billId);
    if (!target || target.status === 'refunded' || target.status === 'cancelled') return;
    setPosBills((prev) => {
      const next = prev.map((b) => (b.id === billId ? {...b, status: action} : b));
      persistStoreAndAccounting({bills: next});
      return next;
    });
    for (const item of target.items) {
      if (item.kind === 'product') {
        handleAdjustStock(item.productId, item.qty, 'refund_in', `${action.toUpperCase()} ${target.billNumber}: ${reason}`, target.billNumber);
      }
    }
    const origJe = journalEntries.find((e) => e.sourceModule === 'pos' && e.sourceTransactionId === billId && e.status === 'posted');
    if (origJe) {
      handleReverseJournalEntry(origJe.id, `${action} ${target.billNumber}: ${reason}`);
    }
  };

  const handleOpenCounterShift = (openingCash: number, notes: string) => {
    const shift: PosCounterSession = {
      id: `cs-${Date.now()}`,
      institutionId: institution.id,
      openedBy: session?.displayName || 'Counter Staff',
      openedAt: new Date().toISOString(),
      openingCash,
      status: 'open',
      notes: notes || undefined,
    };
    setCounterSessions((prev) => {
      const next = [shift, ...prev];
      persistStoreAndAccounting({sessions: next});
      return next;
    });
  };

  const handleCloseCounterShift = (sessionId: string, countedCash: number, notes: string) => {
    setCounterSessions((prev) => {
      const target = prev.find((s) => s.id === sessionId);
      if (!target) return prev;
      const cashSales = posBills
        .filter((b) => b.status !== 'cancelled' && b.status !== 'refunded' && b.createdAt >= target.openedAt)
        .reduce((sum, b) => sum + b.payments.filter((p) => p.method === 'cash').reduce((ps, p) => ps + p.amount, 0), 0);
      const expectedCash = Math.round((target.openingCash + cashSales) * 100) / 100;
      const variance = Math.round((countedCash - expectedCash) * 100) / 100;
      const next = prev.map((s) =>
        s.id === sessionId
          ? {
              ...s,
              closedAt: new Date().toISOString(),
              closingCashCounted: countedCash,
              expectedCash,
              variance,
              status: 'closed' as const,
              notes: notes || s.notes,
            }
          : s
      );
      persistStoreAndAccounting({sessions: next});
      return next;
    });
  };

  const handleAddLedgerAccount = (account: LedgerAccount) => {
    setLedgerAccounts((prev) => {
      const next = [...prev, account].sort((a, b) => a.code.localeCompare(b.code));
      persistStoreAndAccounting({accounts: next});
      return next;
    });
  };

  const handlePostManualJournal = (draft: Omit<JournalEntry, 'id' | 'voucherNumber' | 'createdAt' | 'status'>) => {
    setJournalEntries((prev) => {
      const entry: JournalEntry = {
        ...draft,
        id: `je-man-${Date.now()}`,
        voucherNumber: nextVoucherNumber(prev),
        status: 'posted',
        createdAt: new Date().toISOString(),
      };
      const next = [entry, ...prev];
      persistStoreAndAccounting({entries: next});
      return next;
    });
  };

  const handleReverseJournalEntry = (entryId: string, reason: string) => {
    setJournalEntries((prev) => {
      const orig = prev.find((e) => e.id === entryId);
      if (!orig || orig.status === 'reversed') return prev;
      const rev = createReversalJournalEntry(orig, reason, session?.displayName || 'Accountant', nextVoucherNumber(prev));
      const updatedPrev = prev.map((e) => (e.id === entryId ? {...e, status: 'reversed' as const, reversedById: rev.id} : e));
      const next = [rev, ...updatedPrev];
      persistStoreAndAccounting({entries: next});
      return next;
    });
  };

  const handleRecordPayment = async (payment: FeePayment) => {
    setPayments((prev) => [payment, ...prev]);
    // Auto-post fee payment to Double-Entry Accounting (duplicate-guarded)
    setJournalEntries((prev) => {
      const je = buildJournalFromFeePayment(payment, ledgerAccounts, prev, nextVoucherNumber(prev), session?.displayName || 'Accountant');
      if (!je) return prev;
      const next = [je, ...prev];
      persistStoreAndAccounting({entries: next});
      return next;
    });
    queueSync('payments', 'create', `Receipt ${payment.receiptNo} (${formatCurrencyINR(payment.amount)})`);
    if (session?.mode === 'firebase') {
      await setDoc(doc(db, 'institutions', institution.id, 'payments', payment.id), {
        institutionId: institution.id,
        studentId: payment.studentId,
        studentName: payment.studentName,
        className: payment.className,
        receiptNo: payment.receiptNo,
        category: payment.category,
        amount: payment.amount,
        discount: payment.discount,
        lateFee: payment.lateFee,
        mode: payment.mode,
        reference: payment.reference,
        date: payment.date,
        createdAt: serverTimestamp(),
      });
    }
  };

  const handleUpdateInstitutionPaymentSettings = async (patch: Partial<Institution>) => {
    setInstitution((prev) => ({...prev, ...patch}));
    queueSync('institutions', 'update', 'Updated isolated UPI/bank payment settings');
    if (session?.mode === 'firebase') {
      await updateDoc(doc(db, 'institutions', institution.id), {...patch, updatedAt: serverTimestamp()});
    }
  };

  const handleSaveMark = async (mark: ExamMark) => {
    setMarks((prev) => [mark, ...prev]);
    queueSync('marks', 'create', `Marks saved: ${mark.studentName} (${mark.subject})`);
    if (session?.mode === 'firebase') {
      await setDoc(doc(db, 'institutions', institution.id, 'marks', mark.id), {
        institutionId: institution.id,
        examId: mark.examId,
        examTitle: mark.examTitle,
        studentId: mark.studentId,
        studentName: mark.studentName,
        className: mark.className,
        subject: mark.subject,
        maxMarks: mark.maxMarks,
        obtainedMarks: mark.obtainedMarks,
        createdAt: serverTimestamp(),
      });
    }
  };

  const handleAddCommunication = async (item: CommunicationItem) => {
    setCommunications((prev) => [item, ...prev]);
    queueSync('communications', 'create', `Published ${item.kind}: ${item.title}`);
    if (session?.mode === 'firebase') {
      await setDoc(doc(db, 'institutions', institution.id, 'communications', item.id), {
        institutionId: institution.id,
        kind: item.kind,
        title: item.title,
        body: item.body,
        ...(item.className ? {className: item.className} : {}),
        ...(item.subject ? {subject: item.subject} : {}),
        ...(item.dueDate ? {dueDate: item.dueDate} : {}),
        createdBy: session.uid,
        createdAt: serverTimestamp(),
      });
    }
  };

  const handleSubmitPaymentRequest = async (
    req: Omit<PaymentRequest, 'id' | 'status' | 'createdAt' | 'submittedBy'>
  ) => {
    const newReq: PaymentRequest = {
      ...req,
      id: `pr-${Date.now()}`,
      status: 'pending_verification', // ALWAYS pending until Super Admin verifies
      submittedBy: session?.uid || 'sandbox-admin',
      createdAt: new Date().toISOString().slice(0, 10),
    };
    setPaymentRequests((prev) => [newReq, ...prev]);
    queueSync('payment_requests', 'create', `Submitted UPI proof ${newReq.utrNumber}`);
    if (session?.mode === 'firebase' && firebaseUser?.emailVerified) {
      await setDoc(doc(db, 'payment_requests', newReq.id), {
        institutionId: newReq.institutionId,
        institutionName: newReq.institutionName,
        planId: newReq.planId,
        cycle: newReq.cycle,
        amount: newReq.amount,
        extraStudents: newReq.extraStudents,
        utrNumber: newReq.utrNumber,
        proofName: newReq.proofName || '',
        status: 'pending_verification',
        submittedBy: firebaseUser.uid,
        createdAt: serverTimestamp(),
      });
    }
  };

  const handleCreateTicket = async (ticket: SupportTicket) => {
    const safeTicket = stripInternalNotesForRole(ticket, session?.role || 'school_admin');
    setSupportTickets((prev) => [ticket, ...prev]);
    queueSync('support_tickets', 'create', `Created ticket ${ticket.id}`);
    if (session?.mode === 'firebase') {
      const firestorePayload: Record<string, unknown> = {
        ...safeTicket,
        createdBy: session.uid,
        updatedAt: serverTimestamp(),
      };
      delete firestorePayload.internalNotes;
      await setDoc(doc(db, 'support_tickets', ticket.id), firestorePayload);
    }
  };

  const handleUpdateTicket = async (ticket: SupportTicket) => {
    setSupportTickets((prev) => prev.map((t) => (t.id === ticket.id ? ticket : t)));
    if (session?.mode === 'firebase') {
      const mainPayload: Record<string, unknown> = {
        ...ticket,
        updatedAt: serverTimestamp(),
      };
      delete mainPayload.internalNotes;
      await setDoc(doc(db, 'support_tickets', ticket.id), mainPayload, {merge: true});
      if (session.role === 'super_admin' && ticket.internalNotes && ticket.internalNotes.length > 0) {
        const latestNote = ticket.internalNotes[ticket.internalNotes.length - 1];
        await setDoc(doc(db, 'support_tickets', ticket.id, 'internal_notes', latestNote.id), latestNote);
      }
    }
  };

  // --- Backup & Restore with integrity checksum ---
  const handleBackupNow = () => {
    const payload = {
      brand: BRAND_NAME,
      institution,
      students,
      teachers,
      attendance,
      payments,
      marks,
      communications,
      exportedAt: new Date().toISOString(),
    };
    const body = JSON.stringify(payload);
    const checksum = computeChecksum(body);
    const envelope = JSON.stringify({checksum, payload}, null, 2);
    const blob = new Blob([envelope], {type: 'application/json'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${institution.code}-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);

    setBackups((prev) => [
      {
        id: `bkp-${Date.now()}`,
        label: `Manual backup (${institution.code})`,
        createdAt: new Date().toISOString().slice(0, 10),
        recordCount: students.length + payments.length + attendance.length,
        checksum,
        sizeKb: Math.max(1, Math.round(envelope.length / 1024)),
      },
      ...prev,
    ]);
    try {
      localStorage.setItem(`${LOCAL_CACHE_PREFIX}${institution.id}`, envelope);
    } catch {
      // Ignore quota errors on large archives
    }
  };

  const handleRestoreBackupFile = async (file: File): Promise<string> => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as {checksum?: string; payload?: Record<string, unknown>};
      if (!parsed.checksum || !parsed.payload) {
        return 'Invalid backup file format.';
      }
      const computed = computeChecksum(JSON.stringify(parsed.payload));
      if (computed !== parsed.checksum) {
        return 'Integrity check failed: backup checksum mismatch. Existing data preserved.';
      }
      if (Array.isArray(parsed.payload.students)) setStudents(parsed.payload.students as Student[]);
      if (Array.isArray(parsed.payload.teachers)) setTeachers(parsed.payload.teachers as Teacher[]);
      if (Array.isArray(parsed.payload.attendance)) setAttendance(parsed.payload.attendance as AttendanceRecord[]);
      if (Array.isArray(parsed.payload.payments)) setPayments(parsed.payload.payments as FeePayment[]);
      if (Array.isArray(parsed.payload.marks)) setMarks(parsed.payload.marks as ExamMark[]);
      if (Array.isArray(parsed.payload.communications)) setCommunications(parsed.payload.communications as CommunicationItem[]);
      return `Backup verified (${computed}) and restored cleanly.`;
    } catch {
      return 'Failed to read backup file. Existing data preserved.';
    }
  };

  // --- Super Admin Actions ---
  const handleSuperAdminUpdateSettings = async (next: PlatformSettings) => {
    setPlatformSettings(next);
    if (session?.mode === 'firebase' && session.role === 'super_admin') {
      await setDoc(doc(db, 'platform_settings', 'global'), {...next, updatedAt: serverTimestamp()});
    }
  };

  const handleSuperAdminInstStatus = async (instId: string, status: SubscriptionStatus) => {
    setAllInstitutions((prev) => prev.map((i) => (i.id === instId ? {...i, status} : i)));
    if (session?.mode === 'firebase' && session.role === 'super_admin') {
      await updateDoc(doc(db, 'institutions', instId), {status, updatedAt: serverTimestamp()});
    }
  };

  const handleSuperAdminVerifyPayment = async (
    request: PaymentRequest,
    decision: 'approved' | 'rejected',
    note: string
  ) => {
    setPaymentRequests((prev) =>
      prev.map((r) => (r.id === request.id ? {...r, status: decision, reviewNote: note, reviewedBy: session?.email} : r))
    );
    if (decision === 'approved') {
      const targetPlan = dynamicPlans.find((p) => p.id === request.planId);
      const durationDays =
        request.cycle === 'yearly'
          ? 365
          : request.cycle === 'half_yearly'
            ? 180
            : request.cycle === 'quarterly'
              ? 90
              : request.cycle === 'lifetime'
                ? 3650
                : 30;
      const startIso = new Date().toISOString().slice(0, 10);
      const expiryIso = new Date(Date.now() + durationDays * 86_400_000).toISOString().slice(0, 10);
      const gstAmt = lifecyclePolicy.gstApplicableOnInvoices
        ? Math.round((request.amount * lifecyclePolicy.gstPercent) / (100 + lifecyclePolicy.gstPercent))
        : 0;

      setAllInstitutions((prev) =>
        prev.map((i) =>
          i.id === request.institutionId
            ? {
                ...i,
                status: 'active',
                planId: request.planId,
                studentLimit: (targetPlan?.studentLimit ?? i.studentLimit) + (request.extraStudents || 0),
                subscriptionEndsAt: expiryIso,
              }
            : i
        )
      );
      setSubscriptions((prev) =>
        prev.map((s) =>
          s.institutionId === request.institutionId
            ? {
                ...s,
                planId: request.planId,
                planName: targetPlan?.name || request.planId,
                cycle: request.cycle,
                status: 'active',
                startDate: startIso,
                nextRenewalDate: expiryIso,
                expiryDate: expiryIso,
                studentLimit: (targetPlan?.studentLimit ?? s.studentLimit) + (request.extraStudents || 0),
                enabledFeatures: targetPlan ? {...targetPlan.features} : s.enabledFeatures,
                lastPaymentDate: startIso,
                lastPaymentAmount: request.amount,
                updatedAt: startIso,
              }
            : s
        )
      );
      const txnId = `txn-${Date.now()}`;
      setSubTransactions((prev) => [
        {
          id: txnId,
          orderId: request.id,
          institutionId: request.institutionId,
          institutionName: request.institutionName,
          gateway: 'upi_manual',
          gatewayTransactionId: request.utrNumber,
          amount: request.amount,
          currency: 'INR',
          status: 'success',
          idempotencyKey: `manual-${request.utrNumber}`,
          createdAt: startIso,
        },
        ...prev,
      ]);
      setSubInvoices((prev) => [
        {
          id: `inv-${Date.now()}`,
          invoiceNumber: `INV-${new Date().getFullYear()}-${String(prev.length + 1).padStart(4, '0')}`,
          institutionId: request.institutionId,
          institutionName: request.institutionName,
          institutionAddress: allInstitutions.find((i) => i.id === request.institutionId)?.address || 'India',
          planName: targetPlan?.name || request.planId,
          cycle: request.cycle,
          billingPeriodLabel: `${startIso} to ${expiryIso}`,
          subtotal: request.amount - gstAmt,
          discountAmount: 0,
          gstApplicable: lifecyclePolicy.gstApplicableOnInvoices,
          gstPercent: lifecyclePolicy.gstPercent,
          gstAmount: gstAmt,
          totalAmount: request.amount,
          paymentStatus: 'paid',
          transactionRef: request.utrNumber,
          issuedAt: startIso,
        },
        ...prev,
      ]);
    }
    setAuditLogs((prev) => [
      {
        id: `aud-${Date.now()}`,
        institutionId: request.institutionId,
        actorUid: session?.uid || '',
        action: decision === 'approved' ? 'PAYMENT_APPROVED' : 'PAYMENT_REJECTED',
        summary: `${decision.toUpperCase()} ${request.planId} (${formatCurrencyINR(request.amount)}) for ${request.institutionName}. UTR: ${request.utrNumber}`,
        createdAt: new Date().toISOString(),
      },
      ...prev,
    ]);
    if (session?.mode === 'firebase' && session.role === 'super_admin') {
      await updateDoc(doc(db, 'payment_requests', request.id), {
        status: decision,
        reviewedBy: session.email,
        reviewNote: note,
        updatedAt: serverTimestamp(),
      });
      if (decision === 'approved') {
        await updateDoc(doc(db, 'institutions', request.institutionId), {
          status: 'active',
          planId: request.planId,
          updatedAt: serverTimestamp(),
        });
      }
      await setDoc(doc(db, 'audit_logs', `aud-${Date.now()}`), {
        institutionId: request.institutionId,
        actorUid: session.uid,
        action: decision === 'approved' ? 'PAYMENT_APPROVED' : 'PAYMENT_REJECTED',
        summary: `${decision} ${request.planId} payment (${request.utrNumber})`,
        createdAt: serverTimestamp(),
      });
    }
  };

  const handleUpdateSubscription = (next: InstitutionSubscription, auditSummary: string) => {
    setSubscriptions((prev) => prev.map((s) => (s.id === next.id ? next : s)));
    setAllInstitutions((prev) =>
      prev.map((i) =>
        i.id === next.institutionId
          ? {...i, status: next.status, planId: next.planId, studentLimit: next.studentLimit, subscriptionEndsAt: next.expiryDate}
          : i
      )
    );
    setAuditLogs((prev) => [
      {id: `aud-${Date.now()}`, institutionId: next.institutionId, actorUid: session?.uid || '', action: 'SUBSCRIPTION_UPDATED', summary: auditSummary, createdAt: new Date().toISOString()},
      ...prev,
    ]);
  };

  const handleRecordTrialAction = (
    sub: InstitutionSubscription,
    action: 'start' | 'extend' | 'end' | 'revoke' | 'convert',
    days: number,
    note: string
  ) => {
    const today = new Date().toISOString().slice(0, 10);
    const baseMs = action === 'extend' ? Math.max(Date.now(), Date.parse(sub.expiryDate) || Date.now()) : Date.now();
    const nextExpiry = action === 'revoke' || action === 'end' ? today : new Date(baseMs + days * 86_400_000).toISOString().slice(0, 10);
    const nextStatus: SubscriptionStatus =
      action === 'convert' ? 'active' : action === 'revoke' || action === 'end' ? 'expired' : 'trial';

    handleUpdateSubscription(
      {
        ...sub,
        status: nextStatus,
        expiryDate: nextExpiry,
        nextRenewalDate: nextExpiry,
        trialUsed: true,
        trialHistoryCount: sub.trialHistoryCount + 1,
        updatedAt: today,
      },
      `Trial ${action} for ${sub.institutionName}: ${note}`
    );
    setTrialHistory((prev) => [
      {
        id: `trl-${Date.now()}`,
        institutionId: sub.institutionId,
        institutionName: sub.institutionName,
        startedAt: action === 'start' ? today : sub.startDate,
        endedAt: nextExpiry,
        durationDays: days,
        status: action === 'start' ? 'active' : action === 'extend' ? 'extended' : action === 'end' ? 'ended' : action === 'revoke' ? 'revoked' : 'converted',
        note,
      },
      ...prev,
    ]);
  };

  const handleProcessRefund = (invoice: SubscriptionInvoice, amount: number, reason: string) => {
    setSubRefunds((prev) => [
      {
        id: `rf-${Date.now()}`,
        invoiceId: invoice.id,
        institutionId: invoice.institutionId,
        institutionName: invoice.institutionName,
        amount,
        reason,
        status: 'processed',
        processedBy: session?.email || 'Super Admin',
        createdAt: new Date().toISOString().slice(0, 10),
      },
      ...prev,
    ]);
    setSubInvoices((prev) =>
      prev.map((inv) => (inv.id === invoice.id ? {...inv, paymentStatus: 'refunded'} : inv))
    );
    setAuditLogs((prev) => [
      {
        id: `aud-${Date.now()}`,
        institutionId: invoice.institutionId,
        actorUid: session?.uid || '',
        action: 'REFUND_PROCESSED',
        summary: `Refunded ${formatCurrencyINR(amount)} for ${invoice.invoiceNumber} (${reason})`,
        createdAt: new Date().toISOString(),
      },
      ...prev,
    ]);
  };

  const reportsSummary = useMemo(() => computeClassFeeReport(students, payments), [students, payments]);

  const exportFullReportCsv = () => {
    const rows = ['Class,Students,TotalFees,Collected,Pending']
      .concat(reportsSummary.map((r) => `${r.className},${r.studentCount},${r.totalFees},${r.collected},${r.pending}`))
      .join('\n');
    const blob = new Blob([rows], {type: 'text/csv;charset=utf-8;'});
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${institution.code}-analytics-report.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f3f5f8] text-sm text-[#334e68] dark:bg-[#081221] dark:text-[#cbd5e1]">
        Loading {BRAND_NAME}...
      </div>
    );
  }

  if (!session) {
    return (
      <ErrorBoundary>
        <AuthPortal
          theme={theme}
          onToggleTheme={toggleTheme}
          platformSettings={platformSettings}
          authBusy={authBusy}
          authError={authError}
          onGoogleSignIn={handleGoogleSignIn}
          onTeacherLogin={handleTeacherLogin}
          onRegisterInstitution={handleRegisterInstitution}
          onEnterSandbox={handleEnterSandbox}
          currentFirebaseUser={firebaseUser}
          existingInstitution={null}
        />
      </ErrorBoundary>
    );
  }

  const allowedNavIds = getNavItemsForRole(session.role, institution, platformSettings).map((n) => n.id);
  const currentTab: NavTabId = allowedNavIds.includes(activeTab) ? activeTab : allowedNavIds[0];

  const totalCollectedFees = payments.reduce((sum, p) => sum + (p.mode === 'refund' ? -p.amount : p.amount), 0);
  const totalFeeDue = students.reduce((sum, s) => sum + (s.annualFeeDue || 0), 0);
  const totalPendingFees = Math.max(0, totalFeeDue - totalCollectedFees);

  return (
    <ErrorBoundary>
      <SidebarShell
        session={session}
        institution={institution}
        platformSettings={platformSettings}
        institutionName={session.role === 'super_admin' ? `${BRAND_NAME} Platform` : institution.name}
        activeTab={currentTab}
        onSelectTab={setActiveTab}
        pendingSyncCount={syncQueue.filter((q) => q.status === 'pending').length}
        theme={theme}
        onToggleTheme={toggleTheme}
        onSignOut={() => void handleSignOut()}
      >
        {currentTab === 'super_admin' && session.role === 'super_admin' && (
          <SuperAdminModule
            institutions={allInstitutions}
            paymentRequests={paymentRequests}
            supportTickets={supportTickets}
            helpArticles={helpArticles}
            slaConfig={slaConfig}
            supportAgents={supportAgents}
            auditLogs={auditLogs}
            platformSettings={platformSettings}
            dynamicPlans={dynamicPlans}
            subscriptionAddons={subscriptionAddons}
            subscriptionCoupons={subscriptionCoupons}
            lifecyclePolicy={lifecyclePolicy}
            subscriptions={subscriptions}
            subTransactions={subTransactions}
            subInvoices={subInvoices}
            trialHistory={trialHistory}
            subRefunds={subRefunds}
            onUpdateSettings={handleSuperAdminUpdateSettings}
            onUpdateInstitutionStatus={handleSuperAdminInstStatus}
            onVerifyPaymentRequest={handleSuperAdminVerifyPayment}
            onUpdateTicket={handleUpdateTicket}
            onSaveHelpArticles={persistHelpArticles}
            onSaveSlaConfig={persistSlaConfig}
            onSavePlans={persistDynamicPlans}
            onSaveAddons={persistAddons}
            onSaveCoupons={persistCoupons}
            onSavePolicy={persistLifecyclePolicy}
            onUpdateSubscription={handleUpdateSubscription}
            onRecordTrialAction={handleRecordTrialAction}
            onProcessRefund={handleProcessRefund}
          />
        )}

        {currentTab === 'overview' && (
          <OverviewDashboard
            institution={institution}
            students={students}
            teachers={teachers}
            attendance={attendance}
            payments={payments}
            communications={communications}
            onNavigate={setActiveTab}
          />
        )}

        {currentTab === 'students' && (
          <StudentsModule
            institution={institution}
            students={students}
            teachers={teachers}
            onAddStudent={handleAddStudent}
            onBulkImportStudents={handleBulkImportStudents}
            onDeleteStudent={handleDeleteStudent}
            onAddTeacher={handleAddTeacher}
          />
        )}

        {currentTab === 'attendance' && (
          <AttendanceModule
            institution={institution}
            students={students}
            attendance={attendance}
            onMarkAttendance={handleMarkAttendance}
            institutionQrToken={institutionQrToken}
            canViewCampusQr={session.role !== 'teacher'}
            allowedClasses={session.role === 'teacher' ? session.assignedClasses : undefined}
          />
        )}

        {currentTab === 'teacher_portal' && (
          <TeacherPortalModule
            session={session}
            timetable={timetable}
            onOpenSupport={(view) => openSupportWith(view || 'tickets')}
          />
        )}

        {currentTab === 'fees' && (
          <FeesModule
            institution={institution}
            students={students}
            payments={payments}
            feeStructures={SANDBOX_FEE_STRUCTURES}
            onRecordPayment={handleRecordPayment}
            onUpdateInstitutionPaymentSettings={handleUpdateInstitutionPaymentSettings}
          />
        )}

        {currentTab === 'pos_store' && (
          <PosStoreModule
            institution={institution}
            businessSettings={businessSettings}
            actorName={session.displayName}
            students={students}
            products={storeProducts}
            suppliers={storeSuppliers}
            purchaseInvoices={purchaseInvoices}
            stockMovements={stockMovements}
            bills={posBills}
            counterSessions={counterSessions}
            onSaveProduct={handleSaveStoreProduct}
            onAdjustStock={handleAdjustStock}
            onSaveSupplier={handleSaveSupplier}
            onRecordPurchase={handleRecordPurchase}
            onCompleteSale={handleCompletePosSale}
            onRefundOrCancelBill={handleRefundOrCancelBill}
            onOpenCounter={handleOpenCounterShift}
            onCloseCounter={handleCloseCounterShift}
          />
        )}

        {currentTab === 'accounting' && (
          <AccountingModule
            institutionId={institution.id}
            actorName={session.displayName}
            accounts={ledgerAccounts}
            entries={journalEntries}
            onAddAccount={handleAddLedgerAccount}
            onPostJournalEntry={handlePostManualJournal}
            onReverseEntry={handleReverseJournalEntry}
          />
        )}

        {currentTab === 'exams' && (
          <ExamsModule
            institution={institution}
            students={students}
            marks={marks}
            onSaveMark={handleSaveMark}
            allowedSubjects={session.role === 'teacher' ? session.assignedSubjects : undefined}
          />
        )}

        {currentTab === 'academics' && (
          <AcademicsModule
            institution={institution}
            communications={communications}
            timetable={timetable}
            onAddCommunication={handleAddCommunication}
            createdByName={session.displayName}
          />
        )}

        {currentTab === 'business_settings' && (
          <BusinessSettingsModule
            settings={businessSettings}
            userRole={session.role}
            backups={backups}
            onSaveSettings={persistBusinessSettings}
            onOpenPdfStudio={() => setActiveTab('pdf_studio')}
            onCreateBackup={handleBackupNow}
            onExportBackupJson={handleBackupNow}
            onRestoreBackupJson={(jsonText) => {
              const f = new File([jsonText], 'restore.json', {type: 'application/json'});
              void handleRestoreBackupFile(f);
            }}
            onApplyTheme={(target) => {
              if (target !== theme) toggleTheme();
            }}
          />
        )}

        {currentTab === 'pdf_studio' && (
          <PdfDesignStudio
            templates={pdfTemplates}
            businessSettings={businessSettings}
            students={students}
            onSaveTemplates={persistPdfTemplates}
          />
        )}

        {currentTab === 'ai_assistant' && (
          <AiAssistantModule
            institution={institution}
            students={students}
            attendancePercent={computeAttendancePercentage(attendance)}
            feeCollected={totalCollectedFees}
            feePending={totalPendingFees}
            onDraftNotice={(title, body) => {
              void handleAddCommunication({
                id: `cm-${Date.now()}`,
                institutionId: institution.id,
                kind: 'notice',
                title,
                body,
                createdBy: session.displayName,
                createdAt: new Date().toISOString().slice(0, 10),
              });
              setActiveTab('academics');
            }}
          />
        )}

        {currentTab === 'curriculum' && (
          <CurriculumGradebookModule
            curriculum={curriculum}
            questionBank={questionBank}
            institutionId={institution.id}
            onSaveCurriculum={setCurriculum}
            onSaveQuestions={setQuestionBank}
          />
        )}

        {currentTab === 'portfolio' && (
          <PortfolioProgressModule
            students={students}
            marks={marks}
            attendance={attendance}
            portfolio={portfolio}
            institutionId={institution.id}
            institutionName={institution.name}
            onSavePortfolio={setPortfolio}
          />
        )}

        {currentTab === 'comm_hub' && (
          <CommWellbeingModule
            userRole={session.role}
            userName={session.displayName}
            institutionId={institution.id}
            students={students}
            threads={commThreads}
            behaviorRecords={behaviorRecords}
            onSaveThreads={setCommThreads}
            onSaveBehavior={setBehaviorRecords}
          />
        )}

        {currentTab === 'operations' && (
          <OperationsAnalyticsComplianceModule
            institutionId={institution.id}
            students={students}
            payments={payments}
            marks={marks}
            timetable={timetable}
            substitutions={substitutions}
            events={campusEvents}
            compliance={complianceItems}
            onSaveSubstitutions={setSubstitutions}
            onSaveEvents={setCampusEvents}
            onSaveCompliance={setComplianceItems}
            onOpenAiAssistant={() => setActiveTab('ai_assistant')}
          />
        )}

        {currentTab === 'reports' && (
          <div className="mx-auto max-w-6xl space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="font-display text-2xl font-bold">Reports &amp; Analytics</h1>
                <p className="mt-1 text-xs text-[#627d98] dark:text-[#94a3b8]">
                  Overall attendance {computeAttendancePercentage(attendance)}% · {students.length} students · {payments.length} transactions
                </p>
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={exportFullReportCsv} className="inline-flex items-center gap-1.5 rounded-xl bg-brand-700 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-800">
                  <Download className="h-3.5 w-3.5" /> Export CSV
                </button>
                <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1.5 rounded-xl border border-[#dce3ec] bg-white px-4 py-2 text-xs font-semibold dark:border-[#223859] dark:bg-[#0f1d32]">
                  <Printer className="h-3.5 w-3.5" /> Print PDF
                </button>
              </div>
            </div>
            <div className="overflow-x-auto rounded-2xl border border-[#dce3ec] bg-white p-5 dark:border-[#223859] dark:bg-[#0f1d32]">
              <table className="w-full min-w-[520px] text-left text-xs">
                <thead className="border-b border-[#dce3ec] text-[#627d98] dark:border-[#223859]">
                  <tr>
                    <th className="py-2 pr-3">Class</th>
                    <th className="py-2 pr-3 text-right">Students</th>
                    <th className="py-2 pr-3 text-right">Total Fees</th>
                    <th className="py-2 pr-3 text-right">Collected</th>
                    <th className="py-2 text-right">Pending</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#dce3ec] dark:divide-[#223859]">
                  {reportsSummary.map((r) => (
                    <tr key={r.className}>
                      <td className="py-2.5 pr-3 font-medium">{r.className}</td>
                      <td className="py-2.5 pr-3 text-right font-mono tabular-nums">{r.studentCount}</td>
                      <td className="py-2.5 pr-3 text-right font-mono tabular-nums">{formatCurrencyINR(r.totalFees)}</td>
                      <td className="py-2.5 pr-3 text-right font-mono text-emerald-700 tabular-nums dark:text-emerald-400">{formatCurrencyINR(r.collected)}</td>
                      <td className="py-2.5 text-right font-mono text-orange-600 tabular-nums dark:text-orange-400">{formatCurrencyINR(r.pending)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {currentTab === 'billing' && (
          <EnterpriseBillingModule
            session={session}
            institution={institution}
            platformSettings={platformSettings}
            plans={dynamicPlans}
            addons={subscriptionAddons}
            coupons={subscriptionCoupons}
            policy={lifecyclePolicy}
            subscription={
              subscriptions.find((s) => s.institutionId === institution.id) ||
              subscriptions[0]
            }
            paymentRequests={paymentRequests.filter(
              (p) => session.role === 'super_admin' || p.institutionId === institution.id
            )}
            transactions={subTransactions.filter(
              (t) => session.role === 'super_admin' || t.institutionId === institution.id
            )}
            invoices={subInvoices.filter(
              (inv) => session.role === 'super_admin' || inv.institutionId === institution.id
            )}
            notifications={subNotifications.filter(
              (n) => session.role === 'super_admin' || n.institutionId === institution.id
            )}
            onSubmitPaymentRequest={handleSubmitPaymentRequest}
            onToggleAutoRenew={(enabled) => {
              const current = subscriptions.find((s) => s.institutionId === institution.id) || subscriptions[0];
              if (current) {
                setSubscriptions((prev) =>
                  prev.map((s) => (s.id === current.id ? {...s, autoRenew: enabled} : s))
                );
              }
            }}
            onOpenSupportTicket={(category) => openSupportWith('create', category)}
          />
        )}

        {currentTab === 'support' && (
          <SupportCenterModule
            session={session}
            institution={institution}
            studentCount={students.length}
            paymentRequests={paymentRequests.filter((p) => p.institutionId === institution.id)}
            tickets={
              session.role === 'super_admin'
                ? supportTickets
                : supportTickets.filter((t) => t.institutionId === institution.id)
            }
            helpArticles={helpArticles}
            slaConfig={slaConfig}
            initialView={supportInitialView}
            initialCategory={supportInitialCategory}
            onCreateTicket={handleCreateTicket}
            onUpdateTicket={handleUpdateTicket}
          />
        )}

        {currentTab === 'settings' && (
          <SettingsSyncModule
            institution={institution}
            syncQueue={syncQueue}
            backups={backups}
            onSyncNow={() => setSyncQueue((prev) => prev.map((q) => ({...q, status: 'synced'})))}
            onBackupNow={handleBackupNow}
            onRestoreBackupFile={handleRestoreBackupFile}
          />
        )}

        {currentTab === 'student_portal' && (
          <StudentParentPortal
            role={session.role === 'parent' ? 'parent' : 'student'}
            institution={institution}
            student={students.find((s) => s.id === session.linkedStudentId) || students[0]}
            attendance={attendance}
            payments={payments}
            marks={marks}
            communications={communications}
            timetable={timetable}
            onOpenSupport={(view) => openSupportWith(view || 'tickets')}
          />
        )}
      </SidebarShell>
    </ErrorBoundary>
  );
}
