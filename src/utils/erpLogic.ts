import {
  AttendanceRecord,
  BehaviorRecord,
  BillingCycle,
  BusinessSettings,
  ComplianceItem,
  CurriculumItem,
  DynamicSubscriptionPlan,
  EnterpriseModuleKey,
  ExamMark,
  FeePayment,
  HelpArticle,
  Institution,
  InstitutionSubscription,
  JournalEntry,
  JournalLine,
  LedgerAccount,
  LifecyclePolicyConfig,
  PaymentRequest,
  PDF_TEMPLATE_CATALOG,
  PdfCanvasElement,
  PdfTemplate,
  PdfTemplateId,
  PlanFeatureKey,
  PlatformSettings,
  PlanId,
  PosBill,
  PosBillItem,
  PosBillStatus,
  PosPaymentSplit,
  PurchaseInvoice,
  QuestionBankItem,
  StaffPermissionKey,
  Student,
  SUBSCRIPTION_PLANS,
  SubscriptionCoupon,
  SubscriptionDiagnostics,
  SubscriptionInvoice,
  SUPPORT_TICKET_CATEGORIES,
  SupportSlaConfig,
  SupportTicket,
  SupportTicketCategory,
  SupportTicketPriority,
  UserRole,
} from '../types/erp';

export function formatCurrencyINR(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(safe);
}

export function calculateGrade(percentage: number): {grade: string; pass: boolean} {
  if (percentage >= 90) return {grade: 'A+', pass: true};
  if (percentage >= 80) return {grade: 'A', pass: true};
  if (percentage >= 70) return {grade: 'B+', pass: true};
  if (percentage >= 60) return {grade: 'B', pass: true};
  if (percentage >= 50) return {grade: 'C', pass: true};
  if (percentage >= 35) return {grade: 'D', pass: true};
  return {grade: 'F', pass: false};
}

export interface StudentResultSummary {
  studentId: string;
  studentName: string;
  className: string;
  totalObtained: number;
  totalMax: number;
  percentage: number;
  grade: string;
  pass: boolean;
  rank: number;
}

export function computeRankedResults(marks: ExamMark[], examId?: string): StudentResultSummary[] {
  const filtered = examId ? marks.filter((m) => m.examId === examId) : marks;
  const grouped = new Map<string, {studentName: string; className: string; obtained: number; max: number}>();

  for (const m of filtered) {
    const prev = grouped.get(m.studentId) ?? {
      studentName: m.studentName,
      className: m.className,
      obtained: 0,
      max: 0,
    };
    prev.obtained += Number(m.obtainedMarks) || 0;
    prev.max += Number(m.maxMarks) || 0;
    grouped.set(m.studentId, prev);
  }

  const summaries: StudentResultSummary[] = [];
  for (const [studentId, agg] of grouped.entries()) {
    const pct = agg.max > 0 ? Math.round((agg.obtained / agg.max) * 1000) / 10 : 0;
    const {grade, pass} = calculateGrade(pct);
    summaries.push({
      studentId,
      studentName: agg.studentName,
      className: agg.className,
      totalObtained: agg.obtained,
      totalMax: agg.max,
      percentage: pct,
      grade,
      pass,
      rank: 1,
    });
  }

  summaries.sort((a, b) => b.percentage - a.percentage || b.totalObtained - a.totalObtained);
  for (let i = 0; i < summaries.length; i++) {
    if (i > 0 && summaries[i].percentage === summaries[i - 1].percentage) {
      summaries[i].rank = summaries[i - 1].rank;
    } else {
      summaries[i].rank = i + 1;
    }
  }
  return summaries;
}

export function computeAttendancePercentage(records: AttendanceRecord[], studentId?: string): number {
  const list = studentId ? records.filter((r) => r.studentId === studentId) : records;
  if (list.length === 0) return 0;
  let score = 0;
  for (const r of list) {
    if (r.status === 'present' || r.status === 'late') score += 1;
    else if (r.status === 'half_day') score += 0.5;
  }
  return Math.round((score / list.length) * 1000) / 10;
}

export interface ClassFeeSummary {
  className: string;
  studentCount: number;
  totalFees: number;
  collected: number;
  pending: number;
}

export function computeClassFeeReport(students: Student[], payments: FeePayment[]): ClassFeeSummary[] {
  const map = new Map<string, ClassFeeSummary>();
  for (const s of students) {
    const entry = map.get(s.className) ?? {
      className: s.className,
      studentCount: 0,
      totalFees: 0,
      collected: 0,
      pending: 0,
    };
    entry.studentCount += 1;
    entry.totalFees += Number(s.annualFeeDue) || 0;
    map.set(s.className, entry);
  }

  for (const p of payments) {
    const entry = map.get(p.className) ?? {
      className: p.className,
      studentCount: 0,
      totalFees: 0,
      collected: 0,
      pending: 0,
    };
    if (p.mode === 'refund') {
      entry.collected -= Number(p.amount) || 0;
    } else {
      entry.collected += (Number(p.amount) || 0) + (Number(p.lateFee) || 0) - (Number(p.discount) || 0);
    }
    map.set(p.className, entry);
  }

  return Array.from(map.values())
    .map((row) => ({
      ...row,
      collected: Math.max(0, row.collected),
      pending: Math.max(0, row.totalFees - Math.max(0, row.collected)),
    }))
    .sort((a, b) => a.className.localeCompare(b.className));
}

export function calculateSubscriptionAmount(
  planId: Exclude<PlanId, 'trial'>,
  cycle: BillingCycle,
  extraStudents: number,
  platformSettings: Pick<PlatformSettings, 'extraStudentPriceMonthly' | 'extraStudentPriceYearly'>
): {basePrice: number; extraCost: number; total: number; studentLimit: number} {
  const plan = SUBSCRIPTION_PLANS.find((p) => p.id === planId);
  if (!plan || plan.monthlyPrice === null || plan.yearlyPrice === null || plan.studentLimit === null) {
    return {basePrice: 0, extraCost: 0, total: 0, studentLimit: 10000};
  }
  const safeExtra = Math.max(0, Math.floor(extraStudents));
  const basePrice = cycle === 'yearly' ? plan.yearlyPrice : plan.monthlyPrice;
  const unitExtra =
    cycle === 'yearly'
      ? Math.max(0, Number(platformSettings.extraStudentPriceYearly) || 0)
      : Math.max(0, Number(platformSettings.extraStudentPriceMonthly) || 0);
  const extraCost = safeExtra * unitExtra;
  return {
    basePrice,
    extraCost,
    total: basePrice + extraCost,
    studentLimit: plan.studentLimit + safeExtra,
  };
}

export function sanitizePhoneForWhatsApp(phone: string): string {
  const digits = phone.replace(/[^\d]/g, '');
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export function buildWhatsAppLink(phone: string, message: string): string {
  const normalized = sanitizePhoneForWhatsApp(phone);
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}

export function buildAttendanceMessage(institution: Pick<Institution, 'name'>, student: Student, date: string, status: string): string {
  return `Dear ${student.guardianName},\n\nThis is an attendance update from ${institution.name} (via ione flow).\nStudent: ${student.fullName} (${student.className} - ${student.section})\nDate: ${date}\nStatus: ${status.toUpperCase()}\n\nThank you,\n${institution.name}`;
}

export function buildFeeReminderMessage(institution: Pick<Institution, 'name' | 'upiId' | 'paymentInstructions'>, student: Student, pendingAmount: number): string {
  const upiLine = institution.upiId ? `\nUPI ID: ${institution.upiId}` : '';
  const instr = institution.paymentInstructions ? `\nNote: ${institution.paymentInstructions}` : '';
  return `Dear ${student.guardianName},\n\nFee reminder from ${institution.name} (via ione flow).\nStudent: ${student.fullName} (${student.className} - ${student.section})\nPending Dues: ${formatCurrencyINR(pendingAmount)}${upiLine}${instr}\n\nPlease share the payment reference after completing transfer.`;
}

export function buildFeeReceiptMessage(institution: Pick<Institution, 'name'>, payment: FeePayment): string {
  return `Fee Receipt — ${institution.name} (ione flow)\nReceipt No: ${payment.receiptNo}\nStudent: ${payment.studentName} (${payment.className})\nCategory: ${payment.category.toUpperCase()}\nAmount Paid: ${formatCurrencyINR(payment.amount)}\nMode: ${payment.mode.toUpperCase()}\nDate: ${payment.date}\nThank you for your payment.`;
}

export function buildResultMessage(institution: Pick<Institution, 'name'>, summary: StudentResultSummary, examTitle: string): string {
  return `Exam Result — ${institution.name} (ione flow)\nExam: ${examTitle}\nStudent: ${summary.studentName} (${summary.className})\nScore: ${summary.totalObtained}/${summary.totalMax} (${summary.percentage}%)\nGrade: ${summary.grade} · Rank #${summary.rank}\nStatus: ${summary.pass ? 'PASS' : 'NEEDS IMPROVEMENT'}`;
}

export function buildUpiPaymentUri(upiId: string, payeeName: string, amount: number, note: string): string {
  const params = new URLSearchParams({
    pa: upiId.trim(),
    pn: payeeName.trim(),
    am: String(Math.max(1, Math.round(amount))),
    cu: 'INR',
    tn: note.slice(0, 60),
  });
  return `upi://pay?${params.toString()}`;
}

export function parseStudentsCsv(csvText: string, institutionId: string, defaultYear: string): Student[] {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return [];
  const startIdx = lines[0].toLowerCase().includes('fullname') || lines[0].toLowerCase().includes('name') ? 1 : 0;
  const imported: Student[] = [];
  for (let i = startIdx; i < lines.length; i++) {
    const cols = lines[i].split(',').map((c) => c.trim());
    if (cols.length < 4 || !cols[0]) continue;
    imported.push({
      id: `stu-imp-${Date.now()}-${i}`,
      institutionId,
      fullName: cols[0],
      admissionNo: cols[1] || `ADM-${1000 + i}`,
      rollNo: cols[2] || String(i),
      className: cols[3] || 'Class 10',
      section: cols[4] || 'A',
      guardianName: cols[5] || 'Parent',
      guardianPhone: cols[6] || '',
      annualFeeDue: Number(cols[7]) || 24000,
      academicYear: defaultYear,
      address: cols[8] || '',
      status: 'active',
      createdAt: new Date().toISOString().slice(0, 10),
    });
  }
  return imported;
}

export function computeChecksum(payload: string): string {
  let hash = 2166136261;
  for (let i = 0; i < payload.length; i++) {
    hash ^= payload.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `IF-${(hash >>> 0).toString(16).toUpperCase().padStart(8, '0')}`;
}

// =====================================================================
// ENTERPRISE PURE LOGIC HELPERS
// =====================================================================

export function formatSerialNumber(prefix: string, serial: number, session?: string, includeSession = true): string {
  const cleanPrefix = (prefix || 'DOC').trim().toUpperCase();
  const padded = String(Math.max(1, Math.floor(serial))).padStart(4, '0');
  if (includeSession && session) {
    const shortSession = session.replace(/\s+/g, '').slice(0, 7);
    return `${cleanPrefix}-${shortSession}-${padded}`;
  }
  return `${cleanPrefix}-${padded}`;
}

export interface QuizEvalResult {
  totalQuestions: number;
  correctCount: number;
  score: number;
  maxScore: number;
  percentage: number;
  details: {questionId: string; correct: boolean; expectedIndex: number; submittedIndex: number | null}[];
}

export function evaluateObjectiveQuiz(
  questions: QuestionBankItem[],
  answers: Record<string, number>
): QuizEvalResult {
  const mcqs = questions.filter((q) => q.type === 'mcq' && typeof q.correctOptionIndex === 'number');
  let correctCount = 0;
  let score = 0;
  let maxScore = 0;
  const details = mcqs.map((q) => {
    const submitted = typeof answers[q.id] === 'number' ? answers[q.id] : null;
    const isCorrect = submitted === q.correctOptionIndex;
    maxScore += q.marks;
    if (isCorrect) {
      correctCount += 1;
      score += q.marks;
    }
    return {
      questionId: q.id,
      correct: isCorrect,
      expectedIndex: q.correctOptionIndex ?? 0,
      submittedIndex: submitted,
    };
  });
  return {
    totalQuestions: mcqs.length,
    correctCount,
    score,
    maxScore,
    percentage: maxScore > 0 ? Math.round((score / maxScore) * 1000) / 10 : 0,
    details,
  };
}

export function computeCurriculumCompletion(items: CurriculumItem[], subject?: string): {
  total: number;
  completed: number;
  avgPercent: number;
} {
  const list = subject ? items.filter((i) => i.subject === subject) : items;
  if (list.length === 0) return {total: 0, completed: 0, avgPercent: 0};
  const completed = list.filter((i) => i.status === 'completed').length;
  const sum = list.reduce((acc, item) => acc + Math.min(100, Math.max(0, Number(item.completionPercent) || 0)), 0);
  return {
    total: list.length,
    completed,
    avgPercent: Math.round((sum / list.length) * 10) / 10,
  };
}

export function computeBehaviorSummary(records: BehaviorRecord[]): {
  positive: number;
  discipline: number;
  counseling: number;
} {
  let positive = 0;
  let discipline = 0;
  let counseling = 0;
  for (const r of records) {
    if (r.type === 'positive') positive += 1;
    else if (r.type === 'discipline') discipline += 1;
    else if (r.type === 'counseling') counseling += 1;
  }
  return {positive, discipline, counseling};
}

export function computeComplianceScore(items: ComplianceItem[]): {
  total: number;
  compliant: number;
  inReview: number;
  actionRequired: number;
  scorePercent: number;
} {
  if (items.length === 0) return {total: 0, compliant: 0, inReview: 0, actionRequired: 0, scorePercent: 0};
  let compliant = 0;
  let inReview = 0;
  let actionRequired = 0;
  for (const i of items) {
    if (i.status === 'compliant') compliant += 1;
    else if (i.status === 'in_review') inReview += 1;
    else actionRequired += 1;
  }
  const weighted = compliant * 1 + inReview * 0.5;
  return {
    total: items.length,
    compliant,
    inReview,
    actionRequired,
    scorePercent: Math.round((weighted / items.length) * 100),
  };
}

export function hasStaffPermission(
  role: UserRole,
  permission: StaffPermissionKey,
  settings: Pick<BusinessSettings, 'permissions'>
): boolean {
  if (role === 'super_admin' || role === 'school_admin') return true;
  if (role === 'student' || role === 'parent') return false;
  return Boolean(settings.permissions[role]?.[permission]);
}

export function isModuleEnabled(
  moduleKey: EnterpriseModuleKey,
  institution: Pick<Institution, 'enabledModules' | 'planId'>,
  platformSettings: Pick<PlatformSettings, 'globalModules'>
): boolean {
  if (platformSettings.globalModules && platformSettings.globalModules[moduleKey] === false) {
    return false;
  }
  if (institution.enabledModules && typeof institution.enabledModules[moduleKey] === 'boolean') {
    return Boolean(institution.enabledModules[moduleKey]);
  }
  return true;
}

export function resolveTemplateVariables(
  text: string,
  vars: Record<string, string>
): string {
  return text.replace(/\{\{(\w+)\}\}/g, (_, key: string) => vars[key] ?? `{{${key}}}`);
}

export function buildDefaultElementsForTemplate(type: PdfTemplateId, heading: string): PdfCanvasElement[] {
  const isIdCard = type === 'student_id_card' || type === 'teacher_id_card';
  if (isIdCard) {
    return [
      {id: `${type}-logo`, type: 'logo', label: 'Logo', content: 'Logo', x: 6, y: 6, width: 16, height: 18, fontSize: 12, fontFamily: 'Plus Jakarta Sans', color: '#0B1F3A', align: 'left'},
      {id: `${type}-head`, type: 'heading', label: 'Heading', content: '{{institutionName}}', x: 25, y: 6, width: 69, height: 12, fontSize: 16, fontFamily: 'Plus Jakarta Sans', color: '#0B1F3A', bold: true, align: 'left'},
      {id: `${type}-sub`, type: 'text', label: 'Card Title', content: heading, x: 25, y: 18, width: 69, height: 8, fontSize: 11, fontFamily: 'DM Sans', color: '#0D9488', bold: true, align: 'left'},
      {id: `${type}-div`, type: 'divider', label: 'Divider', content: '', x: 6, y: 29, width: 88, height: 2, fontSize: 10, fontFamily: 'DM Sans', color: '#0D9488', align: 'left'},
      {
        id: `${type}-info`,
        type: 'field',
        label: 'Holder Info',
        content: type === 'student_id_card'
          ? 'Name: {{studentName}}\nClass: {{className}}\nAdm No: {{admissionNo}}\nGuardian: {{guardianName}}'
          : 'Faculty: {{teacherName}}\nDept: Science & Tech\nEmp ID: TCH-101\nSession: {{session}}',
        x: 6,
        y: 36,
        width: 58,
        height: 40,
        fontSize: 12,
        fontFamily: 'DM Sans',
        color: '#0B1F3A',
        align: 'left',
      },
      {id: `${type}-qr`, type: 'qr', label: 'QR Code', content: '{{qrPayload}}', x: 68, y: 36, width: 25, height: 34, fontSize: 10, fontFamily: 'DM Sans', color: '#0B1F3A', align: 'center'},
      {id: `${type}-sig`, type: 'signature', label: 'Authority Sign', content: 'Principal Signature', x: 6, y: 80, width: 42, height: 14, fontSize: 10, fontFamily: 'DM Sans', color: '#334E68', align: 'left'},
      {id: `${type}-st`, type: 'stamp', label: 'Stamp', content: 'Official Seal', x: 62, y: 78, width: 30, height: 16, fontSize: 10, fontFamily: 'DM Sans', color: '#0D9488', align: 'center'},
    ];
  }

  return [
    {id: `${type}-logo`, type: 'logo', label: 'Institution Logo', content: 'Logo', x: 5, y: 6, width: 12, height: 11, fontSize: 10, fontFamily: 'Plus Jakarta Sans', color: '#0B1F3A', align: 'left'},
    {id: `${type}-inst`, type: 'heading', label: 'Institution Name', content: '{{institutionName}}', x: 18, y: 5, width: 76, height: 7, fontSize: 17, fontFamily: 'Plus Jakarta Sans', color: '#0B1F3A', bold: true, align: 'center'},
    {id: `${type}-addr`, type: 'text', label: 'Address Line', content: '{{address}} | {{phone}}', x: 18, y: 12, width: 76, height: 6, fontSize: 9, fontFamily: 'DM Sans', color: '#334E68', align: 'center'},
    {id: `${type}-div`, type: 'divider', label: 'Accent Rule', content: '', x: 5, y: 20, width: 90, height: 2, fontSize: 10, fontFamily: 'DM Sans', color: '#0D9488', align: 'left'},
    {id: `${type}-title`, type: 'heading', label: 'Document Heading', content: heading, x: 5, y: 23, width: 90, height: 7, fontSize: 14, fontFamily: 'Noto Sans Devanagari', color: '#0D9488', bold: true, align: 'center'},
    {
      id: `${type}-meta`,
      type: 'field',
      label: 'Student / Document Details',
      content: 'Student: {{studentName}} ({{className}})  ·  Adm: {{admissionNo}}\nGuardian: {{guardianName}}  ·  Session: {{session}}  ·  Date: {{date}}',
      x: 5,
      y: 31,
      width: 90,
      height: 12,
      fontSize: 10,
      fontFamily: 'DM Sans',
      color: '#0B1F3A',
      bgColor: '#F3F5F8',
      align: 'left',
    },
    {
      id: `${type}-tbl`,
      type: 'table',
      label: 'Details Table',
      content: type.includes('fee') || type === 'salary_slip'
        ? 'Description | Amount (INR)\nTuition / Base Component | {{totalFees}}\nPayment Reference | {{upiId}}\nStatus | Verified by Accounts'
        : 'Subject / Parameter | Detail / Score\nMathematics | 92 / 100 (A+)\nPhysics & Science | 88 / 100 (A)\nAttendance | 94.5%',
      x: 5,
      y: 45,
      width: 90,
      height: 27,
      fontSize: 10,
      fontFamily: 'DM Sans',
      color: '#0B1F3A',
      align: 'left',
    },
    {id: `${type}-qr`, type: 'qr', label: 'Verify QR', content: '{{qrPayload}}', x: 5, y: 74, width: 17, height: 19, fontSize: 9, fontFamily: 'DM Sans', color: '#0B1F3A', align: 'center'},
    {id: `${type}-stamp`, type: 'stamp', label: 'Official Stamp', content: 'Verified Seal', x: 39, y: 76, width: 22, height: 16, fontSize: 9, fontFamily: 'DM Sans', color: '#0D9488', align: 'center'},
    {id: `${type}-sig`, type: 'signature', label: 'Authorized Signature', content: 'Authorized Signatory', x: 68, y: 77, width: 27, height: 15, fontSize: 10, fontFamily: 'DM Sans', color: '#0B1F3A', bold: true, align: 'center'},
  ];
}

export function buildDefaultPdfTemplates(): PdfTemplate[] {
  return PDF_TEMPLATE_CATALOG.map((meta) => ({
    id: `tpl-${meta.id}`,
    templateType: meta.id,
    name: `Default ${meta.label}`,
    heading: meta.label,
    language: 'bilingual',
    pageSize: meta.defaultPage,
    marginPx: 20,
    backgroundColor: '#FFFFFF',
    accentColor: '#0D9488',
    watermarkText: 'OFFICIAL DOCUMENT',
    showWatermark: true,
    showLogo: true,
    showStamp: true,
    showSignature: true,
    showQrCode: true,
    headerText: 'Generated via ione flow — FIXBYTE INDIA',
    footerText: 'This document is valid with official seal and authorized signature.',
    elements: buildDefaultElementsForTemplate(meta.id, meta.label),
    updatedAt: '2026-12-23',
  }));
}

// =====================================================================
// IONE SUPPORT & CUSTOMER SERVICE PURE LOGIC
// =====================================================================

export function generateSupportTicketId(existingCount: number, year = new Date().getFullYear()): string {
  const seq = String(Math.max(1, existingCount + 1)).padStart(4, '0');
  return `IONE-${year}-${seq}`;
}

export function getPermittedTicketCategories(role: UserRole) {
  if (role === 'super_admin' || role === 'school_admin' || role === 'accountant' || role === 'receptionist' || role === 'staff') {
    return SUPPORT_TICKET_CATEGORIES;
  }
  if (role === 'teacher') {
    return SUPPORT_TICKET_CATEGORIES.filter((c) => c.teacherAllowed);
  }
  return SUPPORT_TICKET_CATEGORIES.filter((c) => c.studentParentAllowed);
}

export function isSubscriptionTicketCategory(category: SupportTicketCategory): boolean {
  return Boolean(SUPPORT_TICKET_CATEGORIES.find((c) => c.id === category)?.isSubscription);
}

export function buildSubscriptionDiagnostics(
  institution: Pick<Institution, 'id' | 'name' | 'code' | 'planId' | 'status' | 'studentLimit' | 'createdAt' | 'subscriptionEndsAt' | 'trialEndsAt'>,
  currentStudentCount: number,
  latestPaymentRequest?: Pick<PaymentRequest, 'id' | 'utrNumber' | 'status'>
): SubscriptionDiagnostics {
  // Explicitly excludes sensitive bank account numbers, IFSC, or gateway secrets
  return {
    institutionId: institution.id,
    institutionName: institution.name,
    institutionCode: institution.code,
    currentPlan: institution.planId,
    subscriptionStartDate: institution.createdAt,
    subscriptionExpiryDate: institution.subscriptionEndsAt || institution.trialEndsAt || 'Not set',
    subscriptionStatus: institution.status,
    studentLimit: institution.studentLimit,
    currentStudentCount,
    paymentReference: latestPaymentRequest?.id || 'None',
    utrNumber: latestPaymentRequest?.utrNumber || 'N/A',
    paymentVerificationStatus: latestPaymentRequest?.status || 'none',
  };
}

export function stripInternalNotesForRole(ticket: SupportTicket, role: UserRole): SupportTicket {
  if (role === 'super_admin') return ticket;
  const copy = {...ticket};
  delete copy.internalNotes;
  return copy;
}

export function isTicketOverdueSla(
  ticket: Pick<SupportTicket, 'createdAt' | 'firstRespondedAt' | 'resolvedAt' | 'status' | 'priority'>,
  sla: SupportSlaConfig,
  nowMs = Date.now()
): {firstResponseOverdue: boolean; resolutionOverdue: boolean} {
  if (!sla.enabled || !sla.overdueAlertsEnabled || ticket.status === 'resolved' || ticket.status === 'closed') {
    return {firstResponseOverdue: false, resolutionOverdue: false};
  }
  const createdMs = Date.parse(ticket.createdAt);
  if (!Number.isFinite(createdMs)) {
    return {firstResponseOverdue: false, resolutionOverdue: false};
  }
  const elapsedHours = (nowMs - createdMs) / 3_600_000;
  const frTarget = sla.firstResponseHours[ticket.priority] ?? 24;
  const resTarget = sla.resolutionHours[ticket.priority] ?? 72;
  return {
    firstResponseOverdue: !ticket.firstRespondedAt && elapsedHours > frTarget,
    resolutionOverdue: !ticket.resolvedAt && elapsedHours > resTarget,
  };
}

export function computeSupportAnalytics(tickets: SupportTicket[]): {
  total: number;
  open: number;
  inProgress: number;
  waiting: number;
  escalated: number;
  resolved: number;
  closed: number;
  avgCsat: number;
  ratedCount: number;
  resolvedYesPct: number;
  avgResolutionHours: number;
} {
  let open = 0, inProgress = 0, waiting = 0, escalated = 0, resolved = 0, closed = 0;
  let starSum = 0, ratedCount = 0, resolvedYes = 0;
  let resHoursSum = 0, resHoursCount = 0;

  for (const t of tickets) {
    if (t.status === 'open') open += 1;
    else if (t.status === 'in_progress') inProgress += 1;
    else if (t.status === 'waiting_for_customer') waiting += 1;
    else if (t.status === 'escalated') escalated += 1;
    else if (t.status === 'resolved') resolved += 1;
    else if (t.status === 'closed') closed += 1;

    if (t.rating) {
      starSum += t.rating.stars;
      ratedCount += 1;
      if (t.rating.wasResolved) resolvedYes += 1;
    }
    if (t.resolvedAt && t.createdAt) {
      const diff = (Date.parse(t.resolvedAt) - Date.parse(t.createdAt)) / 3_600_000;
      if (Number.isFinite(diff) && diff >= 0) {
        resHoursSum += diff;
        resHoursCount += 1;
      }
    }
  }
  return {
    total: tickets.length,
    open,
    inProgress,
    waiting,
    escalated,
    resolved,
    closed,
    avgCsat: ratedCount > 0 ? Math.round((starSum / ratedCount) * 10) / 10 : 0,
    ratedCount,
    resolvedYesPct: ratedCount > 0 ? Math.round((resolvedYes / ratedCount) * 100) : 0,
    avgResolutionHours: resHoursCount > 0 ? Math.round((resHoursSum / resHoursCount) * 10) / 10 : 0,
  };
}

export function validateSupportAttachment(file: {name: string; type: string; size: number}): {
  valid: boolean;
  kind?: 'image' | 'video' | 'document';
  error?: string;
} {
  const mime = (file.type || '').toLowerCase();
  const ext = (file.name.split('.').pop() || '').toLowerCase();
  const imageTypes = ['image/png', 'image/jpeg', 'image/webp'];
  const videoTypes = ['video/mp4', 'video/webm'];
  const docTypes = ['application/pdf', 'text/csv', 'text/plain', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];

  if (imageTypes.includes(mime) || ['png', 'jpg', 'jpeg', 'webp'].includes(ext)) {
    if (file.size > 5 * 1024 * 1024) return {valid: false, error: 'Image attachment must be 5 MB or smaller.'};
    return {valid: true, kind: 'image'};
  }
  if (videoTypes.includes(mime) || ['mp4', 'webm'].includes(ext)) {
    if (file.size > 10 * 1024 * 1024) return {valid: false, error: 'Video attachment must be 10 MB or smaller.'};
    return {valid: true, kind: 'video'};
  }
  if (docTypes.includes(mime) || ['pdf', 'csv', 'txt', 'docx'].includes(ext)) {
    if (file.size > 5 * 1024 * 1024) return {valid: false, error: 'Document attachment must be 5 MB or smaller.'};
    return {valid: true, kind: 'document'};
  }
  return {valid: false, error: 'Unsupported file type. Allowed: PNG, JPG, WEBP, MP4, WEBM, PDF, CSV, TXT, DOCX.'};
}

export function searchHelpArticles(articles: HelpArticle[], queryText: string, category?: string, includeUnpublished = false): HelpArticle[] {
  const q = queryText.trim().toLowerCase();
  return articles.filter((a) => {
    if (!includeUnpublished && !a.published) return false;
    if (category && category !== 'All' && a.category !== category) return false;
    if (!q) return true;
    return (
      a.title.toLowerCase().includes(q) ||
      a.summary.toLowerCase().includes(q) ||
      a.body.toLowerCase().includes(q) ||
      a.category.toLowerCase().includes(q)
    );
  });
}

export function sanitizeExternalUrl(url: string | undefined): string | null {
  if (!url || !url.trim()) return null;
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return parsed.toString();
    return null;
  } catch {
    return null;
  }
}

export function escapeCsvCell(value: string | number | undefined | null): string {
  const s = String(value ?? '').replace(/\r?\n/g, ' ');
  if (s.includes(',') || s.includes('"')) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

// =====================================================================
// ENTERPRISE SUBSCRIPTION & BILLING PURE LOGIC
// =====================================================================

export function getCyclePrice(plan: DynamicSubscriptionPlan, cycle: BillingCycle): number | null {
  switch (cycle) {
    case 'monthly': return plan.monthlyPrice;
    case 'quarterly': return plan.quarterlyPrice;
    case 'half_yearly': return plan.halfYearlyPrice;
    case 'yearly': return plan.yearlyPrice;
    case 'lifetime': return plan.lifetimePrice;
    default: return null;
  }
}

export function getRemainingDays(expiryIso: string, nowMs = Date.now()): number {
  const expMs = Date.parse(expiryIso);
  if (!Number.isFinite(expMs)) return 0;
  return Math.max(0, Math.ceil((expMs - nowMs) / 86_400_000));
}

export function evaluateSubscriptionLifecycle(
  expiryIso: string,
  gracePeriodDays: number,
  currentStatus: InstitutionSubscription['status'],
  nowMs = Date.now()
): {status: InstitutionSubscription['status']; daysRemaining: number; inGracePeriod: boolean; reminderWindow: string | null} {
  if (currentStatus === 'suspended' || currentStatus === 'cancelled' || currentStatus === 'refunded' || currentStatus === 'pending_verification') {
    return {status: currentStatus, daysRemaining: getRemainingDays(expiryIso, nowMs), inGracePeriod: false, reminderWindow: null};
  }
  const expMs = Date.parse(expiryIso);
  if (!Number.isFinite(expMs)) {
    return {status: currentStatus, daysRemaining: 0, inGracePeriod: false, reminderWindow: null};
  }
  const diffDays = Math.ceil((expMs - nowMs) / 86_400_000);
  if (diffDays < 0) {
    const pastDays = Math.abs(diffDays);
    if (pastDays <= Math.max(0, gracePeriodDays)) {
      return {status: 'grace_period', daysRemaining: 0, inGracePeriod: true, reminderWindow: 'post_expiry'};
    }
    return {status: 'expired', daysRemaining: 0, inGracePeriod: false, reminderWindow: 'post_expiry'};
  }
  let reminderWindow: string | null = null;
  if (diffDays === 0) reminderWindow = 'on_expiry';
  else if (diffDays <= 1) reminderWindow = '1d';
  else if (diffDays <= 3) reminderWindow = '3d';
  else if (diffDays <= 7) reminderWindow = '7d';
  else if (diffDays <= 15) reminderWindow = '15d';
  else if (diffDays <= 30) reminderWindow = '30d';

  const status = currentStatus === 'trial'
    ? 'trial'
    : diffDays <= 15
      ? 'expiring_soon'
      : 'active';
  return {status, daysRemaining: diffDays, inGracePeriod: false, reminderWindow};
}

export function validateCouponForOrder(
  coupon: SubscriptionCoupon | undefined,
  params: {
    planId: string;
    cycle: BillingCycle;
    institutionId: string;
    baseAmount: number;
    isFirstSubscription: boolean;
    nowIso?: string;
  }
): {valid: boolean; discountAmount: number; reason?: string} {
  if (!coupon) return {valid: false, discountAmount: 0, reason: 'Coupon code not found.'};
  if (!coupon.active) return {valid: false, discountAmount: 0, reason: 'Coupon is inactive.'};
  const today = params.nowIso || new Date().toISOString().slice(0, 10);
  if (coupon.expiresAt && coupon.expiresAt < today) {
    return {valid: false, discountAmount: 0, reason: 'Coupon has expired.'};
  }
  if (coupon.usedCount >= coupon.maxRedemptions) {
    return {valid: false, discountAmount: 0, reason: 'Coupon redemption limit reached.'};
  }
  if (coupon.firstSubscriptionOnly && !params.isFirstSubscription) {
    return {valid: false, discountAmount: 0, reason: 'Coupon applies to first subscription only.'};
  }
  if (coupon.annualOnly && params.cycle !== 'yearly' && params.cycle !== 'lifetime') {
    return {valid: false, discountAmount: 0, reason: 'Coupon requires an annual or lifetime billing cycle.'};
  }
  if (coupon.eligiblePlanIds.length > 0 && !coupon.eligiblePlanIds.includes(params.planId)) {
    return {valid: false, discountAmount: 0, reason: 'Coupon is not eligible for the selected plan.'};
  }
  if (coupon.restrictedInstitutionId && coupon.restrictedInstitutionId !== params.institutionId) {
    return {valid: false, discountAmount: 0, reason: 'Coupon is assigned to a different institution.'};
  }
  const raw = coupon.discountType === 'percentage'
    ? Math.round((params.baseAmount * Math.min(100, Math.max(0, coupon.discountValue))) / 100)
    : Math.max(0, coupon.discountValue);
  const discountAmount = Math.min(params.baseAmount, raw);
  return {valid: true, discountAmount};
}

export function calculatePlanChangeQuote(
  currentSub: Pick<InstitutionSubscription, 'planId' | 'cycle' | 'expiryDate' | 'studentLimit' | 'lastPaymentAmount'>,
  newPlan: DynamicSubscriptionPlan,
  newCycle: BillingCycle,
  policy: Pick<LifecyclePolicyConfig, 'prorationEnabled' | 'gstApplicableOnInvoices' | 'gstPercent'>,
  couponDiscount = 0,
  nowMs = Date.now()
): {
  baseAmount: number;
  promoDiscount: number;
  prorationCredit: number;
  couponDiscount: number;
  subtotal: number;
  gstAmount: number;
  totalPayable: number;
  studentLimitDiff: number;
  isUpgrade: boolean;
} {
  const rawPrice = getCyclePrice(newPlan, newCycle) ?? 0;
  const promoPct = Math.min(100, Math.max(0, newPlan.promoDiscountPercent || 0));
  const promoDiscount = Math.round((rawPrice * promoPct) / 100);
  const baseAfterPromo = Math.max(0, rawPrice - promoDiscount);

  let prorationCredit = 0;
  if (policy.prorationEnabled && currentSub.lastPaymentAmount && currentSub.lastPaymentAmount > 0 && currentSub.planId !== newPlan.id) {
    const remainingDays = getRemainingDays(currentSub.expiryDate, nowMs);
    const totalDays = currentSub.cycle === 'yearly' ? 365 : currentSub.cycle === 'half_yearly' ? 180 : currentSub.cycle === 'quarterly' ? 90 : 30;
    const ratio = Math.min(1, remainingDays / totalDays);
    prorationCredit = Math.round(currentSub.lastPaymentAmount * ratio);
  }

  const netBeforeTax = Math.max(0, baseAfterPromo - prorationCredit - Math.max(0, couponDiscount));
  const gstAmount = policy.gstApplicableOnInvoices
    ? Math.round((netBeforeTax * Math.max(0, policy.gstPercent)) / 100)
    : 0;
  const totalPayable = netBeforeTax + gstAmount;
  const studentLimitDiff = newPlan.studentLimit - currentSub.studentLimit;
  return {
    baseAmount: rawPrice,
    promoDiscount,
    prorationCredit,
    couponDiscount: Math.max(0, couponDiscount),
    subtotal: netBeforeTax,
    gstAmount,
    totalPayable,
    studentLimitDiff,
    isUpgrade: studentLimitDiff >= 0 && rawPrice >= (currentSub.lastPaymentAmount || 0),
  };
}

export function canAccessPlanFeature(
  sub: Pick<InstitutionSubscription, 'status' | 'enabledFeatures'> | undefined,
  feature: PlanFeatureKey
): boolean {
  if (!sub) return false;
  if (sub.status === 'suspended' || sub.status === 'expired' || sub.status === 'cancelled' || sub.status === 'refunded') {
    return false;
  }
  return Boolean(sub.enabledFeatures[feature]);
}

export function canStartFreeTrial(
  institutionId: string,
  trialUsed: boolean,
  policy: Pick<LifecyclePolicyConfig, 'preventRepeatedTrials'>
): boolean {
  if (!institutionId) return false;
  if (policy.preventRepeatedTrials && trialUsed) return false;
  return true;
}

export function computeSubscriptionSaaSAnalytics(
  subs: InstitutionSubscription[],
  invoices: SubscriptionInvoice[],
  txns: {status: string; amount: number}[],
  refunds: {status: string; amount: number}[]
) {
  let active = 0, trial = 0, expiring = 0, expired = 0, suspended = 0, mrr = 0;
  const planCounts: Record<string, number> = {};
  for (const s of subs) {
    planCounts[s.planName] = (planCounts[s.planName] || 0) + 1;
    if (s.status === 'active') {
      active += 1;
      const amt = s.lastPaymentAmount || 0;
      mrr += s.cycle === 'yearly' ? Math.round(amt / 12) : s.cycle === 'half_yearly' ? Math.round(amt / 6) : s.cycle === 'quarterly' ? Math.round(amt / 3) : amt;
    } else if (s.status === 'trial') trial += 1;
    else if (s.status === 'expiring_soon' || s.status === 'grace_period') expiring += 1;
    else if (s.status === 'expired') expired += 1;
    else if (s.status === 'suspended') suspended += 1;
  }
  const totalCollections = invoices
    .filter((i) => i.paymentStatus === 'paid')
    .reduce((sum, i) => sum + i.totalAmount, 0);
  const pendingPayments = txns.filter((t) => t.status === 'pending').length;
  const failedPayments = txns.filter((t) => t.status === 'failed').length;
  const successPayments = txns.filter((t) => t.status === 'success').length;
  const totalAttempts = successPayments + failedPayments;
  const paymentSuccessRate = totalAttempts > 0 ? Math.round((successPayments / totalAttempts) * 100) : 100;
  const totalRefunded = refunds.filter((r) => r.status === 'processed').reduce((sum, r) => sum + r.amount, 0);
  const churnRate = subs.length > 0 ? Math.round(((expired + suspended) / subs.length) * 100) : 0;

  return {
    totalInstitutions: subs.length,
    active,
    trial,
    expiring,
    expired,
    suspended,
    mrr,
    arr: mrr * 12,
    totalCollections,
    pendingPayments,
    failedPayments,
    totalRefunded,
    paymentSuccessRate,
    churnRate,
    planCounts,
  };
}

// =====================================================================
// POS COUNTER BILLING & OFFLINE STORE PURE LOGIC
// =====================================================================

const roundMoney = (val: number): number => Math.round((Number.isFinite(val) ? val : 0) * 100) / 100;

export interface PosCartInput {
  productId: string;
  name: string;
  sku: string;
  kind: 'product' | 'service';
  qty: number;
  unitPrice: number;
  discountAmount?: number;
  gstApplicable: boolean;
  gstPercent: number;
}

export function calculatePosBillTotals(params: {
  items: PosCartInput[];
  billDiscountAmount?: number;
  gstEnabled: boolean;
  gstInclusive?: boolean;
  interStateGst?: boolean;
  payments?: PosPaymentSplit[];
}): {
  items: PosBillItem[];
  subtotal: number;
  itemDiscountTotal: number;
  billDiscountAmount: number;
  taxableAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  totalGst: number;
  grandTotal: number;
  amountPaid: number;
  balanceDue: number;
  status: PosBillStatus;
} {
  const gstInclusive = Boolean(params.gstInclusive);
  const interStateGst = Boolean(params.interStateGst);
  let rawSubtotal = 0;
  let itemDiscountTotal = 0;
  let taxableRunning = 0;
  let gstRunning = 0;

  const computedItems: PosBillItem[] = params.items
    .filter((i) => i.qty > 0 && i.unitPrice >= 0)
    .map((item) => {
      const qty = Math.max(0, item.qty);
      const gross = roundMoney(qty * item.unitPrice);
      const disc = roundMoney(Math.min(gross, Math.max(0, item.discountAmount || 0)));
      const afterDisc = roundMoney(gross - disc);
      const rate = params.gstEnabled && item.gstApplicable ? Math.max(0, item.gstPercent) : 0;

      let taxableValue = afterDisc;
      let gstAmount = 0;
      let lineTotal = afterDisc;

      if (rate > 0) {
        if (gstInclusive) {
          taxableValue = roundMoney(afterDisc / (1 + rate / 100));
          gstAmount = roundMoney(afterDisc - taxableValue);
          lineTotal = afterDisc;
        } else {
          taxableValue = afterDisc;
          gstAmount = roundMoney((afterDisc * rate) / 100);
          lineTotal = roundMoney(afterDisc + gstAmount);
        }
      }

      rawSubtotal += gross;
      itemDiscountTotal += disc;
      taxableRunning += taxableValue;
      gstRunning += gstAmount;

      return {
        productId: item.productId,
        name: item.name,
        sku: item.sku,
        kind: item.kind,
        qty,
        unitPrice: roundMoney(item.unitPrice),
        discountAmount: disc,
        gstApplicable: params.gstEnabled && item.gstApplicable,
        gstPercent: rate,
        taxableValue,
        gstAmount,
        lineTotal,
      };
    });

  const maxBillDiscount = Math.max(0, roundMoney(rawSubtotal - itemDiscountTotal));
  const billDiscountAmount = roundMoney(Math.min(maxBillDiscount, Math.max(0, params.billDiscountAmount || 0)));
  const preBillNet = roundMoney(rawSubtotal - itemDiscountTotal);
  const ratio = preBillNet > 0 ? Math.max(0, (preBillNet - billDiscountAmount) / preBillNet) : 0;

  const taxableAmount = roundMoney(taxableRunning * ratio);
  const totalGst = params.gstEnabled ? roundMoney(gstRunning * ratio) : 0;
  const cgstAmount = interStateGst ? 0 : roundMoney(totalGst / 2);
  const sgstAmount = interStateGst ? 0 : roundMoney(totalGst - cgstAmount);
  const igstAmount = interStateGst ? totalGst : 0;
  const grandTotal = roundMoney(taxableAmount + totalGst);

  const amountPaid = roundMoney(
    (params.payments || []).reduce((sum, p) => sum + Math.max(0, p.amount), 0)
  );
  const balanceDue = roundMoney(Math.max(0, grandTotal - amountPaid));

  let status: PosBillStatus = 'unpaid';
  if (computedItems.length === 0) status = 'draft';
  else if (amountPaid >= grandTotal && grandTotal >= 0) status = 'paid';
  else if (amountPaid > 0 && amountPaid < grandTotal) status = 'partially_paid';

  return {
    items: computedItems,
    subtotal: roundMoney(rawSubtotal),
    itemDiscountTotal: roundMoney(itemDiscountTotal),
    billDiscountAmount,
    taxableAmount,
    cgstAmount,
    sgstAmount,
    igstAmount,
    totalGst,
    grandTotal,
    amountPaid,
    balanceDue,
    status,
  };
}

// =====================================================================
// DOUBLE-ENTRY ACCOUNTING PURE LOGIC (Strict Dr = Cr + Reversal Safety)
// =====================================================================

export function validateBalancedJournalEntry(lines: JournalLine[]): {
  valid: boolean;
  totalDebit: number;
  totalCredit: number;
  difference: number;
  error?: string;
} {
  if (!Array.isArray(lines) || lines.length < 2) {
    return {
      valid: false,
      totalDebit: 0,
      totalCredit: 0,
      difference: 0,
      error: 'A journal entry requires at least two lines (debit and credit).',
    };
  }
  let totalDebit = 0;
  let totalCredit = 0;
  for (const line of lines) {
    const dr = Number(line.debit) || 0;
    const cr = Number(line.credit) || 0;
    if (dr < 0 || cr < 0) {
      return {
        valid: false,
        totalDebit: 0,
        totalCredit: 0,
        difference: 0,
        error: 'Negative debit or credit amounts are not allowed. Use the opposite column instead.',
      };
    }
    if (dr > 0 && cr > 0) {
      return {
        valid: false,
        totalDebit: 0,
        totalCredit: 0,
        difference: 0,
        error: `Line for "${line.accountName}" cannot have both debit and credit values.`,
      };
    }
    totalDebit += dr;
    totalCredit += cr;
  }
  totalDebit = roundMoney(totalDebit);
  totalCredit = roundMoney(totalCredit);
  const difference = roundMoney(Math.abs(totalDebit - totalCredit));
  if (totalDebit <= 0) {
    return {valid: false, totalDebit, totalCredit, difference, error: 'Total voucher amount must be greater than zero.'};
  }
  if (difference > 0.01) {
    return {
      valid: false,
      totalDebit,
      totalCredit,
      difference,
      error: `Entry is unbalanced by ₹${difference.toFixed(2)} (Dr ₹${totalDebit.toFixed(2)} vs Cr ₹${totalCredit.toFixed(2)}).`,
    };
  }
  return {valid: true, totalDebit, totalCredit, difference: 0};
}

export function createReversalJournalEntry(
  original: JournalEntry,
  reason: string,
  actorName: string,
  nextVoucherNumber: string
): JournalEntry {
  const reversedLines: JournalLine[] = original.lines.map((line) => ({
    ...line,
    debit: roundMoney(line.credit),
    credit: roundMoney(line.debit),
    lineMemo: `Reversal of ${original.voucherNumber}`,
  }));
  const today = new Date().toISOString().slice(0, 10);
  return {
    id: `je-rev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    institutionId: original.institutionId,
    voucherNumber: nextVoucherNumber,
    voucherType: 'journal',
    date: today,
    narration: `REVERSAL of ${original.voucherNumber}: ${reason.trim() || original.narration}`,
    lines: reversedLines,
    totalDebit: original.totalCredit,
    totalCredit: original.totalDebit,
    status: 'posted',
    sourceModule: 'reversal',
    reversalOfId: original.id,
    createdBy: actorName,
    createdAt: new Date().toISOString(),
  };
}

export interface TrialBalanceRow {
  accountId: string;
  code: string;
  name: string;
  group: LedgerAccount['group'];
  subGroup: string;
  debitBalance: number;
  creditBalance: number;
  netSigned: number; // positive = debit side, negative = credit side
}

export function computeTrialBalance(accounts: LedgerAccount[], entries: JournalEntry[]): {
  rows: TrialBalanceRow[];
  totalDebit: number;
  totalCredit: number;
  isBalanced: boolean;
} {
  const runningNet = new Map<string, number>();
  for (const acc of accounts) {
    const opening = roundMoney(acc.openingBalance || 0);
    // Natural balance side: asset/expense = Dr (+), liability/equity/income = Cr (-)
    const signed = acc.group === 'asset' || acc.group === 'expense' ? opening : -opening;
    runningNet.set(acc.id, signed);
  }
  for (const entry of entries) {
    for (const line of entry.lines) {
      const prev = runningNet.get(line.accountId) ?? 0;
      runningNet.set(line.accountId, roundMoney(prev + (line.debit || 0) - (line.credit || 0)));
    }
  }
  const rows: TrialBalanceRow[] = accounts.map((acc) => {
    const net = roundMoney(runningNet.get(acc.id) ?? 0);
    return {
      accountId: acc.id,
      code: acc.code,
      name: acc.name,
      group: acc.group,
      subGroup: acc.subGroup,
      debitBalance: net > 0 ? net : 0,
      creditBalance: net < 0 ? roundMoney(Math.abs(net)) : 0,
      netSigned: net,
    };
  });
  const totalDebit = roundMoney(rows.reduce((s, r) => s + r.debitBalance, 0));
  const totalCredit = roundMoney(rows.reduce((s, r) => s + r.creditBalance, 0));
  return {
    rows,
    totalDebit,
    totalCredit,
    isBalanced: Math.abs(totalDebit - totalCredit) <= 0.02,
  };
}

export function computeProfitAndLoss(accounts: LedgerAccount[], entries: JournalEntry[]) {
  const tb = computeTrialBalance(accounts, entries);
  const incomeRows = tb.rows
    .filter((r) => r.group === 'income')
    .map((r) => ({...r, amount: roundMoney(r.creditBalance - r.debitBalance)}));
  const expenseRows = tb.rows
    .filter((r) => r.group === 'expense')
    .map((r) => ({...r, amount: roundMoney(r.debitBalance - r.creditBalance)}));
  const totalIncome = roundMoney(incomeRows.reduce((s, r) => s + r.amount, 0));
  const totalExpense = roundMoney(expenseRows.reduce((s, r) => s + r.amount, 0));
  const netProfit = roundMoney(totalIncome - totalExpense);
  return {incomeRows, expenseRows, totalIncome, totalExpense, netProfit};
}

export function computeBalanceSheet(accounts: LedgerAccount[], entries: JournalEntry[]) {
  const tb = computeTrialBalance(accounts, entries);
  const pnl = computeProfitAndLoss(accounts, entries);
  const assetRows = tb.rows
    .filter((r) => r.group === 'asset')
    .map((r) => ({...r, amount: roundMoney(r.debitBalance - r.creditBalance)}));
  const liabilityRows = tb.rows
    .filter((r) => r.group === 'liability')
    .map((r) => ({...r, amount: roundMoney(r.creditBalance - r.debitBalance)}));
  const equityRows = tb.rows
    .filter((r) => r.group === 'equity')
    .map((r) => ({...r, amount: roundMoney(r.creditBalance - r.debitBalance)}));
  const totalAssets = roundMoney(assetRows.reduce((s, r) => s + r.amount, 0));
  const totalLiabilities = roundMoney(liabilityRows.reduce((s, r) => s + r.amount, 0));
  const totalEquityBase = roundMoney(equityRows.reduce((s, r) => s + r.amount, 0));
  const totalEquityWithProfit = roundMoney(totalEquityBase + pnl.netProfit);
  const totalLiabilitiesAndEquity = roundMoney(totalLiabilities + totalEquityWithProfit);
  return {
    assetRows,
    liabilityRows,
    equityRows,
    currentSurplus: pnl.netProfit,
    totalAssets,
    totalLiabilities,
    totalEquityWithProfit,
    totalLiabilitiesAndEquity,
    isBalanced: Math.abs(totalAssets - totalLiabilitiesAndEquity) <= 0.02,
  };
}

function pickAccountByCode(accounts: LedgerAccount[], code: string): LedgerAccount | undefined {
  return accounts.find((a) => a.code === code);
}

export function buildJournalFromPosSale(
  bill: PosBill,
  accounts: LedgerAccount[],
  existingEntries: JournalEntry[],
  nextVoucherNumber: string
): JournalEntry | null {
  // Duplicate-posting guard
  if (existingEntries.some((e) => e.sourceModule === 'pos' && e.sourceTransactionId === bill.id)) {
    return null;
  }
  const cashAcc = pickAccountByCode(accounts, '1001');
  const bankAcc = pickAccountByCode(accounts, '1002');
  const recvAcc = pickAccountByCode(accounts, '1003');
  const salesAcc = pickAccountByCode(accounts, '4002');
  const gstOutAcc = pickAccountByCode(accounts, '2001');
  if (!cashAcc || !bankAcc || !recvAcc || !salesAcc) return null;

  const lines: JournalLine[] = [];
  let cashPaid = 0;
  let bankPaid = 0;
  for (const p of bill.payments) {
    if (p.method === 'cash') cashPaid += p.amount;
    else bankPaid += p.amount;
  }
  cashPaid = roundMoney(cashPaid);
  bankPaid = roundMoney(bankPaid);
  const creditDue = roundMoney(Math.max(0, bill.grandTotal - cashPaid - bankPaid));

  if (cashPaid > 0) {
    lines.push({accountId: cashAcc.id, accountCode: cashAcc.code, accountName: cashAcc.name, debit: cashPaid, credit: 0});
  }
  if (bankPaid > 0) {
    lines.push({accountId: bankAcc.id, accountCode: bankAcc.code, accountName: bankAcc.name, debit: bankPaid, credit: 0});
  }
  if (creditDue > 0) {
    lines.push({accountId: recvAcc.id, accountCode: recvAcc.code, accountName: recvAcc.name, debit: creditDue, credit: 0});
  }

  const netSales = roundMoney(bill.totalGst > 0 && gstOutAcc ? bill.taxableAmount : bill.grandTotal);
  lines.push({accountId: salesAcc.id, accountCode: salesAcc.code, accountName: salesAcc.name, debit: 0, credit: netSales});
  if (bill.totalGst > 0 && gstOutAcc) {
    lines.push({accountId: gstOutAcc.id, accountCode: gstOutAcc.code, accountName: gstOutAcc.name, debit: 0, credit: roundMoney(bill.totalGst)});
  }

  const check = validateBalancedJournalEntry(lines);
  if (!check.valid) return null;

  return {
    id: `je-pos-${bill.id}`,
    institutionId: bill.institutionId,
    voucherNumber: nextVoucherNumber,
    voucherType: 'sales',
    date: bill.createdAt.slice(0, 10),
    narration: `POS Counter Sale ${bill.billNumber} — ${bill.customerName}`,
    lines,
    totalDebit: check.totalDebit,
    totalCredit: check.totalCredit,
    status: 'posted',
    sourceModule: 'pos',
    sourceTransactionId: bill.id,
    gstTaxable: bill.totalGst > 0,
    gstAmount: bill.totalGst,
    createdBy: bill.cashierName,
    createdAt: new Date().toISOString(),
  };
}

export function buildJournalFromPurchaseInvoice(
  invoice: PurchaseInvoice,
  accounts: LedgerAccount[],
  existingEntries: JournalEntry[],
  nextVoucherNumber: string,
  actorName: string
): JournalEntry | null {
  if (existingEntries.some((e) => e.sourceModule === 'purchase' && e.sourceTransactionId === invoice.id)) {
    return null;
  }
  const purchaseAcc = pickAccountByCode(accounts, '5001');
  const gstInAcc = pickAccountByCode(accounts, '1004');
  const cashAcc = pickAccountByCode(accounts, '1001');
  const bankAcc = pickAccountByCode(accounts, '1002');
  const payableAcc = pickAccountByCode(accounts, '2002');
  if (!purchaseAcc || !cashAcc || !bankAcc || !payableAcc) return null;

  const lines: JournalLine[] = [];
  const netPurchase = roundMoney(invoice.gstAmount > 0 && gstInAcc ? invoice.subtotal : invoice.totalAmount);
  lines.push({accountId: purchaseAcc.id, accountCode: purchaseAcc.code, accountName: purchaseAcc.name, debit: netPurchase, credit: 0});
  if (invoice.gstAmount > 0 && gstInAcc) {
    lines.push({accountId: gstInAcc.id, accountCode: gstInAcc.code, accountName: gstInAcc.name, debit: roundMoney(invoice.gstAmount), credit: 0});
  }
  const paid = roundMoney(Math.min(invoice.totalAmount, Math.max(0, invoice.paidAmount)));
  const due = roundMoney(Math.max(0, invoice.totalAmount - paid));
  if (paid > 0) {
    const payAcc = invoice.paymentMode === 'cash' ? cashAcc : bankAcc;
    lines.push({accountId: payAcc.id, accountCode: payAcc.code, accountName: payAcc.name, debit: 0, credit: paid});
  }
  if (due > 0) {
    lines.push({accountId: payableAcc.id, accountCode: payableAcc.code, accountName: payableAcc.name, debit: 0, credit: due});
  }
  const check = validateBalancedJournalEntry(lines);
  if (!check.valid) return null;

  return {
    id: `je-pur-${invoice.id}`,
    institutionId: invoice.institutionId,
    voucherNumber: nextVoucherNumber,
    voucherType: 'purchase',
    date: invoice.date,
    narration: `Store Purchase ${invoice.invoiceNumber} — ${invoice.supplierName}`,
    lines,
    totalDebit: check.totalDebit,
    totalCredit: check.totalCredit,
    status: 'posted',
    sourceModule: 'purchase',
    sourceTransactionId: invoice.id,
    gstTaxable: invoice.gstAmount > 0,
    gstAmount: invoice.gstAmount,
    createdBy: actorName,
    createdAt: new Date().toISOString(),
  };
}

export function buildJournalFromFeePayment(
  fee: FeePayment,
  accounts: LedgerAccount[],
  existingEntries: JournalEntry[],
  nextVoucherNumber: string,
  actorName: string
): JournalEntry | null {
  if (fee.amount <= 0 || fee.mode === 'refund') return null;
  if (existingEntries.some((e) => e.sourceModule === 'fees' && e.sourceTransactionId === fee.id)) {
    return null;
  }
  const cashAcc = pickAccountByCode(accounts, '1001');
  const bankAcc = pickAccountByCode(accounts, '1002');
  const feeIncAcc = pickAccountByCode(accounts, '4001');
  if (!cashAcc || !bankAcc || !feeIncAcc) return null;
  const assetAcc = fee.mode === 'cash' ? cashAcc : bankAcc;
  const amt = roundMoney(fee.amount);
  const lines: JournalLine[] = [
    {accountId: assetAcc.id, accountCode: assetAcc.code, accountName: assetAcc.name, debit: amt, credit: 0},
    {accountId: feeIncAcc.id, accountCode: feeIncAcc.code, accountName: feeIncAcc.name, debit: 0, credit: amt},
  ];
  return {
    id: `je-fee-${fee.id}`,
    institutionId: fee.institutionId,
    voucherNumber: nextVoucherNumber,
    voucherType: 'receipt',
    date: fee.date.slice(0, 10),
    narration: `Fee Receipt ${fee.receiptNo} — ${fee.studentName} (${fee.category})`,
    lines,
    totalDebit: amt,
    totalCredit: amt,
    status: 'posted',
    sourceModule: 'fees',
    sourceTransactionId: fee.id,
    gstTaxable: false, // Educational fees are generally GST-exempt unless configured separately
    gstAmount: 0,
    createdBy: actorName,
    createdAt: new Date().toISOString(),
  };
}

