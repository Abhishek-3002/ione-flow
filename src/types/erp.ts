export const BRAND_NAME = 'ione flow';
export const BRAND_OWNER = 'FIXBYTE INDIA';
export const IONE_ERP_URL = 'https://ionehook.vercel.app';
export const SUPER_ADMIN_EMAIL = 'hiddenvirus3002@gmail.com';
export const APP_VERSION = '3.0.0';

// Official IONE Support contact details (displayed across the platform)
export const IONE_SUPPORT_BRAND = 'IONE Support';
export const IONE_SUPPORT_PHONE = '7357204736';
export const IONE_SUPPORT_PHONE_HREF = 'tel:+917357204736';
export const IONE_SUPPORT_WHATSAPP_NUMBER = '917357204736';
export const IONE_SUPPORT_EMAIL = 'ionesupport.team@gmail.com';
export const IONE_SUPPORT_EMAIL_HREF = 'mailto:ionesupport.team@gmail.com';

export type UserRole =
  | 'super_admin'
  | 'school_admin'
  | 'teacher'
  | 'accountant'
  | 'receptionist'
  | 'student'
  | 'parent'
  | 'staff';

export type InstitutionType = 'school' | 'college' | 'coaching' | 'university' | 'institute';

export const INSTITUTION_TYPE_META: Record<
  InstitutionType,
  {label: string; shortLabel: string; cohortLabel: string; structureLabel: string; assessmentLabel: string}
> = {
  school: {
    label: 'School (K-12)',
    shortLabel: 'School',
    cohortLabel: 'Classes & Sections',
    structureLabel: 'Board / Grade',
    assessmentLabel: 'Exams & Report Cards',
  },
  college: {
    label: 'College',
    shortLabel: 'College',
    cohortLabel: 'Departments & Semesters',
    structureLabel: 'Degree / Credits',
    assessmentLabel: 'Semester Exams & CGPA',
  },
  coaching: {
    label: 'Coaching Center',
    shortLabel: 'Coaching',
    cohortLabel: 'Courses & Batches',
    structureLabel: 'Target Exam / Batch',
    assessmentLabel: 'Test Series & Ranks',
  },
  university: {
    label: 'University',
    shortLabel: 'University',
    cohortLabel: 'Faculties & Programs',
    structureLabel: 'School / Credits',
    assessmentLabel: 'Semester & Transcripts',
  },
  institute: {
    label: 'Institute / Academy',
    shortLabel: 'Institute',
    cohortLabel: 'Programs & Batches',
    structureLabel: 'Course Track',
    assessmentLabel: 'Assessments & Certificates',
  },
};
export type SubscriptionStatus =
  | 'trial'
  | 'active'
  | 'pending_payment'
  | 'pending_verification'
  | 'payment_failed'
  | 'grace_period'
  | 'expiring_soon'
  | 'expired'
  | 'suspended'
  | 'cancelled'
  | 'refund_pending'
  | 'refunded';
export type PlanId = string; // Supports dynamic custom plans created by Super Admin
export type BillingCycle = 'monthly' | 'quarterly' | 'half_yearly' | 'yearly' | 'lifetime' | 'custom';
export type AttendanceStatus = 'present' | 'absent' | 'late' | 'half_day' | 'leave';
export type FeeCategory = 'admission' | 'tuition' | 'transport' | 'exam' | 'other';
export type PaymentMode = 'cash' | 'upi' | 'bank_transfer' | 'cheque' | 'refund' | 'razorpay';
export type PaymentRequestStatus = 'pending_verification' | 'approved' | 'rejected';

export interface SubscriptionPlan {
  id: Exclude<PlanId, 'trial'>;
  name: string;
  tagline: string;
  monthlyPrice: number | null;
  yearlyPrice: number | null;
  studentLimit: number | null;
  highlights: string[];
  entitledModules: EnterpriseModuleKey[];
}

export type EnterpriseModuleKey =
  | 'business_settings'
  | 'pdf_studio'
  | 'ai_assistant'
  | 'curriculum'
  | 'gradebook'
  | 'portfolio'
  | 'progress_reports'
  | 'comm_hub'
  | 'wellbeing'
  | 'operations'
  | 'analytics'
  | 'compliance';

export const ENTERPRISE_MODULE_META: {key: EnterpriseModuleKey; label: string; description: string}[] = [
  {key: 'business_settings', label: 'Business Settings', description: 'Identity, tax/legal, bank/UPI, numbering, branding & permissions.'},
  {key: 'pdf_studio', label: 'PDF Design Studio', description: 'Drag-and-drop template editor for 15 printable document types.'},
  {key: 'ai_assistant', label: 'AI Academic Assistant', description: 'Permission-controlled server-side drafting workspace (review required).'},
  {key: 'curriculum', label: 'Curriculum & Lessons', description: 'Syllabus tracking, yearly plans, objectives & chapter completion.'},
  {key: 'gradebook', label: 'Assessment & Gradebook', description: 'Question bank, automated objective checking & grading analytics.'},
  {key: 'portfolio', label: 'Student Portfolio', description: 'Projects, achievements, certificates, skills & learning evidence.'},
  {key: 'progress_reports', label: 'Smart Progress Reports', description: 'Strengths, growth areas, attendance & printable parent summaries.'},
  {key: 'comm_hub', label: 'Communication Hub', description: 'Parent-teacher messaging, circulars, notices & WhatsApp handoff.'},
  {key: 'wellbeing', label: 'Behavior & Wellbeing', description: 'Positive notes, discipline logs & role-restricted counseling records.'},
  {key: 'operations', label: 'Smart Class Operations', description: 'Timetable, substitutions, room allocation & events calendar.'},
  {key: 'analytics', label: 'Advanced Analytics', description: 'Admissions, academic, staff & fee analytics with AI insight drafts.'},
  {key: 'compliance', label: 'Accreditation & Compliance', description: 'Education standards checklist, evidence vault & audit reports.'},
];

export const ALL_MODULE_KEYS: EnterpriseModuleKey[] = ENTERPRISE_MODULE_META.map((m) => m.key);

export const SUBSCRIPTION_PLANS: SubscriptionPlan[] = [
  {
    id: 'starter',
    name: 'Starter',
    tagline: 'For small schools & coaching centers',
    monthlyPrice: 499,
    yearlyPrice: 4990,
    studentLimit: 100,
    highlights: ['Up to 100 students', 'Offline + online sync', 'Business Settings & receipts', 'Attendance & WhatsApp prep'],
    entitledModules: ['business_settings', 'pdf_studio', 'comm_hub', 'operations'],
  },
  {
    id: 'growth',
    name: 'Growth',
    tagline: 'For growing schools & academies',
    monthlyPrice: 999,
    yearlyPrice: 9990,
    studentLimit: 500,
    highlights: ['Up to 500 students', 'Teacher ID/PIN + QR attendance', 'PDF Studio (15 templates)', 'Curriculum, Portfolio & Reports'],
    entitledModules: ['business_settings', 'pdf_studio', 'curriculum', 'gradebook', 'portfolio', 'progress_reports', 'comm_hub', 'operations'],
  },
  {
    id: 'professional',
    name: 'Professional',
    tagline: 'For multi-stream schools & colleges',
    monthlyPrice: 1999,
    yearlyPrice: 19990,
    studentLimit: 1500,
    highlights: ['Up to 1,500 students', 'AI Academic Assistant included', 'Behavior & Wellbeing (restricted)', 'Advanced Analytics'],
    entitledModules: ['business_settings', 'pdf_studio', 'ai_assistant', 'curriculum', 'gradebook', 'portfolio', 'progress_reports', 'comm_hub', 'wellbeing', 'operations', 'analytics'],
  },
  {
    id: 'institution',
    name: 'Institution',
    tagline: 'For large colleges & campuses',
    monthlyPrice: 3999,
    yearlyPrice: 39990,
    studentLimit: 5000,
    highlights: ['Up to 5,000 students', 'Full Compliance & Accreditation', 'Priority support desk', 'Multi-department controls'],
    entitledModules: ALL_MODULE_KEYS,
  },
  {
    id: 'enterprise',
    name: 'Enterprise',
    tagline: 'For groups, trusts & universities',
    monthlyPrice: null,
    yearlyPrice: null,
    studentLimit: null,
    highlights: ['Custom student capacity', 'All 12 enterprise modules', 'Custom AI usage limits', 'Dedicated SLA & onboarding'],
    entitledModules: ALL_MODULE_KEYS,
  },
];

export interface Institution {
  id: string;
  name: string;
  type: InstitutionType;
  code: string;
  ownerUid: string;
  ownerName: string;
  email: string;
  phone: string;
  address: string;
  academicYear: string;
  status: SubscriptionStatus;
  planId: PlanId;
  studentLimit: number;
  extraStudents: number;
  trialEndsAt?: string;
  subscriptionEndsAt?: string;
  upiId: string;
  bankName: string;
  accountHolder: string;
  accountNumber: string;
  ifscCode: string;
  whatsappNumber: string;
  paymentInstructions: string;
  enabledModules?: Partial<Record<EnterpriseModuleKey, boolean>>;
  aiMonthlyLimit?: number;
  studentSupportEnabled?: boolean;
  parentSupportEnabled?: boolean;
  createdAt: string;
}

export interface Student {
  id: string;
  institutionId: string;
  admissionNo: string;
  rollNo: string;
  fullName: string;
  className: string;
  section: string;
  academicYear: string;
  guardianName: string;
  guardianPhone: string;
  address: string;
  previousSchool?: string;
  annualFeeDue: number;
  status: 'active' | 'promoted' | 'transferred' | 'inactive';
  createdAt: string;
}

export interface Teacher {
  id: string;
  institutionId: string;
  employeeId: string;
  fullName: string;
  phone: string;
  department: string;
  assignedClasses: string[];
  assignedSubjects: string[];
  status: 'active' | 'on_leave' | 'inactive';
  createdAt: string;
}

export interface AttendanceRecord {
  id: string;
  institutionId: string;
  studentId: string;
  studentName: string;
  className: string;
  section: string;
  date: string;
  status: AttendanceStatus;
  markedBy: string;
}

export interface TeacherAttendanceEntry {
  id: string;
  institutionCode: string;
  employeeId: string;
  teacherName: string;
  date: string;
  checkInTime: string;
  checkOutTime: string | null;
  method: 'qr';
}

export interface FeeStructure {
  id: string;
  className: string;
  admissionFee: number;
  tuitionFee: number;
  transportFee: number;
  examFee: number;
  otherFee: number;
}

export interface FeePayment {
  id: string;
  institutionId: string;
  studentId: string;
  studentName: string;
  className: string;
  receiptNo: string;
  category: FeeCategory;
  amount: number;
  discount: number;
  lateFee: number;
  mode: PaymentMode;
  reference: string;
  date: string;
}

export interface ExamMark {
  id: string;
  institutionId: string;
  examId: string;
  examTitle: string;
  studentId: string;
  studentName: string;
  className: string;
  subject: string;
  maxMarks: number;
  obtainedMarks: number;
}

export interface TimetableSlot {
  id: string;
  day: 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat';
  period: string;
  className: string;
  subject: string;
  teacherName: string;
  room: string;
}

export interface CommunicationItem {
  id: string;
  institutionId: string;
  kind: 'homework' | 'notice' | 'exam' | 'holiday' | 'fee_reminder' | 'emergency';
  title: string;
  body: string;
  className?: string;
  section?: string;
  subject?: string;
  dueDate?: string;
  createdBy: string;
  createdAt: string;
}

export interface PaymentRequest {
  id: string;
  institutionId: string;
  institutionName: string;
  institutionCode?: string;
  currentPlanId?: string;
  planId: PlanId;
  cycle: BillingCycle;
  amount: number;
  extraStudents: number;
  utrNumber: string;
  paymentDate?: string;
  paymentMethod?: 'upi' | 'bank_transfer' | 'cash' | 'razorpay';
  couponCode?: string;
  proofName?: string;
  proofPreviewDataUrl?: string;
  status: PaymentRequestStatus;
  submittedBy: string;
  reviewedBy?: string;
  reviewNote?: string;
  createdAt: string;
}

export type SupportTicketCategory =
  | 'subscription_problems'
  | 'payment_problems'
  | 'upi_problems'
  | 'payment_verification'
  | 'plan_upgrade_downgrade'
  | 'subscription_expiry'
  | 'extra_student_limit'
  | 'login_problems'
  | 'teacher_pin_problems'
  | 'student_management'
  | 'attendance'
  | 'fee_management'
  | 'pdf_and_printing'
  | 'bank_details'
  | 'ai_features'
  | 'offline_synchronization'
  | 'data_backup'
  | 'windows_desktop_app'
  | 'android_app'
  | 'technical_bugs'
  | 'feature_requests'
  | 'other_issues';

export const SUPPORT_TICKET_CATEGORIES: {
  id: SupportTicketCategory;
  label: string;
  subcategories: string[];
  isSubscription?: boolean;
  teacherAllowed?: boolean;
  studentParentAllowed?: boolean;
}[] = [
  {id: 'subscription_problems', label: 'Subscription Problems', subcategories: ['Activation Pending', 'Trial Expired', 'Plan Missing'], isSubscription: true},
  {id: 'payment_problems', label: 'Payment Problems', subcategories: ['Amount Debited', 'Failed Checkout', 'Invoice Mismatch'], isSubscription: true},
  {id: 'upi_problems', label: 'UPI Problems', subcategories: ['QR Not Scanning', 'UPI App Error', 'Wrong Remark'], isSubscription: true},
  {id: 'payment_verification', label: 'Payment Verification', subcategories: ['UTR Verification', 'Screenshot Upload', 'Approval Delay'], isSubscription: true},
  {id: 'plan_upgrade_downgrade', label: 'Plan Upgrade/Downgrade', subcategories: ['Upgrade Request', 'Downgrade Request', 'Billing Cycle Change'], isSubscription: true},
  {id: 'subscription_expiry', label: 'Subscription Expiry', subcategories: ['Renewal Help', 'Grace Period', 'Expired Notice'], isSubscription: true},
  {id: 'extra_student_limit', label: 'Extra Student Limit', subcategories: ['Increase Capacity', 'Pricing Query', 'Bulk Import Blocked'], isSubscription: true},
  {id: 'login_problems', label: 'Login Problems', subcategories: ['Google Sign-In', 'Account Locked', 'Session Expired'], teacherAllowed: true, studentParentAllowed: true},
  {id: 'teacher_pin_problems', label: 'Teacher PIN Problems', subcategories: ['Reset PIN', 'Invalid Employee ID', 'QR Check-in Blocked'], teacherAllowed: true},
  {id: 'student_management', label: 'Student Management', subcategories: ['Admission Form', 'CSV Import', 'Promote / Transfer'], teacherAllowed: true},
  {id: 'attendance', label: 'Attendance', subcategories: ['Daily Marking', 'QR Attendance', 'Monthly Report'], teacherAllowed: true, studentParentAllowed: true},
  {id: 'fee_management', label: 'Fee Management', subcategories: ['Receipt Error', 'Due Balance', 'Discount / Late Fee'], studentParentAllowed: true},
  {id: 'pdf_and_printing', label: 'PDF and Printing', subcategories: ['Template Layout', 'Hindi Font Issue', 'Logo / Stamp'], teacherAllowed: true},
  {id: 'bank_details', label: 'Bank Details', subcategories: ['Account Update', 'IFSC Validation', 'Category Routing']},
  {id: 'ai_features', label: 'AI Features', subcategories: ['Quota Limit', 'Hindi Output', 'Generation Error'], teacherAllowed: true},
  {id: 'offline_synchronization', label: 'Offline Synchronization', subcategories: ['Sync Queue Stuck', 'Conflict Warning', 'Cache Clear'], teacherAllowed: true},
  {id: 'data_backup', label: 'Data Backup', subcategories: ['Backup Export', 'Restore Checksum', 'Scheduled Snapshot']},
  {id: 'windows_desktop_app', label: 'Windows Desktop Application', subcategories: ['Install PWA', 'Update Check', 'Print Dialog'], teacherAllowed: true},
  {id: 'android_app', label: 'Android Application', subcategories: ['Home Screen Install', 'Mobile Layout', 'Camera / Upload'], teacherAllowed: true, studentParentAllowed: true},
  {id: 'technical_bugs', label: 'Technical Bugs', subcategories: ['UI Glitch', 'Slow Loading', 'Unexpected Error'], teacherAllowed: true, studentParentAllowed: true},
  {id: 'feature_requests', label: 'Feature Requests', subcategories: ['New Module', 'Report Format', 'Workflow Enhancement'], teacherAllowed: true},
  {id: 'other_issues', label: 'Other Issues', subcategories: ['General Enquiry', 'Onboarding Call', 'Training'], teacherAllowed: true, studentParentAllowed: true},
];

export type SupportTicketStatus =
  | 'open'
  | 'in_progress'
  | 'waiting_for_customer'
  | 'escalated'
  | 'resolved'
  | 'closed';

export type SupportTicketPriority = 'low' | 'medium' | 'high' | 'urgent';

export interface SupportAttachment {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  kind: 'image' | 'video' | 'document';
  uploadedBy: string;
  uploadedAt: string;
  downloadUrl?: string;
}

export interface SupportMessage {
  id: string;
  senderUid: string;
  senderName: string;
  senderRole: UserRole | 'support_agent';
  body: string;
  sentAt: string;
  attachments?: SupportAttachment[];
}

export interface SupportInternalNote {
  id: string;
  authorUid: string;
  authorName: string;
  body: string;
  createdAt: string;
}

export interface SupportTimelineEvent {
  id: string;
  action: string;
  actor: string;
  detail: string;
  timestamp: string;
}

export interface SubscriptionDiagnostics {
  institutionId: string;
  institutionName: string;
  institutionCode: string;
  currentPlan: PlanId;
  subscriptionStartDate: string;
  subscriptionExpiryDate: string;
  subscriptionStatus: SubscriptionStatus;
  studentLimit: number;
  currentStudentCount: number;
  paymentReference: string;
  utrNumber: string;
  paymentVerificationStatus: PaymentRequestStatus | 'none';
}

export interface SupportSatisfactionRating {
  stars: 1 | 2 | 3 | 4 | 5;
  wasResolved: boolean;
  feedback: string;
  comments: string;
  submittedAt: string;
}

export interface SupportNotificationLog {
  id: string;
  ticketId: string;
  event: 'created' | 'assigned' | 'replied' | 'status_changed' | 'info_requested' | 'resolved' | 'reopened';
  channel: 'email' | 'whatsapp' | 'in_app';
  recipient: string;
  deliveryStatus: 'delivered' | 'provider_not_configured' | 'failed';
  detail: string;
  createdAt: string;
}

export interface SupportTicket {
  id: string; // e.g., IONE-2026-0001
  institutionId: string;
  institutionName: string;
  institutionCode?: string;
  createdBy: string;
  createdByName: string;
  createdByRole: UserRole;
  contactInfo: string;
  category: SupportTicketCategory;
  subcategory: string;
  subject: string;
  message: string;
  priority: SupportTicketPriority;
  status: SupportTicketStatus;
  assignedAgent?: string;
  attachments: SupportAttachment[];
  messages: SupportMessage[];
  internalNotes?: SupportInternalNote[]; // STRICTLY Super Admin / authorized support agent only
  timeline: SupportTimelineEvent[];
  diagnostics?: SubscriptionDiagnostics;
  rating?: SupportSatisfactionRating;
  createdAt: string;
  updatedAt: string;
  firstRespondedAt?: string;
  resolvedAt?: string;
  closedAt?: string;
}

export type HelpCenterCategory =
  | 'Getting Started'
  | 'School Setup'
  | 'Student Management'
  | 'Teacher Management'
  | 'Attendance'
  | 'Fee Management'
  | 'Examinations'
  | 'PDF Designer'
  | 'Business Settings'
  | 'UPI and Bank Settings'
  | 'Subscription'
  | 'Offline Mode'
  | 'Android App'
  | 'Windows App'
  | 'Account Security';

export const HELP_CENTER_CATEGORIES: HelpCenterCategory[] = [
  'Getting Started',
  'School Setup',
  'Student Management',
  'Teacher Management',
  'Attendance',
  'Fee Management',
  'Examinations',
  'PDF Designer',
  'Business Settings',
  'UPI and Bank Settings',
  'Subscription',
  'Offline Mode',
  'Android App',
  'Windows App',
  'Account Security',
];

export interface HelpArticle {
  id: string;
  category: HelpCenterCategory;
  title: string;
  summary: string;
  body: string;
  videoUrl?: string;
  published: boolean;
  updatedBy: string;
  updatedAt: string;
}

export interface SupportSlaConfig {
  enabled: boolean; // Never promise fixed times unless Super Admin configures and enables
  firstResponseHours: Record<SupportTicketPriority, number>;
  resolutionHours: Record<SupportTicketPriority, number>;
  workingHours: string;
  holidays: string[];
  escalationRules: string;
  overdueAlertsEnabled: boolean;
  updatedAt: string;
}

export interface SupportAgent {
  id: string;
  name: string;
  email: string;
  department: string;
  permissions: ('view_all' | 'reply' | 'escalate' | 'internal_notes' | 'manage_help')[];
}

export interface PlatformSettings {
  extraStudentPriceMonthly: number;
  extraStudentPriceYearly: number;
  maintenanceMode: boolean;
  announcement: string;
  platformUpiId: string;
  platformUpiName: string;
  supportWhatsapp: string;
  defaultAiMonthlyLimit?: number;
  globalModules?: Partial<Record<EnterpriseModuleKey, boolean>>;
  defaultAcademicYear?: string;
}

export interface AuditLog {
  id: string;
  institutionId?: string;
  actorUid: string;
  action: string;
  summary: string;
  createdAt: string;
}

export interface SyncQueueItem {
  id: string;
  entity: string;
  operation: 'create' | 'update' | 'delete';
  summary: string;
  queuedAt: string;
  status: 'pending' | 'synced' | 'conflict';
}

export interface BackupRecord {
  id: string;
  label: string;
  createdAt: string;
  recordCount: number;
  checksum: string;
  sizeKb: number;
}

export interface AuthSession {
  mode: 'firebase' | 'teacher_api' | 'sandbox';
  uid: string;
  email: string;
  emailVerified: boolean;
  displayName: string;
  role: UserRole;
  institutionId: string;
  institutionCode: string;
  teacherToken?: string;
  employeeId?: string;
  assignedClasses?: string[];
  assignedSubjects?: string[];
  linkedStudentId?: string;
}

// =====================================================================
// ENTERPRISE UPGRADE: BUSINESS SETTINGS (10 Sub-sections)
// =====================================================================
export type StaffPermissionKey =
  | 'students_manage'
  | 'attendance_mark'
  | 'fees_collect'
  | 'fees_settings'
  | 'exams_manage'
  | 'ai_assistant'
  | 'pdf_studio'
  | 'counseling_view'
  | 'communications_send'
  | 'compliance_edit'
  | 'backup_export';

export type StaffPermissionSet = Record<StaffPermissionKey, boolean>;

export interface FeeCategoryPaymentConfig {
  category: FeeCategory;
  upiId: string;
  accountNumber: string;
  ifscCode: string;
  paymentNote: string;
  cashEnabled: boolean;
  onlineEnabled: boolean;
  upiEnabled: boolean;
}

export interface BusinessSettings {
  institutionId: string;
  // 1. Business Identity
  identity: {
    displayName: string;
    legalName: string;
    institutionType: InstitutionType;
    registrationNumber: string;
    affiliationNumber: string;
    schoolCode: string;
    establishmentYear: string;
    logoDataUrl: string;
    faviconDataUrl: string;
    stampDataUrl: string;
    principalPhotoDataUrl: string;
    authorizedSignatureDataUrl: string;
  };
  // 2. Address and Contact
  contact: {
    address: string;
    country: string;
    state: string;
    district: string;
    city: string;
    pinCode: string;
    mobile: string;
    alternateNumber: string;
    email: string;
    website: string;
    whatsappNumber: string;
    googleMapsUrl: string;
  };
  // 3. Tax and Legal (GST is optional)
  taxLegal: {
    gstApplicable: boolean;
    gstin: string;
    pan: string;
    tan: string;
    registrationDetails: string;
    affiliationDetails: string;
    financialYear: string;
    legalTerms: string;
    customDisclaimer: string;
  };
  // 4. Bank & Payment Settings (restricted to authorized admins)
  banking: {
    bankName: string;
    accountHolder: string;
    accountNumber: string;
    ifscCode: string;
    branchName: string;
    accountType: 'current' | 'savings' | 'trust';
    upiId: string;
    upiQrDataUrl: string;
    paymentDisplayName: string;
    paymentInstructions: string;
    gatewayProvider: 'none' | 'razorpay' | 'cashfree' | 'phonepe' | 'stripe';
    gatewayMerchantId: string;
    gatewayEnabled: boolean;
    cashEnabled: boolean;
    onlineEnabled: boolean;
    upiEnabled: boolean;
    categoryConfigs: FeeCategoryPaymentConfig[];
  };
  // 5. Numbering & Document Settings
  numbering: {
    receiptPrefix: string;
    invoicePrefix: string;
    admissionFormat: string;
    rollFormat: string;
    certificatePrefix: string;
    nextReceiptSerial: number;
    nextInvoiceSerial: number;
    nextCertificateSerial: number;
    sessionBasedNumbering: boolean;
    customFooter: string;
    termsAndConditions: string;
  };
  // 6. Academic Configuration
  academic: {
    sessions: string[];
    activeSession: string;
    terms: string[];
    gradingSystem: 'percentage_letter' | 'gpa_10' | 'cbse_9_point' | 'pass_fail';
    examTypes: string[];
    subjects: string[];
    classes: string[];
    sections: string[];
    periodTimings: string;
    workingDays: string[];
    holidays: string[];
    minAttendancePercent: number;
    promotionMinPercent: number;
  };
  // 7. Branding & Appearance
  branding: {
    primaryColor: string;
    secondaryColor: string;
    loginHeadline: string;
    loginSubtitle: string;
    dashboardTagline: string;
    pdfAccentColor: string;
    defaultTheme: 'light' | 'dark' | 'system';
  };
  // 8. Staff Permissions Matrix
  permissions: Record<'teacher' | 'accountant' | 'receptionist' | 'staff', StaffPermissionSet>;
  // 9. Backup & Sync Preferences
  backup: {
    autoBackupEnabled: boolean;
    frequency: 'daily' | 'weekly' | 'monthly';
    retentionCount: number;
    lastSyncedAt: string;
  };
}

// =====================================================================
// PDF DESIGN STUDIO (15 Separate Customizable Templates)
// =====================================================================
export type PdfTemplateId =
  | 'fee_receipt'
  | 'fee_invoice'
  | 'student_id_card'
  | 'teacher_id_card'
  | 'marksheet'
  | 'progress_report'
  | 'admit_card'
  | 'transfer_certificate'
  | 'bonafide_certificate'
  | 'character_certificate'
  | 'study_certificate'
  | 'attendance_report'
  | 'fee_due_notice'
  | 'salary_slip'
  | 'admission_form';

export const PDF_TEMPLATE_CATALOG: {id: PdfTemplateId; label: string; category: string; defaultPage: 'A4' | 'A5' | 'ID-Card' | 'Thermal'}[] = [
  {id: 'fee_receipt', label: 'Fee Receipt', category: 'Finance', defaultPage: 'A5'},
  {id: 'fee_invoice', label: 'Fee Invoice', category: 'Finance', defaultPage: 'A4'},
  {id: 'student_id_card', label: 'Student ID Card', category: 'Identity', defaultPage: 'ID-Card'},
  {id: 'teacher_id_card', label: 'Teacher ID Card', category: 'Identity', defaultPage: 'ID-Card'},
  {id: 'marksheet', label: 'Marksheet', category: 'Academic', defaultPage: 'A4'},
  {id: 'progress_report', label: 'Progress Report', category: 'Academic', defaultPage: 'A4'},
  {id: 'admit_card', label: 'Admit Card', category: 'Academic', defaultPage: 'A5'},
  {id: 'transfer_certificate', label: 'Transfer Certificate', category: 'Certificate', defaultPage: 'A4'},
  {id: 'bonafide_certificate', label: 'Bonafide Certificate', category: 'Certificate', defaultPage: 'A4'},
  {id: 'character_certificate', label: 'Character Certificate', category: 'Certificate', defaultPage: 'A4'},
  {id: 'study_certificate', label: 'Study Certificate', category: 'Certificate', defaultPage: 'A4'},
  {id: 'attendance_report', label: 'Attendance Report', category: 'Operations', defaultPage: 'A4'},
  {id: 'fee_due_notice', label: 'Fee Due Notice', category: 'Finance', defaultPage: 'A5'},
  {id: 'salary_slip', label: 'Salary Slip', category: 'HR & Payroll', defaultPage: 'A5'},
  {id: 'admission_form', label: 'Admission Form', category: 'Admissions', defaultPage: 'A4'},
];

export type PdfElementType = 'heading' | 'text' | 'field' | 'logo' | 'table' | 'signature' | 'stamp' | 'qr' | 'divider';

export interface PdfCanvasElement {
  id: string;
  type: PdfElementType;
  label: string;
  content: string; // supports {{studentName}}, Hindi & English text
  x: number; // % 0..100
  y: number; // % 0..100
  width: number; // % 5..100
  height: number; // % 4..80
  fontSize: number; // px
  fontFamily: 'Plus Jakarta Sans' | 'DM Sans' | 'Noto Sans Devanagari' | 'JetBrains Mono' | 'Georgia';
  color: string;
  bgColor?: string;
  bold?: boolean;
  align: 'left' | 'center' | 'right';
}

export interface PdfTemplate {
  id: string;
  templateType: PdfTemplateId;
  name: string;
  heading: string;
  language: 'en' | 'hi' | 'bilingual';
  pageSize: 'A4' | 'A5' | 'ID-Card' | 'Thermal';
  marginPx: number;
  backgroundColor: string;
  accentColor: string;
  backgroundImageUrl?: string;
  watermarkText: string;
  showWatermark: boolean;
  showLogo: boolean;
  showStamp: boolean;
  showSignature: boolean;
  showQrCode: boolean;
  headerText: string;
  footerText: string;
  elements: PdfCanvasElement[];
  updatedAt: string;
}

// =====================================================================
// TEN ADVANCED ENTERPRISE MODULES
// =====================================================================
export interface CurriculumItem {
  id: string;
  institutionId: string;
  className: string;
  subject: string;
  unit: string;
  chapterTitle: string;
  learningObjective: string;
  targetMonth: string;
  status: 'planned' | 'in_progress' | 'completed';
  completionPercent: number;
  teacherName: string;
}

export interface QuestionBankItem {
  id: string;
  institutionId: string;
  subject: string;
  className: string;
  type: 'mcq' | 'short' | 'long';
  question: string;
  options?: string[];
  correctOptionIndex?: number;
  marks: number;
  difficulty: 'easy' | 'medium' | 'hard';
}

export interface PortfolioEntry {
  id: string;
  institutionId: string;
  studentId: string;
  studentName: string;
  className: string;
  category: 'project' | 'achievement' | 'certificate' | 'activity' | 'skill';
  title: string;
  description: string;
  skillTags: string[];
  evidenceLabel?: string;
  awardedDate: string;
}

export interface CommThread {
  id: string;
  institutionId: string;
  subject: string;
  participantName: string;
  participantRole: 'parent' | 'teacher' | 'admin';
  studentName?: string;
  channel: 'in_app' | 'whatsapp_prep' | 'circular';
  status: 'open' | 'resolved';
  messages: {id: string; sender: string; body: string; sentAt: string}[];
}

export interface BehaviorRecord {
  id: string;
  institutionId: string;
  studentId: string;
  studentName: string;
  className: string;
  type: 'positive' | 'discipline' | 'counseling';
  title: string;
  notes: string;
  recordedBy: string;
  recordedAt: string;
  restricted: boolean; // counseling records restricted to school_admin/super_admin
}

export interface SubstitutionEvent {
  id: string;
  date: string;
  period: string;
  className: string;
  subject: string;
  absentTeacher: string;
  substituteTeacher: string;
  room: string;
  status: 'assigned' | 'completed';
}

export interface CampusEvent {
  id: string;
  title: string;
  date: string;
  category: 'academic' | 'sports' | 'cultural' | 'holiday' | 'meeting';
  location: string;
}

export interface ComplianceItem {
  id: string;
  institutionId: string;
  standardCode: string;
  framework: string;
  title: string;
  owner: string;
  status: 'compliant' | 'in_review' | 'action_required';
  evidenceNote: string;
  lastAuditedAt: string;
}

// =====================================================================
// ENTERPRISE SUBSCRIPTION & BILLING ARCHITECTURE (17 Dedicated Entities)
// =====================================================================
export type PlanFeatureKey =
  | 'student_management'
  | 'teacher_management'
  | 'attendance'
  | 'qr_attendance'
  | 'fees'
  | 'examinations'
  | 'results'
  | 'pdf_studio'
  | 'ai_assistant'
  | 'curriculum_planning'
  | 'student_portfolios'
  | 'communication_hub'
  | 'analytics'
  | 'accreditation'
  | 'advanced_reports'
  | 'parent_portal'
  | 'mobile_app'
  | 'desktop_app'
  | 'multi_branch';

export const PLAN_FEATURE_CATALOG: {key: PlanFeatureKey; label: string; category: 'Core' | 'Enterprise' | 'Platform'}[] = [
  {key: 'student_management', label: 'Student Management', category: 'Core'},
  {key: 'teacher_management', label: 'Teacher Management', category: 'Core'},
  {key: 'attendance', label: 'Attendance', category: 'Core'},
  {key: 'qr_attendance', label: 'QR Attendance', category: 'Core'},
  {key: 'fees', label: 'Fees & Finance', category: 'Core'},
  {key: 'examinations', label: 'Examinations', category: 'Core'},
  {key: 'results', label: 'Results & Marksheets', category: 'Core'},
  {key: 'pdf_studio', label: 'PDF Design Studio', category: 'Enterprise'},
  {key: 'ai_assistant', label: 'AI Assistant', category: 'Enterprise'},
  {key: 'curriculum_planning', label: 'Curriculum Planning', category: 'Enterprise'},
  {key: 'student_portfolios', label: 'Student Portfolios', category: 'Enterprise'},
  {key: 'communication_hub', label: 'Communication Hub', category: 'Enterprise'},
  {key: 'analytics', label: 'Analytics', category: 'Enterprise'},
  {key: 'accreditation', label: 'Accreditation & Compliance', category: 'Enterprise'},
  {key: 'advanced_reports', label: 'Advanced Reports', category: 'Enterprise'},
  {key: 'parent_portal', label: 'Parent Portal', category: 'Platform'},
  {key: 'mobile_app', label: 'Mobile App (PWA/Android)', category: 'Platform'},
  {key: 'desktop_app', label: 'Desktop App (Windows)', category: 'Platform'},
  {key: 'multi_branch', label: 'Multi-Branch Management', category: 'Platform'},
];

export interface DynamicSubscriptionPlan {
  id: string;
  name: string;
  slug: string;
  tagline: string;
  published: boolean;
  archived?: boolean;
  isPopular?: boolean;
  // Multi-cycle pricing (null means Contact Sales / Custom)
  monthlyPrice: number | null;
  quarterlyPrice: number | null;
  halfYearlyPrice: number | null;
  yearlyPrice: number | null;
  lifetimePrice: number | null;
  customPriceLabel?: string;
  promoDiscountPercent?: number;
  promoBadgeText?: string;
  trialDays: number;
  // Resource Limits
  studentLimit: number;
  teacherLimit: number;
  staffLimit: number;
  storageLimitGb: number;
  aiCreditsMonthly: number;
  pdfLimitMonthly: number;
  whatsappLimitMonthly: number;
  branchLimit: number;
  // Feature entitlements
  features: Record<PlanFeatureKey, boolean>;
  highlights: string[];
  updatedAt: string;
}

export interface SubscriptionAddon {
  id: string;
  name: string;
  category:
    | 'extra_students'
    | 'extra_teachers'
    | 'extra_storage'
    | 'extra_branch'
    | 'extra_ai_credits'
    | 'extra_whatsapp_credits'
    | 'advanced_pdf'
    | 'additional_admin';
  description: string;
  unitLabel: string;
  unitQuantity: number; // e.g., +100 students, +10 GB, +500 AI credits
  monthlyPrice: number;
  yearlyPrice: number;
  active: boolean;
}

export interface SubscriptionCoupon {
  id: string;
  code: string;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  description: string;
  firstSubscriptionOnly: boolean;
  annualOnly: boolean;
  maxRedemptions: number;
  usedCount: number;
  expiresAt: string;
  eligiblePlanIds: string[]; // empty = all plans
  restrictedInstitutionId?: string;
  active: boolean;
}

export interface InstitutionSubscription {
  id: string;
  institutionId: string;
  institutionName: string;
  institutionCode: string;
  planId: string;
  planName: string;
  cycle: BillingCycle;
  status: SubscriptionStatus;
  startDate: string;
  nextRenewalDate: string;
  expiryDate: string;
  gracePeriodDays: number;
  autoRenew: boolean;
  // Effective limits (plan + purchased add-ons)
  studentLimit: number;
  usedStudents: number;
  teacherLimit: number;
  usedTeachers: number;
  staffLimit: number;
  usedStaff: number;
  storageLimitGb: number;
  usedStorageGb: number;
  aiCreditsLimit: number;
  usedAiCredits: number;
  pdfLimitMonthly: number;
  whatsappLimitMonthly: number;
  branchLimit: number;
  activeAddons: {addonId: string; name: string; quantity: number; expiresAt: string}[];
  enabledFeatures: Record<PlanFeatureKey, boolean>;
  lastPaymentDate?: string;
  lastPaymentAmount?: number;
  trialUsed: boolean;
  trialHistoryCount: number;
  updatedAt: string;
}

export interface SubscriptionOrder {
  id: string;
  institutionId: string;
  institutionName: string;
  orderType: 'new' | 'upgrade' | 'downgrade' | 'renewal' | 'addon';
  planId: string;
  planName: string;
  cycle: BillingCycle;
  addonId?: string;
  addonQuantity?: number;
  baseAmount: number;
  prorationCredit: number;
  discountAmount: number;
  couponCode?: string;
  gstApplicable: boolean;
  gstAmount: number;
  totalAmount: number;
  paymentMethod: 'razorpay' | 'upi' | 'bank_transfer' | 'cash';
  razorpayOrderId?: string;
  status: 'created' | 'paid' | 'failed' | 'pending_verification' | 'refunded';
  createdAt: string;
}

export interface SubscriptionTransaction {
  id: string;
  orderId: string;
  institutionId: string;
  institutionName: string;
  gateway: 'razorpay' | 'upi_manual' | 'bank_transfer' | 'cash';
  gatewayTransactionId: string;
  amount: number;
  currency: 'INR';
  status: 'success' | 'pending' | 'failed' | 'refunded';
  idempotencyKey: string;
  createdAt: string;
}

export interface SubscriptionInvoice {
  id: string;
  invoiceNumber: string;
  institutionId: string;
  institutionName: string;
  institutionAddress: string;
  institutionGstin?: string;
  planName: string;
  cycle: BillingCycle;
  billingPeriodLabel: string;
  subtotal: number;
  discountAmount: number;
  gstApplicable: boolean;
  gstPercent: number;
  gstAmount: number;
  totalAmount: number;
  paymentStatus: 'paid' | 'pending' | 'refunded' | 'failed';
  transactionRef: string;
  issuedAt: string;
}

export interface SubscriptionNotificationRecord {
  id: string;
  institutionId: string;
  reminderWindow: '30d' | '15d' | '7d' | '3d' | '1d' | 'on_expiry' | 'post_expiry' | 'lifecycle';
  title: string;
  message: string;
  channel: 'in_app' | 'email' | 'whatsapp';
  deliveryStatus: 'delivered' | 'provider_not_configured' | 'failed';
  createdAt: string;
}

export interface SubscriptionRefundRecord {
  id: string;
  invoiceId: string;
  institutionId: string;
  institutionName: string;
  amount: number;
  reason: string;
  status: 'pending' | 'processed' | 'rejected';
  processedBy?: string;
  createdAt: string;
}

export interface SubscriptionTrialRecord {
  id: string;
  institutionId: string;
  institutionName: string;
  startedAt: string;
  endedAt: string;
  durationDays: number;
  status: 'active' | 'extended' | 'ended' | 'revoked' | 'converted';
  note?: string;
}

export interface LifecyclePolicyConfig {
  defaultTrialDays: number;
  defaultGracePeriodDays: number;
  preventRepeatedTrials: boolean;
  gstApplicableOnInvoices: boolean;
  gstPercent: number;
  companyLegalName: string;
  companyGstin: string;
  companyAddress: string;
  prorationEnabled: boolean;
  reminderDays: number[]; // [30, 15, 7, 3, 1, 0]
}

// =========================================================================
// OFFLINE SCHOOL STORE (Physical Counter Only — No Online Parent Ordering)
// =========================================================================

export type StoreCategory =
  | 'Uniforms'
  | 'Books & Notebooks'
  | 'Stationery'
  | 'ID Cards & Accessories'
  | 'Lab & Practical Kits'
  | 'Sports Goods'
  | 'Fees & Services';

export interface StoreProduct {
  id: string;
  institutionId: string;
  name: string;
  sku: string;
  barcode: string;
  category: StoreCategory;
  kind: 'product' | 'service';
  purchasePrice: number;
  sellingPrice: number;
  stockQty: number; // ignored for service items
  lowStockThreshold: number;
  unit: string;
  gstApplicable: boolean;
  gstPercent: number; // e.g., 0, 5, 12, 18
  hsnCode?: string;
  active: boolean;
  updatedAt: string;
}

export interface StoreSupplier {
  id: string;
  institutionId: string;
  name: string;
  contactPerson: string;
  phone: string;
  email?: string;
  gstin?: string;
  address: string;
  createdAt: string;
}

export interface StockMovement {
  id: string;
  institutionId: string;
  productId: string;
  productName: string;
  movementType: 'stock_in' | 'sale_out' | 'refund_in' | 'adjustment' | 'purchase_in';
  quantityDelta: number; // positive or negative
  previousQty: number;
  newQty: number;
  referenceId?: string;
  note: string;
  actorName: string;
  createdAt: string;
}

export interface PurchaseInvoice {
  id: string;
  institutionId: string;
  invoiceNumber: string;
  supplierId: string;
  supplierName: string;
  items: {productId: string; productName: string; qty: number; unitCost: number; gstPercent: number; lineTotal: number}[];
  subtotal: number;
  gstAmount: number;
  totalAmount: number;
  paymentStatus: 'paid' | 'unpaid' | 'partial';
  paidAmount: number;
  paymentMode: 'cash' | 'upi' | 'bank_transfer' | 'cheque';
  date: string;
  createdAt: string;
}

// =========================================================================
// FULL POS COUNTER BILLING
// =========================================================================

export type PosBillStatus = 'draft' | 'unpaid' | 'partially_paid' | 'paid' | 'refunded' | 'cancelled';
export type PosPaymentMethod = 'cash' | 'upi' | 'card' | 'bank_transfer' | 'cheque';

export interface PosBillItem {
  productId: string;
  name: string;
  sku: string;
  kind: 'product' | 'service';
  qty: number;
  unitPrice: number;
  discountAmount: number;
  gstApplicable: boolean;
  gstPercent: number;
  taxableValue: number;
  gstAmount: number;
  lineTotal: number;
}

export interface PosPaymentSplit {
  method: PosPaymentMethod;
  amount: number;
  reference?: string;
}

export interface PosBill {
  id: string;
  institutionId: string;
  billNumber: string;
  customerType: 'student' | 'parent' | 'walk_in';
  customerId?: string;
  customerName: string;
  customerPhone?: string;
  customerClass?: string;
  items: PosBillItem[];
  subtotal: number;
  itemDiscountTotal: number;
  billDiscountAmount: number;
  gstInclusive: boolean;
  interStateGst: boolean;
  taxableAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  totalGst: number;
  grandTotal: number;
  payments: PosPaymentSplit[];
  amountPaid: number;
  balanceDue: number;
  status: PosBillStatus;
  cashierName: string;
  note?: string;
  journalEntryId?: string;
  createdAt: string;
}

export interface PosCounterSession {
  id: string;
  institutionId: string;
  openedBy: string;
  openedAt: string;
  openingCash: number;
  closedAt?: string;
  closingCashCounted?: number;
  expectedCash?: number;
  variance?: number;
  status: 'open' | 'closed';
  notes?: string;
}

// =========================================================================
// ADVANCED DOUBLE-ENTRY ACCOUNTING (Immutable Posted Entries + Reversals)
// =========================================================================

export type AccountGroup = 'asset' | 'liability' | 'equity' | 'income' | 'expense';
export type VoucherType =
  | 'journal'
  | 'payment'
  | 'receipt'
  | 'contra'
  | 'sales'
  | 'purchase'
  | 'credit_note'
  | 'debit_note';

export interface LedgerAccount {
  id: string;
  institutionId: string;
  code: string;
  name: string;
  group: AccountGroup;
  subGroup: string; // e.g. 'Current Assets', 'Direct Income'
  isSystem?: boolean;
  openingBalance: number; // positive = natural normal balance side (Dr for Asset/Exp, Cr for Liab/Eq/Inc)
  active: boolean;
}

export interface JournalLine {
  accountId: string;
  accountCode: string;
  accountName: string;
  debit: number;
  credit: number;
  lineMemo?: string;
}

export interface JournalEntry {
  id: string;
  institutionId: string;
  voucherNumber: string;
  voucherType: VoucherType;
  date: string; // YYYY-MM-DD
  narration: string;
  lines: JournalLine[];
  totalDebit: number;
  totalCredit: number;
  status: 'posted' | 'reversed';
  sourceModule?: 'pos' | 'fees' | 'purchase' | 'manual' | 'reversal';
  sourceTransactionId?: string; // duplicate-posting prevention guard
  reversalOfId?: string;
  reversedById?: string;
  gstTaxable?: boolean;
  gstAmount?: number;
  createdBy: string;
  createdAt: string;
}

