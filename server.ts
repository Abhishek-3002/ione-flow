import 'dotenv/config';
import express from 'express';
import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {createServer as createViteServer} from 'vite';
import {GoogleGenAI} from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

// --- Secure Teacher ID / PIN Authentication Store (In-memory, scrypt-hashed PINs) ---
interface TeacherAuthRecord {
  teacherId: string;
  institutionCode: string;
  employeeId: string;
  fullName: string;
  department: string;
  assignedClasses: string[];
  assignedSubjects: string[];
  pinHash: string; // scrypt salt:derived
  updatedAt: string;
}

interface TeacherAttendanceLog {
  id: string;
  institutionCode: string;
  employeeId: string;
  teacherName: string;
  date: string;
  checkInTime: string;
  checkOutTime: string | null;
  method: 'qr';
}

interface SessionPayload {
  teacherId: string;
  institutionCode: string;
  employeeId: string;
  fullName: string;
  department: string;
  assignedClasses: string[];
  assignedSubjects: string[];
  exp: number;
}

function hashPin(pin: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(pin, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPin(pin: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derived = crypto.scryptSync(pin, salt, 64);
  const storedBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

function signToken(payload: SessionPayload): string {
  const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
  return `${body}.${sig}`;
}

function verifyToken(token: string): SessionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as SessionPayload;
    if (!parsed || typeof parsed.exp !== 'number' || parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

const revokedTokens = new Set<string>();
const rateBuckets = new Map<string, {count: number; resetAt: number}>();

function isRateLimited(key: string, maxRequests = 12, windowMs = 60_000): boolean {
  const now = Date.now();
  const bucket = rateBuckets.get(key);
  if (!bucket || bucket.resetAt < now) {
    rateBuckets.set(key, {count: 1, resetAt: now + windowMs});
    return false;
  }
  if (bucket.count >= maxRequests) return true;
  bucket.count += 1;
  return false;
}

const teacherAuthStore = new Map<string, TeacherAuthRecord>();
const teacherQrTokens = new Map<string, string>();
const teacherAttendanceLogs: TeacherAttendanceLog[] = [];

// Sandbox demo teachers for offline testing (clearly marked under demo code IONE-DEMO)
const DEMO_CODE = 'IONE-DEMO';
teacherQrTokens.set(DEMO_CODE, 'ione-flow-qr-IONE-DEMO-2026');
teacherAuthStore.set(`${DEMO_CODE}:TCH-101`, {
  teacherId: 'demo-t1',
  institutionCode: DEMO_CODE,
  employeeId: 'TCH-101',
  fullName: 'Ananya Verma',
  department: 'Mathematics',
  assignedClasses: ['Class 10 - A', 'Class 9 - B'],
  assignedSubjects: ['Mathematics', 'Algebra'],
  pinHash: hashPin('1234'),
  updatedAt: new Date().toISOString(),
});
teacherAuthStore.set(`${DEMO_CODE}:TCH-102`, {
  teacherId: 'demo-t2',
  institutionCode: DEMO_CODE,
  employeeId: 'TCH-102',
  fullName: 'Rohan Deshmukh',
  department: 'Science',
  assignedClasses: ['Class 10 - A', 'Class 11 - A'],
  assignedSubjects: ['Physics', 'General Science'],
  pinHash: hashPin('5678'),
  updatedAt: new Date().toISOString(),
});

function extractBearer(req: express.Request): string | null {
  const header = req.headers.authorization;
  if (!header || typeof header !== 'string' || !header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  if (!token || revokedTokens.has(token)) return null;
  return token;
}

function getTodayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function getCurrentTimeLabel(): string {
  return new Date().toLocaleTimeString('en-IN', {hour: '2-digit', minute: '2-digit', hour12: true});
}

async function startServer() {
  const app = express();
  app.use(express.json({
    limit: '15mb',
    verify: (req, _res, buf) => {
      (req as express.Request & {rawBody?: Buffer}).rawBody = buf;
    },
  }));

  app.get('/api/health', (_req, res) => {
    res.json({ok: true, service: 'ione flow api', version: '3.1.0'});
  });

  // Update metadata for Windows/Web in-app update center
  app.get('/api/updates/latest', (_req, res) => {
    res.json({
      currentVersion: '2.4.0',
      latestVersion: '2.4.0',
      releaseDate: '2026-12-15',
      channel: 'stable',
      notes: [
        'Improved offline attendance queue reconciliation with deterministic conflict resolution.',
        'Enhanced printable marksheets and fee receipts with crisp tabular numerals.',
        'Hardened Teacher ID/PIN scrypt verification and QR duplicate check-in protection.',
      ],
    });
  });

  // Register or update Teacher PIN credentials (scrypt-hashed, never stores raw PIN)
  app.post('/api/teacher/credentials', (req, res) => {
    const ip = req.ip || 'local';
    if (isRateLimited(`cred:${ip}`, 30, 60_000)) {
      res.status(429).json({error: 'Too many requests. Try again shortly.'});
      return;
    }
    const {institutionCode, employeeId, fullName, department, assignedClasses, assignedSubjects, pin} = req.body ?? {};
    const code = typeof institutionCode === 'string' ? institutionCode.trim().toUpperCase() : '';
    const empId = typeof employeeId === 'string' ? employeeId.trim().toUpperCase() : '';
    const cleanPin = typeof pin === 'string' ? pin.trim() : '';

    if (!/^[A-Z0-9-]{2,24}$/.test(code)) {
      res.status(400).json({error: 'Invalid institution code format.'});
      return;
    }
    if (!/^[A-Z0-9-]{2,30}$/.test(empId)) {
      res.status(400).json({error: 'Invalid employee ID format.'});
      return;
    }
    if (!/^\d{4}$|^\d{6}$/.test(cleanPin)) {
      res.status(400).json({error: 'PIN must be exactly 4 or 6 digits.'});
      return;
    }

    const record: TeacherAuthRecord = {
      teacherId: `t-${crypto.randomUUID().slice(0, 8)}`,
      institutionCode: code,
      employeeId: empId,
      fullName: typeof fullName === 'string' && fullName.trim() ? fullName.trim().slice(0, 120) : empId,
      department: typeof department === 'string' && department.trim() ? department.trim().slice(0, 80) : 'Academics',
      assignedClasses: Array.isArray(assignedClasses) ? assignedClasses.filter((c) => typeof c === 'string').slice(0, 20) : [],
      assignedSubjects: Array.isArray(assignedSubjects) ? assignedSubjects.filter((s) => typeof s === 'string').slice(0, 20) : [],
      pinHash: hashPin(cleanPin),
      updatedAt: new Date().toISOString(),
    };
    teacherAuthStore.set(`${code}:${empId}`, record);
    if (!teacherQrTokens.has(code)) {
      teacherQrTokens.set(code, `ione-flow-qr-${code}-${crypto.randomBytes(4).toString('hex')}`);
    }
    res.json({
      ok: true,
      institutionCode: code,
      employeeId: empId,
      qrToken: teacherQrTokens.get(code),
    });
  });

  // Get/rotate shared institution QR code payload (never reveals private teacher data)
  app.get('/api/teacher/qr-token/:institutionCode', (req, res) => {
    const code = String(req.params.institutionCode || '').trim().toUpperCase();
    if (!/^[A-Z0-9-]{2,24}$/.test(code)) {
      res.status(400).json({error: 'Invalid institution code.'});
      return;
    }
    if (!teacherQrTokens.has(code)) {
      teacherQrTokens.set(code, `ione-flow-qr-${code}-${crypto.randomBytes(4).toString('hex')}`);
    }
    res.json({institutionCode: code, qrToken: teacherQrTokens.get(code)});
  });

  // Teacher Login (ID + PIN -> returns Bearer session token held in memory)
  app.post('/api/teacher/login', (req, res) => {
    const ip = req.ip || 'local';
    if (isRateLimited(`login:${ip}`, 15, 60_000)) {
      res.status(429).json({error: 'Too many login attempts. Please wait a minute.'});
      return;
    }
    const {institutionCode, employeeId, pin} = req.body ?? {};
    const code = typeof institutionCode === 'string' ? institutionCode.trim().toUpperCase() : '';
    const empId = typeof employeeId === 'string' ? employeeId.trim().toUpperCase() : '';
    const cleanPin = typeof pin === 'string' ? pin.trim() : '';

    if (!code || !empId || !/^\d{4}$|^\d{6}$/.test(cleanPin)) {
      res.status(400).json({error: 'Enter institution code, teacher ID, and a 4 or 6 digit PIN.'});
      return;
    }

    const record = teacherAuthStore.get(`${code}:${empId}`);
    if (!record || !verifyPin(cleanPin, record.pinHash)) {
      res.status(401).json({error: 'Invalid institution code, teacher ID, or PIN.'});
      return;
    }

    const payload: SessionPayload = {
      teacherId: record.teacherId,
      institutionCode: record.institutionCode,
      employeeId: record.employeeId,
      fullName: record.fullName,
      department: record.department,
      assignedClasses: record.assignedClasses,
      assignedSubjects: record.assignedSubjects,
      exp: Date.now() + 1000 * 60 * 60 * 8, // 8h session
    };
    const token = signToken(payload);
    res.json({token, teacher: payload});
  });

  // Authenticated Teacher profile & personal attendance
  app.get('/api/teacher/me', (req, res) => {
    const token = extractBearer(req);
    const session = token ? verifyToken(token) : null;
    if (!session) {
      res.status(401).json({error: 'Teacher session expired or missing.'});
      return;
    }
    const logs = teacherAttendanceLogs.filter(
      (l) => l.institutionCode === session.institutionCode && l.employeeId === session.employeeId
    );
    res.json({
      teacher: session,
      qrToken: teacherQrTokens.get(session.institutionCode) || `ione-flow-qr-${session.institutionCode}`,
      attendance: logs.slice().reverse(),
    });
  });

  // Authenticated Teacher QR Check-in / Check-out (duplicate-protected)
  app.post('/api/teacher/qr-attendance', (req, res) => {
    const token = extractBearer(req);
    const session = token ? verifyToken(token) : null;
    if (!session) {
      res.status(401).json({error: 'Please sign in with your Teacher ID and PIN first.'});
      return;
    }
    const {qrToken, action} = req.body ?? {};
    const expectedQr = teacherQrTokens.get(session.institutionCode);
    if (typeof qrToken !== 'string' || !expectedQr || qrToken.trim() !== expectedQr) {
      res.status(403).json({error: 'Invalid institution QR token for your workspace.'});
      return;
    }
    if (action !== 'check_in' && action !== 'check_out') {
      res.status(400).json({error: 'Action must be check_in or check_out.'});
      return;
    }

    const today = getTodayIsoDate();
    const existing = teacherAttendanceLogs.find(
      (l) =>
        l.institutionCode === session.institutionCode &&
        l.employeeId === session.employeeId &&
        l.date === today
    );

    if (action === 'check_in') {
      if (existing) {
        res.status(409).json({error: `Already checked in today at ${existing.checkInTime}.`});
        return;
      }
      const entry: TeacherAttendanceLog = {
        id: `ta-${crypto.randomUUID().slice(0, 8)}`,
        institutionCode: session.institutionCode,
        employeeId: session.employeeId,
        teacherName: session.fullName,
        date: today,
        checkInTime: getCurrentTimeLabel(),
        checkOutTime: null,
        method: 'qr',
      };
      teacherAttendanceLogs.push(entry);
      res.json({ok: true, action: 'check_in', record: entry});
      return;
    }

    if (!existing) {
      res.status(409).json({error: 'No check-in recorded for today yet.'});
      return;
    }
    if (existing.checkOutTime) {
      res.status(409).json({error: `Already checked out today at ${existing.checkOutTime}.`});
      return;
    }
    existing.checkOutTime = getCurrentTimeLabel();
    res.json({ok: true, action: 'check_out', record: existing});
  });

  // Teacher Logout
  app.post('/api/teacher/logout', (req, res) => {
    const token = extractBearer(req);
    if (token) revokedTokens.add(token);
    res.json({ok: true});
  });

  // --- Server-Side AI Academic & Administrative Assistant (Gemini Interactions API) ---
  const aiQuotaLimits = new Map<string, number>(); // institutionCode -> monthly request limit
  const aiUsageCounts = new Map<string, number>(); // institutionCode -> requests used in current window
  const DEFAULT_AI_LIMIT = 150;

  const AI_TASK_PROMPTS: Record<string, string> = {
    lesson_plan: 'Create a structured, classroom-ready lesson plan with learning objectives, warmup activity, direct instruction steps, guided practice, differentiation tips, homework, and quick exit ticket.',
    homework: 'Draft a clear, grade-appropriate homework assignment with instructions, 5-8 practice tasks of increasing difficulty, and a concise grading checklist for teachers.',
    question_paper: 'Generate a balanced exam question paper with clear section headers (MCQ, Short Answer, Long Answer), marks distribution, time guidance, and a separate teacher answer key draft.',
    quiz: 'Create an interactive quiz with multiple-choice questions, 4 options each, clearly marked correct answer key, and 1-line explanations for teachers to review.',
    explain_topic: 'Explain the requested academic topic clearly with step-by-step intuition, a real-world analogy, a worked example, and 2 common student misconceptions to watch for.',
    student_summary: 'Write a supportive, objective draft summary of a student\'s academic progress highlighting strengths, growth areas, attendance trends, and practical next steps for parent-teacher review.',
    improvement_plan: 'Draft a focused 4-week learning improvement plan with measurable weekly goals, study habits, targeted practice topics, and parent support suggestions.',
    parent_message: 'Draft a warm, respectful, concise message from the school/college to parents suitable for WhatsApp or circular notice. Keep tone professional and reassuring.',
    report_summary: 'Produce an executive summary of the provided academic or compliance report notes with key findings, risks, and recommended human-reviewed action items.',
    admin_insight: 'Analyze the institution metrics provided and generate concise, actionable operational insights for school/college leadership covering attendance, fee collection, and academic focus areas.',
  };

  app.get('/api/ai/usage/:institutionCode', (req, res) => {
    const code = String(req.params.institutionCode || 'IONE-DEMO').trim().toUpperCase().slice(0, 24);
    res.json({
      institutionCode: code,
      used: aiUsageCounts.get(code) ?? 0,
      limit: aiQuotaLimits.get(code) ?? DEFAULT_AI_LIMIT,
      configured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 8),
    });
  });

  app.post('/api/ai/quota', (req, res) => {
    const {institutionCode, monthlyLimit} = req.body ?? {};
    const code = typeof institutionCode === 'string' ? institutionCode.trim().toUpperCase() : '';
    const limit = Number(monthlyLimit);
    if (!/^[A-Z0-9-]{2,24}$/.test(code) || !Number.isFinite(limit) || limit < 0 || limit > 100000) {
      res.status(400).json({error: 'Invalid institution code or AI usage limit.'});
      return;
    }
    aiQuotaLimits.set(code, Math.floor(limit));
    res.json({ok: true, institutionCode: code, limit: Math.floor(limit), used: aiUsageCounts.get(code) ?? 0});
  });

  app.post('/api/ai/generate', async (req, res) => {
    const ip = req.ip || 'local';
    if (isRateLimited(`ai:${ip}`, 12, 60_000)) {
      res.status(429).json({error: 'AI rate limit reached. Please wait a minute before trying again.'});
      return;
    }

    const {task, prompt, language, gradeLevel, subject, institutionCode, context} = req.body ?? {};
    const taskKey = typeof task === 'string' ? task.trim() : '';
    const userPrompt = typeof prompt === 'string' ? prompt.trim() : '';
    const lang = language === 'hi' ? 'Hindi (Devanagari script with clear educational terminology)' : 'English';
    const instCode = typeof institutionCode === 'string' && institutionCode.trim()
      ? institutionCode.trim().toUpperCase().slice(0, 24)
      : 'IONE-DEMO';

    if (!AI_TASK_PROMPTS[taskKey]) {
      res.status(400).json({error: 'Unsupported AI task type.'});
      return;
    }
    if (!userPrompt || userPrompt.length < 3 || userPrompt.length > 4000) {
      res.status(400).json({error: 'Please enter a prompt between 3 and 4000 characters.'});
      return;
    }

    const used = aiUsageCounts.get(instCode) ?? 0;
    const limit = aiQuotaLimits.get(instCode) ?? DEFAULT_AI_LIMIT;
    if (used >= limit) {
      res.status(429).json({error: `Monthly AI usage limit (${limit}) reached for ${instCode}. Contact Super Admin to increase quota.`});
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey.trim().length < 8) {
      res.status(503).json({
        error: 'Gemini API key is not configured on the server. Add GEMINI_API_KEY in AI Studio Settings > Secrets to enable live AI generation.',
      });
      return;
    }

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {headers: {'User-Agent': 'aistudio-build'}},
      });

      const systemInstruction = [
        'You are the academic and administrative drafting assistant inside ione flow (by FIXBYTE INDIA), a School & College ERP.',
        AI_TASK_PROMPTS[taskKey],
        `Respond in ${lang}.`,
        'Important safety rule: All generated marks, notices, reports, certificates, or student insights are drafts only and must be reviewed and approved by an authorized teacher or administrator before official publication.',
        'Format output cleanly with clear headings and concise bullet points suitable for school/college professionals.',
      ].join(' ');

      const structuredInput = [
        gradeLevel ? `Class/Grade: ${String(gradeLevel).slice(0, 60)}` : '',
        subject ? `Subject: ${String(subject).slice(0, 80)}` : '',
        context ? `Additional Context: ${String(context).slice(0, 1200)}` : '',
        `Request: ${userPrompt}`,
      ].filter(Boolean).join('\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: structuredInput,
        system_instruction: systemInstruction,
        store: false,
      });

      const outputText = typeof interaction.output_text === 'string' ? interaction.output_text.trim() : '';
      if (!outputText) {
        res.status(502).json({error: 'The AI model returned an empty response. Please try rephrasing your prompt.'});
        return;
      }

      aiUsageCounts.set(instCode, used + 1);
      res.json({
        ok: true,
        text: outputText,
        task: taskKey,
        language: language === 'hi' ? 'hi' : 'en',
        disclaimer: 'Draft generated for educator/admin review. Verify accuracy before publishing official marks, notices, or records.',
        usage: {used: used + 1, limit},
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Upstream AI service error.';
      console.error('[/api/ai/generate] error:', message);
      res.status(502).json({error: `AI generation failed: ${message}`});
    }
  });

  // =====================================================================
  // IONE SUPPORT CENTER API (Attachments + Honest Notification Dispatch)
  // =====================================================================
  interface StoredAttachment {
    id: string;
    name: string;
    mimeType: string;
    sizeBytes: number;
    kind: 'image' | 'video' | 'document';
    institutionId: string;
    uploadedBy: string;
    uploadedAt: string;
    buffer: Buffer;
  }

  interface NotificationLogRecord {
    id: string;
    ticketId: string;
    event: string;
    channel: 'email' | 'whatsapp' | 'in_app';
    recipient: string;
    deliveryStatus: 'delivered' | 'provider_not_configured' | 'failed';
    detail: string;
    createdAt: string;
  }

  const supportAttachments = new Map<string, StoredAttachment>();
  const supportNotifications: NotificationLogRecord[] = [];
  const processedWebhookEvents = new Set<string>();
  const verifiedPaymentIds = new Set<string>();

  const ALLOWED_ATTACHMENTS: Record<string, {kind: 'image' | 'video' | 'document'; maxBytes: number}> = {
    'image/png': {kind: 'image', maxBytes: 5 * 1024 * 1024},
    'image/jpeg': {kind: 'image', maxBytes: 5 * 1024 * 1024},
    'image/webp': {kind: 'image', maxBytes: 5 * 1024 * 1024},
    'video/mp4': {kind: 'video', maxBytes: 10 * 1024 * 1024},
    'video/webm': {kind: 'video', maxBytes: 10 * 1024 * 1024},
    'application/pdf': {kind: 'document', maxBytes: 5 * 1024 * 1024},
    'text/csv': {kind: 'document', maxBytes: 5 * 1024 * 1024},
    'text/plain': {kind: 'document', maxBytes: 5 * 1024 * 1024},
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document': {kind: 'document', maxBytes: 5 * 1024 * 1024},
  };

  const hasEmailProvider = () => Boolean(process.env.RESEND_API_KEY && process.env.RESEND_API_KEY.trim().length > 8);
  const hasWhatsAppProvider = () => Boolean(
    process.env.WHATSAPP_API_TOKEN && process.env.WHATSAPP_API_TOKEN.trim().length > 8 &&
    process.env.WHATSAPP_PHONE_NUMBER_ID && process.env.WHATSAPP_PHONE_NUMBER_ID.trim().length > 4
  );
  const hasRazorpayProvider = () => Boolean(
    process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_ID.trim().length > 4 &&
    process.env.RAZORPAY_KEY_SECRET && process.env.RAZORPAY_KEY_SECRET.trim().length > 8
  );

  app.get('/api/support/providers/status', (_req, res) => {
    res.json({
      supportEmail: 'ionesupport.team@gmail.com',
      supportPhone: '7357204736',
      emailConfigured: hasEmailProvider(),
      whatsappConfigured: hasWhatsAppProvider(),
    });
  });

  app.post('/api/support/attachments', (req, res) => {
    const ip = req.ip || 'local';
    if (isRateLimited(`att:${ip}`, 20, 60_000)) {
      res.status(429).json({error: 'Too many uploads. Please wait a minute.'});
      return;
    }
    const {name, mimeType, base64Data, institutionId, uploadedBy} = req.body ?? {};
    const safeMime = typeof mimeType === 'string' ? mimeType.trim().toLowerCase() : '';
    const rule = ALLOWED_ATTACHMENTS[safeMime];
    if (!rule) {
      res.status(400).json({error: 'Unsupported attachment type. Allowed: PNG, JPG, WEBP, MP4, WEBM, PDF, CSV, TXT, DOCX.'});
      return;
    }
    if (typeof base64Data !== 'string' || base64Data.length < 4) {
      res.status(400).json({error: 'Missing attachment content.'});
      return;
    }
    const stripped = base64Data.includes(',') ? base64Data.split(',')[1] : base64Data;
    const buffer = Buffer.from(stripped, 'base64');
    if (buffer.length === 0 || buffer.length > rule.maxBytes) {
      res.status(400).json({error: `File exceeds max allowed size (${Math.round(rule.maxBytes / (1024 * 1024))} MB).`});
      return;
    }
    const rawName = typeof name === 'string' ? path.basename(name) : 'attachment';
    const cleanName = rawName.replace(/[^a-zA-Z0-9._ -]/g, '_').slice(0, 120) || 'attachment';
    const id = `att-${crypto.randomUUID().slice(0, 12)}`;
    const record: StoredAttachment = {
      id,
      name: cleanName,
      mimeType: safeMime,
      sizeBytes: buffer.length,
      kind: rule.kind,
      institutionId: typeof institutionId === 'string' ? institutionId.slice(0, 128) : 'unknown',
      uploadedBy: typeof uploadedBy === 'string' ? uploadedBy.slice(0, 120) : 'User',
      uploadedAt: new Date().toISOString(),
      buffer,
    };
    supportAttachments.set(id, record);
    res.json({
      id: record.id,
      name: record.name,
      mimeType: record.mimeType,
      sizeBytes: record.sizeBytes,
      kind: record.kind,
      uploadedBy: record.uploadedBy,
      uploadedAt: record.uploadedAt,
      downloadUrl: `/api/support/attachments/${record.id}`,
    });
  });

  app.get('/api/support/attachments/:id', (req, res) => {
    const id = String(req.params.id || '');
    const record = supportAttachments.get(id);
    if (!record) {
      res.status(404).json({error: 'Attachment not found or expired from session memory.'});
      return;
    }
    res.setHeader('Content-Type', record.mimeType);
    res.setHeader('Content-Disposition', `attachment; filename="${record.name}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.send(record.buffer);
  });

  app.get('/api/support/notifications/:ticketId', (req, res) => {
    const ticketId = String(req.params.ticketId || '');
    res.json({notifications: supportNotifications.filter((n) => n.ticketId === ticketId)});
  });

  app.post('/api/support/notify', async (req, res) => {
    const {ticketId, event, subject, recipientEmail, recipientPhone, message} = req.body ?? {};
    const tid = typeof ticketId === 'string' ? ticketId.slice(0, 64) : '';
    const ev = typeof event === 'string' ? event.slice(0, 40) : 'created';
    const bodyText = typeof message === 'string' ? message.slice(0, 1500) : `Update on ticket ${tid}`;
    if (!tid) {
      res.status(400).json({error: 'ticketId is required.'});
      return;
    }

    const nowIso = new Date().toISOString();
    const results: NotificationLogRecord[] = [];

    // 1. In-app notification (always logged locally)
    const inAppLog: NotificationLogRecord = {
      id: `nt-${crypto.randomUUID().slice(0, 8)}`,
      ticketId: tid,
      event: ev,
      channel: 'in_app',
      recipient: typeof recipientEmail === 'string' && recipientEmail ? recipientEmail : 'Workspace Inbox',
      deliveryStatus: 'delivered',
      detail: `In-app event logged: ${ev}`,
      createdAt: nowIso,
    };
    supportNotifications.unshift(inAppLog);
    results.push(inAppLog);

    // 2. Email notification via Resend (strictly honest delivery state)
    const emailTarget = typeof recipientEmail === 'string' && recipientEmail.includes('@') ? recipientEmail.trim() : 'ionesupport.team@gmail.com';
    if (!hasEmailProvider()) {
      const log: NotificationLogRecord = {
        id: `nt-${crypto.randomUUID().slice(0, 8)}`,
        ticketId: tid,
        event: ev,
        channel: 'email',
        recipient: emailTarget,
        deliveryStatus: 'provider_not_configured',
        detail: 'Email provider not configured. Add RESEND_API_KEY in AI Studio Settings > Secrets for live email delivery from ionesupport.team@gmail.com.',
        createdAt: nowIso,
      };
      supportNotifications.unshift(log);
      results.push(log);
    } else {
      try {
        const resp = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: process.env.SUPPORT_FROM_EMAIL || 'IONESupport <ionesupport.team@gmail.com>',
            to: [emailTarget],
            subject: `[${tid}] ${typeof subject === 'string' ? subject.slice(0, 120) : 'IONE Support Update'}`,
            text: `${bodyText}\n\n— IONE Support (7357204736 · ionesupport.team@gmail.com)`,
          }),
        });
        const log: NotificationLogRecord = {
          id: `nt-${crypto.randomUUID().slice(0, 8)}`,
          ticketId: tid,
          event: ev,
          channel: 'email',
          recipient: emailTarget,
          deliveryStatus: resp.ok ? 'delivered' : 'failed',
          detail: resp.ok ? 'Confirmed delivered by email provider.' : `Email provider rejected request (HTTP ${resp.status}).`,
          createdAt: nowIso,
        };
        supportNotifications.unshift(log);
        results.push(log);
      } catch (err) {
        const log: NotificationLogRecord = {
          id: `nt-${crypto.randomUUID().slice(0, 8)}`,
          ticketId: tid,
          event: ev,
          channel: 'email',
          recipient: emailTarget,
          deliveryStatus: 'failed',
          detail: err instanceof Error ? err.message : 'Email provider network failure.',
          createdAt: nowIso,
        };
        supportNotifications.unshift(log);
        results.push(log);
      }
    }

    // 3. Optional WhatsApp Cloud API notification (never fake sent)
    if (typeof recipientPhone === 'string' && recipientPhone.replace(/\D/g, '').length >= 10) {
      const cleanPhone = recipientPhone.replace(/\D/g, '');
      const waTarget = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;
      if (!hasWhatsAppProvider()) {
        const log: NotificationLogRecord = {
          id: `nt-${crypto.randomUUID().slice(0, 8)}`,
          ticketId: tid,
          event: ev,
          channel: 'whatsapp',
          recipient: waTarget,
          deliveryStatus: 'provider_not_configured',
          detail: 'WhatsApp Cloud API not configured. Use the direct WhatsApp button (7357204736) or configure WHATSAPP_API_TOKEN & WHATSAPP_PHONE_NUMBER_ID.',
          createdAt: nowIso,
        };
        supportNotifications.unshift(log);
        results.push(log);
      } else {
        try {
          const resp = await fetch(`https://graph.facebook.com/v19.0/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${process.env.WHATSAPP_API_TOKEN}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              messaging_product: 'whatsapp',
              to: waTarget,
              type: 'text',
              text: {body: `[IONE Support · ${tid}] ${bodyText}`},
            }),
          });
          const log: NotificationLogRecord = {
            id: `nt-${crypto.randomUUID().slice(0, 8)}`,
            ticketId: tid,
            event: ev,
            channel: 'whatsapp',
            recipient: waTarget,
            deliveryStatus: resp.ok ? 'delivered' : 'failed',
            detail: resp.ok ? 'Confirmed delivered by WhatsApp Cloud API.' : `WhatsApp API returned HTTP ${resp.status}.`,
            createdAt: nowIso,
          };
          supportNotifications.unshift(log);
          results.push(log);
        } catch (err) {
          const log: NotificationLogRecord = {
            id: `nt-${crypto.randomUUID().slice(0, 8)}`,
            ticketId: tid,
            event: ev,
            channel: 'whatsapp',
            recipient: waTarget,
            deliveryStatus: 'failed',
            detail: err instanceof Error ? err.message : 'WhatsApp API error.',
            createdAt: nowIso,
          };
          supportNotifications.unshift(log);
          results.push(log);
        }
      }
    }

    res.json({ok: true, results});
  });

  // =====================================================================
  // ENTERPRISE SUBSCRIPTION & BILLING API (Razorpay HMAC + Idempotency)
  // =====================================================================
  app.get('/api/billing/providers/status', (_req, res) => {
    res.json({
      razorpayConfigured: hasRazorpayProvider(),
      webhookConfigured: Boolean(process.env.RAZORPAY_WEBHOOK_SECRET && process.env.RAZORPAY_WEBHOOK_SECRET.trim().length > 8),
      emailConfigured: hasEmailProvider(),
      whatsappConfigured: hasWhatsAppProvider(),
    });
  });

  app.post('/api/billing/razorpay/create-order', async (req, res) => {
    const {amountInr, receipt, institutionId, planId} = req.body ?? {};
    const amt = Number(amountInr);
    if (!Number.isFinite(amt) || amt <= 0) {
      res.status(400).json({error: 'Order amount must be a positive INR figure.'});
      return;
    }
    if (!hasRazorpayProvider()) {
      res.status(503).json({
        error: 'Razorpay credentials are not configured on the server. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in AI Studio Settings > Secrets, or use Manual UPI / Bank Transfer verification.',
      });
      return;
    }
    try {
      const authHeader = Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString('base64');
      const resp = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          Authorization: `Basic ${authHeader}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: Math.round(amt * 100), // paise
          currency: 'INR',
          receipt: typeof receipt === 'string' ? receipt.slice(0, 40) : `ione-${Date.now()}`,
          notes: {institutionId: String(institutionId || ''), planId: String(planId || '')},
        }),
      });
      const data = await resp.json() as {id?: string; error?: {description?: string}};
      if (!resp.ok || !data.id) {
        res.status(502).json({error: data.error?.description || 'Razorpay order creation failed.'});
        return;
      }
      res.json({ok: true, orderId: data.id, keyId: process.env.RAZORPAY_KEY_ID, amountPaise: Math.round(amt * 100), currency: 'INR'});
    } catch (err) {
      res.status(502).json({error: err instanceof Error ? err.message : 'Unable to contact Razorpay.'});
    }
  });

  app.post('/api/billing/razorpay/verify', (req, res) => {
    const {razorpay_order_id, razorpay_payment_id, razorpay_signature} = req.body ?? {};
    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      res.status(400).json({error: 'Missing Razorpay payment verification parameters.'});
      return;
    }
    if (!hasRazorpayProvider()) {
      res.status(503).json({error: 'RAZORPAY_KEY_SECRET is not configured on the server.'});
      return;
    }
    if (verifiedPaymentIds.has(String(razorpay_payment_id))) {
      res.status(409).json({error: 'Duplicate payment detected. This payment ID has already been processed.', duplicate: true});
      return;
    }
    const payload = `${String(razorpay_order_id)}|${String(razorpay_payment_id)}`;
    const expected = crypto.createHmac('sha256', process.env.RAZORPAY_KEY_SECRET!).update(payload).digest('hex');
    const expBuf = Buffer.from(expected, 'utf8');
    const sigBuf = Buffer.from(String(razorpay_signature), 'utf8');
    if (expBuf.length !== sigBuf.length || !crypto.timingSafeEqual(expBuf, sigBuf)) {
      res.status(400).json({error: 'Invalid Razorpay signature. Subscription was NOT activated.'});
      return;
    }
    verifiedPaymentIds.add(String(razorpay_payment_id));
    res.json({ok: true, verified: true, paymentId: String(razorpay_payment_id), orderId: String(razorpay_order_id)});
  });

  app.post('/api/billing/razorpay/webhook', (req, res) => {
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
    if (!secret || secret.trim().length < 8) {
      res.status(503).json({error: 'RAZORPAY_WEBHOOK_SECRET is not configured on the server.'});
      return;
    }
    const signature = String(req.headers['x-razorpay-signature'] || '');
    const rawBody = (req as express.Request & {rawBody?: Buffer}).rawBody;
    if (!signature || !rawBody) {
      res.status(400).json({error: 'Missing webhook signature or raw body.'});
      return;
    }
    const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
    const expBuf = Buffer.from(expected, 'utf8');
    const sigBuf = Buffer.from(signature, 'utf8');
    if (expBuf.length !== sigBuf.length || !crypto.timingSafeEqual(expBuf, sigBuf)) {
      res.status(401).json({error: 'Invalid webhook signature.'});
      return;
    }
    const eventId = String(req.headers['x-razorpay-event-id'] || req.body?.id || '');
    if (eventId && processedWebhookEvents.has(eventId)) {
      res.status(200).json({ok: true, duplicate: true, message: 'Webhook event already processed.'});
      return;
    }
    if (eventId) processedWebhookEvents.add(eventId);
    res.status(200).json({ok: true, received: true, event: req.body?.event || 'unknown'});
  });

  app.post('/api/billing/entitlements/check', (req, res) => {
    const {status, featureKey, enabledFeatures} = req.body ?? {};
    const blockedStatuses = new Set(['suspended', 'expired', 'cancelled', 'refunded']);
    if (blockedStatuses.has(String(status))) {
      res.json({allowed: false, reason: `Subscription status is ${String(status)}. Institution data remains preserved.`});
      return;
    }
    const allowed = Boolean(enabledFeatures && typeof featureKey === 'string' && enabledFeatures[featureKey] === true);
    res.json({allowed, reason: allowed ? 'Entitled' : 'Feature not included in current subscription plan.'});
  });

  // Serve Vite dev middleware or static built assets
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: {middlewareMode: true, hmr: false},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output missing. Run npm run build.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ione flow server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start ione flow server:', err);
  process.exit(1);
});
