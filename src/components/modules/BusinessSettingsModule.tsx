import {useState, type ChangeEvent} from 'react';
import {
  Building2,
  MapPin,
  Scale,
  Landmark,
  Hash,
  GraduationCap,
  Palette,
  ShieldCheck,
  DatabaseBackup,
  FilePenLine,
  Upload,
  CheckCircle2,
  Lock,
  Download,
  RefreshCw,
} from 'lucide-react';
import {
  BackupRecord,
  BusinessSettings,
  FeeCategory,
  InstitutionType,
  StaffPermissionKey,
  UserRole,
} from '../../types/erp';
import {formatSerialNumber} from '../../utils/erpLogic';
import {QrCodeCanvas} from '../QrCodeCanvas';

interface BusinessSettingsModuleProps {
  settings: BusinessSettings;
  userRole: UserRole;
  backups: BackupRecord[];
  onSaveSettings: (next: BusinessSettings) => void;
  onOpenPdfStudio: () => void;
  onCreateBackup: () => void;
  onRestoreBackupJson: (jsonText: string) => void;
  onExportBackupJson: () => void;
  onApplyTheme: (theme: 'light' | 'dark') => void;
}

type SettingsTab =
  | 'identity'
  | 'contact'
  | 'tax'
  | 'banking'
  | 'numbering'
  | 'academic'
  | 'branding'
  | 'permissions'
  | 'backup';

const TABS: {id: SettingsTab; label: string; icon: typeof Building2}[] = [
  {id: 'identity', label: 'Identity', icon: Building2},
  {id: 'contact', label: 'Address & Contact', icon: MapPin},
  {id: 'tax', label: 'Tax & Legal', icon: Scale},
  {id: 'banking', label: 'Bank & Payment', icon: Landmark},
  {id: 'numbering', label: 'Numbering', icon: Hash},
  {id: 'academic', label: 'Academic Config', icon: GraduationCap},
  {id: 'branding', label: 'Branding', icon: Palette},
  {id: 'permissions', label: 'Staff Permissions', icon: ShieldCheck},
  {id: 'backup', label: 'Backup & Sync', icon: DatabaseBackup},
];

const PERMISSION_LABELS: {key: StaffPermissionKey; label: string}[] = [
  {key: 'students_manage', label: 'Manage Students & Admissions'},
  {key: 'attendance_mark', label: 'Mark Daily Attendance'},
  {key: 'fees_collect', label: 'Collect Fees & Issue Receipts'},
  {key: 'fees_settings', label: 'Edit Fee Structures'},
  {key: 'exams_manage', label: 'Manage Exams & Marks'},
  {key: 'ai_assistant', label: 'Use AI Academic Assistant'},
  {key: 'pdf_studio', label: 'Edit PDF Design Studio'},
  {key: 'counseling_view', label: 'View Restricted Counseling Logs'},
  {key: 'communications_send', label: 'Send Notices & Parent Messages'},
  {key: 'compliance_edit', label: 'Update Accreditation Evidence'},
  {key: 'backup_export', label: 'Export Data Backups'},
];

const ROLE_COLS: ('teacher' | 'accountant' | 'receptionist' | 'staff')[] = [
  'teacher',
  'accountant',
  'receptionist',
  'staff',
];

export function BusinessSettingsModule({
  settings,
  userRole,
  backups,
  onSaveSettings,
  onOpenPdfStudio,
  onCreateBackup,
  onRestoreBackupJson,
  onExportBackupJson,
  onApplyTheme,
}: BusinessSettingsModuleProps) {
  const [tab, setTab] = useState<SettingsTab>('identity');
  const [draft, setDraft] = useState<BusinessSettings>(settings);
  const [savedNotice, setSavedNotice] = useState(false);

  const canAccessBanking = userRole === 'super_admin' || userRole === 'school_admin' || userRole === 'accountant';
  const canEditAll = userRole === 'super_admin' || userRole === 'school_admin';

  const commit = () => {
    onSaveSettings(draft);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2600);
  };

  const handleImageUpload = (
    e: ChangeEvent<HTMLInputElement>,
    field: 'logoDataUrl' | 'faviconDataUrl' | 'stampDataUrl' | 'principalPhotoDataUrl' | 'authorizedSignatureDataUrl' | 'upiQrDataUrl'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (field === 'upiQrDataUrl') {
        setDraft((prev) => ({...prev, banking: {...prev.banking, upiQrDataUrl: result}}));
      } else {
        setDraft((prev) => ({...prev, identity: {...prev.identity, [field]: result}}));
      }
    };
    reader.readAsDataURL(file);
  };

  const updateCategoryConfig = (idx: number, patch: Partial<BusinessSettings['banking']['categoryConfigs'][number]>) => {
    setDraft((prev) => {
      const next = [...prev.banking.categoryConfigs];
      next[idx] = {...next[idx], ...patch};
      return {...prev, banking: {...prev.banking, categoryConfigs: next}};
    });
  };

  const addCategoryConfig = (category: FeeCategory) => {
    if (draft.banking.categoryConfigs.some((c) => c.category === category)) return;
    setDraft((prev) => ({
      ...prev,
      banking: {
        ...prev.banking,
        categoryConfigs: [
          ...prev.banking.categoryConfigs,
          {
            category,
            upiId: prev.banking.upiId,
            accountNumber: prev.banking.accountNumber,
            ifscCode: prev.banking.ifscCode,
            paymentNote: `${category.toUpperCase()} Fee`,
            cashEnabled: true,
            onlineEnabled: true,
            upiEnabled: true,
          },
        ],
      },
    }));
  };

  const inputClass =
    'w-full rounded-lg border border-[#dce3ec] bg-white px-3 py-2 text-sm text-[#0b1f3a] outline-none transition focus:border-brand-600 focus:ring-2 focus:ring-brand-500/20 dark:border-[#223859] dark:bg-[#081221] dark:text-[#f1f5f9]';
  const labelClass = 'mb-1 block text-xs font-semibold text-[#334e68] dark:text-[#cbd5e1]';
  const cardClass =
    'rounded-2xl border border-[#dce3ec] bg-white p-5 dark:border-[#223859] dark:bg-[#0f1d32]';

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#0b1f3a] dark:text-white">
            Business Settings
          </h1>
          <p className="text-sm text-[#627d98] dark:text-[#94a3b8]">
            Customize institution identity, legal terms, bank/UPI rules, numbering, academics, branding, and staff permissions.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenPdfStudio}
            className="inline-flex items-center gap-2 rounded-xl border border-[#dce3ec] bg-white px-3.5 py-2 text-sm font-semibold text-[#0b1f3a] transition hover:border-brand-500 hover:text-brand-700 dark:border-[#223859] dark:bg-[#0f1d32] dark:text-white dark:hover:border-brand-400"
          >
            <FilePenLine className="h-4 w-4 text-brand-600" />
            PDF Design Studio
          </button>
          <button
            type="button"
            onClick={commit}
            className="inline-flex items-center gap-2 rounded-xl bg-[#0b1f3a] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#102a43] dark:bg-brand-600 dark:hover:bg-brand-500"
          >
            <CheckCircle2 className="h-4 w-4" />
            {savedNotice ? 'Settings Saved' : 'Save Configuration'}
          </button>
        </div>
      </div>

      {/* Section Tabs */}
      <div className="flex max-w-full flex-wrap gap-1.5 rounded-2xl border border-[#dce3ec] bg-white p-1.5 dark:border-[#223859] dark:bg-[#0f1d32]">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition sm:text-sm ${
                active
                  ? 'bg-[#0b1f3a] text-white dark:bg-brand-600'
                  : 'text-[#334e68] hover:bg-[#ebf0f5] dark:text-[#cbd5e1] dark:hover:bg-[#162844]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* 1. Identity */}
      {tab === 'identity' && (
        <div className={`${cardClass} space-y-5`}>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className={labelClass}>School / College Display Name</label>
              <input
                className={inputClass}
                value={draft.identity.displayName}
                onChange={(e) => setDraft({...draft, identity: {...draft.identity, displayName: e.target.value}})}
              />
            </div>
            <div>
              <label className={labelClass}>Legal Institution Name</label>
              <input
                className={inputClass}
                value={draft.identity.legalName}
                onChange={(e) => setDraft({...draft, identity: {...draft.identity, legalName: e.target.value}})}
              />
            </div>
            <div>
              <label className={labelClass}>Institution Type</label>
              <select
                className={inputClass}
                value={draft.identity.institutionType}
                onChange={(e) =>
                  setDraft({...draft, identity: {...draft.identity, institutionType: e.target.value as InstitutionType}})
                }
              >
                <option value="school">School</option>
                <option value="college">College</option>
                <option value="university">University</option>
                <option value="institute">Institute / Coaching</option>
              </select>
            </div>
            <div>
              <label className={labelClass}>Registration Number</label>
              <input
                className={inputClass}
                value={draft.identity.registrationNumber}
                onChange={(e) => setDraft({...draft, identity: {...draft.identity, registrationNumber: e.target.value}})}
              />
            </div>
            <div>
              <label className={labelClass}>Affiliation Number</label>
              <input
                className={inputClass}
                value={draft.identity.affiliationNumber}
                onChange={(e) => setDraft({...draft, identity: {...draft.identity, affiliationNumber: e.target.value}})}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelClass}>School Code</label>
                <input
                  className={inputClass}
                  value={draft.identity.schoolCode}
                  onChange={(e) => setDraft({...draft, identity: {...draft.identity, schoolCode: e.target.value.toUpperCase()}})}
                />
              </div>
              <div>
                <label className={labelClass}>Est. Year</label>
                <input
                  className={inputClass}
                  value={draft.identity.establishmentYear}
                  onChange={(e) => setDraft({...draft, identity: {...draft.identity, establishmentYear: e.target.value}})}
                />
              </div>
            </div>
          </div>

          <div className="border-t border-[#dce3ec] pt-4 dark:border-[#223859]">
            <h3 className="mb-3 text-sm font-bold text-[#0b1f3a] dark:text-white">
              Official Media & Signatures (Applied automatically across PDF templates)
            </h3>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {(
                [
                  {key: 'logoDataUrl', label: 'Institution Logo'},
                  {key: 'faviconDataUrl', label: 'Favicon'},
                  {key: 'stampDataUrl', label: 'Official Stamp'},
                  {key: 'principalPhotoDataUrl', label: 'Principal Photo'},
                  {key: 'authorizedSignatureDataUrl', label: 'Auth. Signature'},
                ] as const
              ).map((item) => {
                const value = draft.identity[item.key];
                return (
                  <label
                    key={item.key}
                    className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-[#cbd5e1] bg-[#f3f5f8] p-3 text-center transition hover:border-brand-500 dark:border-[#223859] dark:bg-[#081221]"
                  >
                    {value ? (
                      <img src={value} alt={item.label} className="mb-2 h-12 w-auto max-w-full rounded object-contain" />
                    ) : (
                      <Upload className="mb-1.5 h-5 w-5 text-brand-600" />
                    )}
                    <span className="text-xs font-semibold text-[#0b1f3a] dark:text-white">{item.label}</span>
                    <span className="text-[11px] text-[#627d98]">{value ? 'Replace image' : 'Upload PNG/JPG'}</span>
                    <input type="file" accept="image/*" className="hidden" onChange={(e) => handleImageUpload(e, item.key)} />
                  </label>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 2. Contact */}
      {tab === 'contact' && (
        <div className={`${cardClass} grid gap-4 md:grid-cols-2 lg:grid-cols-3`}>
          <div className="md:col-span-2 lg:col-span-3">
            <label className={labelClass}>Complete Campus Address</label>
            <input
              className={inputClass}
              value={draft.contact.address}
              onChange={(e) => setDraft({...draft, contact: {...draft.contact, address: e.target.value}})}
            />
          </div>
          <div>
            <label className={labelClass}>Country</label>
            <input className={inputClass} value={draft.contact.country} onChange={(e) => setDraft({...draft, contact: {...draft.contact, country: e.target.value}})} />
          </div>
          <div>
            <label className={labelClass}>State</label>
            <input className={inputClass} value={draft.contact.state} onChange={(e) => setDraft({...draft, contact: {...draft.contact, state: e.target.value}})} />
          </div>
          <div>
            <label className={labelClass}>District</label>
            <input className={inputClass} value={draft.contact.district} onChange={(e) => setDraft({...draft, contact: {...draft.contact, district: e.target.value}})} />
          </div>
          <div>
            <label className={labelClass}>City</label>
            <input className={inputClass} value={draft.contact.city} onChange={(e) => setDraft({...draft, contact: {...draft.contact, city: e.target.value}})} />
          </div>
          <div>
            <label className={labelClass}>PIN Code</label>
            <input className={inputClass} value={draft.contact.pinCode} onChange={(e) => setDraft({...draft, contact: {...draft.contact, pinCode: e.target.value}})} />
          </div>
          <div>
            <label className={labelClass}>Mobile Number</label>
            <input className={inputClass} value={draft.contact.mobile} onChange={(e) => setDraft({...draft, contact: {...draft.contact, mobile: e.target.value}})} />
          </div>
          <div>
            <label className={labelClass}>Alternate Number</label>
            <input className={inputClass} value={draft.contact.alternateNumber} onChange={(e) => setDraft({...draft, contact: {...draft.contact, alternateNumber: e.target.value}})} />
          </div>
          <div>
            <label className={labelClass}>Email</label>
            <input type="email" className={inputClass} value={draft.contact.email} onChange={(e) => setDraft({...draft, contact: {...draft.contact, email: e.target.value}})} />
          </div>
          <div>
            <label className={labelClass}>Website</label>
            <input className={inputClass} value={draft.contact.website} onChange={(e) => setDraft({...draft, contact: {...draft.contact, website: e.target.value}})} />
          </div>
          <div>
            <label className={labelClass}>WhatsApp Number</label>
            <input className={inputClass} value={draft.contact.whatsappNumber} onChange={(e) => setDraft({...draft, contact: {...draft.contact, whatsappNumber: e.target.value}})} />
          </div>
          <div className="md:col-span-2">
            <label className={labelClass}>Google Maps Location URL</label>
            <input className={inputClass} value={draft.contact.googleMapsUrl} onChange={(e) => setDraft({...draft, contact: {...draft.contact, googleMapsUrl: e.target.value}})} />
          </div>
        </div>
      )}

      {/* 3. Tax & Legal */}
      {tab === 'tax' && (
        <div className={`${cardClass} space-y-4`}>
          <label className="flex items-center justify-between rounded-xl border border-[#dce3ec] bg-[#f3f5f8] p-3.5 dark:border-[#223859] dark:bg-[#081221]">
            <div>
              <p className="text-sm font-semibold text-[#0b1f3a] dark:text-white">GST Applicable for this Institution</p>
              <p className="text-xs text-[#627d98] dark:text-[#94a3b8]">Optional — keep disabled for tax-exempt schools and charitable trusts.</p>
            </div>
            <input
              type="checkbox"
              checked={draft.taxLegal.gstApplicable}
              onChange={(e) => setDraft({...draft, taxLegal: {...draft.taxLegal, gstApplicable: e.target.checked}})}
              className="h-4 w-4 accent-brand-600"
            />
          </label>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className={labelClass}>GSTIN (Optional)</label>
              <input
                className={inputClass}
                disabled={!draft.taxLegal.gstApplicable}
                placeholder="Not required when disabled"
                value={draft.taxLegal.gstin}
                onChange={(e) => setDraft({...draft, taxLegal: {...draft.taxLegal, gstin: e.target.value.toUpperCase()}})}
              />
            </div>
            <div>
              <label className={labelClass}>PAN (Optional)</label>
              <input className={inputClass} value={draft.taxLegal.pan} onChange={(e) => setDraft({...draft, taxLegal: {...draft.taxLegal, pan: e.target.value.toUpperCase()}})} />
            </div>
            <div>
              <label className={labelClass}>TAN (Optional)</label>
              <input className={inputClass} value={draft.taxLegal.tan} onChange={(e) => setDraft({...draft, taxLegal: {...draft.taxLegal, tan: e.target.value.toUpperCase()}})} />
            </div>
            <div>
              <label className={labelClass}>Financial Year</label>
              <input className={inputClass} value={draft.taxLegal.financialYear} onChange={(e) => setDraft({...draft, taxLegal: {...draft.taxLegal, financialYear: e.target.value}})} />
            </div>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className={labelClass}>Registration Details</label>
              <textarea rows={2} className={inputClass} value={draft.taxLegal.registrationDetails} onChange={(e) => setDraft({...draft, taxLegal: {...draft.taxLegal, registrationDetails: e.target.value}})} />
            </div>
            <div>
              <label className={labelClass}>Affiliation Details</label>
              <textarea rows={2} className={inputClass} value={draft.taxLegal.affiliationDetails} onChange={(e) => setDraft({...draft, taxLegal: {...draft.taxLegal, affiliationDetails: e.target.value}})} />
            </div>
            <div>
              <label className={labelClass}>Document Legal Terms</label>
              <textarea rows={2} className={inputClass} value={draft.taxLegal.legalTerms} onChange={(e) => setDraft({...draft, taxLegal: {...draft.taxLegal, legalTerms: e.target.value}})} />
            </div>
            <div>
              <label className={labelClass}>Custom Disclaimers</label>
              <textarea rows={2} className={inputClass} value={draft.taxLegal.customDisclaimer} onChange={(e) => setDraft({...draft, taxLegal: {...draft.taxLegal, customDisclaimer: e.target.value}})} />
            </div>
          </div>
        </div>
      )}

      {/* 4. Banking & Payments */}
      {tab === 'banking' && (
        <div className={`${cardClass} space-y-5`}>
          {!canAccessBanking ? (
            <div className="flex items-center gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
              <Lock className="h-5 w-5 shrink-0" />
              Sensitive bank and payment configuration is restricted to authorized administrators and accountants.
            </div>
          ) : (
            <>
              <div className="grid gap-4 lg:grid-cols-3">
                <div className="grid gap-3 md:grid-cols-2 lg:col-span-2">
                  <div>
                    <label className={labelClass}>Bank Name</label>
                    <input className={inputClass} value={draft.banking.bankName} onChange={(e) => setDraft({...draft, banking: {...draft.banking, bankName: e.target.value}})} />
                  </div>
                  <div>
                    <label className={labelClass}>Account Holder Name</label>
                    <input className={inputClass} value={draft.banking.accountHolder} onChange={(e) => setDraft({...draft, banking: {...draft.banking, accountHolder: e.target.value}})} />
                  </div>
                  <div>
                    <label className={labelClass}>Account Number</label>
                    <input className={`${inputClass} font-mono`} value={draft.banking.accountNumber} onChange={(e) => setDraft({...draft, banking: {...draft.banking, accountNumber: e.target.value}})} />
                  </div>
                  <div>
                    <label className={labelClass}>IFSC Code</label>
                    <input className={`${inputClass} font-mono`} value={draft.banking.ifscCode} onChange={(e) => setDraft({...draft, banking: {...draft.banking, ifscCode: e.target.value.toUpperCase()}})} />
                  </div>
                  <div>
                    <label className={labelClass}>Branch Name</label>
                    <input className={inputClass} value={draft.banking.branchName} onChange={(e) => setDraft({...draft, banking: {...draft.banking, branchName: e.target.value}})} />
                  </div>
                  <div>
                    <label className={labelClass}>Account Type</label>
                    <select className={inputClass} value={draft.banking.accountType} onChange={(e) => setDraft({...draft, banking: {...draft.banking, accountType: e.target.value as 'current' | 'savings' | 'trust'}})}>
                      <option value="trust">Trust Account</option>
                      <option value="current">Current Account</option>
                      <option value="savings">Savings Account</option>
                    </select>
                  </div>
                  <div>
                    <label className={labelClass}>UPI ID</label>
                    <input className={`${inputClass} font-mono`} value={draft.banking.upiId} onChange={(e) => setDraft({...draft, banking: {...draft.banking, upiId: e.target.value}})} />
                  </div>
                  <div>
                    <label className={labelClass}>Payment Display Name</label>
                    <input className={inputClass} value={draft.banking.paymentDisplayName} onChange={(e) => setDraft({...draft, banking: {...draft.banking, paymentDisplayName: e.target.value}})} />
                  </div>
                  <div>
                    <label className={labelClass}>Payment Gateway</label>
                    <select className={inputClass} value={draft.banking.gatewayProvider} onChange={(e) => setDraft({...draft, banking: {...draft.banking, gatewayProvider: e.target.value as BusinessSettings['banking']['gatewayProvider']}})}>
                      <option value="none">Manual UPI / Bank Only</option>
                      <option value="razorpay">Razorpay</option>
                      <option value="cashfree">Cashfree</option>
                      <option value="phonepe">PhonePe PG</option>
                      <option value="stripe">Stripe</option>
                    </select>
                  </div>
                  <div>
                    <label className={labelClass}>Gateway Merchant ID</label>
                    <input className={inputClass} placeholder="Optional identifier" value={draft.banking.gatewayMerchantId} onChange={(e) => setDraft({...draft, banking: {...draft.banking, gatewayMerchantId: e.target.value}})} />
                  </div>
                </div>

                <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-[#dce3ec] bg-[#f3f5f8] p-4 dark:border-[#223859] dark:bg-[#081221]">
                  {draft.banking.upiQrDataUrl ? (
                    <img src={draft.banking.upiQrDataUrl} alt="Custom UPI QR" className="h-36 w-36 rounded-xl border bg-white object-contain p-1" />
                  ) : (
                    <QrCodeCanvas value={`upi://pay?pa=${draft.banking.upiId}&pn=${encodeURIComponent(draft.banking.paymentDisplayName)}&cu=INR`} size={140} label="UPI Payment QR" />
                  )}
                  <label className="cursor-pointer rounded-lg border border-[#dce3ec] bg-white px-3 py-1.5 text-xs font-semibold text-[#0b1f3a] dark:border-[#223859] dark:bg-[#0f1d32] dark:text-white">
                    Upload Custom QR
                    <input type="file" accept="image/*" className="hidden" onChange={(e) => handleImageUpload(e, 'upiQrDataUrl')} />
                  </label>
                  <div className="flex flex-wrap justify-center gap-3 text-xs font-semibold">
                    <label className="flex items-center gap-1.5"><input type="checkbox" className="accent-brand-600" checked={draft.banking.cashEnabled} onChange={(e) => setDraft({...draft, banking: {...draft.banking, cashEnabled: e.target.checked}})} /> Cash</label>
                    <label className="flex items-center gap-1.5"><input type="checkbox" className="accent-brand-600" checked={draft.banking.upiEnabled} onChange={(e) => setDraft({...draft, banking: {...draft.banking, upiEnabled: e.target.checked}})} /> UPI</label>
                    <label className="flex items-center gap-1.5"><input type="checkbox" className="accent-brand-600" checked={draft.banking.onlineEnabled} onChange={(e) => setDraft({...draft, banking: {...draft.banking, onlineEnabled: e.target.checked}})} /> Online</label>
                  </div>
                </div>
              </div>

              <div className="border-t border-[#dce3ec] pt-4 dark:border-[#223859]">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-[#0b1f3a] dark:text-white">Per-Fee-Category Payment Routing</h3>
                  <div className="flex flex-wrap gap-1.5">
                    {(['admission', 'tuition', 'transport', 'exam', 'other'] as FeeCategory[]).map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => addCategoryConfig(cat)}
                        className="rounded-lg border border-[#dce3ec] px-2.5 py-1 text-xs font-semibold capitalize text-[#334e68] hover:border-brand-500 hover:text-brand-700 dark:border-[#223859] dark:text-[#cbd5e1]"
                      >
                        + {cat}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[640px] text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#dce3ec] text-[#627d98] dark:border-[#223859] dark:text-[#94a3b8]">
                        <th className="py-2 pr-3">Category</th>
                        <th className="py-2 pr-3">UPI ID</th>
                        <th className="py-2 pr-3">Account No.</th>
                        <th className="py-2 pr-3">IFSC</th>
                        <th className="py-2">Allowed Modes</th>
                      </tr>
                    </thead>
                    <tbody>
                      {draft.banking.categoryConfigs.map((cfg, idx) => (
                        <tr key={cfg.category} className="border-b border-[#ebf0f5] dark:border-[#162844]">
                          <td className="py-2 pr-3 font-semibold capitalize text-[#0b1f3a] dark:text-white">{cfg.category}</td>
                          <td className="py-2 pr-3"><input className={`${inputClass} py-1 text-xs font-mono`} value={cfg.upiId} onChange={(e) => updateCategoryConfig(idx, {upiId: e.target.value})} /></td>
                          <td className="py-2 pr-3"><input className={`${inputClass} py-1 text-xs font-mono`} value={cfg.accountNumber} onChange={(e) => updateCategoryConfig(idx, {accountNumber: e.target.value})} /></td>
                          <td className="py-2 pr-3"><input className={`${inputClass} py-1 text-xs font-mono`} value={cfg.ifscCode} onChange={(e) => updateCategoryConfig(idx, {ifscCode: e.target.value.toUpperCase()})} /></td>
                          <td className="py-2">
                            <div className="flex gap-2">
                              <label className="flex items-center gap-1"><input type="checkbox" className="accent-brand-600" checked={cfg.cashEnabled} onChange={(e) => updateCategoryConfig(idx, {cashEnabled: e.target.checked})} />Cash</label>
                              <label className="flex items-center gap-1"><input type="checkbox" className="accent-brand-600" checked={cfg.upiEnabled} onChange={(e) => updateCategoryConfig(idx, {upiEnabled: e.target.checked})} />UPI</label>
                              <label className="flex items-center gap-1"><input type="checkbox" className="accent-brand-600" checked={cfg.onlineEnabled} onChange={(e) => updateCategoryConfig(idx, {onlineEnabled: e.target.checked})} />Online</label>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* 5. Numbering */}
      {tab === 'numbering' && (
        <div className={`${cardClass} space-y-4`}>
          <div className="grid gap-4 md:grid-cols-3">
            <div>
              <label className={labelClass}>Receipt Prefix</label>
              <input className={inputClass} value={draft.numbering.receiptPrefix} onChange={(e) => setDraft({...draft, numbering: {...draft.numbering, receiptPrefix: e.target.value}})} />
              <p className="mt-1 font-mono text-xs text-brand-700 dark:text-brand-300">
                Preview: {formatSerialNumber(draft.numbering.receiptPrefix, draft.numbering.nextReceiptSerial, draft.academic.activeSession, draft.numbering.sessionBasedNumbering)}
              </p>
            </div>
            <div>
              <label className={labelClass}>Invoice Prefix</label>
              <input className={inputClass} value={draft.numbering.invoicePrefix} onChange={(e) => setDraft({...draft, numbering: {...draft.numbering, invoicePrefix: e.target.value}})} />
              <p className="mt-1 font-mono text-xs text-brand-700 dark:text-brand-300">
                Preview: {formatSerialNumber(draft.numbering.invoicePrefix, draft.numbering.nextInvoiceSerial, draft.academic.activeSession, draft.numbering.sessionBasedNumbering)}
              </p>
            </div>
            <div>
              <label className={labelClass}>Certificate Prefix</label>
              <input className={inputClass} value={draft.numbering.certificatePrefix} onChange={(e) => setDraft({...draft, numbering: {...draft.numbering, certificatePrefix: e.target.value}})} />
              <p className="mt-1 font-mono text-xs text-brand-700 dark:text-brand-300">
                Preview: {formatSerialNumber(draft.numbering.certificatePrefix, draft.numbering.nextCertificateSerial, draft.academic.activeSession, draft.numbering.sessionBasedNumbering)}
              </p>
            </div>
            <div>
              <label className={labelClass}>Admission Number Format</label>
              <input className={`${inputClass} font-mono`} value={draft.numbering.admissionFormat} onChange={(e) => setDraft({...draft, numbering: {...draft.numbering, admissionFormat: e.target.value}})} />
            </div>
            <div>
              <label className={labelClass}>Roll Number Format</label>
              <input className={`${inputClass} font-mono`} value={draft.numbering.rollFormat} onChange={(e) => setDraft({...draft, numbering: {...draft.numbering, rollFormat: e.target.value}})} />
            </div>
            <label className="flex items-center gap-2 self-end rounded-lg border border-[#dce3ec] bg-[#f3f5f8] px-3 py-2 text-xs font-semibold dark:border-[#223859] dark:bg-[#081221]">
              <input
                type="checkbox"
                className="accent-brand-600"
                checked={draft.numbering.sessionBasedNumbering}
                onChange={(e) => setDraft({...draft, numbering: {...draft.numbering, sessionBasedNumbering: e.target.checked}})}
              />
              Session-based automatic numbering
            </label>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className={labelClass}>Custom Document Footer</label>
              <input className={inputClass} value={draft.numbering.customFooter} onChange={(e) => setDraft({...draft, numbering: {...draft.numbering, customFooter: e.target.value}})} />
            </div>
            <div>
              <label className={labelClass}>Terms and Conditions</label>
              <input className={inputClass} value={draft.numbering.termsAndConditions} onChange={(e) => setDraft({...draft, numbering: {...draft.numbering, termsAndConditions: e.target.value}})} />
            </div>
          </div>
        </div>
      )}

      {/* 6. Academic Configuration */}
      {tab === 'academic' && (
        <div className={`${cardClass} grid gap-4 md:grid-cols-2 lg:grid-cols-3`}>
          <div>
            <label className={labelClass}>Active Academic Session</label>
            <input className={inputClass} value={draft.academic.activeSession} onChange={(e) => setDraft({...draft, academic: {...draft.academic, activeSession: e.target.value}})} />
          </div>
          <div>
            <label className={labelClass}>Grading System</label>
            <select
              className={inputClass}
              value={draft.academic.gradingSystem}
              onChange={(e) => setDraft({...draft, academic: {...draft.academic, gradingSystem: e.target.value as BusinessSettings['academic']['gradingSystem']}})}
            >
              <option value="percentage_letter">Percentage & Letter Grades (A+ to F)</option>
              <option value="cbse_9_point">CBSE 9-Point Scale</option>
              <option value="gpa_10">10-Point GPA (College/University)</option>
              <option value="pass_fail">Pass / Fail Competency</option>
            </select>
          </div>
          <div>
            <label className={labelClass}>Period Timings</label>
            <input className={inputClass} value={draft.academic.periodTimings} onChange={(e) => setDraft({...draft, academic: {...draft.academic, periodTimings: e.target.value}})} />
          </div>
          <div>
            <label className={labelClass}>Terms / Semesters (comma-separated)</label>
            <input className={inputClass} value={draft.academic.terms.join(', ')} onChange={(e) => setDraft({...draft, academic: {...draft.academic, terms: e.target.value.split(',').map((s) => s.trim()).filter(Boolean)}})} />
          </div>
          <div>
            <label className={labelClass}>Classes (comma-separated)</label>
            <input className={inputClass} value={draft.academic.classes.join(', ')} onChange={(e) => setDraft({...draft, academic: {...draft.academic, classes: e.target.value.split(',').map((s) => s.trim()).filter(Boolean)}})} />
          </div>
          <div>
            <label className={labelClass}>Sections (comma-separated)</label>
            <input className={inputClass} value={draft.academic.sections.join(', ')} onChange={(e) => setDraft({...draft, academic: {...draft.academic, sections: e.target.value.split(',').map((s) => s.trim()).filter(Boolean)}})} />
          </div>
          <div className="md:col-span-2">
            <label className={labelClass}>Subjects Catalog (comma-separated)</label>
            <input className={inputClass} value={draft.academic.subjects.join(', ')} onChange={(e) => setDraft({...draft, academic: {...draft.academic, subjects: e.target.value.split(',').map((s) => s.trim()).filter(Boolean)}})} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Min Attendance %</label>
              <input type="number" className={`${inputClass} tabular-nums`} value={draft.academic.minAttendancePercent} onChange={(e) => setDraft({...draft, academic: {...draft.academic, minAttendancePercent: Number(e.target.value)}})} />
            </div>
            <div>
              <label className={labelClass}>Promotion Min %</label>
              <input type="number" className={`${inputClass} tabular-nums`} value={draft.academic.promotionMinPercent} onChange={(e) => setDraft({...draft, academic: {...draft.academic, promotionMinPercent: Number(e.target.value)}})} />
            </div>
          </div>
          <div className="md:col-span-2">
            <label className={labelClass}>Exam Types</label>
            <input className={inputClass} value={draft.academic.examTypes.join(', ')} onChange={(e) => setDraft({...draft, academic: {...draft.academic, examTypes: e.target.value.split(',').map((s) => s.trim()).filter(Boolean)}})} />
          </div>
          <div>
            <label className={labelClass}>Holidays Calendar</label>
            <input className={inputClass} value={draft.academic.holidays.join(', ')} onChange={(e) => setDraft({...draft, academic: {...draft.academic, holidays: e.target.value.split(',').map((s) => s.trim()).filter(Boolean)}})} />
          </div>
        </div>
      )}

      {/* 7. Branding */}
      {tab === 'branding' && (
        <div className={`${cardClass} grid gap-4 md:grid-cols-2`}>
          <div>
            <label className={labelClass}>Primary Color (Navy Default)</label>
            <div className="flex items-center gap-2">
              <input type="color" value={draft.branding.primaryColor} onChange={(e) => setDraft({...draft, branding: {...draft.branding, primaryColor: e.target.value}})} className="h-10 w-12 cursor-pointer rounded border border-[#dce3ec]" />
              <input className={`${inputClass} font-mono`} value={draft.branding.primaryColor} onChange={(e) => setDraft({...draft, branding: {...draft.branding, primaryColor: e.target.value}})} />
            </div>
          </div>
          <div>
            <label className={labelClass}>Accent Color (Teal Default)</label>
            <div className="flex items-center gap-2">
              <input type="color" value={draft.branding.secondaryColor} onChange={(e) => setDraft({...draft, branding: {...draft.branding, secondaryColor: e.target.value}})} className="h-10 w-12 cursor-pointer rounded border border-[#dce3ec]" />
              <input className={`${inputClass} font-mono`} value={draft.branding.secondaryColor} onChange={(e) => setDraft({...draft, branding: {...draft.branding, secondaryColor: e.target.value}})} />
            </div>
          </div>
          <div>
            <label className={labelClass}>Custom Login Headline</label>
            <input className={inputClass} value={draft.branding.loginHeadline} onChange={(e) => setDraft({...draft, branding: {...draft.branding, loginHeadline: e.target.value}})} />
          </div>
          <div>
            <label className={labelClass}>Dashboard Tagline</label>
            <input className={inputClass} value={draft.branding.dashboardTagline} onChange={(e) => setDraft({...draft, branding: {...draft.branding, dashboardTagline: e.target.value}})} />
          </div>
          <div className="md:col-span-2 flex flex-wrap items-center gap-3 pt-2">
            <span className="text-xs font-semibold text-[#334e68] dark:text-[#cbd5e1]">Workspace Appearance:</span>
            <button type="button" onClick={() => onApplyTheme('light')} className="rounded-lg border border-[#dce3ec] bg-white px-3 py-1.5 text-xs font-semibold text-[#0b1f3a]">Light Mode</button>
            <button type="button" onClick={() => onApplyTheme('dark')} className="rounded-lg border border-[#223859] bg-[#081221] px-3 py-1.5 text-xs font-semibold text-white">Dark Navy Mode</button>
          </div>
        </div>
      )}

      {/* 8. Staff Permissions */}
      {tab === 'permissions' && (
        <div className={`${cardClass} overflow-x-auto`}>
          <p className="mb-3 text-xs text-[#627d98] dark:text-[#94a3b8]">
            Granular permission matrix controlling module access for each institution staff role. Super Admin and School Admin retain full governance.
          </p>
          <table className="w-full min-w-[600px] text-left text-sm">
            <thead>
              <tr className="border-b border-[#dce3ec] text-xs uppercase text-[#627d98] dark:border-[#223859] dark:text-[#94a3b8]">
                <th className="py-2.5 pr-4">Capability</th>
                {ROLE_COLS.map((r) => (
                  <th key={r} className="py-2.5 px-3 text-center capitalize">{r}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {PERMISSION_LABELS.map((perm) => (
                <tr key={perm.key} className="border-b border-[#ebf0f5] dark:border-[#162844]">
                  <td className="py-2.5 pr-4 font-medium text-[#0b1f3a] dark:text-white">{perm.label}</td>
                  {ROLE_COLS.map((role) => (
                    <td key={role} className="py-2.5 px-3 text-center">
                      <input
                        type="checkbox"
                        disabled={!canEditAll}
                        className="h-4 w-4 accent-brand-600"
                        checked={Boolean(draft.permissions[role][perm.key])}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            permissions: {
                              ...prev.permissions,
                              [role]: {...prev.permissions[role], [perm.key]: e.target.checked},
                            },
                          }))
                        }
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* 9. Backup & Sync */}
      {tab === 'backup' && (
        <div className={`${cardClass} space-y-4`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-[#0b1f3a] dark:text-white">Data Backups, Restore & Offline Sync</h3>
              <p className="text-xs text-[#627d98] dark:text-[#94a3b8]">
                Last synced: {new Date(draft.backup.lastSyncedAt).toLocaleString()}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={onCreateBackup}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0b1f3a] px-3 py-2 text-xs font-semibold text-white dark:bg-brand-600"
              >
                <RefreshCw className="h-3.5 w-3.5" /> Create Snapshot
              </button>
              <button
                type="button"
                onClick={onExportBackupJson}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#dce3ec] bg-white px-3 py-2 text-xs font-semibold text-[#0b1f3a] dark:border-[#223859] dark:bg-[#081221] dark:text-white"
              >
                <Download className="h-3.5 w-3.5" /> Export JSON
              </button>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#dce3ec] bg-white px-3 py-2 text-xs font-semibold text-[#0b1f3a] dark:border-[#223859] dark:bg-[#081221] dark:text-white">
                <Upload className="h-3.5 w-3.5" /> Import JSON
                <input
                  type="file"
                  accept="application/json"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    f.text().then(onRestoreBackupJson);
                  }}
                />
              </label>
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-3">
            <label className="flex items-center justify-between rounded-xl border border-[#dce3ec] bg-[#f3f5f8] p-3 text-xs font-semibold dark:border-[#223859] dark:bg-[#081221]">
              Auto Backup Enabled
              <input type="checkbox" className="accent-brand-600" checked={draft.backup.autoBackupEnabled} onChange={(e) => setDraft({...draft, backup: {...draft.backup, autoBackupEnabled: e.target.checked}})} />
            </label>
            <select className={inputClass} value={draft.backup.frequency} onChange={(e) => setDraft({...draft, backup: {...draft.backup, frequency: e.target.value as 'daily' | 'weekly' | 'monthly'}})}>
              <option value="daily">Daily Snapshots</option>
              <option value="weekly">Weekly Snapshots</option>
              <option value="monthly">Monthly Snapshots</option>
            </select>
            <input type="number" className={`${inputClass} tabular-nums`} value={draft.backup.retentionCount} onChange={(e) => setDraft({...draft, backup: {...draft.backup, retentionCount: Number(e.target.value)}})} placeholder="Retention count" />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-left text-xs">
              <thead>
                <tr className="border-b border-[#dce3ec] text-[#627d98] dark:border-[#223859]">
                  <th className="py-2 pr-3">Snapshot</th>
                  <th className="py-2 pr-3">Created</th>
                  <th className="py-2 pr-3">Records</th>
                  <th className="py-2 pr-3">Checksum</th>
                  <th className="py-2">Size</th>
                </tr>
              </thead>
              <tbody>
                {backups.length === 0 ? (
                  <tr><td colSpan={5} className="py-6 text-center text-[#627d98]">No snapshots created yet. Click Create Snapshot above.</td></tr>
                ) : (
                  backups.map((b) => (
                    <tr key={b.id} className="border-b border-[#ebf0f5] dark:border-[#162844] tabular-nums">
                      <td className="py-2 pr-3 font-semibold text-[#0b1f3a] dark:text-white">{b.label}</td>
                      <td className="py-2 pr-3">{new Date(b.createdAt).toLocaleString()}</td>
                      <td className="py-2 pr-3">{b.recordCount}</td>
                      <td className="py-2 pr-3 font-mono text-brand-700 dark:text-brand-300">{b.checksum}</td>
                      <td className="py-2">{b.sizeKb} KB</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
