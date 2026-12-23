import {BookOpen, Mail, MessageCircle, Phone, TicketPlus} from 'lucide-react';
import {
  IONE_SUPPORT_BRAND,
  IONE_SUPPORT_EMAIL,
  IONE_SUPPORT_EMAIL_HREF,
  IONE_SUPPORT_PHONE,
  IONE_SUPPORT_PHONE_HREF,
  IONE_SUPPORT_WHATSAPP_NUMBER,
} from '../types/erp';

interface SupportContactStripProps {
  institutionName?: string;
  institutionCode?: string;
  contextLabel?: string;
  compact?: boolean;
  onCreateTicket?: () => void;
  onOpenHelpCenter?: () => void;
}

export function SupportContactStrip({
  institutionName,
  institutionCode,
  contextLabel,
  compact = false,
  onCreateTicket,
  onOpenHelpCenter,
}: SupportContactStripProps) {
  const waText = encodeURIComponent(
    `Hello ${IONE_SUPPORT_BRAND}, I need assistance with ione flow.` +
      (institutionName ? ` Institution: ${institutionName}` : '') +
      (institutionCode ? ` (${institutionCode})` : '') +
      (contextLabel ? ` · Topic: ${contextLabel}` : '')
  );
  const mailHref = `${IONE_SUPPORT_EMAIL_HREF}?subject=${encodeURIComponent(
    `[${IONE_SUPPORT_BRAND}] ${contextLabel || 'Support Request'}${institutionCode ? ` (${institutionCode})` : ''}`
  )}`;

  if (compact) {
    return (
      <div className="glass-card flex flex-wrap items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs text-[#0b1f3a] dark:text-[#f1f5f9]">
        <span className="font-semibold">{IONE_SUPPORT_BRAND}:</span>
        <a
          href={IONE_SUPPORT_PHONE_HREF}
          className="inline-flex items-center gap-1 font-mono font-semibold text-[#0b1f3a] hover:text-blue-700"
        >
          <Phone className="h-3.5 w-3.5 text-blue-600" />
          {IONE_SUPPORT_PHONE}
        </a>
        <a
          href={`https://wa.me/${IONE_SUPPORT_WHATSAPP_NUMBER}?text=${waText}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 font-semibold text-white hover:bg-emerald-700"
        >
          <MessageCircle className="h-3.5 w-3.5" />
          WhatsApp
        </a>
        <a
          href={mailHref}
          className="inline-flex items-center gap-1 rounded-lg border border-[#dce3ec] bg-[#f8fafc] px-2.5 py-1 font-semibold text-[#0b1f3a] hover:bg-[#ebf0f5]"
        >
          <Mail className="h-3.5 w-3.5 text-blue-600" />
          {IONE_SUPPORT_EMAIL}
        </a>
        {onCreateTicket && (
          <button
            type="button"
            onClick={onCreateTicket}
            className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1 font-semibold text-white hover:bg-blue-700"
          >
            <TicketPlus className="h-3.5 w-3.5" />
            Ticket
          </button>
        )}
        {onOpenHelpCenter && (
          <button
            type="button"
            onClick={onOpenHelpCenter}
            className="inline-flex items-center gap-1 rounded-lg border border-[#dce3ec] bg-white px-2.5 py-1 font-semibold text-[#0b1f3a] hover:bg-[#f3f5f8]"
          >
            <BookOpen className="h-3.5 w-3.5 text-blue-600" />
            Help Center
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="glass-card rounded-2xl p-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="text-sm font-bold text-[#0b1f3a] dark:text-[#f1f5f9]">{IONE_SUPPORT_BRAND} — Official Customer Assistance</div>
          <p className="mt-0.5 text-xs text-[#627d98]">
            Phone &amp; WhatsApp:{' '}
            <a href={IONE_SUPPORT_PHONE_HREF} className="font-mono font-semibold text-[#0b1f3a] hover:text-blue-700">
              {IONE_SUPPORT_PHONE}
            </a>{' '}
            · Email:{' '}
            <a href={mailHref} className="font-semibold text-[#0b1f3a] hover:text-blue-700">
              {IONE_SUPPORT_EMAIL}
            </a>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href={IONE_SUPPORT_PHONE_HREF}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#dce3ec] bg-white px-3 py-2 text-xs font-semibold text-[#0b1f3a] hover:bg-[#f3f5f8]"
          >
            <Phone className="h-3.5 w-3.5 text-blue-600" />
            Call Support
          </a>
          <a
            href={`https://wa.me/${IONE_SUPPORT_WHATSAPP_NUMBER}?text=${waText}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
          >
            <MessageCircle className="h-3.5 w-3.5" />
            WhatsApp Support
          </a>
          <a
            href={mailHref}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#dce3ec] bg-white px-3 py-2 text-xs font-semibold text-[#0b1f3a] hover:bg-[#f3f5f8]"
          >
            <Mail className="h-3.5 w-3.5 text-blue-600" />
            Email Support
          </a>
          {onCreateTicket && (
            <button
              type="button"
              onClick={onCreateTicket}
              className="glass-btn-primary inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold"
            >
              <TicketPlus className="h-3.5 w-3.5" />
              Create Support Ticket
            </button>
          )}
          {onOpenHelpCenter && (
            <button
              type="button"
              onClick={onOpenHelpCenter}
              className="glass-btn-secondary inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold"
            >
              <BookOpen className="h-3.5 w-3.5" />
              Help Center
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
