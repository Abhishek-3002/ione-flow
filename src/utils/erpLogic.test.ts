import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDefaultPdfTemplates,
  buildJournalFromPosSale,
  buildSubscriptionDiagnostics,
  buildUpiPaymentUri,
  calculateGrade,
  calculatePlanChangeQuote,
  calculatePosBillTotals,
  calculateSubscriptionAmount,
  canAccessPlanFeature,
  canStartFreeTrial,
  computeAttendancePercentage,
  computeBalanceSheet,
  computeBehaviorSummary,
  computeChecksum,
  computeClassFeeReport,
  computeComplianceScore,
  computeCurriculumCompletion,
  computeProfitAndLoss,
  computeRankedResults,
  computeSupportAnalytics,
  computeTrialBalance,
  createReversalJournalEntry,
  evaluateObjectiveQuiz,
  evaluateSubscriptionLifecycle,
  formatSerialNumber,
  generateSupportTicketId,
  getPermittedTicketCategories,
  hasStaffPermission,
  isModuleEnabled,
  isTicketOverdueSla,
  parseStudentsCsv,
  resolveTemplateVariables,
  searchHelpArticles,
  stripInternalNotesForRole,
  validateBalancedJournalEntry,
  validateCouponForOrder,
  validateSupportAttachment,
} from './erpLogic';

test('grade and pass/fail thresholds calculate accurately', () => {
  assert.deepEqual(calculateGrade(95), {grade: 'A+', pass: true});
  assert.deepEqual(calculateGrade(62), {grade: 'B', pass: true});
  assert.deepEqual(calculateGrade(34.9), {grade: 'F', pass: false});
});

test('ranked exam results handle ties and sort descending', () => {
  const ranked = computeRankedResults([
    {id: '1', institutionId: 'i1', examId: 'e1', examTitle: 'Midterm', studentId: 's1', studentName: 'A', className: '10', subject: 'Math', maxMarks: 100, obtainedMarks: 90},
    {id: '2', institutionId: 'i1', examId: 'e1', examTitle: 'Midterm', studentId: 's2', studentName: 'B', className: '10', subject: 'Math', maxMarks: 100, obtainedMarks: 90},
    {id: '3', institutionId: 'i1', examId: 'e1', examTitle: 'Midterm', studentId: 's3', studentName: 'C', className: '10', subject: 'Math', maxMarks: 100, obtainedMarks: 72},
  ], 'e1');
  assert.equal(ranked[0].rank, 1);
  assert.equal(ranked[1].rank, 1);
  assert.equal(ranked[2].rank, 3);
});

test('attendance percentage credits half-day as 0.5 and late as 1', () => {
  const pct = computeAttendancePercentage([
    {id: '1', institutionId: 'i1', studentId: 's1', studentName: 'A', className: '10', section: 'A', date: '2026-12-01', status: 'present', markedBy: 't1'},
    {id: '2', institutionId: 'i1', studentId: 's1', studentName: 'A', className: '10', section: 'A', date: '2026-12-02', status: 'late', markedBy: 't1'},
    {id: '3', institutionId: 'i1', studentId: 's1', studentName: 'A', className: '10', section: 'A', date: '2026-12-03', status: 'half_day', markedBy: 't1'},
    {id: '4', institutionId: 'i1', studentId: 's1', studentName: 'A', className: '10', section: 'A', date: '2026-12-04', status: 'absent', markedBy: 't1'},
  ]);
  assert.equal(pct, 62.5);
});

test('subscription calculation respects dynamic Super Admin extra student pricing', () => {
  const quote = calculateSubscriptionAmount('growth', 'monthly', 25, {
    extraStudentPriceMonthly: 6,
    extraStudentPriceYearly: 60,
  });
  assert.equal(quote.basePrice, 999);
  assert.equal(quote.extraCost, 150);
  assert.equal(quote.total, 1149);
  assert.equal(quote.studentLimit, 525);
});

test('class fee report computes collected and pending balances correctly', () => {
  const report = computeClassFeeReport(
    [
      {id: 's1', institutionId: 'i1', admissionNo: 'A1', rollNo: '1', fullName: 'A', className: 'Class 10', section: 'A', academicYear: '2026-27', guardianName: 'G1', guardianPhone: '9876543210', address: '', annualFeeDue: 20000, status: 'active', createdAt: '2026-04-01'},
      {id: 's2', institutionId: 'i1', admissionNo: 'A2', rollNo: '2', fullName: 'B', className: 'Class 10', section: 'A', academicYear: '2026-27', guardianName: 'G2', guardianPhone: '9876543211', address: '', annualFeeDue: 20000, status: 'active', createdAt: '2026-04-01'},
    ],
    [
      {id: 'p1', institutionId: 'i1', studentId: 's1', studentName: 'A', className: 'Class 10', receiptNo: 'R1', category: 'tuition', amount: 15000, discount: 1000, lateFee: 500, mode: 'upi', reference: 'UTR1', date: '2026-12-01'},
    ]
  );
  assert.equal(report[0].totalFees, 40000);
  assert.equal(report[0].collected, 14500);
  assert.equal(report[0].pending, 25500);
});

test('CSV import parser handles header and extracts student rows', () => {
  const rows = parseStudentsCsv(
    'FullName,AdmissionNo,RollNo,ClassName,Section,GuardianName,GuardianPhone,AnnualFee\nKaran Mehta,ADM-900,12,Class 8,B,Rajesh Mehta,9811122233,18000',
    'inst-1',
    '2026-27'
  );
  assert.equal(rows.length, 1);
  assert.equal(rows[0].fullName, 'Karan Mehta');
  assert.equal(rows[0].annualFeeDue, 18000);
});

test('backup checksum is deterministic and UPI URI encodes amount', () => {
  assert.equal(computeChecksum('ione flow'), computeChecksum('ione flow'));
  assert.notEqual(computeChecksum('ione flow'), computeChecksum('other'));
  const uri = buildUpiPaymentUri('fixbyte@upi', 'ione flow', 999, 'Growth Plan');
  assert.ok(uri.startsWith('upi://pay?'));
  assert.ok(uri.includes('am=999'));
});

test('serial number formatting supports session prefix and zero padding', () => {
  assert.equal(formatSerialNumber('rcp', 42, '2026-27', true), 'RCP-2026-27-0042');
  assert.equal(formatSerialNumber('cert', 7, '2026-27', false), 'CERT-0007');
});

test('automated objective quiz checker scores MCQs accurately', () => {
  const res = evaluateObjectiveQuiz(
    [
      {id: 'q1', institutionId: 'i1', subject: 'Math', className: '10', type: 'mcq', question: '2+2?', options: ['3', '4'], correctOptionIndex: 1, marks: 2, difficulty: 'easy'},
      {id: 'q2', institutionId: 'i1', subject: 'Math', className: '10', type: 'mcq', question: '3*3?', options: ['6', '9'], correctOptionIndex: 1, marks: 3, difficulty: 'easy'},
      {id: 'q3', institutionId: 'i1', subject: 'Math', className: '10', type: 'short', question: 'Explain proof', marks: 5, difficulty: 'medium'},
    ],
    {q1: 1, q2: 0}
  );
  assert.equal(res.totalQuestions, 2);
  assert.equal(res.correctCount, 1);
  assert.equal(res.score, 2);
  assert.equal(res.maxScore, 5);
  assert.equal(res.percentage, 40);
});

test('curriculum, behavior, and compliance summaries calculate accurately', () => {
  const cur = computeCurriculumCompletion([
    {id: '1', institutionId: 'i1', className: '10', subject: 'Math', unit: 'U1', chapterTitle: 'Ch1', learningObjective: '', targetMonth: 'Dec', status: 'completed', completionPercent: 100, teacherName: 'T1'},
    {id: '2', institutionId: 'i1', className: '10', subject: 'Math', unit: 'U2', chapterTitle: 'Ch2', learningObjective: '', targetMonth: 'Jan', status: 'in_progress', completionPercent: 50, teacherName: 'T1'},
  ]);
  assert.equal(cur.completed, 1);
  assert.equal(cur.avgPercent, 75);

  const beh = computeBehaviorSummary([
    {id: '1', institutionId: 'i1', studentId: 's1', studentName: 'A', className: '10', type: 'positive', title: 'P', notes: '', recordedBy: 'T', recordedAt: '2026-12-01', restricted: false},
    {id: '2', institutionId: 'i1', studentId: 's1', studentName: 'A', className: '10', type: 'counseling', title: 'C', notes: '', recordedBy: 'A', recordedAt: '2026-12-01', restricted: true},
  ]);
  assert.equal(beh.positive, 1);
  assert.equal(beh.counseling, 1);

  const cmp = computeComplianceScore([
    {id: '1', institutionId: 'i1', standardCode: 'S1', framework: 'CBSE', title: 'Fire', owner: 'Admin', status: 'compliant', evidenceNote: '', lastAuditedAt: '2026-12-01'},
    {id: '2', institutionId: 'i1', standardCode: 'S2', framework: 'CBSE', title: 'POCSO', owner: 'Admin', status: 'in_review', evidenceNote: '', lastAuditedAt: '2026-12-01'},
  ]);
  assert.equal(cmp.scorePercent, 75);
});

test('all 15 default PDF templates are built and variable substitution works', () => {
  const templates = buildDefaultPdfTemplates();
  assert.equal(templates.length, 15);
  assert.equal(resolveTemplateVariables('Hello {{studentName}} of {{className}}', {studentName: 'Aarav', className: 'Class 10'}), 'Hello Aarav of Class 10');
});

test('staff permissions and module gating respect global and institution overrides', () => {
  const perms = {
    teacher: {students_manage: false, attendance_mark: true, fees_collect: false, fees_settings: false, exams_manage: true, ai_assistant: true, pdf_studio: false, counseling_view: false, communications_send: true, compliance_edit: false, backup_export: false},
    accountant: {students_manage: false, attendance_mark: false, fees_collect: true, fees_settings: true, exams_manage: false, ai_assistant: false, pdf_studio: true, counseling_view: false, communications_send: true, compliance_edit: false, backup_export: true},
    receptionist: {students_manage: true, attendance_mark: false, fees_collect: false, fees_settings: false, exams_manage: false, ai_assistant: false, pdf_studio: true, counseling_view: false, communications_send: true, compliance_edit: false, backup_export: false},
    staff: {students_manage: false, attendance_mark: true, fees_collect: false, fees_settings: false, exams_manage: false, ai_assistant: false, pdf_studio: false, counseling_view: false, communications_send: false, compliance_edit: false, backup_export: false},
  };
  assert.equal(hasStaffPermission('teacher', 'counseling_view', {permissions: perms}), false);
  assert.equal(hasStaffPermission('school_admin', 'counseling_view', {permissions: perms}), true);
  assert.equal(isModuleEnabled('ai_assistant', {planId: 'professional', enabledModules: {ai_assistant: true}}, {globalModules: {ai_assistant: false}}), false);
  assert.equal(isModuleEnabled('pdf_studio', {planId: 'growth', enabledModules: {pdf_studio: false}}, {globalModules: {pdf_studio: true}}), false);
  assert.equal(isModuleEnabled('curriculum', {planId: 'growth'}, {globalModules: {curriculum: true}}), true);
});

test('support ticket ID, role categories, diagnostics privacy, and internal note stripping work securely', () => {
  assert.equal(generateSupportTicketId(4, 2026), 'IONE-2026-0005');
  assert.ok(getPermittedTicketCategories('school_admin').length === 22);
  assert.ok(getPermittedTicketCategories('teacher').length < 22);
  assert.ok(!getPermittedTicketCategories('teacher').some((c) => c.id === 'bank_details'));
  assert.ok(!getPermittedTicketCategories('parent').some((c) => c.id === 'subscription_problems'));

  const diag = buildSubscriptionDiagnostics(
    {id: 'inst-1', name: 'Demo School', code: 'DEMO1', planId: 'growth', status: 'trial', studentLimit: 500, createdAt: '2026-12-01', trialEndsAt: '2026-12-15'},
    45,
    {id: 'pr-9', utrNumber: '998877665544', status: 'pending_verification'}
  );
  assert.equal(diag.utrNumber, '998877665544');
  assert.equal('accountNumber' in diag, false);
  assert.equal('ifscCode' in diag, false);

  const sanitized = stripInternalNotesForRole(
    {
      id: 'IONE-2026-0001', institutionId: 'i1', institutionName: 'A', createdBy: 'u1', createdByName: 'U', createdByRole: 'school_admin',
      contactInfo: '', category: 'other_issues', subcategory: '', subject: 'Help', message: 'Hi', priority: 'low', status: 'open',
      attachments: [], messages: [], timeline: [], internalNotes: [{id: 'n1', authorUid: 'sa', authorName: 'SA', body: 'secret', createdAt: '2026-12-23'}],
      createdAt: '2026-12-23T00:00:00Z', updatedAt: '2026-12-23T00:00:00Z',
    },
    'school_admin'
  );
  assert.equal(sanitized.internalNotes, undefined);
});

test('SLA overdue check, attachment validation, CSAT analytics, and help search work cleanly', () => {
  const overdueDisabled = isTicketOverdueSla(
    {createdAt: '2026-12-20T00:00:00Z', status: 'open', priority: 'urgent'},
    {enabled: false, firstResponseHours: {urgent: 1, high: 4, medium: 12, low: 24}, resolutionHours: {urgent: 4, high: 16, medium: 48, low: 72}, workingHours: '', holidays: [], escalationRules: '', overdueAlertsEnabled: true, updatedAt: ''}
  );
  assert.equal(overdueDisabled.firstResponseOverdue, false);

  const overdueEnabled = isTicketOverdueSla(
    {createdAt: '2026-12-20T00:00:00Z', status: 'open', priority: 'urgent'},
    {enabled: true, firstResponseHours: {urgent: 1, high: 4, medium: 12, low: 24}, resolutionHours: {urgent: 4, high: 16, medium: 48, low: 72}, workingHours: '', holidays: [], escalationRules: '', overdueAlertsEnabled: true, updatedAt: ''},
    Date.parse('2026-12-21T00:00:00Z')
  );
  assert.equal(overdueEnabled.firstResponseOverdue, true);
  assert.equal(overdueEnabled.resolutionOverdue, true);

  assert.equal(validateSupportAttachment({name: 'proof.png', type: 'image/png', size: 1024}).valid, true);
  assert.equal(validateSupportAttachment({name: 'malware.exe', type: 'application/x-msdownload', size: 1024}).valid, false);
  assert.equal(validateSupportAttachment({name: 'huge.png', type: 'image/png', size: 6 * 1024 * 1024}).valid, false);

  const stats = computeSupportAnalytics([
    {
      id: 't1', institutionId: 'i1', institutionName: 'A', createdBy: 'u1', createdByName: 'U', createdByRole: 'school_admin',
      contactInfo: '', category: 'attendance', subcategory: '', subject: 'S', message: 'M', priority: 'low', status: 'resolved',
      attachments: [], messages: [], timeline: [], rating: {stars: 5, wasResolved: true, feedback: 'Great', comments: '', submittedAt: '2026-12-22T02:00:00Z'},
      createdAt: '2026-12-22T00:00:00Z', updatedAt: '2026-12-22T02:00:00Z', resolvedAt: '2026-12-22T02:00:00Z',
    },
  ]);
  assert.equal(stats.avgCsat, 5);
  assert.equal(stats.avgResolutionHours, 2);

  const found = searchHelpArticles([
    {id: '1', category: 'PDF Designer', title: 'Hindi Font Guide', summary: 'Use Devanagari', body: 'Select font', published: true, updatedBy: 'SA', updatedAt: '2026-12-23'},
    {id: '2', category: 'Subscription', title: 'Hidden Draft', summary: '', body: '', published: false, updatedBy: 'SA', updatedAt: '2026-12-23'},
  ], 'hindi');
  assert.equal(found.length, 1);
});

test('subscription coupons, proration, lifecycle grace period, trial rules, and feature gates work cleanly', () => {
  const couponOk = validateCouponForOrder(
    {id: 'c1', code: 'ANNUAL20', discountType: 'percentage', discountValue: 20, description: '', firstSubscriptionOnly: false, annualOnly: true, maxRedemptions: 10, usedCount: 2, expiresAt: '2027-12-31', eligiblePlanIds: ['growth'], active: true},
    {planId: 'growth', cycle: 'yearly', institutionId: 'i1', baseAmount: 10000, isFirstSubscription: false, nowIso: '2026-12-23'}
  );
  assert.equal(couponOk.valid, true);
  assert.equal(couponOk.discountAmount, 2000);

  const couponFail = validateCouponForOrder(
    {id: 'c1', code: 'ANNUAL20', discountType: 'percentage', discountValue: 20, description: '', firstSubscriptionOnly: false, annualOnly: true, maxRedemptions: 10, usedCount: 2, expiresAt: '2027-12-31', eligiblePlanIds: ['growth'], active: true},
    {planId: 'growth', cycle: 'monthly', institutionId: 'i1', baseAmount: 1000, isFirstSubscription: false, nowIso: '2026-12-23'}
  );
  assert.equal(couponFail.valid, false);

  const grace = evaluateSubscriptionLifecycle('2026-12-20', 7, 'active', Date.parse('2026-12-23T00:00:00Z'));
  assert.equal(grace.status, 'grace_period');
  assert.equal(grace.inGracePeriod, true);

  const expired = evaluateSubscriptionLifecycle('2026-12-10', 7, 'active', Date.parse('2026-12-23T00:00:00Z'));
  assert.equal(expired.status, 'expired');

  assert.equal(canStartFreeTrial('i1', true, {preventRepeatedTrials: true}), false);
  assert.equal(canStartFreeTrial('i1', true, {preventRepeatedTrials: false}), true);

  const quote = calculatePlanChangeQuote(
    {planId: 'starter', cycle: 'yearly', expiryDate: '2027-06-23', studentLimit: 100, lastPaymentAmount: 4000},
    {
      id: 'growth', name: 'Growth', slug: 'growth', tagline: '', published: true, monthlyPrice: 999, quarterlyPrice: 2799, halfYearlyPrice: 5399, yearlyPrice: 10000, lifetimePrice: null,
      trialDays: 7, studentLimit: 500, teacherLimit: 50, staffLimit: 30, storageLimitGb: 20, aiCreditsMonthly: 75, pdfLimitMonthly: 1500, whatsappLimitMonthly: 2000, branchLimit: 1,
      features: {student_management: true, teacher_management: true, attendance: true, qr_attendance: true, fees: true, examinations: true, results: true, pdf_studio: true, ai_assistant: false, curriculum_planning: true, student_portfolios: true, communication_hub: true, analytics: true, accreditation: false, advanced_reports: true, parent_portal: true, mobile_app: true, desktop_app: true, multi_branch: false},
      highlights: [], updatedAt: '2026-12-23',
    },
    'yearly',
    {prorationEnabled: true, gstApplicableOnInvoices: true, gstPercent: 18},
    1000,
    Date.parse('2026-12-23T00:00:00Z')
  );
  assert.ok(quote.prorationCredit > 0);
  assert.ok(quote.gstAmount > 0);
  assert.equal(quote.studentLimitDiff, 400);

  assert.equal(
    canAccessPlanFeature({status: 'expired', enabledFeatures: {student_management: true, teacher_management: true, attendance: true, qr_attendance: true, fees: true, examinations: true, results: true, pdf_studio: true, ai_assistant: true, curriculum_planning: true, student_portfolios: true, communication_hub: true, analytics: true, accreditation: true, advanced_reports: true, parent_portal: true, mobile_app: true, desktop_app: true, multi_branch: true}}, 'ai_assistant'),
    false
  );
});

test('POS bill calculation supports item discount, optional GST split, and partial split payments', () => {
  const res = calculatePosBillTotals({
    items: [
      {productId: 'p1', name: 'Uniform', sku: 'U1', kind: 'product', qty: 2, unitPrice: 500, discountAmount: 0, gstApplicable: true, gstPercent: 12},
    ],
    billDiscountAmount: 0,
    gstEnabled: true,
    gstInclusive: false,
    interStateGst: false,
    payments: [{method: 'cash', amount: 600}],
  });
  assert.equal(res.subtotal, 1000);
  assert.equal(res.taxableAmount, 1000);
  assert.equal(res.cgstAmount, 60);
  assert.equal(res.sgstAmount, 60);
  assert.equal(res.igstAmount, 0);
  assert.equal(res.totalGst, 120);
  assert.equal(res.grandTotal, 1120);
  assert.equal(res.balanceDue, 520);
  assert.equal(res.status, 'partially_paid');

  const exempt = calculatePosBillTotals({
    items: [{productId: 'p2', name: 'Book', sku: 'B1', kind: 'product', qty: 1, unitPrice: 300, gstApplicable: true, gstPercent: 12}],
    gstEnabled: false,
    payments: [{method: 'upi', amount: 300}],
  });
  assert.equal(exempt.totalGst, 0);
  assert.equal(exempt.grandTotal, 300);
  assert.equal(exempt.status, 'paid');
});

test('double-entry journal validation, reversal immutability, statements, and duplicate guard work accurately', () => {
  const bad = validateBalancedJournalEntry([
    {accountId: 'a1', accountCode: '1001', accountName: 'Cash', debit: 1000, credit: 0},
    {accountId: 'a2', accountCode: '4002', accountName: 'Sales', debit: 0, credit: 900},
  ]);
  assert.equal(bad.valid, false);
  assert.equal(bad.difference, 100);

  const accounts = [
    {id: 'cash', institutionId: 'i1', code: '1001', name: 'Cash', group: 'asset' as const, subGroup: 'Cash', openingBalance: 10000, active: true},
    {id: 'bank', institutionId: 'i1', code: '1002', name: 'Bank', group: 'asset' as const, subGroup: 'Bank', openingBalance: 0, active: true},
    {id: 'recv', institutionId: 'i1', code: '1003', name: 'Receivables', group: 'asset' as const, subGroup: 'Current', openingBalance: 0, active: true},
    {id: 'gst', institutionId: 'i1', code: '2001', name: 'Output GST', group: 'liability' as const, subGroup: 'Tax', openingBalance: 0, active: true},
    {id: 'cap', institutionId: 'i1', code: '3001', name: 'Capital', group: 'equity' as const, subGroup: 'Equity', openingBalance: 10000, active: true},
    {id: 'sales', institutionId: 'i1', code: '4002', name: 'Store Sales', group: 'income' as const, subGroup: 'Store', openingBalance: 0, active: true},
  ];
  const bill = {
    id: 'b-test-1', institutionId: 'i1', billNumber: 'POS-001', customerType: 'walk_in' as const, customerName: 'Walk-in',
    items: [], subtotal: 1000, itemDiscountTotal: 0, billDiscountAmount: 0, gstInclusive: false, interStateGst: false,
    taxableAmount: 1000, cgstAmount: 60, sgstAmount: 60, igstAmount: 0, totalGst: 120, grandTotal: 1120,
    payments: [{method: 'cash' as const, amount: 1120}], amountPaid: 1120, balanceDue: 0, status: 'paid' as const,
    cashierName: 'Admin', createdAt: '2026-12-23T10:00:00Z',
  };

  const posted = buildJournalFromPosSale(bill, accounts, [], 'VCH-0001');
  assert.ok(posted);
  assert.equal(posted!.totalDebit, 1120);
  assert.equal(posted!.totalCredit, 1120);

  // Duplicate posting guard prevents second entry for same POS bill
  const dup = buildJournalFromPosSale(bill, accounts, [posted!], 'VCH-0002');
  assert.equal(dup, null);

  const tb = computeTrialBalance(accounts, [posted!]);
  assert.equal(tb.isBalanced, true);
  assert.equal(tb.totalDebit, tb.totalCredit);

  const pnl = computeProfitAndLoss(accounts, [posted!]);
  assert.equal(pnl.totalIncome, 1000);
  assert.equal(pnl.netProfit, 1000);

  const bs = computeBalanceSheet(accounts, [posted!]);
  assert.equal(bs.isBalanced, true);
  assert.equal(bs.totalAssets, 11120);
  assert.equal(bs.totalLiabilitiesAndEquity, 11120);

  // Reversal flips debit/credit and zeroes out the transaction effect cleanly
  const rev = createReversalJournalEntry(posted!, 'Returned item', 'Admin', 'VCH-0002');
  const tbAfterRev = computeTrialBalance(accounts, [posted!, rev]);
  assert.equal(tbAfterRev.isBalanced, true);
  const pnlAfterRev = computeProfitAndLoss(accounts, [posted!, rev]);
  assert.equal(pnlAfterRev.totalIncome, 0);
});

