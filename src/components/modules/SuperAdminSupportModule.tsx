import React, {useMemo, useState} from 'react';
import {
  AlertTriangle,
  BookOpen,
  Clock,
  Download,
  Lock,
  Plus,
  Search,
  Send,
  Star,
  Trash2,
} from 'lucide-react';
import {
  HELP_CENTER_CATEGORIES,
  HelpArticle,
  HelpCenterCategory,
  SUPPORT_TICKET_CATEGORIES,
  SupportAgent,
  SupportSlaConfig,
  SupportTicket,
  SupportTicketPriority,
  SupportTicketStatus,
} from '../../types/erp';
import {
  computeSupportAnalytics,
  escapeCsvCell,
  isSubscriptionTicketCategory,
  isTicketOverdueSla,
} from '../../utils/erpLogic';

interface SuperAdminSupportModuleProps {
  tickets: SupportTicket[];
  helpArticles: HelpArticle[];
  slaConfig: SupportSlaConfig;
  agents: SupportAgent[];
  onUpdateTicket: (ticket: SupportTicket) => Promise<void>;
  onSaveHelpArticles: (articles: HelpArticle[]) => void;
  onSaveSlaConfig: (cfg: SupportSlaConfig) => void;
}

export function SuperAdminSupportModule({
  tickets,
  helpArticles,
  slaConfig,
  agents,
  onUpdateTicket,
  onSaveHelpArticles,
  onSaveSlaConfig,
}: SuperAdminSupportModuleProps) {
  const [subTab, setSubTab] = useState<'queue' | 'help_cms' | 'sla' | 'agents'>('queue');
  const [search, setSearch] = useState('');
  const [onlySub, setOnlySub] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'all' | SupportTicketStatus>('all');
  const [selectedId, setSelectedId] = useState<string | null>(tickets[0]?.id || null);

  const [replyText, setReplyText] = useState('');
  const [internalNoteText, setInternalNoteText] = useState('');

  // Help CMS form
  const [draftArtTitle, setDraftArtTitle] = useState('');
  const [draftArtCat, setDraftArtCat] = useState<HelpCenterCategory>('Getting Started');
  const [draftArtSummary, setDraftArtSummary] = useState('');
  const [draftArtBody, setDraftArtBody] = useState('');
  const [draftArtVideo, setDraftArtVideo] = useState('');

  // SLA Draft
  const [draftSla, setDraftSla] = useState<SupportSlaConfig>(slaConfig);
  const [slaMsg, setSlaMsg] = useState('');

  const analytics = useMemo(() => computeSupportAnalytics(tickets), [tickets]);

  const filtered = tickets.filter((t) => {
    if (onlySub && !isSubscriptionTicketCategory(t.category)) return false;
    if (statusFilter !== 'all' && t.status !== statusFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return (
        t.id.toLowerCase().includes(q) ||
        t.institutionName.toLowerCase().includes(q) ||
        t.createdByName.toLowerCase().includes(q) ||
        t.subject.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const activeTicket = tickets.find((t) => t.id === selectedId) || filtered[0] || null;

  const notifyCustomer = async (ticket: SupportTicket, event: string, message: string) => {
    try {
      await fetch('/api/support/notify', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          ticketId: ticket.id,
          event,
          subject: ticket.subject,
          recipientEmail: ticket.contactInfo.split('·').pop()?.trim(),
          message,
        }),
      });
    } catch {
      // Offline safe
    }
  };

  const updateField = async (patch: Partial<SupportTicket>, actionLabel: string, detail: string) => {
    if (!activeTicket) return;
    const nowIso = new Date().toISOString();
    const updated: SupportTicket = {
      ...activeTicket,
      ...patch,
      timeline: [...activeTicket.timeline, {id: `tl-${Date.now()}`, action: actionLabel, actor: 'Super Admin', detail, timestamp: nowIso}],
      updatedAt: nowIso,
      ...(patch.status === 'resolved' ? {resolvedAt: nowIso} : {}),
      ...(patch.status === 'closed' ? {closedAt: nowIso} : {}),
    };
    await onUpdateTicket(updated);
    void notifyCustomer(updated, patch.status === 'resolved' ? 'resolved' : 'status_changed', `${actionLabel}: ${detail}`);
  };

  const sendAgentReply = async () => {
    if (!activeTicket || !replyText.trim()) return;
    const nowIso = new Date().toISOString();
    const updated: SupportTicket = {
      ...activeTicket,
      status: activeTicket.status === 'open' ? 'in_progress' : activeTicket.status,
      firstRespondedAt: activeTicket.firstRespondedAt || nowIso,
      messages: [
        ...activeTicket.messages,
        {
          id: `sm-${Date.now()}`,
          senderUid: 'super-admin',
          senderName: 'IONE Support Team',
          senderRole: 'support_agent',
          body: replyText.trim(),
          sentAt: nowIso,
        },
      ],
      timeline: [...activeTicket.timeline, {id: `tl-${Date.now()}`, action: 'Support Replied', actor: 'Super Admin', detail: 'Sent customer response', timestamp: nowIso}],
      updatedAt: nowIso,
    };
    await onUpdateTicket(updated);
    void notifyCustomer(updated, 'replied', replyText.trim().slice(0, 180));
    setReplyText('');
  };

  const addInternalNote = async () => {
    if (!activeTicket || !internalNoteText.trim()) return;
    const nowIso = new Date().toISOString();
    const updated: SupportTicket = {
      ...activeTicket,
      internalNotes: [
        ...(activeTicket.internalNotes || []),
        {
          id: `in-${Date.now()}`,
          authorUid: 'super-admin',
          authorName: 'Super Admin',
          body: internalNoteText.trim(),
          createdAt: nowIso,
        },
      ],
      updatedAt: nowIso,
    };
    await onUpdateTicket(updated);
    setInternalNoteText('');
  };

  const exportSupportCsv = () => {
    const header = ['TicketID', 'Institution', 'Customer', 'Category', 'Priority', 'Status', 'AssignedAgent', 'CreatedAt', 'ResolvedAt', 'CSAT'].join(',');
    const rows = tickets.map((t) =>
      [t.id, t.institutionName, t.createdByName, t.category, t.priority, t.status, t.assignedAgent || '', t.createdAt, t.resolvedAt || '', t.rating?.stars || '']
        .map(escapeCsvCell)
        .join(',')
    );
    const blob = new Blob([[header, ...rows].join('\n')], {type: 'text/csv;charset=utf-8;'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ione-support-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleAddHelpArticle = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftArtTitle.trim() || !draftArtBody.trim()) return;
    const next: HelpArticle = {
      id: `ha-${Date.now()}`,
      category: draftArtCat,
      title: draftArtTitle.trim(),
      summary: draftArtSummary.trim() || draftArtBody.trim().slice(0, 110),
      body: draftArtBody.trim(),
      videoUrl: draftArtVideo.trim() || undefined,
      published: true,
      updatedBy: 'Super Admin',
      updatedAt: new Date().toISOString().slice(0, 10),
    };
    onSaveHelpArticles([next, ...helpArticles]);
    setDraftArtTitle('');
    setDraftArtSummary('');
    setDraftArtBody('');
    setDraftArtVideo('');
  };

  return (
    <div className="space-y-6 rounded-2xl border border-[#dce3ec] bg-white p-5 text-[#0b1f3a]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e5eaf0] pb-4">
        <div>
          <h2 className="font-display text-lg font-bold">IONE Support Management Desk</h2>
          <p className="text-xs text-[#627d98]">Manage all tenant tickets, private internal notes, Help Center articles, and SLA rules.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex gap-1 rounded-lg border border-[#dce3ec] bg-[#f8fafc] p-1 text-xs">
            {(
              [
                {id: 'queue', label: 'Ticket Queue'},
                {id: 'help_cms', label: 'Help Center CMS'},
                {id: 'sla', label: 'SLA Config'},
                {id: 'agents', label: 'Agents'},
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`rounded px-3 py-1 font-semibold ${subTab === t.id ? 'bg-[#0b1f3a] text-white' : 'text-[#334e68]'}`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <button type="button" onClick={exportSupportCsv} className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700">
            <Download className="h-3.5 w-3.5" /> Export Report
          </button>
        </div>
      </div>

      {/* Analytics Row */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
        <div className="rounded-xl border border-[#e5eaf0] bg-[#f8fafc] p-3"><div className="text-[11px] text-[#627d98]">Total</div><div className="font-mono text-xl font-bold">{analytics.total}</div></div>
        <div className="rounded-xl border border-[#e5eaf0] bg-[#f8fafc] p-3"><div className="text-[11px] text-[#627d98]">Open / Escalated</div><div className="font-mono text-xl font-bold text-orange-600">{analytics.open + analytics.escalated}</div></div>
        <div className="rounded-xl border border-[#e5eaf0] bg-[#f8fafc] p-3"><div className="text-[11px] text-[#627d98]">Resolved</div><div className="font-mono text-xl font-bold text-emerald-700">{analytics.resolved}</div></div>
        <div className="rounded-xl border border-[#e5eaf0] bg-[#f8fafc] p-3"><div className="text-[11px] text-[#627d98]">Avg Resolution</div><div className="font-mono text-xl font-bold">{analytics.avgResolutionHours}h</div></div>
        <div className="rounded-xl border border-[#e5eaf0] bg-[#f8fafc] p-3"><div className="text-[11px] text-[#627d98]">CSAT Rating</div><div className="inline-flex items-center gap-1 font-mono text-xl font-bold"><Star className="h-4 w-4 fill-amber-400 text-amber-400" />{analytics.avgCsat || '—'}</div></div>
        <div className="rounded-xl border border-[#e5eaf0] bg-[#f8fafc] p-3"><div className="text-[11px] text-[#627d98]">Resolved Yes %</div><div className="font-mono text-xl font-bold text-blue-700">{analytics.resolvedYesPct}%</div></div>
      </div>

      {subTab === 'queue' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="absolute top-2.5 left-3 h-4 w-4 text-[#627d98]" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search Ticket ID, institution, customer..." className="w-full rounded-lg border border-[#dce3ec] bg-[#f8fafc] py-2 pr-3 pl-9 text-xs" />
            </div>
            <label className="flex items-center gap-2 text-xs font-semibold">
              <input type="checkbox" checked={onlySub} onChange={(e) => setOnlySub(e.target.checked)} className="accent-blue-600" />
              Subscription issues only
            </label>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as 'all' | SupportTicketStatus)} className="rounded-lg border border-[#dce3ec] bg-[#f8fafc] px-3 py-2 text-xs">
              <option value="all">All Statuses</option>
              <option value="open">Open</option>
              <option value="in_progress">In Progress</option>
              <option value="waiting_for_customer">Waiting</option>
              <option value="escalated">Escalated</option>
              <option value="resolved">Resolved</option>
              <option value="closed">Closed</option>
            </select>
          </div>

          <div className="grid gap-5 lg:grid-cols-12">
            <div className="space-y-2 lg:col-span-5">
              {filtered.map((t) => {
                const overdue = isTicketOverdueSla(t, slaConfig);
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSelectedId(t.id)}
                    className={`w-full rounded-xl border p-3.5 text-left text-xs transition ${
                      activeTicket?.id === t.id ? 'border-blue-600 bg-blue-50/40' : 'border-[#dce3ec] bg-white hover:bg-[#f8fafc]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-bold text-blue-700">{t.id}</span>
                      <span className="capitalize font-semibold">{t.status.replace(/_/g, ' ')}</span>
                    </div>
                    <div className="mt-1 font-bold text-sm">{t.subject}</div>
                    <div className="mt-0.5 text-[#627d98]">{t.institutionName} · {t.createdByName}</div>
                    {(overdue.firstResponseOverdue || overdue.resolutionOverdue) && (
                      <div className="mt-1 inline-flex items-center gap-1 font-bold text-red-600">
                        <AlertTriangle className="h-3.5 w-3.5" /> SLA Overdue Alert
                      </div>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="lg:col-span-7">
              {activeTicket ? (
                <div className="space-y-4 rounded-xl border border-[#dce3ec] bg-[#f8fafc] p-4 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#dce3ec] pb-3">
                    <div>
                      <div className="font-mono font-bold text-blue-700">{activeTicket.id}</div>
                      <h3 className="text-base font-bold">{activeTicket.subject}</h3>
                      <div className="text-[#627d98]">
                        {activeTicket.institutionName} · {SUPPORT_TICKET_CATEGORIES.find((c) => c.id === activeTicket.category)?.label}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <select
                        value={activeTicket.assignedAgent || ''}
                        onChange={(e) => void updateField({assignedAgent: e.target.value}, 'Assigned', `Assigned to ${e.target.value || 'Unassigned'}`)}
                        className="rounded-lg border border-[#dce3ec] bg-white px-2 py-1"
                      >
                        <option value="">Unassigned</option>
                        {agents.map((a) => <option key={a.id} value={a.name}>{a.name}</option>)}
                      </select>
                      <select
                        value={activeTicket.priority}
                        onChange={(e) => void updateField({priority: e.target.value as SupportTicketPriority}, 'Priority Changed', `Set priority to ${e.target.value}`)}
                        className="rounded-lg border border-[#dce3ec] bg-white px-2 py-1 capitalize"
                      >
                        <option value="low">Low</option>
                        <option value="medium">Medium</option>
                        <option value="high">High</option>
                        <option value="urgent">Urgent</option>
                      </select>
                      <select
                        value={activeTicket.status}
                        onChange={(e) => void updateField({status: e.target.value as SupportTicketStatus}, 'Status Changed', `Moved to ${e.target.value}`)}
                        className="rounded-lg border border-[#dce3ec] bg-white px-2 py-1 capitalize font-semibold"
                      >
                        <option value="open">Open</option>
                        <option value="in_progress">In Progress</option>
                        <option value="waiting_for_customer">Waiting</option>
                        <option value="escalated">Escalated</option>
                        <option value="resolved">Resolved</option>
                        <option value="closed">Closed</option>
                      </select>
                    </div>
                  </div>

                  {activeTicket.diagnostics && (
                    <div className="rounded-lg border border-blue-200 bg-white p-3">
                      <div className="font-bold text-blue-800">Subscription Diagnostics</div>
                      <div className="mt-1 grid gap-1 sm:grid-cols-3 text-[11px]">
                        <div>Plan: <strong className="capitalize">{activeTicket.diagnostics.currentPlan}</strong> ({activeTicket.diagnostics.subscriptionStatus})</div>
                        <div>Students: <strong>{activeTicket.diagnostics.currentStudentCount}/{activeTicket.diagnostics.studentLimit}</strong></div>
                        <div>UTR: <strong className="font-mono">{activeTicket.diagnostics.utrNumber}</strong></div>
                        <div>Expiry: {activeTicket.diagnostics.subscriptionExpiryDate}</div>
                        <div>Verify: <span className="capitalize">{activeTicket.diagnostics.paymentVerificationStatus.replace(/_/g, ' ')}</span></div>
                      </div>
                    </div>
                  )}

                  {/* Customer Conversation */}
                  <div className="max-h-56 space-y-2 overflow-y-auto">
                    {activeTicket.messages.map((m) => (
                      <div key={m.id} className="rounded-lg border border-[#dce3ec] bg-white p-2.5">
                        <div className="flex justify-between font-bold"><span>{m.senderName}</span><span className="font-mono text-[10px] text-[#627d98]">{m.sentAt.replace('T', ' ').slice(0, 16)}</span></div>
                        <p className="mt-1 text-[#334e68]">{m.body}</p>
                      </div>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <input value={replyText} onChange={(e) => setReplyText(e.target.value)} placeholder="Reply to customer..." className="flex-1 rounded-lg border border-[#dce3ec] bg-white px-3 py-2" />
                    <button type="button" onClick={() => void sendAgentReply()} className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-2 font-semibold text-white">
                      <Send className="h-3.5 w-3.5" /> Reply
                    </button>
                  </div>

                  {/* PRIVATE INTERNAL NOTES (NEVER VISIBLE TO CUSTOMERS) */}
                  <div className="rounded-lg border border-amber-300 bg-amber-50 p-3">
                    <div className="flex items-center gap-1.5 font-bold text-amber-900">
                      <Lock className="h-3.5 w-3.5" /> Private Internal Notes (Hidden from Customers)
                    </div>
                    <ul className="mt-2 space-y-1 text-[11px] text-amber-900">
                      {(activeTicket.internalNotes || []).map((n) => (
                        <li key={n.id} className="rounded bg-white/80 px-2 py-1"><strong>{n.authorName}:</strong> {n.body}</li>
                      ))}
                    </ul>
                    <div className="mt-2 flex gap-2">
                      <input value={internalNoteText} onChange={(e) => setInternalNoteText(e.target.value)} placeholder="Add private agent note..." className="flex-1 rounded border border-amber-300 bg-white px-2.5 py-1.5" />
                      <button type="button" onClick={() => void addInternalNote()} className="rounded bg-amber-700 px-3 py-1.5 font-semibold text-white">Save Note</button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-[#dce3ec] p-8 text-center text-xs text-[#627d98]">Select a ticket to inspect.</div>
              )}
            </div>
          </div>
        </div>
      )}

      {subTab === 'help_cms' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <form onSubmit={handleAddHelpArticle} className="space-y-3 rounded-xl border border-[#dce3ec] bg-[#f8fafc] p-4 text-xs lg:col-span-5">
            <div className="flex items-center gap-1.5 font-bold text-sm"><BookOpen className="h-4 w-4 text-blue-600" /> Publish Help Article</div>
            <select value={draftArtCat} onChange={(e) => setDraftArtCat(e.target.value as HelpCenterCategory)} className="w-full rounded-lg border border-[#dce3ec] bg-white px-3 py-2">
              {HELP_CENTER_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <input value={draftArtTitle} onChange={(e) => setDraftArtTitle(e.target.value)} required placeholder="Article title *" className="w-full rounded-lg border border-[#dce3ec] bg-white px-3 py-2" />
            <input value={draftArtSummary} onChange={(e) => setDraftArtSummary(e.target.value)} placeholder="Short summary" className="w-full rounded-lg border border-[#dce3ec] bg-white px-3 py-2" />
            <textarea rows={4} value={draftArtBody} onChange={(e) => setDraftArtBody(e.target.value)} required placeholder="Step-by-step instructions *" className="w-full rounded-lg border border-[#dce3ec] bg-white px-3 py-2" />
            <input value={draftArtVideo} onChange={(e) => setDraftArtVideo(e.target.value)} placeholder="Video tutorial URL (https://...)" className="w-full rounded-lg border border-[#dce3ec] bg-white px-3 py-2" />
            <button type="submit" className="inline-flex w-full items-center justify-center gap-1 rounded-lg bg-blue-600 py-2 font-semibold text-white">
              <Plus className="h-3.5 w-3.5" /> Publish Article
            </button>
          </form>
          <div className="space-y-2 lg:col-span-7">
            {helpArticles.map((a) => (
              <div key={a.id} className="flex items-center justify-between gap-2 rounded-xl border border-[#dce3ec] p-3 text-xs">
                <div>
                  <div className="font-bold">{a.title}</div>
                  <div className="text-[#627d98]">{a.category} · {a.published ? 'Published' : 'Draft'}</div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onSaveHelpArticles(helpArticles.map((x) => (x.id === a.id ? {...x, published: !x.published} : x)))}
                    className="rounded border border-[#dce3ec] px-2.5 py-1 font-semibold"
                  >
                    {a.published ? 'Unpublish' : 'Publish'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onSaveHelpArticles(helpArticles.filter((x) => x.id !== a.id))}
                    className="rounded p-1.5 text-red-600 hover:bg-red-50"
                    aria-label="Delete article"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === 'sla' && (
        <div className="space-y-4 rounded-xl border border-[#dce3ec] bg-[#f8fafc] p-5 text-xs">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 font-bold text-sm"><Clock className="h-4 w-4 text-blue-600" /> Service Level Configuration</div>
            <label className="flex items-center gap-2 font-semibold">
              <input type="checkbox" checked={draftSla.enabled} onChange={(e) => setDraftSla({...draftSla, enabled: e.target.checked})} className="accent-blue-600" />
              Enable SLA targets (never promised unless enabled)
            </label>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {(['urgent', 'high', 'medium', 'low'] as const).map((p) => (
              <div key={p} className="rounded-lg border border-[#dce3ec] bg-white p-3 space-y-2">
                <div className="font-bold uppercase">{p}</div>
                <label className="block">First Response (hrs)<input type="number" min={1} value={draftSla.firstResponseHours[p]} onChange={(e) => setDraftSla({...draftSla, firstResponseHours: {...draftSla.firstResponseHours, [p]: Number(e.target.value)}})} className="mt-1 w-full rounded border border-[#dce3ec] px-2 py-1 font-mono" /></label>
                <label className="block">Resolution Target (hrs)<input type="number" min={1} value={draftSla.resolutionHours[p]} onChange={(e) => setDraftSla({...draftSla, resolutionHours: {...draftSla.resolutionHours, [p]: Number(e.target.value)}})} className="mt-1 w-full rounded border border-[#dce3ec] px-2 py-1 font-mono" /></label>
              </div>
            ))}
          </div>
          <input value={draftSla.workingHours} onChange={(e) => setDraftSla({...draftSla, workingHours: e.target.value})} placeholder="Working hours" className="w-full rounded-lg border border-[#dce3ec] bg-white px-3 py-2" />
          <textarea rows={2} value={draftSla.escalationRules} onChange={(e) => setDraftSla({...draftSla, escalationRules: e.target.value})} placeholder="Escalation rules" className="w-full rounded-lg border border-[#dce3ec] bg-white px-3 py-2" />
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                onSaveSlaConfig({...draftSla, updatedAt: new Date().toISOString().slice(0, 10)});
                setSlaMsg('SLA settings saved.');
                setTimeout(() => setSlaMsg(''), 3000);
              }}
              className="rounded-lg bg-blue-600 px-4 py-2 font-semibold text-white"
            >
              Save SLA Policy
            </button>
            {slaMsg && <span className="font-semibold text-emerald-700">{slaMsg}</span>}
          </div>
        </div>
      )}

      {subTab === 'agents' && (
        <div className="grid gap-3 sm:grid-cols-3">
          {agents.map((a) => (
            <div key={a.id} className="rounded-xl border border-[#dce3ec] bg-[#f8fafc] p-4 text-xs">
              <div className="font-bold text-sm">{a.name}</div>
              <div className="text-[#627d98]">{a.department}</div>
              <div className="mt-1 font-mono text-[11px]">{a.email}</div>
              <div className="mt-2 flex flex-wrap gap-1">
                {a.permissions.map((p) => (
                  <span key={p} className="rounded bg-white border border-[#dce3ec] px-2 py-0.5 text-[10px] font-semibold">{p.replace(/_/g, ' ')}</span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
