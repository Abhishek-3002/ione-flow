import {useRef, useState, type ChangeEvent, type PointerEvent} from 'react';
import {
  Copy,
  Download,
  Move,
  Plus,
  Printer,
  RotateCcw,
  Save,
  Trash2,
  Type,
  Table2,
  QrCode,
  Stamp,
  PenTool,
  Minus,
} from 'lucide-react';
import {
  BusinessSettings,
  PDF_TEMPLATE_CATALOG,
  PdfCanvasElement,
  PdfElementType,
  PdfTemplate,
  Student,
} from '../../types/erp';
import {buildDefaultElementsForTemplate, resolveTemplateVariables} from '../../utils/erpLogic';
import {QrCodeCanvas} from '../QrCodeCanvas';
import {BrandLogo} from '../BrandLogo';

interface PdfDesignStudioProps {
  templates: PdfTemplate[];
  businessSettings: BusinessSettings;
  students: Student[];
  onSaveTemplates: (next: PdfTemplate[]) => void;
}

const FONT_OPTIONS: PdfCanvasElement['fontFamily'][] = [
  'Plus Jakarta Sans',
  'DM Sans',
  'Noto Sans Devanagari',
  'JetBrains Mono',
  'Georgia',
];

export function PdfDesignStudio({
  templates,
  businessSettings,
  students,
  onSaveTemplates,
}: PdfDesignStudioProps) {
  const [selectedId, setSelectedId] = useState<string>(templates[0]?.id ?? '');
  const [selectedElId, setSelectedElId] = useState<string>('');
  const [previewStudentId, setPreviewStudentId] = useState<string>(students[0]?.id ?? '');
  const [savedToast, setSavedToast] = useState(false);

  const canvasRef = useRef<HTMLDivElement | null>(null);
  const dragState = useRef<{
    mode: 'move' | 'resize';
    elId: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
  } | null>(null);

  const activeTemplate = templates.find((t) => t.id === selectedId) ?? templates[0];
  const selectedEl = activeTemplate?.elements.find((e) => e.id === selectedElId) ?? null;
  const student = students.find((s) => s.id === previewStudentId) ?? students[0];

  const vars: Record<string, string> = {
    institutionName: businessSettings.identity.displayName || 'ione flow Campus',
    address: `${businessSettings.contact.address}, ${businessSettings.contact.city}`,
    phone: businessSettings.contact.mobile,
    studentName: student?.fullName || 'Aarav Sharma',
    className: student ? `${student.className} - ${student.section}` : 'Class 10 - A',
    admissionNo: student?.admissionNo || 'NPA-2026-001',
    guardianName: student?.guardianName || 'Vikram Sharma',
    teacherName: 'Ananya Verma',
    session: businessSettings.academic.activeSession,
    date: new Date().toISOString().slice(0, 10),
    totalFees: student ? `INR ${student.annualFeeDue.toLocaleString('en-IN')}` : 'INR 32,000',
    upiId: businessSettings.banking.upiId || 'campus@upi',
    qrPayload: `ione-flow|${businessSettings.identity.schoolCode}|${student?.admissionNo || 'DEMO'}`,
  };

  if (!activeTemplate) return null;

  const updateTemplate = (patch: Partial<PdfTemplate>) => {
    const next = templates.map((t) =>
      t.id === activeTemplate.id ? {...t, ...patch, updatedAt: new Date().toISOString().slice(0, 10)} : t
    );
    onSaveTemplates(next);
  };

  const updateElement = (elId: string, patch: Partial<PdfCanvasElement>) => {
    const nextEls = activeTemplate.elements.map((e) => (e.id === elId ? {...e, ...patch} : e));
    updateTemplate({elements: nextEls});
  };

  const addElement = (type: PdfElementType) => {
    const id = `el-${Date.now()}`;
    const defaults: Record<PdfElementType, Partial<PdfCanvasElement>> = {
      heading: {label: 'Custom Heading', content: 'Custom Heading / शीर्षक', width: 60, height: 8, fontSize: 18, bold: true},
      text: {label: 'Custom Text', content: 'Enter English or हिंदी text here', width: 45, height: 8, fontSize: 12},
      field: {label: 'Dynamic Field', content: 'Student: {{studentName}} ({{className}})', width: 52, height: 10, fontSize: 12, bgColor: '#F3F5F8'},
      logo: {label: 'Logo', content: 'Logo', width: 14, height: 12},
      table: {label: 'Data Table', content: 'Particular | Value\nTuition Fee | {{totalFees}}\nSession | {{session}}', width: 80, height: 20, fontSize: 11},
      signature: {label: 'Signature', content: 'Principal Signature', width: 26, height: 13, align: 'center'},
      stamp: {label: 'Official Stamp', content: 'Institution Seal', width: 20, height: 14, align: 'center'},
      qr: {label: 'QR Verification', content: '{{qrPayload}}', width: 16, height: 18, align: 'center'},
      divider: {label: 'Divider Line', content: '', width: 86, height: 2},
    };
    const newEl: PdfCanvasElement = {
      id,
      type,
      label: defaults[type].label || type,
      content: defaults[type].content ?? '',
      x: 10,
      y: 42,
      width: defaults[type].width ?? 36,
      height: defaults[type].height ?? 10,
      fontSize: defaults[type].fontSize ?? 12,
      fontFamily: 'Noto Sans Devanagari',
      color: '#0B1F3A',
      bgColor: defaults[type].bgColor,
      bold: defaults[type].bold ?? false,
      align: defaults[type].align ?? 'left',
    };
    updateTemplate({elements: [...activeTemplate.elements, newEl]});
    setSelectedElId(id);
  };

  const deleteElement = (elId: string) => {
    updateTemplate({elements: activeTemplate.elements.filter((e) => e.id !== elId)});
    if (selectedElId === elId) setSelectedElId('');
  };

  const duplicateTemplate = () => {
    const copy: PdfTemplate = {
      ...activeTemplate,
      id: `tpl-copy-${Date.now()}`,
      name: `${activeTemplate.name} (Copy)`,
      elements: activeTemplate.elements.map((e) => ({...e, id: `${e.id}-c${Math.floor(Math.random() * 999)}`})),
    };
    onSaveTemplates([...templates, copy]);
    setSelectedId(copy.id);
  };

  const restoreDefault = () => {
    const meta = PDF_TEMPLATE_CATALOG.find((c) => c.id === activeTemplate.templateType);
    updateTemplate({
      heading: meta?.label || activeTemplate.heading,
      backgroundColor: '#FFFFFF',
      accentColor: '#0D9488',
      watermarkText: 'OFFICIAL DOCUMENT',
      showWatermark: true,
      elements: buildDefaultElementsForTemplate(activeTemplate.templateType, meta?.label || activeTemplate.heading),
    });
  };

  const handlePointerDown = (e: PointerEvent, el: PdfCanvasElement, mode: 'move' | 'resize') => {
    e.stopPropagation();
    setSelectedElId(el.id);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragState.current = {
      mode,
      elId: el.id,
      startX: e.clientX,
      startY: e.clientY,
      origX: el.x,
      origY: el.y,
      origW: el.width,
      origH: el.height,
    };
  };

  const handlePointerMove = (e: PointerEvent) => {
    if (!dragState.current || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const dxPct = ((e.clientX - dragState.current.startX) / rect.width) * 100;
    const dyPct = ((e.clientY - dragState.current.startY) / rect.height) * 100;
    if (dragState.current.mode === 'move') {
      const nextX = Math.max(0, Math.min(92, Math.round(dragState.current.origX + dxPct)));
      const nextY = Math.max(0, Math.min(92, Math.round(dragState.current.origY + dyPct)));
      updateElement(dragState.current.elId, {x: nextX, y: nextY});
    } else {
      const nextW = Math.max(8, Math.min(96, Math.round(dragState.current.origW + dxPct)));
      const nextH = Math.max(3, Math.min(80, Math.round(dragState.current.origH + dyPct)));
      updateElement(dragState.current.elId, {width: nextW, height: nextH});
    }
  };

  const handlePointerUp = () => {
    dragState.current = null;
  };

  const handleBgUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => updateTemplate({backgroundImageUrl: typeof reader.result === 'string' ? reader.result : undefined});
    reader.readAsDataURL(file);
  };

  const pageAspect =
    activeTemplate.pageSize === 'ID-Card'
      ? 'aspect-[85/54] max-w-[540px] min-h-[290px]'
      : activeTemplate.pageSize === 'Thermal'
      ? 'aspect-[1/1.7] max-w-[340px] min-h-[520px]'
      : activeTemplate.pageSize === 'A5'
      ? 'max-w-[700px] min-h-[470px]'
      : 'max-w-[680px] min-h-[580px]';

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#0b1f3a] dark:text-white">
            PDF Design Studio
          </h1>
          <p className="text-sm text-[#627d98] dark:text-[#94a3b8]">
            Drag, resize, and customize all 15 official document templates in English &amp; हिंदी.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={previewStudentId}
            onChange={(e) => setPreviewStudentId(e.target.value)}
            className="rounded-xl border border-[#dce3ec] bg-white px-3 py-2 text-xs font-semibold text-[#0b1f3a] dark:border-[#223859] dark:bg-[#0f1d32] dark:text-white"
          >
            {students.map((s) => (
              <option key={s.id} value={s.id}>Preview: {s.fullName}</option>
            ))}
          </select>
          <button
            type="button"
            onClick={duplicateTemplate}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#dce3ec] bg-white px-3 py-2 text-xs font-semibold text-[#0b1f3a] hover:border-brand-500 dark:border-[#223859] dark:bg-[#0f1d32] dark:text-white"
          >
            <Copy className="h-3.5 w-3.5" /> Duplicate
          </button>
          <button
            type="button"
            onClick={restoreDefault}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#dce3ec] bg-white px-3 py-2 text-xs font-semibold text-[#0b1f3a] hover:border-brand-500 dark:border-[#223859] dark:bg-[#0f1d32] dark:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset
          </button>
          <button
            type="button"
            onClick={() => {
              onSaveTemplates(templates);
              setSavedToast(true);
              setTimeout(() => setSavedToast(false), 2200);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-brand-500"
          >
            <Save className="h-3.5 w-3.5" /> {savedToast ? 'Saved!' : 'Save Template'}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0b1f3a] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#102a43]"
          >
            <Printer className="h-3.5 w-3.5" /> Print / PDF
          </button>
        </div>
      </div>

      {/* Main 3-column Studio */}
      <div className="grid gap-4 xl:grid-cols-[240px_1fr_290px]">
        {/* Left: 15 Templates list */}
        <aside className="no-print rounded-2xl border border-[#dce3ec] bg-white p-3 dark:border-[#223859] dark:bg-[#0f1d32]">
          <p className="mb-2 px-1 text-xs font-bold uppercase tracking-wider text-[#627d98] dark:text-[#94a3b8]">
            Templates ({templates.length})
          </p>
          <div className="max-h-[600px] space-y-1 overflow-y-auto pr-1">
            {templates.map((tpl) => {
              const active = tpl.id === activeTemplate.id;
              const cat = PDF_TEMPLATE_CATALOG.find((c) => c.id === tpl.templateType)?.category ?? 'Custom';
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(tpl.id);
                    setSelectedElId('');
                  }}
                  className={`flex w-full flex-col rounded-xl px-3 py-2 text-left transition ${
                    active
                      ? 'bg-[#0b1f3a] text-white dark:bg-brand-600'
                      : 'text-[#334e68] hover:bg-[#ebf0f5] dark:text-[#cbd5e1] dark:hover:bg-[#162844]'
                  }`}
                >
                  <span className="truncate text-xs font-semibold">{tpl.name.replace(/^Default /, '')}</span>
                  <span className={`text-[10px] ${active ? 'text-brand-200' : 'text-[#627d98]'}`}>
                    {cat} · {tpl.pageSize}
                  </span>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Center: Drag & Drop Canvas */}
        <div className="space-y-3">
          {/* Quick add element bar */}
          <div className="no-print flex flex-wrap items-center gap-1.5 rounded-xl border border-[#dce3ec] bg-white px-3 py-2 dark:border-[#223859] dark:bg-[#0f1d32]">
            <span className="mr-1 text-xs font-semibold text-[#627d98]">Add:</span>
            <button type="button" onClick={() => addElement('heading')} className="inline-flex items-center gap-1 rounded-lg bg-[#ebf0f5] px-2.5 py-1 text-xs font-semibold text-[#0b1f3a] hover:bg-brand-100 dark:bg-[#162844] dark:text-white"><Plus className="h-3 w-3" />Heading</button>
            <button type="button" onClick={() => addElement('text')} className="inline-flex items-center gap-1 rounded-lg bg-[#ebf0f5] px-2.5 py-1 text-xs font-semibold text-[#0b1f3a] hover:bg-brand-100 dark:bg-[#162844] dark:text-white"><Type className="h-3 w-3" />Text</button>
            <button type="button" onClick={() => addElement('table')} className="inline-flex items-center gap-1 rounded-lg bg-[#ebf0f5] px-2.5 py-1 text-xs font-semibold text-[#0b1f3a] hover:bg-brand-100 dark:bg-[#162844] dark:text-white"><Table2 className="h-3 w-3" />Table</button>
            <button type="button" onClick={() => addElement('qr')} className="inline-flex items-center gap-1 rounded-lg bg-[#ebf0f5] px-2.5 py-1 text-xs font-semibold text-[#0b1f3a] hover:bg-brand-100 dark:bg-[#162844] dark:text-white"><QrCode className="h-3 w-3" />QR</button>
            <button type="button" onClick={() => addElement('stamp')} className="inline-flex items-center gap-1 rounded-lg bg-[#ebf0f5] px-2.5 py-1 text-xs font-semibold text-[#0b1f3a] hover:bg-brand-100 dark:bg-[#162844] dark:text-white"><Stamp className="h-3 w-3" />Stamp</button>
            <button type="button" onClick={() => addElement('signature')} className="inline-flex items-center gap-1 rounded-lg bg-[#ebf0f5] px-2.5 py-1 text-xs font-semibold text-[#0b1f3a] hover:bg-brand-100 dark:bg-[#162844] dark:text-white"><PenTool className="h-3 w-3" />Sign</button>
            <button type="button" onClick={() => addElement('divider')} className="inline-flex items-center gap-1 rounded-lg bg-[#ebf0f5] px-2.5 py-1 text-xs font-semibold text-[#0b1f3a] hover:bg-brand-100 dark:bg-[#162844] dark:text-white"><Minus className="h-3 w-3" />Line</button>
          </div>

          <div className="flex justify-center overflow-x-auto rounded-2xl border border-[#dce3ec] bg-[#e2e8f0] p-4 dark:border-[#223859] dark:bg-[#081221]">
            <div
              ref={canvasRef}
              onClick={() => setSelectedElId('')}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              className={`print-only-surface relative w-full ${pageAspect} overflow-hidden rounded-lg border border-slate-300 shadow-lg select-none`}
              style={{
                backgroundColor: activeTemplate.backgroundColor,
                backgroundImage: activeTemplate.backgroundImageUrl ? `url(${activeTemplate.backgroundImageUrl})` : undefined,
                backgroundSize: 'cover',
                backgroundPosition: 'center',
                padding: `${activeTemplate.marginPx}px`,
              }}
            >
              {/* Watermark */}
              {activeTemplate.showWatermark && activeTemplate.watermarkText && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <span className="-rotate-25 text-3xl font-extrabold tracking-[0.22em] text-slate-900/5 sm:text-4xl">
                    {activeTemplate.watermarkText}
                  </span>
                </div>
              )}

              {/* Header / Footer micro strips */}
              <div className="pointer-events-none absolute inset-x-3 top-1 flex justify-between text-[9px] text-slate-400">
                <span>{activeTemplate.headerText}</span>
                <span>{activeTemplate.pageSize}</span>
              </div>
              <div className="pointer-events-none absolute inset-x-3 bottom-1 text-center text-[9px] text-slate-500">
                {activeTemplate.footerText}
              </div>

              {/* Draggable Elements */}
              {activeTemplate.elements.map((el) => {
                if (el.type === 'logo' && !activeTemplate.showLogo) return null;
                if (el.type === 'stamp' && !activeTemplate.showStamp) return null;
                if (el.type === 'signature' && !activeTemplate.showSignature) return null;
                if (el.type === 'qr' && !activeTemplate.showQrCode) return null;

                const isSel = el.id === selectedElId;
                const resolved = resolveTemplateVariables(el.content, vars);
                return (
                  <div
                    key={el.id}
                    onPointerDown={(e) => handlePointerDown(e, el, 'move')}
                    style={{
                      left: `${el.x}%`,
                      top: `${el.y}%`,
                      width: `${el.width}%`,
                      height: `${el.height}%`,
                      fontFamily: el.fontFamily,
                      fontSize: `${el.fontSize}px`,
                      color: el.color,
                      backgroundColor: el.bgColor || 'transparent',
                      fontWeight: el.bold ? 700 : 400,
                      textAlign: el.align,
                    }}
                    className={`group absolute flex cursor-move flex-col justify-center overflow-hidden rounded transition ${
                      isSel ? 'z-20 ring-2 ring-brand-500 ring-offset-1' : 'z-10 hover:ring-1 hover:ring-brand-400/70'
                    }`}
                  >
                    {el.type === 'divider' && (
                      <div className="w-full" style={{height: '3px', backgroundColor: activeTemplate.accentColor}} />
                    )}
                    {el.type === 'logo' && (
                      <div className="flex h-full w-full items-center justify-center p-0.5">
                        {businessSettings.identity.logoDataUrl ? (
                          <img src={businessSettings.identity.logoDataUrl} alt="Logo" className="max-h-full max-w-full object-contain" />
                        ) : (
                          <BrandLogo variant="mark" size="md" />
                        )}
                      </div>
                    )}
                    {el.type === 'qr' && (
                      <div className="flex h-full w-full items-center justify-center">
                        <QrCodeCanvas value={resolved} size={76} label="Document Verify QR" />
                      </div>
                    )}
                    {el.type === 'stamp' && (
                      <div className="flex h-full w-full items-center justify-center rounded-full border-2 border-dashed border-brand-600/60 p-1 text-[10px] font-bold uppercase text-brand-700">
                        {businessSettings.identity.stampDataUrl ? (
                          <img src={businessSettings.identity.stampDataUrl} alt="Stamp" className="max-h-full max-w-full object-contain" />
                        ) : (
                          resolved
                        )}
                      </div>
                    )}
                    {el.type === 'signature' && (
                      <div className="flex h-full w-full flex-col items-center justify-end p-1">
                        {businessSettings.identity.authorizedSignatureDataUrl && (
                          <img src={businessSettings.identity.authorizedSignatureDataUrl} alt="Signature" className="mb-0.5 max-h-9 object-contain" />
                        )}
                        <div className="w-full border-t border-slate-400 pt-0.5 text-[10px] font-semibold">{resolved}</div>
                      </div>
                    )}
                    {el.type === 'table' && (
                      <table className="h-full w-full border-collapse text-[10px]">
                        <tbody>
                          {resolved.split('\n').map((line, i) => {
                            const cells = line.split('|').map((c) => c.trim());
                            return (
                              <tr key={i} className={i === 0 ? 'bg-[#0b1f3a] font-bold text-white' : i % 2 === 0 ? 'bg-slate-50' : ''}>
                                {cells.map((cell, ci) => (
                                  <td key={ci} className="border border-slate-300 px-1.5 py-0.5">{cell}</td>
                                ))}
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    )}
                    {(el.type === 'heading' || el.type === 'text' || el.type === 'field') && (
                      <div className="whitespace-pre-line px-1.5 leading-snug">{resolved}</div>
                    )}

                    {/* Corner Resize Handle */}
                    {isSel && (
                      <div
                        onPointerDown={(e) => handlePointerDown(e, el, 'resize')}
                        title="Drag to resize"
                        className="no-print absolute right-0 bottom-0 h-3.5 w-3.5 cursor-nwse-resize rounded-tl bg-brand-600"
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </div>
          <p className="no-print flex items-center justify-center gap-1.5 text-xs text-[#627d98]">
            <Move className="h-3.5 w-3.5" /> Drag any block to reposition. Select a block and drag its bottom-right teal handle to resize.
          </p>
        </div>

        {/* Right: Inspector */}
        <aside className="no-print space-y-4 rounded-2xl border border-[#dce3ec] bg-white p-4 dark:border-[#223859] dark:bg-[#0f1d32]">
          <div>
            <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-[#627d98]">Document Settings</h3>
            <div className="space-y-2.5 text-xs">
              <div>
                <label className="mb-1 block font-semibold text-[#334e68] dark:text-[#cbd5e1]">Template Name</label>
                <input
                  className="w-full rounded-lg border border-[#dce3ec] px-2.5 py-1.5 dark:border-[#223859] dark:bg-[#081221]"
                  value={activeTemplate.name}
                  onChange={(e) => updateTemplate({name: e.target.value})}
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block font-semibold text-[#334e68] dark:text-[#cbd5e1]">Page Size</label>
                  <select
                    className="w-full rounded-lg border border-[#dce3ec] px-2 py-1.5 dark:border-[#223859] dark:bg-[#081221]"
                    value={activeTemplate.pageSize}
                    onChange={(e) => updateTemplate({pageSize: e.target.value as PdfTemplate['pageSize']})}
                  >
                    <option value="A4">A4</option>
                    <option value="A5">A5</option>
                    <option value="ID-Card">ID-Card</option>
                    <option value="Thermal">Thermal</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-[#334e68] dark:text-[#cbd5e1]">Margin (px)</label>
                  <input
                    type="number"
                    className="w-full rounded-lg border border-[#dce3ec] px-2 py-1.5 tabular-nums dark:border-[#223859] dark:bg-[#081221]"
                    value={activeTemplate.marginPx}
                    onChange={(e) => updateTemplate({marginPx: Number(e.target.value)})}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block font-semibold text-[#334e68] dark:text-[#cbd5e1]">Background</label>
                  <input type="color" value={activeTemplate.backgroundColor} onChange={(e) => updateTemplate({backgroundColor: e.target.value})} className="h-8 w-full cursor-pointer rounded border border-[#dce3ec]" />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-[#334e68] dark:text-[#cbd5e1]">Accent</label>
                  <input type="color" value={activeTemplate.accentColor} onChange={(e) => updateTemplate({accentColor: e.target.value})} className="h-8 w-full cursor-pointer rounded border border-[#dce3ec]" />
                </div>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#334e68] dark:text-[#cbd5e1]">Watermark Text</label>
                <input
                  className="w-full rounded-lg border border-[#dce3ec] px-2.5 py-1.5 dark:border-[#223859] dark:bg-[#081221]"
                  value={activeTemplate.watermarkText}
                  onChange={(e) => updateTemplate({watermarkText: e.target.value})}
                />
              </div>
              <label className="flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-dashed border-[#cbd5e1] py-1.5 font-semibold text-[#334e68] hover:border-brand-500 dark:border-[#223859] dark:text-[#cbd5e1]">
                <Download className="h-3.5 w-3.5" /> Background Image
                <input type="file" accept="image/*" className="hidden" onChange={handleBgUpload} />
              </label>
              <div className="grid grid-cols-2 gap-1.5 pt-1 font-semibold">
                <label className="flex items-center gap-1.5"><input type="checkbox" className="accent-brand-600" checked={activeTemplate.showWatermark} onChange={(e) => updateTemplate({showWatermark: e.target.checked})} />Watermark</label>
                <label className="flex items-center gap-1.5"><input type="checkbox" className="accent-brand-600" checked={activeTemplate.showLogo} onChange={(e) => updateTemplate({showLogo: e.target.checked})} />Logo</label>
                <label className="flex items-center gap-1.5"><input type="checkbox" className="accent-brand-600" checked={activeTemplate.showStamp} onChange={(e) => updateTemplate({showStamp: e.target.checked})} />Stamp</label>
                <label className="flex items-center gap-1.5"><input type="checkbox" className="accent-brand-600" checked={activeTemplate.showSignature} onChange={(e) => updateTemplate({showSignature: e.target.checked})} />Signature</label>
                <label className="flex items-center gap-1.5"><input type="checkbox" className="accent-brand-600" checked={activeTemplate.showQrCode} onChange={(e) => updateTemplate({showQrCode: e.target.checked})} />QR Code</label>
              </div>
            </div>
          </div>

          <div className="border-t border-[#dce3ec] pt-3 dark:border-[#223859]">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#627d98]">Element Inspector</h3>
              {selectedEl && (
                <button
                  type="button"
                  onClick={() => deleteElement(selectedEl.id)}
                  className="rounded p-1 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                  title="Remove element"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            {!selectedEl ? (
              <p className="text-xs text-[#627d98]">Click any block on the canvas to edit text, Hindi/English font, colors, or size.</p>
            ) : (
              <div className="space-y-2.5 text-xs">
                <div>
                  <label className="mb-1 block font-semibold text-[#334e68] dark:text-[#cbd5e1]">Content (supports {'{{studentName}}'}, Hindi)</label>
                  <textarea
                    rows={3}
                    className="font-hindi w-full rounded-lg border border-[#dce3ec] px-2.5 py-1.5 dark:border-[#223859] dark:bg-[#081221]"
                    value={selectedEl.content}
                    onChange={(e) => updateElement(selectedEl.id, {content: e.target.value})}
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-[#334e68] dark:text-[#cbd5e1]">Font Family</label>
                  <select
                    className="w-full rounded-lg border border-[#dce3ec] px-2 py-1.5 dark:border-[#223859] dark:bg-[#081221]"
                    value={selectedEl.fontFamily}
                    onChange={(e) => updateElement(selectedEl.id, {fontFamily: e.target.value as PdfCanvasElement['fontFamily']})}
                  >
                    {FONT_OPTIONS.map((f) => <option key={f} value={f}>{f}</option>)}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block font-semibold text-[#334e68] dark:text-[#cbd5e1]">Size (px)</label>
                    <input type="number" className="w-full rounded-lg border border-[#dce3ec] px-2 py-1.5 tabular-nums dark:border-[#223859] dark:bg-[#081221]" value={selectedEl.fontSize} onChange={(e) => updateElement(selectedEl.id, {fontSize: Number(e.target.value)})} />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-[#334e68] dark:text-[#cbd5e1]">Align</label>
                    <select className="w-full rounded-lg border border-[#dce3ec] px-2 py-1.5 dark:border-[#223859] dark:bg-[#081221]" value={selectedEl.align} onChange={(e) => updateElement(selectedEl.id, {align: e.target.value as 'left' | 'center' | 'right'})}>
                      <option value="left">Left</option>
                      <option value="center">Center</option>
                      <option value="right">Right</option>
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block font-semibold text-[#334e68] dark:text-[#cbd5e1]">Text Color</label>
                    <input type="color" value={selectedEl.color} onChange={(e) => updateElement(selectedEl.id, {color: e.target.value})} className="h-8 w-full cursor-pointer rounded border border-[#dce3ec]" />
                  </div>
                  <label className="flex items-center gap-1.5 self-end pb-1.5 font-semibold">
                    <input type="checkbox" className="accent-brand-600" checked={Boolean(selectedEl.bold)} onChange={(e) => updateElement(selectedEl.id, {bold: e.target.checked})} />
                    Bold
                  </label>
                </div>
                <div className="grid grid-cols-4 gap-1.5 tabular-nums">
                  <div><span className="text-[10px] text-[#627d98]">X%</span><input type="number" className="w-full rounded border border-[#dce3ec] px-1 py-1 dark:border-[#223859] dark:bg-[#081221]" value={selectedEl.x} onChange={(e) => updateElement(selectedEl.id, {x: Number(e.target.value)})} /></div>
                  <div><span className="text-[10px] text-[#627d98]">Y%</span><input type="number" className="w-full rounded border border-[#dce3ec] px-1 py-1 dark:border-[#223859] dark:bg-[#081221]" value={selectedEl.y} onChange={(e) => updateElement(selectedEl.id, {y: Number(e.target.value)})} /></div>
                  <div><span className="text-[10px] text-[#627d98]">W%</span><input type="number" className="w-full rounded border border-[#dce3ec] px-1 py-1 dark:border-[#223859] dark:bg-[#081221]" value={selectedEl.width} onChange={(e) => updateElement(selectedEl.id, {width: Number(e.target.value)})} /></div>
                  <div><span className="text-[10px] text-[#627d98]">H%</span><input type="number" className="w-full rounded border border-[#dce3ec] px-1 py-1 dark:border-[#223859] dark:bg-[#081221]" value={selectedEl.height} onChange={(e) => updateElement(selectedEl.id, {height: Number(e.target.value)})} /></div>
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
