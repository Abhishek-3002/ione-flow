import React, {useMemo, useState} from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Clock,
  ExternalLink,
  Paperclip,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  Star,
  TicketPlus,
} from 'lucide-react';
import {
  AuthSession,
  HELP_CENTER_CATEGORIES,
  HelpArticle,
  Institution,
  IONE_SUPPORT_BRAND,
  PaymentRequest,
  SUPPORT_TICKET_CATEGORIES,
  SupportAttachment,
  SupportNotificationLog,
  SupportSlaConfig,
  SupportTicket,
  SupportTicketCategory,
  SupportTicketPriority,
  SupportTicketStatus,
} from '../../types/erp';
import {
  buildSubscriptionDiagnostics,
  generateSupportTicketId,
  getPermittedTicketCategories,
  isSubscriptionTicketCategory,
  sanitizeExternalUrl,
  searchHelpArticles,
  stripInternalNotesForRole,
  validateSupportAttachment,
} from '../../utils/erpLogic';
import {SupportContactStrip} from '../SupportContactStrip';

interface SupportCenterModuleProps {
  session: AuthSession;
  institution: Institution;
  studentCount: number;
  paymentRequests: PaymentRequest[];
  tickets: SupportTicket[];
  helpArticles: HelpArticle[];
  slaConfig: SupportSlaConfig;
  initialView?: 'tickets' | 'create' | 'help';
  initialCategory?: SupportTicketCategory;
  onCreateTicket: (ticket: SupportTicket) => Promise<void>;
  onUpdateTicket: (ticket: SupportTicket) => Promise<void>;
}

const STATUS_STYLE: Record<SupportTicketStatus, string> = {
  open: 'bg-sky-50 text-sky-700 border-sky-200',
  in_progress: 'bg-blue-50 text-blue-700 border-blue-200',
  waiting_for_customer: 'bg-amber-50 text-amber-700 border-amber-200',
  escalated: 'bg-red-50 text-red-700 border-red-200',
  resolved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  closed: 'bg-slate-100 text-slate-600 border-slate-200',
};

const PRIORITY_STYLE: Record<SupportTicketPriority, string> = {
  low: 'text-slate-600',
  medium: 'text-[#0b1f3a]',
  high: 'text-orange-600 font-semibold',
  urgent: 'text-red-600 font-bold',
};

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read file.'));
    reader.readAsDataURL(file);
  });
}

export function SupportCenterModule({
  session,
  institution,
  studentCount,
  paymentRequests,
  tickets,
  helpArticles,
  slaConfig,
  initialView = 'tickets',
  initialCategory,
  onCreateTicket,
  onUpdateTicket,
}: SupportCenterModuleProps) {
  const isPortalDisabled =
    (session.role === 'student' && institution.studentSupportEnabled === false) ||
    (session.role === 'parent' && institution.parentSupportEnabled === false);

  const permittedCategories = useMemo(() => getPermittedTicketCategories(session.role), [session.role]);
  const [view, setView] = useState<'tickets' | 'create' | 'help'>(initialView);

  // Filter strictly to current institution & strip private internal notes
  const visibleTickets = useMemo(() => {
    return tickets
      .filter((t) => session.role === 'super_admin' || t.institutionId === institution.id)
      .filter((t) => {
        if (session.role === 'student' || session.role === 'parent' || session.role === 'teacher') {
          return t.createdBy === session.uid || t.createdByRole === session.role;
        }
        return true;
      })
      .map((t) => stripInternalNotesForRole(t, session.role));
  }, [tickets, institution.id, session.role, session.uid]);

  // Filters & search
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | SupportTicketStatus>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | SupportTicketCategory>('all');
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(visibleTickets[0]?.id || null);

  // Create Ticket Form
  const defaultCategory = initialCategory && permittedCategories.some((c) => c.id === initialCategory)
    ? initialCategory
    : permittedCategories[0]?.id || 'other_issues';
  const [category, setCategory] = useState<SupportTicketCategory>(defaultCategory);
  const selectedCatMeta = permittedCategories.find((c) => c.id === category) || permittedCategories[0];
  const [subcategory, setSubcategory] = useState<string>(selectedCatMeta?.subcategories[0] || 'General');
  const [priority, setPriority] = useState<SupportTicketPriority>('medium');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [contactInfo, setContactInfo] = useState(
    [institution.phone, session.email || institution.email].filter(Boolean).join(' · ')
  );
  const [pendingAttachments, setPendingAttachments] = useState<SupportAttachment[]>([]);
  const [uploadError, setUploadError] = useState('');
  const [uploading, setUploading] = useState(false);
  const [submitNotice, setSubmitNotice] = useState('');
  const [notifLogs, setNotifLogs] = useState<SupportNotificationLog[]>([]);

  // Reply & CSAT state
  const [replyText, setReplyText] = useState('');
  const [replyAttachments, setReplyAttachments] = useState<SupportAttachment[]>([]);
  const [ratingStars, setRatingStars] = useState<1 | 2 | 3 | 4 | 5>(5);
  const [ratingResolved, setRatingResolved] = useState(true);
  const [ratingFeedback, setRatingFeedback] = useState('');
  const [ratingComments, setRatingComments] = useState('');

  // Help Center state
  const [helpQuery, setHelpQuery] = useState('');
  const [helpCategory, setHelpCategory] = useState<string>('All');
  const [activeArticle, setActiveArticle] = useState<HelpArticle | null>(helpArticles[0] || null);

  if (isPortalDisabled) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <div className="rounded-2xl border border-[#dce3ec] bg-white p-8 text-center">
          <h1 className="font-display text-xl font-bold text-[#0b1f3a]">Support Portal Disabled by Institution</h1>
          <p className="mt-2 text-sm text-[#627d98]">
            Your school administrator has disabled direct ticket submission for {session.role} accounts. Please reach out using the official contact options below.
          </p>
        </div>
        <SupportContactStrip institutionName={institution.name} institutionCode={institution.code} />
      </div>
    );
  }

  const latestPaymentReq = paymentRequests.find((p) => p.institutionId === institution.id);
  const autoDiagnostics = isSubscriptionTicketCategory(category)
    ? buildSubscriptionDiagnostics(institution, studentCount, latestPaymentReq)
    : undefined;

  const filteredTickets = visibleTickets.filter((t) => {
    if (statusFilter !== 'all' && t.status !== statusFilter) return false;
    if (categoryFilter !== 'all' && t.category !== categoryFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      return t.id.toLowerCase().includes(q) || t.subject.toLowerCase().includes(q);
    }
    return true;
  });

  const activeTicket = visibleTickets.find((t) => t.id === selectedTicketId) || filteredTickets[0] || null;

  const counts = {
    total: visibleTickets.length,
    open: visibleTickets.filter((t) => t.status === 'open').length,
    inProgress: visibleTickets.filter((t) => t.status === 'in_progress').length,
    waiting: visibleTickets.filter((t) => t.status === 'waiting_for_customer').length,
    resolved: visibleTickets.filter((t) => t.status === 'resolved').length,
    closed: visibleTickets.filter((t) => t.status === 'closed').length,
  };

  const uploadAttachment = async (file: File, target: 'create' | 'reply') => {
    setUploadError('');
    const validation = validateSupportAttachment(file);
    if (!validation.valid) {
      setUploadError(validation.error || 'Invalid file.');
      return;
    }
    setUploading(true);
    try {
      const base64Data = await fileToBase64(file);
      const res = await fetch('/api/support/attachments', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          name: file.name,
          mimeType: file.type || 'application/octet-stream',
          base64Data,
          institutionId: institution.id,
          uploadedBy: session.displayName,
        }),
      });
      const data = (await res.json()) as SupportAttachment & {error?: string};
      if (!res.ok) {
        setUploadError(data.error || 'Attachment upload failed.');
        return;
      }
      if (target === 'create') setPendingAttachments((prev) => [...prev, data]);
      else setReplyAttachments((prev) => [...prev, data]);
    } catch {
      setUploadError('Unable to upload attachment while offline.');
    } finally {
      setUploading(false);
    }
  };

  const dispatchNotification = async (ticket: SupportTicket, event: SupportNotificationLog['event'], message: string) => {
    try {
      const res = await fetch('/api/support/notify', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          ticketId: ticket.id,
          event,
          subject: ticket.subject,
          recipientEmail: session.email || institution.email,
          recipientPhone: institution.whatsappNumber || institution.phone,
          message,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as {results?: SupportNotificationLog[]};
        if (data.results) setNotifLogs(data.results);
      }
    } catch {
      // Offline safe — never claim delivered
    }
  };

  const handleSubmitTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !description.trim()) return;
    const nowIso = new Date().toISOString();
    const ticketId = generateSupportTicketId(tickets.length);
    const catLabel = SUPPORT_TICKET_CATEGORIES.find((c) => c.id === category)?.label || category;

    const newTicket: SupportTicket = {
      id: ticketId,
      institutionId: institution.id,
      institutionName: institution.name,
      institutionCode: institution.code,
      createdBy: session.uid,
      createdByName: session.displayName,
      createdByRole: session.role,
      contactInfo: contactInfo.trim(),
      category,
      subcategory,
      subject: subject.trim(),
      message: description.trim(),
      priority,
      status: 'open',
      attachments: pendingAttachments,
      messages: [
        {
          id: `sm-${Date.now()}`,
          senderUid: session.uid,
          senderName: session.displayName,
          senderRole: session.role,
          body: description.trim(),
          sentAt: nowIso,
          attachments: pendingAttachments,
        },
      ],
      timeline: [
        {
          id: `tl-${Date.now()}`,
          action: 'Ticket Created',
          actor: session.displayName,
          detail: `${catLabel} · ${subcategory}${autoDiagnostics ? ' (Subscription diagnostics attached)' : ''}`,
          timestamp: nowIso,
        },
      ],
      ...(autoDiagnostics ? {diagnostics: autoDiagnostics} : {}),
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    await onCreateTicket(newTicket);
    void dispatchNotification(newTicket, 'created', `Ticket ${newTicket.id} created: ${newTicket.subject}`);
    setSubject('');
    setDescription('');
    setPendingAttachments([]);
    setSelectedTicketId(newTicket.id);
    setView('tickets');
    setSubmitNotice(`Ticket ${newTicket.id} created successfully. View honest notification status below.`);
    setTimeout(() => setSubmitNotice(''), 6000);
  };

  const handleSendReply = async () => {
    if (!activeTicket || !replyText.trim()) return;
    const nowIso = new Date().toISOString();
    const updated: SupportTicket = {
      ...activeTicket,
      status: activeTicket.status === 'waiting_for_customer' ? 'in_progress' : activeTicket.status,
      messages: [
        ...activeTicket.messages,
        {
          id: `sm-${Date.now()}`,
          senderUid: session.uid,
          senderName: session.displayName,
          senderRole: session.role,
          body: replyText.trim(),
          sentAt: nowIso,
          attachments: replyAttachments,
        },
      ],
      attachments: [...activeTicket.attachments, ...replyAttachments],
      timeline: [
        ...activeTicket.timeline,
        {
          id: `tl-${Date.now()}`,
          action: 'Customer Replied',
          actor: session.displayName,
          detail: replyAttachments.length > 0 ? `Added reply with ${replyAttachments.length} attachment(s)` : 'Posted follow-up message',
          timestamp: nowIso,
        },
      ],
      updatedAt: nowIso,
    };
    await onUpdateTicket(updated);
    void dispatchNotification(updated, 'replied', `Customer reply on ${updated.id}: ${replyText.trim().slice(0, 140)}`);
    setReplyText('');
    setReplyAttachments([]);
  };

  const handleReopenTicket = async () => {
    if (!activeTicket) return;
    const nowIso = new Date().toISOString();
    const updated: SupportTicket = {
      ...activeTicket,
      status: 'open',
      timeline: [
        ...activeTicket.timeline,
        {id: `tl-${Date.now()}`, action: 'Ticket Reopened', actor: session.displayName, detail: 'Reopened by customer', timestamp: nowIso},
      ],
      updatedAt: nowIso,
    };
    await onUpdateTicket(updated);
    void dispatchNotification(updated, 'reopened', `Ticket ${updated.id} was reopened by ${session.displayName}.`);
  };

  const handleSubmitRating = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTicket) return;
    const nowIso = new Date().toISOString();
    const updated: SupportTicket = {
      ...activeTicket,
      rating: {
        stars: ratingStars,
        wasResolved: ratingResolved,
        feedback: ratingFeedback.trim(),
        comments: ratingComments.trim(),
        submittedAt: nowIso,
      },
      timeline: [
        ...activeTicket.timeline,
        {id: `tl-${Date.now()}`, action: 'CSAT Rated', actor: session.displayName, detail: `Rated ${ratingStars}/5 stars`, timestamp: nowIso},
      ],
      updatedAt: nowIso,
    };
    await onUpdateTicket(updated);
    setRatingFeedback('');
    setRatingComments('');
  };

  const matchedArticles = searchHelpArticles(helpArticles, helpQuery, helpCategory, session.role === 'super_admin');

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0b1f3a] dark:text-white">{IONE_SUPPORT_BRAND} Center</h1>
          <p className="mt-1 text-xs text-[#627d98]">
            Manage tickets, attach screenshots/videos/documents, browse the Help Center, or reach our official desk directly.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1 rounded-xl border border-[#dce3ec] bg-white p-1">
          <button
            type="button"
            onClick={() => setView('tickets')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              view === 'tickets' ? 'bg-[#0b1f3a] text-white' : 'text-[#334e68] hover:bg-[#f3f5f8]'
            }`}
          >
            My Tickets ({counts.total})
          </button>
          <button
            type="button"
            onClick={() => setView('create')}
            className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              view === 'create' ? 'bg-blue-600 text-white' : 'text-[#334e68] hover:bg-[#f3f5f8]'
            }`}
          >
            <TicketPlus className="h-3.5 w-3.5" />
            New Ticket
          </button>
          <button
            type="button"
            onClick={() => setView('help')}
            className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              view === 'help' ? 'bg-[#0b1f3a] text-white' : 'text-[#334e68] hover:bg-[#f3f5f8]'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" />
            Help Center
          </button>
        </div>
      </div>

      {/* Official Contact Strip */}
      <SupportContactStrip
        institutionName={institution.name}
        institutionCode={institution.code}
        onCreateTicket={() => setView('create')}
        onOpenHelpCenter={() => setView('help')}
      />

      {slaConfig.enabled && (
        <div className="rounded-xl border border-blue-200 bg-blue-50/60 px-4 py-2.5 text-xs text-[#0b1f3a]">
          <strong>Configured Support Hours:</strong> {slaConfig.workingHours} · Target first response (Urgent/High/Medium/Low):{' '}
          {slaConfig.firstResponseHours.urgent}h / {slaConfig.firstResponseHours.high}h / {slaConfig.firstResponseHours.medium}h / {slaConfig.firstResponseHours.low}h.
        </div>
      )}

      {submitNotice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4" />
            {submitNotice}
          </div>
          {notifLogs.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-2">
              {notifLogs.map((n) => (
                <span
                  key={n.id}
                  className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                    n.deliveryStatus === 'delivered'
                      ? 'border-emerald-300 bg-white text-emerald-700'
                      : n.deliveryStatus === 'provider_not_configured'
                        ? 'border-amber-300 bg-amber-50 text-amber-800'
                        : 'border-red-300 bg-red-50 text-red-700'
                  }`}
                >
                  {n.channel.toUpperCase()}: {n.deliveryStatus.replace(/_/g, ' ')}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* VIEW: TICKET DASHBOARD */}
      {view === 'tickets' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {[
              {label: 'My Total Tickets', value: counts.total, color: 'text-[#0b1f3a]'},
              {label: 'Open Tickets', value: counts.open, color: 'text-sky-700'},
              {label: 'In Progress', value: counts.inProgress, color: 'text-blue-700'},
              {label: 'Waiting for Reply', value: counts.waiting, color: 'text-orange-600'},
              {label: 'Resolved', value: counts.resolved, color: 'text-emerald-700'},
              {label: 'Closed', value: counts.closed, color: 'text-slate-600'},
            ].map((k) => (
              <div key={k.label} className="rounded-xl border border-[#dce3ec] bg-white p-4">
                <div className="text-[11px] text-[#627d98]">{k.label}</div>
                <div className={`mt-1 font-mono text-2xl font-bold tabular-nums ${k.color}`}>{k.value}</div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[#dce3ec] bg-white p-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute top-2.5 left-3 h-4 w-4 text-[#627d98]" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search Ticket ID (e.g. IONE-2026-0001) or subject..."
                className="w-full rounded-lg border border-[#dce3ec] bg-[#f8fafc] py-2 pr-3 pl-9 text-xs text-[#0b1f3a] outline-none focus:border-blue-600"
              />
            </div>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as 'all' | SupportTicketCategory)}
              className="rounded-lg border border-[#dce3ec] bg-[#f8fafc] px-3 py-2 text-xs text-[#0b1f3a]"
            >
              <option value="all">All Categories</option>
              {permittedCategories.map((c) => (
                <option key={c.id} value={c.id}>{c.label}</option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | SupportTicketStatus)}
              className="rounded-lg border border-[#dce3ec] bg-[#f8fafc] px-3 py-2 text-xs text-[#0b1f3a]"
            >
              <option value="all">All Statuses</option>
              <option value="open">Open</option>
              <option value="in_progress">In Progress</option>
              <option value="waiting_for_customer">Waiting for Customer</option>
              <option value="escalated">Escalated</option>
              <option value="resolved">Resolved</option>
              <option value="closed">Closed</option>
            </select>
          </div>

          <div className="grid gap-5 lg:grid-cols-12">
            {/* Ticket List */}
            <div className="space-y-2 lg:col-span-5">
              {filteredTickets.map((t) => {
                const active = activeTicket?.id === t.id;
                const catLabel = SUPPORT_TICKET_CATEGORIES.find((c) => c.id === t.category)?.label || t.category;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSelectedTicketId(t.id)}
                    className={`w-full rounded-xl border p-4 text-left transition ${
                      active ? 'border-blue-600 bg-blue-50/40' : 'border-[#dce3ec] bg-white hover:bg-[#f8fafc]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-bold text-blue-700">{t.id}</span>
                      <span className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold capitalize ${STATUS_STYLE[t.status]}`}>
                        {t.status.replace(/_/g, ' ')}
                      </span>
                    </div>
                    <div className="mt-1.5 text-sm font-bold text-[#0b1f3a]">{t.subject}</div>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-[#627d98]">
                      <span>{catLabel}</span>
                      <span>·</span>
                      <span className={`capitalize ${PRIORITY_STYLE[t.priority]}`}>{t.priority}</span>
                      <span>·</span>
                      <span>{t.createdAt.slice(0, 10)}</span>
                    </div>
                  </button>
                );
              })}
              {filteredTickets.length === 0 && (
                <div className="rounded-xl border border-dashed border-[#dce3ec] bg-white p-8 text-center text-xs text-[#627d98]">
                  No tickets match your filter. Click <strong>New Ticket</strong> to reach {IONE_SUPPORT_BRAND}.
                </div>
              )}
            </div>

            {/* Active Ticket Conversation & Timeline */}
            <div className="lg:col-span-7">
              {activeTicket ? (
                <div className="space-y-4 rounded-2xl border border-[#dce3ec] bg-white p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#dce3ec] pb-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold text-blue-700">{activeTicket.id}</span>
                        <span className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold capitalize ${STATUS_STYLE[activeTicket.status]}`}>
                          {activeTicket.status.replace(/_/g, ' ')}
                        </span>
                      </div>
                      <h2 className="mt-1 font-display text-lg font-bold text-[#0b1f3a]">{activeTicket.subject}</h2>
                      <p className="text-xs text-[#627d98]">
                        {SUPPORT_TICKET_CATEGORIES.find((c) => c.id === activeTicket.category)?.label} · {activeTicket.subcategory} · Assigned:{' '}
                        <strong>{activeTicket.assignedAgent || 'Pending Assignment'}</strong>
                      </p>
                    </div>
                    {(activeTicket.status === 'resolved' || activeTicket.status === 'closed') && (
                      <button
                        type="button"
                        onClick={() => void handleReopenTicket()}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-orange-300 bg-orange-50 px-3 py-1.5 text-xs font-semibold text-orange-700 hover:bg-orange-100"
                      >
                        <RotateCcw className="h-3.5 w-3.5" /> Reopen Ticket
                      </button>
                    )}
                  </div>

                  {/* Safe Subscription Diagnostics (if attached) */}
                  {activeTicket.diagnostics && (
                    <div className="rounded-xl border border-[#dce3ec] bg-[#f8fafc] p-3 text-xs">
                      <div className="mb-1.5 flex items-center gap-1.5 font-bold text-[#0b1f3a]">
                        <ShieldCheck className="h-4 w-4 text-blue-600" />
                        Attached Subscription Diagnostics (No Sensitive Bank Secrets)
                      </div>
                      <div className="grid gap-1.5 sm:grid-cols-3 text-[11px] text-[#334e68]">
                        <div><strong>Plan:</strong> <span className="capitalize">{activeTicket.diagnostics.currentPlan}</span> ({activeTicket.diagnostics.subscriptionStatus})</div>
                        <div><strong>Students:</strong> {activeTicket.diagnostics.currentStudentCount} / {activeTicket.diagnostics.studentLimit}</div>
                        <div><strong>Expiry:</strong> {activeTicket.diagnostics.subscriptionExpiryDate}</div>
                        <div><strong>UTR:</strong> <span className="font-mono">{activeTicket.diagnostics.utrNumber}</span></div>
                        <div><strong>Payment Ref:</strong> <span className="font-mono">{activeTicket.diagnostics.paymentReference}</span></div>
                        <div><strong>Verify Status:</strong> <span className="capitalize">{activeTicket.diagnostics.paymentVerificationStatus.replace(/_/g, ' ')}</span></div>
                      </div>
                    </div>
                  )}

                  {/* Messages */}
                  <div className="max-h-80 space-y-3 overflow-y-auto pr-1">
                    {activeTicket.messages.map((m) => {
                      const isSupport = m.senderRole === 'support_agent' || m.senderRole === 'super_admin';
                      return (
                        <div
                          key={m.id}
                          className={`rounded-xl border p-3 text-xs ${
                            isSupport ? 'border-blue-200 bg-blue-50/50' : 'border-[#dce3ec] bg-[#f8fafc]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-[#0b1f3a]">{m.senderName}</span>
                            <span className="font-mono text-[10px] text-[#627d98]">{m.sentAt.replace('T', ' ').slice(0, 16)}</span>
                          </div>
                          <p className="mt-1.5 whitespace-pre-wrap text-[#334e68]">{m.body}</p>
                          {m.attachments && m.attachments.length > 0 && (
                            <div className="mt-2 flex flex-wrap gap-2">
                              {m.attachments.map((att) => (
                                <a
                                  key={att.id}
                                  href={att.downloadUrl || '#'}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 rounded-md border border-[#dce3ec] bg-white px-2 py-1 text-[11px] font-medium text-blue-700 hover:underline"
                                >
                                  <Paperclip className="h-3 w-3" /> {att.name}
                                </a>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Reply Box */}
                  {activeTicket.status !== 'closed' && (
                    <div className="space-y-2 border-t border-[#dce3ec] pt-3">
                      <textarea
                        rows={2}
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value)}
                        placeholder="Write your reply to IONE Support..."
                        className="w-full rounded-xl border border-[#dce3ec] bg-[#f8fafc] px-3 py-2 text-xs text-[#0b1f3a] outline-none focus:border-blue-600"
                      />
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#dce3ec] bg-white px-3 py-1.5 text-xs font-semibold text-[#334e68] hover:bg-[#f3f5f8]">
                          <Paperclip className="h-3.5 w-3.5 text-blue-600" />
                          {uploading ? 'Uploading...' : 'Attach Evidence'}
                          <input
                            type="file"
                            className="hidden"
                            accept=".png,.jpg,.jpeg,.webp,.mp4,.webm,.pdf,.csv,.txt,.docx"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) void uploadAttachment(f, 'reply');
                              e.target.value = '';
                            }}
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() => void handleSendReply()}
                          disabled={!replyText.trim()}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                        >
                          <Send className="h-3.5 w-3.5" /> Send Reply
                        </button>
                      </div>
                      {replyAttachments.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 text-[11px] text-[#334e68]">
                          {replyAttachments.map((a) => (
                            <span key={a.id} className="rounded bg-[#f3f5f8] px-2 py-0.5">{a.name}</span>
                          ))}
                        </div>
                      )}
                      {uploadError && <p className="text-xs text-red-600">{uploadError}</p>}
                    </div>
                  )}

                  {/* CSAT Feedback Form (after resolution) */}
                  {(activeTicket.status === 'resolved' || activeTicket.status === 'closed') && (
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
                      {activeTicket.rating ? (
                        <div className="text-xs text-[#0b1f3a]">
                          <div className="flex items-center gap-1 font-bold text-emerald-700">
                            <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                            Rated {activeTicket.rating.stars}/5 · Resolved: {activeTicket.rating.wasResolved ? 'Yes' : 'No'}
                          </div>
                          {activeTicket.rating.feedback && <p className="mt-1">{activeTicket.rating.feedback}</p>}
                        </div>
                      ) : (
                        <form onSubmit={handleSubmitRating} className="space-y-2.5 text-xs">
                          <div className="font-bold text-[#0b1f3a]">Rate Your Support Experience</div>
                          <div className="flex items-center gap-1">
                            {[1, 2, 3, 4, 5].map((s) => (
                              <button
                                key={s}
                                type="button"
                                onClick={() => setRatingStars(s as 1 | 2 | 3 | 4 | 5)}
                                className="rounded p-1 hover:bg-white"
                                aria-label={`Rate ${s} stars`}
                              >
                                <Star className={`h-5 w-5 ${s <= ratingStars ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}`} />
                              </button>
                            ))}
                          </div>
                          <label className="flex items-center gap-2">
                            <input type="checkbox" checked={ratingResolved} onChange={(e) => setRatingResolved(e.target.checked)} />
                            Was your problem resolved?
                          </label>
                          <input
                            value={ratingFeedback}
                            onChange={(e) => setRatingFeedback(e.target.value)}
                            placeholder="Short feedback summary"
                            className="w-full rounded-lg border border-[#dce3ec] bg-white px-3 py-1.5"
                          />
                          <textarea
                            rows={2}
                            value={ratingComments}
                            onChange={(e) => setRatingComments(e.target.value)}
                            placeholder="Additional comments (optional)"
                            className="w-full rounded-lg border border-[#dce3ec] bg-white px-3 py-1.5"
                          />
                          <button type="submit" className="rounded-lg bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-700">
                            Submit Feedback
                          </button>
                        </form>
                      )}
                    </div>
                  )}

                  {/* Activity Timeline */}
                  <div className="border-t border-[#dce3ec] pt-3">
                    <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-[#0b1f3a]">
                      <Clock className="h-3.5 w-3.5 text-blue-600" /> Activity Timeline
                    </div>
                    <ul className="space-y-1.5 text-[11px] text-[#334e68]">
                      {activeTicket.timeline.map((ev) => (
                        <li key={ev.id} className="flex items-start justify-between gap-2">
                          <span><strong>{ev.action}</strong> ({ev.actor}) — {ev.detail}</span>
                          <span className="shrink-0 font-mono text-[#627d98]">{ev.timestamp.replace('T', ' ').slice(0, 16)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl border border-dashed border-[#dce3ec] bg-white p-10 text-center text-xs text-[#627d98]">
                  Select a ticket from the list to view conversation and timeline.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* VIEW: CREATE TICKET */}
      {view === 'create' && (
        <form onSubmit={handleSubmitTicket} className="grid gap-6 rounded-2xl border border-[#dce3ec] bg-white p-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-8">
            <h2 className="font-display text-lg font-bold text-[#0b1f3a]">Create New Support Ticket</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-[#334e68]">Problem Category *</label>
                <select
                  value={category}
                  onChange={(e) => {
                    const next = e.target.value as SupportTicketCategory;
                    setCategory(next);
                    const meta = permittedCategories.find((c) => c.id === next);
                    setSubcategory(meta?.subcategories[0] || 'General');
                  }}
                  className="mt-1 w-full rounded-xl border border-[#dce3ec] bg-[#f8fafc] px-3 py-2 text-xs text-[#0b1f3a]"
                >
                  {permittedCategories.map((c) => (
                    <option key={c.id} value={c.id}>{c.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#334e68]">Subcategory *</label>
                <select
                  value={subcategory}
                  onChange={(e) => setSubcategory(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#dce3ec] bg-[#f8fafc] px-3 py-2 text-xs text-[#0b1f3a]"
                >
                  {(selectedCatMeta?.subcategories || ['General']).map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#334e68]">Priority</label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as SupportTicketPriority)}
                  className="mt-1 w-full rounded-xl border border-[#dce3ec] bg-[#f8fafc] px-3 py-2 text-xs text-[#0b1f3a]"
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="urgent">Urgent</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#334e68]">Registered Contact Details *</label>
                <input
                  value={contactInfo}
                  onChange={(e) => setContactInfo(e.target.value)}
                  required
                  className="mt-1 w-full rounded-xl border border-[#dce3ec] bg-[#f8fafc] px-3 py-2 text-xs text-[#0b1f3a]"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#334e68]">Subject *</label>
              <input
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                required
                placeholder="Concise summary of the issue"
                className="mt-1 w-full rounded-xl border border-[#dce3ec] bg-[#f8fafc] px-3 py-2 text-sm text-[#0b1f3a]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#334e68]">Detailed Description *</label>
              <textarea
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                required
                placeholder="Include steps to reproduce, UTR reference if payment-related, or screenshots below..."
                className="mt-1 w-full rounded-xl border border-[#dce3ec] bg-[#f8fafc] px-3 py-2 text-sm text-[#0b1f3a]"
              />
            </div>
            <div className="space-y-2">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-blue-400 bg-blue-50/40 px-4 py-2.5 text-xs font-semibold text-blue-800 hover:bg-blue-50">
                <Paperclip className="h-4 w-4" />
                {uploading ? 'Uploading attachment...' : 'Attach Screenshot / Video / Document (PNG, JPG, MP4, PDF ≤ 5–10 MB)'}
                <input
                  type="file"
                  className="hidden"
                  accept=".png,.jpg,.jpeg,.webp,.mp4,.webm,.pdf,.csv,.txt,.docx"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void uploadAttachment(f, 'create');
                    e.target.value = '';
                  }}
                />
              </label>
              {pendingAttachments.length > 0 && (
                <div className="flex flex-wrap gap-2 text-xs">
                  {pendingAttachments.map((att) => (
                    <span key={att.id} className="inline-flex items-center gap-1 rounded-md border border-[#dce3ec] bg-[#f8fafc] px-2.5 py-1">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                      {att.name} ({Math.max(1, Math.round(att.sizeBytes / 1024))} KB)
                    </span>
                  ))}
                </div>
              )}
              {uploadError && (
                <div className="flex items-center gap-1.5 text-xs text-red-600">
                  <AlertCircle className="h-4 w-4" /> {uploadError}
                </div>
              )}
            </div>
            <button type="submit" className="rounded-xl bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-blue-700">
              Submit Support Ticket
            </button>
          </div>

          <div className="space-y-4 lg:col-span-4">
            <div className="rounded-xl border border-[#dce3ec] bg-[#f8fafc] p-4 text-xs">
              <div className="font-bold text-[#0b1f3a]">Auto-Captured Metadata</div>
              <dl className="mt-2 space-y-1.5 text-[#334e68]">
                <div className="flex justify-between"><dt>Institution:</dt><dd className="font-semibold">{institution.name}</dd></div>
                <div className="flex justify-between"><dt>Tenant ID:</dt><dd className="font-mono">{institution.id}</dd></div>
                <div className="flex justify-between"><dt>Submitted By:</dt><dd>{session.displayName}</dd></div>
                <div className="flex justify-between"><dt>Role:</dt><dd className="capitalize">{session.role.replace('_', ' ')}</dd></div>
              </dl>
            </div>

            {autoDiagnostics && (
              <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-4 text-xs">
                <div className="flex items-center gap-1.5 font-bold text-blue-800">
                  <ShieldCheck className="h-4 w-4" /> Subscription Diagnostics Attached
                </div>
                <dl className="mt-2 space-y-1 text-[#334e68]">
                  <div className="flex justify-between"><dt>Current Plan:</dt><dd className="capitalize font-semibold">{autoDiagnostics.currentPlan}</dd></div>
                  <div className="flex justify-between"><dt>Status:</dt><dd className="capitalize">{autoDiagnostics.subscriptionStatus}</dd></div>
                  <div className="flex justify-between"><dt>Students:</dt><dd>{autoDiagnostics.currentStudentCount} / {autoDiagnostics.studentLimit}</dd></div>
                  <div className="flex justify-between"><dt>Expiry:</dt><dd>{autoDiagnostics.subscriptionExpiryDate}</dd></div>
                  <div className="flex justify-between"><dt>UTR:</dt><dd className="font-mono">{autoDiagnostics.utrNumber}</dd></div>
                  <div className="flex justify-between"><dt>Verify Status:</dt><dd className="capitalize">{autoDiagnostics.paymentVerificationStatus.replace(/_/g, ' ')}</dd></div>
                </dl>
                <p className="mt-2 text-[11px] text-[#627d98]">Bank account numbers, IFSC codes, and secrets are never attached.</p>
              </div>
            )}
          </div>
        </form>
      )}

      {/* VIEW: HELP CENTER */}
      {view === 'help' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-4">
            <div className="rounded-xl border border-[#dce3ec] bg-white p-4">
              <div className="relative">
                <Search className="absolute top-2.5 left-3 h-4 w-4 text-[#627d98]" />
                <input
                  value={helpQuery}
                  onChange={(e) => setHelpQuery(e.target.value)}
                  placeholder="Search help articles..."
                  className="w-full rounded-lg border border-[#dce3ec] bg-[#f8fafc] py-2 pr-3 pl-9 text-xs text-[#0b1f3a]"
                />
              </div>
              <div className="mt-3 max-h-64 space-y-1 overflow-y-auto">
                {['All', ...HELP_CENTER_CATEGORIES].map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setHelpCategory(cat)}
                    className={`w-full rounded-lg px-3 py-1.5 text-left text-xs font-medium transition ${
                      helpCategory === cat ? 'bg-[#0b1f3a] text-white' : 'text-[#334e68] hover:bg-[#f3f5f8]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-4 lg:col-span-8">
            <div className="grid gap-3 sm:grid-cols-2">
              {matchedArticles.map((art) => (
                <button
                  key={art.id}
                  type="button"
                  onClick={() => setActiveArticle(art)}
                  className={`rounded-xl border p-4 text-left transition ${
                    activeArticle?.id === art.id ? 'border-blue-600 bg-blue-50/40' : 'border-[#dce3ec] bg-white hover:bg-[#f8fafc]'
                  }`}
                >
                  <div className="text-[10px] font-bold uppercase tracking-wide text-blue-700">{art.category}</div>
                  <div className="mt-1 text-sm font-bold text-[#0b1f3a]">{art.title}</div>
                  <p className="mt-1 text-xs text-[#627d98] line-clamp-2">{art.summary}</p>
                </button>
              ))}
            </div>

            {activeArticle && (
              <article className="rounded-2xl border border-[#dce3ec] bg-white p-6">
                <div className="text-[11px] font-bold uppercase tracking-wide text-blue-700">{activeArticle.category}</div>
                <h2 className="mt-1 font-display text-xl font-bold text-[#0b1f3a]">{activeArticle.title}</h2>
                <p className="mt-1 text-xs text-[#627d98]">Updated {activeArticle.updatedAt} by {activeArticle.updatedBy}</p>
                <div className="mt-4 whitespace-pre-line text-sm leading-relaxed text-[#334e68]">{activeArticle.body}</div>
                {sanitizeExternalUrl(activeArticle.videoUrl) && (
                  <a
                    href={sanitizeExternalUrl(activeArticle.videoUrl)!}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                  >
                    Watch Video Tutorial <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </article>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
