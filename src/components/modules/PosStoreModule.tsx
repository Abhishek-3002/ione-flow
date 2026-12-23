import React, {useMemo, useState} from 'react';
import {
  AlertTriangle,
  ArrowDownToLine,
  ArrowUpFromLine,
  Barcode,
  Minus,
  Package,
  Plus,
  Printer,
  ReceiptIndianRupee,
  RotateCcw,
  Search,
  ShoppingCart,
  Store,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import {
  BusinessSettings,
  Institution,
  PosBill,
  PosCounterSession,
  PosPaymentMethod,
  PosPaymentSplit,
  PurchaseInvoice,
  StockMovement,
  StoreCategory,
  StoreProduct,
  StoreSupplier,
  Student,
} from '../../types/erp';
import {calculatePosBillTotals, formatCurrencyINR, PosCartInput} from '../../utils/erpLogic';

interface PosStoreModuleProps {
  institution: Institution;
  businessSettings: BusinessSettings;
  actorName: string;
  students: Student[];
  products: StoreProduct[];
  suppliers: StoreSupplier[];
  purchaseInvoices: PurchaseInvoice[];
  stockMovements: StockMovement[];
  bills: PosBill[];
  counterSessions: PosCounterSession[];
  onSaveProduct: (product: StoreProduct) => void;
  onAdjustStock: (productId: string, delta: number, movementType: StockMovement['movementType'], note: string, refId?: string) => void;
  onSaveSupplier: (supplier: StoreSupplier) => void;
  onRecordPurchase: (invoice: PurchaseInvoice) => void;
  onCompleteSale: (bill: PosBill) => void;
  onRefundOrCancelBill: (billId: string, action: 'refunded' | 'cancelled', reason: string) => void;
  onOpenCounter: (openingCash: number, notes: string) => void;
  onCloseCounter: (sessionId: string, countedCash: number, notes: string) => void;
}

const STORE_CATEGORIES: StoreCategory[] = [
  'Uniforms',
  'Books & Notebooks',
  'Stationery',
  'ID Cards & Accessories',
  'Lab & Practical Kits',
  'Sports Goods',
  'Fees & Services',
];

const PAYMENT_METHODS: {id: PosPaymentMethod; label: string}[] = [
  {id: 'cash', label: 'Cash'},
  {id: 'upi', label: 'UPI'},
  {id: 'card', label: 'Card'},
  {id: 'bank_transfer', label: 'Bank'},
  {id: 'cheque', label: 'Cheque'},
];

export function PosStoreModule({
  institution,
  businessSettings,
  actorName,
  students,
  products,
  suppliers,
  purchaseInvoices,
  stockMovements,
  bills,
  counterSessions,
  onSaveProduct,
  onAdjustStock,
  onSaveSupplier,
  onRecordPurchase,
  onCompleteSale,
  onRefundOrCancelBill,
  onOpenCounter,
  onCloseCounter,
}: PosStoreModuleProps) {
  const [tab, setTab] = useState<'pos' | 'catalog' | 'purchases' | 'bills'>('pos');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [toast, setToast] = useState('');

  // POS Cart State
  const [cart, setCart] = useState<PosCartInput[]>([]);
  const [customerType, setCustomerType] = useState<'student' | 'parent' | 'walk_in'>('student');
  const [selectedStudentId, setSelectedStudentId] = useState<string>(students[0]?.id ?? '');
  const [walkInName, setWalkInName] = useState('');
  const [walkInPhone, setWalkInPhone] = useState('');
  const [billDiscount, setBillDiscount] = useState(0);
  const [gstEnabled, setGstEnabled] = useState(Boolean(businessSettings.taxLegal.gstApplicable));
  const [gstInclusive, setGstInclusive] = useState(false);
  const [interStateGst, setInterStateGst] = useState(false);
  const [splitPayments, setSplitPayments] = useState<PosPaymentSplit[]>([{method: 'cash', amount: 0}]);
  const [billNote, setBillNote] = useState('');
  const [printBill, setPrintBill] = useState<PosBill | null>(null);
  const [printLayout, setPrintLayout] = useState<'thermal' | 'a4'>('a4');

  // Product editor state
  const [editingProduct, setEditingProduct] = useState<Partial<StoreProduct> | null>(null);
  const [stockModal, setStockModal] = useState<{product: StoreProduct; type: 'stock_in' | 'adjustment'; qty: string; note: string} | null>(null);

  // Supplier & Purchase state
  const [supName, setSupName] = useState('');
  const [supContact, setSupContact] = useState('');
  const [supPhone, setSupPhone] = useState('');
  const [supAddress, setSupAddress] = useState('');
  const [purSupplierId, setPurSupplierId] = useState(suppliers[0]?.id ?? '');
  const [purProductId, setPurProductId] = useState(products.find((p) => p.kind === 'product')?.id ?? '');
  const [purQty, setPurQty] = useState('10');
  const [purCost, setPurCost] = useState('150');
  const [purGstPct, setPurGstPct] = useState('0');
  const [purMode, setPurMode] = useState<PurchaseInvoice['paymentMode']>('bank_transfer');
  const [purPaid, setPurPaid] = useState('');

  // Counter Session state
  const [openCashInput, setOpenCashInput] = useState('2000');
  const [closeCashInput, setCloseCashInput] = useState('');
  const [shiftNote, setShiftNote] = useState('');

  const showNotice = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3200);
  };

  const activeProducts = useMemo(
    () =>
      products.filter((p) => {
        if (!p.active) return false;
        if (categoryFilter !== 'All' && p.category !== categoryFilter) return false;
        const q = searchQuery.trim().toLowerCase();
        if (!q) return true;
        return (
          p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.barcode.toLowerCase().includes(q)
        );
      }),
    [products, categoryFilter, searchQuery]
  );

  const lowStockItems = useMemo(
    () => products.filter((p) => p.active && p.kind === 'product' && p.stockQty <= p.lowStockThreshold),
    [products]
  );

  const totals = useMemo(
    () =>
      calculatePosBillTotals({
        items: cart,
        billDiscountAmount: billDiscount,
        gstEnabled,
        gstInclusive,
        interStateGst,
        payments: splitPayments.filter((p) => p.amount > 0),
      }),
    [cart, billDiscount, gstEnabled, gstInclusive, interStateGst, splitPayments]
  );

  const activeShift = useMemo(
    () => counterSessions.find((s) => s.status === 'open') ?? null,
    [counterSessions]
  );

  const expectedShiftCash = useMemo(() => {
    if (!activeShift) return 0;
    const cashSales = bills
      .filter((b) => b.status !== 'cancelled' && b.status !== 'refunded' && b.createdAt >= activeShift.openedAt)
      .reduce(
        (sum, b) => sum + b.payments.filter((p) => p.method === 'cash').reduce((ps, p) => ps + p.amount, 0),
        0
      );
    return Math.round((activeShift.openingCash + cashSales) * 100) / 100;
  }, [activeShift, bills]);

  const addToCart = (product: StoreProduct) => {
    if (product.kind === 'product' && product.stockQty <= 0) {
      showNotice(`Out of stock: ${product.name}`);
      return;
    }
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.productId === product.id);
      if (idx >= 0) {
        const nextQty = prev[idx].qty + 1;
        if (product.kind === 'product' && nextQty > product.stockQty) {
          showNotice(`Only ${product.stockQty} ${product.unit} available in stock.`);
          return prev;
        }
        return prev.map((item, i) => (i === idx ? {...item, qty: nextQty} : item));
      }
      return [
        ...prev,
        {
          productId: product.id,
          name: product.name,
          sku: product.sku,
          kind: product.kind,
          qty: 1,
          unitPrice: product.sellingPrice,
          discountAmount: 0,
          gstApplicable: product.gstApplicable,
          gstPercent: product.gstPercent,
        },
      ];
    });
  };

  const updateCartQty = (productId: string, delta: number) => {
    const prod = products.find((p) => p.id === productId);
    setCart((prev) =>
      prev
        .map((i) => {
          if (i.productId !== productId) return i;
          const next = i.qty + delta;
          if (prod && prod.kind === 'product' && next > prod.stockQty) {
            showNotice(`Max stock available: ${prod.stockQty}`);
            return i;
          }
          return {...i, qty: next};
        })
        .filter((i) => i.qty > 0)
    );
  };

  const handleBarcodeEnter = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return;
    const exact = products.find(
      (p) => p.active && (p.barcode.toLowerCase() === q || p.sku.toLowerCase() === q)
    );
    if (exact) {
      e.preventDefault();
      addToCart(exact);
      setSearchQuery('');
    }
  };

  const fillFullPayment = (method: PosPaymentMethod) => {
    setSplitPayments([{method, amount: totals.grandTotal}]);
  };

  const handleCheckout = () => {
    if (cart.length === 0) {
      showNotice('Add at least one item to generate a bill.');
      return;
    }
    const stu = students.find((s) => s.id === selectedStudentId);
    const custName =
      customerType === 'walk_in'
        ? walkInName.trim() || 'Walk-in Customer'
        : stu
          ? customerType === 'parent'
            ? `${stu.guardianName} (Parent of ${stu.fullName})`
            : stu.fullName
          : 'Walk-in Customer';
    const nextNum = `POS-${new Date().getFullYear()}-${String(bills.length + 1).padStart(4, '0')}`;
    const cleanPayments = splitPayments.filter((p) => p.amount > 0);
    const finalBill: PosBill = {
      id: `bill-${Date.now()}`,
      institutionId: institution.id,
      billNumber: nextNum,
      customerType,
      customerId: customerType === 'walk_in' ? undefined : stu?.id,
      customerName: custName,
      customerPhone: customerType === 'walk_in' ? walkInPhone.trim() : stu?.guardianPhone,
      customerClass: customerType === 'walk_in' ? undefined : stu ? `${stu.className} - ${stu.section}` : undefined,
      items: totals.items,
      subtotal: totals.subtotal,
      itemDiscountTotal: totals.itemDiscountTotal,
      billDiscountAmount: totals.billDiscountAmount,
      gstInclusive,
      interStateGst,
      taxableAmount: totals.taxableAmount,
      cgstAmount: totals.cgstAmount,
      sgstAmount: totals.sgstAmount,
      igstAmount: totals.igstAmount,
      totalGst: totals.totalGst,
      grandTotal: totals.grandTotal,
      payments: cleanPayments,
      amountPaid: totals.amountPaid,
      balanceDue: totals.balanceDue,
      status: totals.status,
      cashierName: actorName,
      note: billNote.trim() || undefined,
      createdAt: new Date().toISOString(),
    };
    onCompleteSale(finalBill);
    setPrintBill(finalBill);
    setCart([]);
    setBillDiscount(0);
    setBillNote('');
    setSplitPayments([{method: 'cash', amount: 0}]);
    showNotice(`Bill ${finalBill.billNumber} saved, stock updated & posted to Accounting.`);
  };

  const handleSaveProductSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct?.name?.trim()) return;
    const isNew = !editingProduct.id;
    const saved: StoreProduct = {
      id: editingProduct.id || `prod-${Date.now()}`,
      institutionId: institution.id,
      name: editingProduct.name.trim(),
      sku: (editingProduct.sku || `SKU-${Date.now().toString().slice(-4)}`).trim().toUpperCase(),
      barcode: (editingProduct.barcode || `${Date.now()}`).trim(),
      category: (editingProduct.category as StoreCategory) || 'Stationery',
      kind: editingProduct.kind || 'product',
      purchasePrice: Math.max(0, Number(editingProduct.purchasePrice) || 0),
      sellingPrice: Math.max(0, Number(editingProduct.sellingPrice) || 0),
      stockQty: editingProduct.kind === 'service' ? 0 : Math.max(0, Math.round(Number(editingProduct.stockQty) || 0)),
      lowStockThreshold: Math.max(0, Math.round(Number(editingProduct.lowStockThreshold) || 5)),
      unit: (editingProduct.unit || 'pcs').trim(),
      gstApplicable: Boolean(editingProduct.gstApplicable),
      gstPercent: Math.max(0, Number(editingProduct.gstPercent) || 0),
      hsnCode: editingProduct.hsnCode?.trim() || undefined,
      active: true,
      updatedAt: new Date().toISOString().slice(0, 10),
    };
    onSaveProduct(saved);
    setEditingProduct(null);
    showNotice(`${isNew ? 'Added' : 'Updated'} ${saved.name}.`);
  };

  const handleAddSupplier = (e: React.FormEvent) => {
    e.preventDefault();
    if (!supName.trim()) return;
    onSaveSupplier({
      id: `sup-${Date.now()}`,
      institutionId: institution.id,
      name: supName.trim(),
      contactPerson: supContact.trim() || 'Representative',
      phone: supPhone.trim(),
      address: supAddress.trim(),
      createdAt: new Date().toISOString().slice(0, 10),
    });
    setSupName('');
    setSupContact('');
    setSupPhone('');
    setSupAddress('');
    showNotice('Supplier added.');
  };

  const handleRecordPurchaseSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const sup = suppliers.find((s) => s.id === purSupplierId);
    const prod = products.find((p) => p.id === purProductId);
    const qty = Math.max(1, Math.round(Number(purQty) || 0));
    const cost = Math.max(0, Number(purCost) || 0);
    const gstPct = Math.max(0, Number(purGstPct) || 0);
    if (!sup || !prod) return;
    const subtotal = Math.round(qty * cost * 100) / 100;
    const gstAmount = Math.round(((subtotal * gstPct) / 100) * 100) / 100;
    const totalAmount = Math.round((subtotal + gstAmount) * 100) / 100;
    const paidAmount = purPaid.trim() === '' ? totalAmount : Math.min(totalAmount, Math.max(0, Number(purPaid) || 0));
    const invoice: PurchaseInvoice = {
      id: `pinv-${Date.now()}`,
      institutionId: institution.id,
      invoiceNumber: `PUR-${new Date().getFullYear()}-${String(purchaseInvoices.length + 1).padStart(3, '0')}`,
      supplierId: sup.id,
      supplierName: sup.name,
      items: [{productId: prod.id, productName: prod.name, qty, unitCost: cost, gstPercent: gstPct, lineTotal: totalAmount}],
      subtotal,
      gstAmount,
      totalAmount,
      paymentStatus: paidAmount >= totalAmount ? 'paid' : paidAmount > 0 ? 'partial' : 'unpaid',
      paidAmount,
      paymentMode: purMode,
      date: new Date().toISOString().slice(0, 10),
      createdAt: new Date().toISOString(),
    };
    onRecordPurchase(invoice);
    setPurPaid('');
    showNotice(`Purchase ${invoice.invoiceNumber} stocked in (+${qty}) & posted to Accounting.`);
  };

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0b1f3a] dark:text-[#f1f5f9]">
            POS Counter &amp; Offline School Store
          </h1>
          <p className="mt-1 text-xs text-[#5f7a96] dark:text-[#94a3b8]">
            Physical counter billing only (no online parent store ordering). Every sale updates stock &amp; posts balanced entries to Accounting.
          </p>
        </div>
        <div className="flex w-fit max-w-full flex-nowrap gap-1.5 overflow-x-auto rounded-xl border border-blue-100 bg-white/75 p-1 backdrop-blur dark:border-[#223859] dark:bg-[#0f1d32]/75">
          {(
            [
              {id: 'pos', label: 'POS Counter', icon: ShoppingCart},
              {id: 'catalog', label: 'Offline Catalog', icon: Package},
              {id: 'purchases', label: 'Suppliers & Stock-In', icon: Truck},
              {id: 'bills', label: 'Bills & Shift', icon: ReceiptIndianRupee},
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition whitespace-nowrap ${
                  tab === t.id
                    ? 'glass-btn-primary text-white'
                    : 'text-[#334e68] hover:bg-blue-50 dark:text-[#cbd5e1] dark:hover:bg-[#162844]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {toast && (
        <div className="glass-card rounded-xl border-blue-200 bg-blue-50/90 px-4 py-2.5 text-xs font-semibold text-blue-800 dark:bg-blue-950/60 dark:text-blue-200">
          {toast}
        </div>
      )}

      {/* Low Stock Banner */}
      {lowStockItems.length > 0 && (
        <div className="glass-card flex flex-wrap items-center justify-between gap-2 rounded-xl border-amber-200/80 bg-amber-50/75 px-4 py-2.5 text-xs text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
          <div className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="h-4 w-4 text-amber-600" />
            Low Stock Alert ({lowStockItems.length}):{' '}
            <span className="font-normal">
              {lowStockItems.map((i) => `${i.name} (${i.stockQty} left)`).join(', ')}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setTab('purchases')}
            className="font-semibold text-blue-700 hover:underline dark:text-blue-300"
          >
            Restock Now →
          </button>
        </div>
      )}

      {/* TAB 1: POS COUNTER */}
      {tab === 'pos' && (
        <div className="grid gap-6 xl:grid-cols-12">
          {/* Left: Product Picker */}
          <div className="space-y-4 xl:col-span-7">
            <div className="glass-card flex flex-wrap items-center gap-3 rounded-2xl p-4">
              <div className="relative min-w-[220px] flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#5f7a96]" />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={handleBarcodeEnter}
                  placeholder="Scan barcode, SKU, or search product / service..."
                  className="w-full rounded-xl border border-[#cbd9ec] bg-white/85 py-2 pr-3 pl-9 text-xs outline-none focus:border-blue-500 dark:border-[#223859] dark:bg-[#162844]/85"
                />
              </div>
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                aria-label="Filter store category"
                className="rounded-xl border border-[#cbd9ec] bg-white/85 px-3 py-2 text-xs outline-none focus:border-blue-500 dark:border-[#223859] dark:bg-[#162844]/85"
              >
                <option value="All">All Categories</option>
                {STORE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {activeProducts.map((p) => {
                const isLow = p.kind === 'product' && p.stockQty <= p.lowStockThreshold;
                const out = p.kind === 'product' && p.stockQty <= 0;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => addToCart(p)}
                    disabled={out}
                    className={`glass-card flex flex-col justify-between rounded-2xl p-4 text-left transition ${
                      out ? 'opacity-50 cursor-not-allowed' : 'hover:-translate-y-0.5 hover:border-blue-400'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <span className="truncate text-[10px] font-semibold uppercase tracking-wide text-blue-600 dark:text-blue-400">
                          {p.category}
                        </span>
                        <span className="shrink-0 whitespace-nowrap font-mono text-[10px] text-[#5f7a96]">{p.sku}</span>
                      </div>
                      <div className="mt-1.5 text-sm font-bold text-[#0b1f3a] dark:text-[#f1f5f9]">{p.name}</div>
                    </div>
                    <div className="mt-4 flex items-end justify-between gap-2">
                      <div>
                        <div className="font-mono text-base font-extrabold text-blue-700 tabular-nums dark:text-blue-300">
                          {formatCurrencyINR(p.sellingPrice)}
                        </div>
                        {p.gstApplicable && (
                          <div className="text-[10px] text-[#5f7a96]">GST {p.gstPercent}% opt.</div>
                        )}
                      </div>
                      <div
                        className={`text-[11px] font-semibold ${
                          p.kind === 'service'
                            ? 'text-blue-600'
                            : out
                              ? 'text-red-600'
                              : isLow
                                ? 'text-amber-600'
                                : 'text-emerald-700 dark:text-emerald-400'
                        }`}
                      >
                        {p.kind === 'service' ? 'Service' : `${p.stockQty} ${p.unit}`}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: Live Billing Cart */}
          <div className="glass-card flex flex-col rounded-2xl p-5 xl:col-span-5">
            <div className="flex items-center justify-between border-b border-blue-100/80 pb-3 dark:border-[#223859]/60">
              <div className="flex items-center gap-2 font-display text-base font-bold">
                <Store className="h-4 w-4 text-blue-600" />
                Active Bill
              </div>
              <span className="font-mono text-xs text-[#5f7a96]">
                {cart.reduce((s, i) => s + i.qty, 0)} items
              </span>
            </div>

            {/* Customer */}
            <div className="mt-3 space-y-2">
              <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-blue-50/75 p-1 dark:bg-[#162844]/75">
                {(['student', 'parent', 'walk_in'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setCustomerType(t)}
                    className={`rounded-lg py-1.5 text-[11px] font-semibold capitalize ${
                      customerType === t ? 'bg-white text-blue-700 shadow-xs dark:bg-[#0f1d32] dark:text-blue-300' : 'text-[#5f7a96]'
                    }`}
                  >
                    {t.replace('_', '-')}
                  </button>
                ))}
              </div>
              {customerType === 'walk_in' ? (
                <div className="grid grid-cols-2 gap-2">
                  <input
                    value={walkInName}
                    onChange={(e) => setWalkInName(e.target.value)}
                    placeholder="Customer name"
                    className="rounded-xl border border-[#cbd9ec] bg-white/85 px-3 py-1.5 text-xs outline-none focus:border-blue-500 dark:border-[#223859] dark:bg-[#162844]"
                  />
                  <input
                    value={walkInPhone}
                    onChange={(e) => setWalkInPhone(e.target.value)}
                    placeholder="Mobile (optional)"
                    className="rounded-xl border border-[#cbd9ec] bg-white/85 px-3 py-1.5 text-xs outline-none focus:border-blue-500 dark:border-[#223859] dark:bg-[#162844]"
                  />
                </div>
              ) : (
                <select
                  value={selectedStudentId}
                  onChange={(e) => setSelectedStudentId(e.target.value)}
                  aria-label="Select student"
                  className="w-full rounded-xl border border-[#cbd9ec] bg-white/85 px-3 py-1.5 text-xs outline-none focus:border-blue-500 dark:border-[#223859] dark:bg-[#162844]"
                >
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.fullName} ({s.className}-{s.section}) · {customerType === 'parent' ? s.guardianName : s.admissionNo}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {/* Cart Lines */}
            <div className="mt-4 max-h-60 flex-1 space-y-2 overflow-y-auto pr-1">
              {cart.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#cbd9ec] py-10 text-center text-xs text-[#5f7a96]">
                  Click items or scan a barcode to start billing.
                </div>
              ) : (
                cart.map((item) => (
                  <div
                    key={item.productId}
                    className="flex items-center justify-between gap-2 rounded-xl border border-blue-100/80 bg-white/75 p-2.5 dark:border-[#223859] dark:bg-[#162844]/60"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-bold">{item.name}</div>
                      <div className="font-mono text-[11px] text-[#5f7a96]">
                        {formatCurrencyINR(item.unitPrice)} × {item.qty}
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-label={`Decrease quantity of ${item.name}`}
                        onClick={() => updateCartQty(item.productId, -1)}
                        className="rounded-lg border border-[#cbd9ec] p-1 hover:bg-blue-50 dark:border-[#223859]"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="w-6 text-center font-mono text-xs font-bold tabular-nums">{item.qty}</span>
                      <button
                        type="button"
                        aria-label={`Increase quantity of ${item.name}`}
                        onClick={() => updateCartQty(item.productId, 1)}
                        className="rounded-lg border border-[#cbd9ec] p-1 hover:bg-blue-50 dark:border-[#223859]"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Remove ${item.name}`}
                        onClick={() => setCart((p) => p.filter((x) => x.productId !== item.productId))}
                        className="ml-1 rounded-lg p-1 text-red-500 hover:bg-red-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* GST & Discount Controls */}
            <div className="mt-4 space-y-2 border-t border-blue-100/80 pt-3 text-xs dark:border-[#223859]/60">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="flex items-center gap-1.5 font-medium">
                  <input type="checkbox" checked={gstEnabled} onChange={(e) => setGstEnabled(e.target.checked)} className="accent-blue-600" />
                  Apply GST (optional)
                </label>
                {gstEnabled && (
                  <div className="flex items-center gap-3 text-[11px]">
                    <label className="flex items-center gap-1">
                      <input type="checkbox" checked={gstInclusive} onChange={(e) => setGstInclusive(e.target.checked)} className="accent-blue-600" />
                      Inclusive
                    </label>
                    <label className="flex items-center gap-1">
                      <input type="checkbox" checked={interStateGst} onChange={(e) => setInterStateGst(e.target.checked)} className="accent-blue-600" />
                      IGST
                    </label>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-[#5f7a96]">Bill Discount (₹)</span>
                <input
                  type="number"
                  min={0}
                  value={billDiscount}
                  onChange={(e) => setBillDiscount(Math.max(0, Number(e.target.value) || 0))}
                  className="w-24 rounded-lg border border-[#cbd9ec] bg-white/85 px-2 py-1 text-right font-mono text-xs dark:border-[#223859] dark:bg-[#162844]"
                />
              </div>

              <div className="space-y-1 rounded-xl bg-blue-50/70 p-3 font-mono text-xs tabular-nums dark:bg-[#162844]/70">
                <div className="flex justify-between text-[#5f7a96]">
                  <span>Subtotal</span>
                  <span>{formatCurrencyINR(totals.subtotal)}</span>
                </div>
                {gstEnabled && (
                  <div className="flex justify-between text-[#5f7a96]">
                    <span>{interStateGst ? 'IGST' : 'CGST + SGST'}</span>
                    <span>{formatCurrencyINR(totals.totalGst)}</span>
                  </div>
                )}
                <div className="flex justify-between border-t border-blue-200/70 pt-1.5 text-sm font-extrabold text-[#0b1f3a] dark:border-[#223859] dark:text-white">
                  <span>Grand Total</span>
                  <span>{formatCurrencyINR(totals.grandTotal)}</span>
                </div>
              </div>
            </div>

            {/* Split Payments */}
            <div className="mt-3 space-y-2">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold text-[#334e68] dark:text-[#cbd5e1]">Payment Modes (Split / Partial)</span>
                <div className="flex gap-1">
                  <button type="button" onClick={() => fillFullPayment('cash')} className="rounded bg-blue-50 px-2 py-0.5 font-semibold text-blue-700 hover:bg-blue-100">
                    Full Cash
                  </button>
                  <button type="button" onClick={() => fillFullPayment('upi')} className="rounded bg-blue-50 px-2 py-0.5 font-semibold text-blue-700 hover:bg-blue-100">
                    Full UPI
                  </button>
                </div>
              </div>
              {splitPayments.map((p, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <select
                    value={p.method}
                    onChange={(e) =>
                      setSplitPayments((prev) =>
                        prev.map((row, i) => (i === idx ? {...row, method: e.target.value as PosPaymentMethod} : row))
                      )
                    }
                    className="rounded-lg border border-[#cbd9ec] bg-white/85 px-2 py-1.5 text-xs dark:border-[#223859] dark:bg-[#162844]"
                  >
                    {PAYMENT_METHODS.map((m) => (
                      <option key={m.id} value={m.id}>{m.label}</option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={0}
                    value={p.amount}
                    onChange={(e) =>
                      setSplitPayments((prev) =>
                        prev.map((row, i) => (i === idx ? {...row, amount: Math.max(0, Number(e.target.value) || 0)} : row))
                      )
                    }
                    className="flex-1 rounded-lg border border-[#cbd9ec] bg-white/85 px-2 py-1.5 text-right font-mono text-xs dark:border-[#223859] dark:bg-[#162844]"
                  />
                  {splitPayments.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setSplitPayments((prev) => prev.filter((_, i) => i !== idx))}
                      className="text-red-500 hover:bg-red-50 rounded p-1"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
              <div className="flex items-center justify-between text-[11px]">
                <button
                  type="button"
                  onClick={() => setSplitPayments((prev) => [...prev, {method: 'upi', amount: 0}])}
                  className="font-semibold text-blue-600 hover:underline"
                >
                  + Add Split Payment
                </button>
                <span className={`font-mono font-bold ${totals.balanceDue > 0 ? 'text-amber-700' : 'text-emerald-700'}`}>
                  Due: {formatCurrencyINR(totals.balanceDue)} ({totals.status.replace('_', ' ')})
                </span>
              </div>
              <input
                value={billNote}
                onChange={(e) => setBillNote(e.target.value)}
                placeholder="Receipt note (optional)"
                className="w-full rounded-xl border border-[#cbd9ec] bg-white/85 px-3 py-1.5 text-xs dark:border-[#223859] dark:bg-[#162844]"
              />
            </div>

            <button
              type="button"
              onClick={handleCheckout}
              className="glass-btn-primary mt-4 flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold"
            >
              <ReceiptIndianRupee className="h-4 w-4" />
              Complete Bill &amp; Print Receipt
            </button>
          </div>
        </div>
      )}

      {/* TAB 2: OFFLINE STORE CATALOG */}
      {tab === 'catalog' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-[#5f7a96]">
              Physical counter inventory only · {products.length} items · {lowStockItems.length} low stock
            </div>
            <button
              type="button"
              onClick={() =>
                setEditingProduct({
                  name: '',
                  sku: '',
                  barcode: '',
                  category: 'Stationery',
                  kind: 'product',
                  purchasePrice: 0,
                  sellingPrice: 0,
                  stockQty: 0,
                  lowStockThreshold: 10,
                  unit: 'pcs',
                  gstApplicable: false,
                  gstPercent: 0,
                })
              }
              className="glass-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
            >
              <Plus className="h-3.5 w-3.5" /> Add Product / Service
            </button>
          </div>

          <div className="glass-card overflow-x-auto rounded-2xl p-4">
            <table className="w-full min-w-[720px] text-left text-xs">
              <thead>
                <tr className="border-b border-blue-100 text-[11px] text-[#5f7a96] dark:border-[#223859]">
                  <th className="py-2 pr-3">Item</th>
                  <th className="py-2 pr-3">SKU / Barcode</th>
                  <th className="py-2 pr-3">Category</th>
                  <th className="py-2 pr-3 text-right">Purchase</th>
                  <th className="py-2 pr-3 text-right">Selling</th>
                  <th className="py-2 pr-3 text-right">Stock</th>
                  <th className="py-2 pr-3">GST</th>
                  <th className="py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {products.map((p) => {
                  const isLow = p.kind === 'product' && p.stockQty <= p.lowStockThreshold;
                  return (
                    <tr key={p.id} className="border-b border-blue-50/80 dark:border-[#1e3150]">
                      <td className="py-2.5 pr-3 font-semibold">{p.name}</td>
                      <td className="py-2.5 pr-3 font-mono text-[11px] text-[#5f7a96]">
                        <div>{p.sku}</div>
                        <div className="flex items-center gap-1"><Barcode className="h-3 w-3" /> {p.barcode}</div>
                      </td>
                      <td className="py-2.5 pr-3">{p.category}</td>
                      <td className="py-2.5 pr-3 text-right font-mono">{formatCurrencyINR(p.purchasePrice)}</td>
                      <td className="py-2.5 pr-3 text-right font-mono font-bold text-blue-700 dark:text-blue-300">{formatCurrencyINR(p.sellingPrice)}</td>
                      <td className={`py-2.5 pr-3 text-right font-mono font-bold ${isLow ? 'text-amber-600' : ''}`}>
                        {p.kind === 'service' ? '—' : `${p.stockQty} ${p.unit}`}
                      </td>
                      <td className="py-2.5 pr-3">{p.gstApplicable ? `${p.gstPercent}%` : 'Exempt'}</td>
                      <td className="py-2.5 text-right whitespace-nowrap space-x-1.5">
                        {p.kind === 'product' && (
                          <button
                            type="button"
                            onClick={() => setStockModal({product: p, type: 'stock_in', qty: '10', note: 'Counter restock'})}
                            className="glass-btn-secondary rounded-lg px-2.5 py-1 text-[11px] font-semibold"
                          >
                            Adjust Stock
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setEditingProduct(p)}
                          className="rounded-lg border border-[#cbd9ec] px-2.5 py-1 text-[11px] font-semibold hover:bg-blue-50 dark:border-[#223859]"
                        >
                          Edit
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="glass-card rounded-2xl p-4">
            <h3 className="font-display text-sm font-bold mb-2">Recent Stock Movements</h3>
            <div className="space-y-1.5 text-xs">
              {stockMovements.slice(0, 8).map((m) => (
                <div key={m.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-blue-50 py-1.5 last:border-0 dark:border-[#1e3150]">
                  <div className="flex items-center gap-2">
                    {m.quantityDelta >= 0 ? (
                      <ArrowDownToLine className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <ArrowUpFromLine className="h-3.5 w-3.5 text-blue-600" />
                    )}
                    <span className="font-semibold">{m.productName}</span>
                    <span className="text-[#5f7a96]">· {m.note}</span>
                  </div>
                  <div className="font-mono font-bold tabular-nums">
                    <span className={m.quantityDelta >= 0 ? 'text-emerald-700' : 'text-red-600'}>
                      {m.quantityDelta >= 0 ? `+${m.quantityDelta}` : m.quantityDelta}
                    </span>{' '}
                    <span className="text-[#5f7a96] font-normal">({m.previousQty} → {m.newQty})</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: SUPPLIERS & PURCHASES */}
      {tab === 'purchases' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <form onSubmit={handleRecordPurchaseSubmit} className="glass-card space-y-3 rounded-2xl p-5">
            <h3 className="font-display text-base font-bold">Record Supplier Purchase (Auto Stock-In)</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <select value={purSupplierId} onChange={(e) => setPurSupplierId(e.target.value)} className="rounded-xl border border-[#cbd9ec] bg-white/85 px-3 py-2 text-xs dark:border-[#223859] dark:bg-[#162844]">
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
              <select value={purProductId} onChange={(e) => setPurProductId(e.target.value)} className="rounded-xl border border-[#cbd9ec] bg-white/85 px-3 py-2 text-xs dark:border-[#223859] dark:bg-[#162844]">
                {products.filter((p) => p.kind === 'product').map((p) => (
                  <option key={p.id} value={p.id}>{p.name} ({p.stockQty} left)</option>
                ))}
              </select>
              <input type="number" min={1} value={purQty} onChange={(e) => setPurQty(e.target.value)} placeholder="Qty" className="rounded-xl border border-[#cbd9ec] bg-white/85 px-3 py-2 text-xs dark:border-[#223859] dark:bg-[#162844]" />
              <input type="number" min={0} value={purCost} onChange={(e) => setPurCost(e.target.value)} placeholder="Unit Cost ₹" className="rounded-xl border border-[#cbd9ec] bg-white/85 px-3 py-2 text-xs dark:border-[#223859] dark:bg-[#162844]" />
              <input type="number" min={0} value={purGstPct} onChange={(e) => setPurGstPct(e.target.value)} placeholder="GST % (0 if exempt)" className="rounded-xl border border-[#cbd9ec] bg-white/85 px-3 py-2 text-xs dark:border-[#223859] dark:bg-[#162844]" />
              <select value={purMode} onChange={(e) => setPurMode(e.target.value as PurchaseInvoice['paymentMode'])} className="rounded-xl border border-[#cbd9ec] bg-white/85 px-3 py-2 text-xs dark:border-[#223859] dark:bg-[#162844]">
                <option value="bank_transfer">Bank Transfer</option>
                <option value="upi">UPI</option>
                <option value="cash">Cash</option>
                <option value="cheque">Cheque</option>
              </select>
            </div>
            <input type="number" min={0} value={purPaid} onChange={(e) => setPurPaid(e.target.value)} placeholder="Amount paid now ₹ (blank = full paid)" className="w-full rounded-xl border border-[#cbd9ec] bg-white/85 px-3 py-2 text-xs dark:border-[#223859] dark:bg-[#162844]" />
            <button type="submit" className="glass-btn-primary w-full rounded-xl py-2.5 text-xs font-semibold">
              Save Purchase Invoice &amp; Stock In
            </button>
          </form>

          <form onSubmit={handleAddSupplier} className="glass-card space-y-3 rounded-2xl p-5">
            <h3 className="font-display text-base font-bold">Add Store Supplier</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <input value={supName} onChange={(e) => setSupName(e.target.value)} placeholder="Supplier Name *" required className="rounded-xl border border-[#cbd9ec] bg-white/85 px-3 py-2 text-xs dark:border-[#223859] dark:bg-[#162844]" />
              <input value={supContact} onChange={(e) => setSupContact(e.target.value)} placeholder="Contact Person" className="rounded-xl border border-[#cbd9ec] bg-white/85 px-3 py-2 text-xs dark:border-[#223859] dark:bg-[#162844]" />
              <input value={supPhone} onChange={(e) => setSupPhone(e.target.value)} placeholder="Phone" className="rounded-xl border border-[#cbd9ec] bg-white/85 px-3 py-2 text-xs dark:border-[#223859] dark:bg-[#162844]" />
              <input value={supAddress} onChange={(e) => setSupAddress(e.target.value)} placeholder="Address" className="rounded-xl border border-[#cbd9ec] bg-white/85 px-3 py-2 text-xs dark:border-[#223859] dark:bg-[#162844]" />
            </div>
            <button type="submit" className="glass-btn-secondary w-full rounded-xl py-2 text-xs font-semibold">
              Add Supplier
            </button>
            <div className="pt-2 space-y-2 text-xs">
              {suppliers.map((s) => (
                <div key={s.id} className="flex justify-between border-b border-blue-50 pb-1.5 dark:border-[#1e3150]">
                  <span className="font-semibold">{s.name}</span>
                  <span className="font-mono text-[#5f7a96]">{s.phone}</span>
                </div>
              ))}
            </div>
          </form>
        </div>
      )}

      {/* TAB 4: BILLS & CASH COUNTER CLOSING */}
      {tab === 'bills' && (
        <div className="space-y-6">
          <div className="glass-card rounded-2xl p-5">
            <h3 className="font-display text-base font-bold">Cash Counter Opening &amp; Closing Shift</h3>
            {activeShift ? (
              <div className="mt-3 grid gap-4 sm:grid-cols-4 items-end">
                <div className="rounded-xl bg-blue-50/75 p-3 dark:bg-[#162844]/75">
                  <div className="text-[11px] text-[#5f7a96]">Opening Cash</div>
                  <div className="font-mono text-base font-bold">{formatCurrencyINR(activeShift.openingCash)}</div>
                </div>
                <div className="rounded-xl bg-blue-50/75 p-3 dark:bg-[#162844]/75">
                  <div className="text-[11px] text-[#5f7a96]">Expected Drawer Cash</div>
                  <div className="font-mono text-base font-bold text-blue-700 dark:text-blue-300">{formatCurrencyINR(expectedShiftCash)}</div>
                </div>
                <input
                  type="number"
                  min={0}
                  value={closeCashInput}
                  onChange={(e) => setCloseCashInput(e.target.value)}
                  placeholder="Counted cash ₹"
                  className="rounded-xl border border-[#cbd9ec] bg-white/85 px-3 py-2.5 text-xs dark:border-[#223859] dark:bg-[#162844]"
                />
                <button
                  type="button"
                  onClick={() => {
                    onCloseCounter(activeShift.id, Number(closeCashInput) || expectedShiftCash, shiftNote);
                    setCloseCashInput('');
                    setShiftNote('');
                    showNotice('Counter shift closed & cash variance recorded.');
                  }}
                  className="glass-btn-primary rounded-xl py-2.5 text-xs font-semibold"
                >
                  Close Shift
                </button>
              </div>
            ) : (
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <input
                  type="number"
                  min={0}
                  value={openCashInput}
                  onChange={(e) => setOpenCashInput(e.target.value)}
                  placeholder="Opening cash ₹"
                  className="w-40 rounded-xl border border-[#cbd9ec] bg-white/85 px-3 py-2 text-xs dark:border-[#223859] dark:bg-[#162844]"
                />
                <input
                  value={shiftNote}
                  onChange={(e) => setShiftNote(e.target.value)}
                  placeholder="Shift note"
                  className="flex-1 min-w-[180px] rounded-xl border border-[#cbd9ec] bg-white/85 px-3 py-2 text-xs dark:border-[#223859] dark:bg-[#162844]"
                />
                <button
                  type="button"
                  onClick={() => {
                    onOpenCounter(Number(openCashInput) || 0, shiftNote);
                    setShiftNote('');
                    showNotice('Cash counter shift opened.');
                  }}
                  className="glass-btn-primary rounded-xl px-4 py-2 text-xs font-semibold"
                >
                  Open Counter Shift
                </button>
              </div>
            )}
          </div>

          <div className="glass-card overflow-x-auto rounded-2xl p-4">
            <h3 className="font-display text-base font-bold mb-3">POS Bill History</h3>
            <table className="w-full min-w-[700px] text-left text-xs">
              <thead>
                <tr className="border-b border-blue-100 text-[11px] text-[#5f7a96] dark:border-[#223859]">
                  <th className="py-2 pr-3">Bill #</th>
                  <th className="py-2 pr-3">Date</th>
                  <th className="py-2 pr-3">Customer</th>
                  <th className="py-2 pr-3 text-right">Total</th>
                  <th className="py-2 pr-3 text-right">Paid</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {bills.map((b) => (
                  <tr key={b.id} className="border-b border-blue-50/80 dark:border-[#1e3150]">
                    <td className="py-2.5 pr-3 font-mono font-bold text-blue-700 dark:text-blue-300">{b.billNumber}</td>
                    <td className="py-2.5 pr-3">{b.createdAt.slice(0, 10)}</td>
                    <td className="py-2.5 pr-3">{b.customerName}</td>
                    <td className="py-2.5 pr-3 text-right font-mono font-semibold">{formatCurrencyINR(b.grandTotal)}</td>
                    <td className="py-2.5 pr-3 text-right font-mono">{formatCurrencyINR(b.amountPaid)}</td>
                    <td className="py-2.5 pr-3 capitalize font-semibold">{b.status.replace('_', ' ')}</td>
                    <td className="py-2.5 text-right whitespace-nowrap space-x-1.5">
                      <button
                        type="button"
                        onClick={() => setPrintBill(b)}
                        className="glass-btn-secondary inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold"
                      >
                        <Printer className="h-3 w-3" /> Print
                      </button>
                      {(b.status === 'paid' || b.status === 'partially_paid' || b.status === 'unpaid') && (
                        <button
                          type="button"
                          onClick={() => {
                            onRefundOrCancelBill(b.id, b.amountPaid > 0 ? 'refunded' : 'cancelled', 'Counter return / cancellation');
                            showNotice(`${b.billNumber} reversed cleanly with stock & journal reversal.`);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2 py-1 text-[11px] font-semibold text-red-600 hover:bg-red-50"
                        >
                          <RotateCcw className="h-3 w-3" /> {b.amountPaid > 0 ? 'Refund' : 'Cancel'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* PRODUCT ADD/EDIT MODAL */}
      {editingProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#06101e]/55 p-4 backdrop-blur-sm">
          <form onSubmit={handleSaveProductSubmit} className="glass-card w-full max-w-lg space-y-3 rounded-2xl p-6 bg-white/95 dark:bg-[#0f1d32]/95">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold">{editingProduct.id ? 'Edit Store Item' : 'Add Store Item'}</h3>
              <button type="button" onClick={() => setEditingProduct(null)}><X className="h-4 w-4" /></button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 text-xs">
              <input value={editingProduct.name || ''} onChange={(e) => setEditingProduct({...editingProduct, name: e.target.value})} placeholder="Item Name *" required className="sm:col-span-2 rounded-xl border border-[#cbd9ec] px-3 py-2 dark:bg-[#162844] dark:border-[#223859]" />
              <select value={editingProduct.kind || 'product'} onChange={(e) => setEditingProduct({...editingProduct, kind: e.target.value as 'product' | 'service'})} className="rounded-xl border border-[#cbd9ec] px-3 py-2 dark:bg-[#162844] dark:border-[#223859]">
                <option value="product">Physical Product</option>
                <option value="service">Counter Service / Fee</option>
              </select>
              <select value={editingProduct.category || 'Stationery'} onChange={(e) => setEditingProduct({...editingProduct, category: e.target.value as StoreCategory})} className="rounded-xl border border-[#cbd9ec] px-3 py-2 dark:bg-[#162844] dark:border-[#223859]">
                {STORE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              <input value={editingProduct.sku || ''} onChange={(e) => setEditingProduct({...editingProduct, sku: e.target.value})} placeholder="SKU Code" className="rounded-xl border border-[#cbd9ec] px-3 py-2 font-mono dark:bg-[#162844] dark:border-[#223859]" />
              <input value={editingProduct.barcode || ''} onChange={(e) => setEditingProduct({...editingProduct, barcode: e.target.value})} placeholder="Barcode" className="rounded-xl border border-[#cbd9ec] px-3 py-2 font-mono dark:bg-[#162844] dark:border-[#223859]" />
              <input type="number" min={0} value={editingProduct.purchasePrice ?? 0} onChange={(e) => setEditingProduct({...editingProduct, purchasePrice: Number(e.target.value)})} placeholder="Purchase Price ₹" className="rounded-xl border border-[#cbd9ec] px-3 py-2 dark:bg-[#162844] dark:border-[#223859]" />
              <input type="number" min={0} value={editingProduct.sellingPrice ?? 0} onChange={(e) => setEditingProduct({...editingProduct, sellingPrice: Number(e.target.value)})} placeholder="Selling Price ₹ *" required className="rounded-xl border border-[#cbd9ec] px-3 py-2 dark:bg-[#162844] dark:border-[#223859]" />
              {editingProduct.kind !== 'service' && (
                <>
                  <input type="number" min={0} value={editingProduct.stockQty ?? 0} onChange={(e) => setEditingProduct({...editingProduct, stockQty: Number(e.target.value)})} placeholder="Opening Stock" className="rounded-xl border border-[#cbd9ec] px-3 py-2 dark:bg-[#162844] dark:border-[#223859]" />
                  <input type="number" min={0} value={editingProduct.lowStockThreshold ?? 10} onChange={(e) => setEditingProduct({...editingProduct, lowStockThreshold: Number(e.target.value)})} placeholder="Low Stock Alert At" className="rounded-xl border border-[#cbd9ec] px-3 py-2 dark:bg-[#162844] dark:border-[#223859]" />
                </>
              )}
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={Boolean(editingProduct.gstApplicable)} onChange={(e) => setEditingProduct({...editingProduct, gstApplicable: e.target.checked})} className="accent-blue-600" />
                GST Applicable
              </label>
              <input type="number" min={0} value={editingProduct.gstPercent ?? 0} onChange={(e) => setEditingProduct({...editingProduct, gstPercent: Number(e.target.value)})} placeholder="GST %" className="rounded-xl border border-[#cbd9ec] px-3 py-2 dark:bg-[#162844] dark:border-[#223859]" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditingProduct(null)} className="rounded-xl border border-[#cbd9ec] px-4 py-2 text-xs font-semibold">Cancel</button>
              <button type="submit" className="glass-btn-primary rounded-xl px-5 py-2 text-xs font-semibold">Save Item</button>
            </div>
          </form>
        </div>
      )}

      {/* STOCK ADJUSTMENT MODAL */}
      {stockModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#06101e]/55 p-4 backdrop-blur-sm">
          <div className="glass-card w-full max-w-sm space-y-3 rounded-2xl bg-white/95 p-5 dark:bg-[#0f1d32]/95">
            <h3 className="font-display text-sm font-bold">Adjust Stock — {stockModal.product.name}</h3>
            <div className="text-xs text-[#5f7a96]">Current stock: <strong>{stockModal.product.stockQty} {stockModal.product.unit}</strong></div>
            <select value={stockModal.type} onChange={(e) => setStockModal({...stockModal, type: e.target.value as 'stock_in' | 'adjustment'})} className="w-full rounded-xl border border-[#cbd9ec] px-3 py-2 text-xs dark:bg-[#162844]">
              <option value="stock_in">Stock In (+)</option>
              <option value="adjustment">Manual Adjustment (+/-)</option>
            </select>
            <input type="number" value={stockModal.qty} onChange={(e) => setStockModal({...stockModal, qty: e.target.value})} placeholder="Quantity delta (e.g. 10 or -2)" className="w-full rounded-xl border border-[#cbd9ec] px-3 py-2 text-xs dark:bg-[#162844]" />
            <input value={stockModal.note} onChange={(e) => setStockModal({...stockModal, note: e.target.value})} placeholder="Reason / note" className="w-full rounded-xl border border-[#cbd9ec] px-3 py-2 text-xs dark:bg-[#162844]" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setStockModal(null)} className="rounded-xl border border-[#cbd9ec] px-3 py-1.5 text-xs">Cancel</button>
              <button
                type="button"
                onClick={() => {
                  const raw = Math.round(Number(stockModal.qty) || 0);
                  const delta = stockModal.type === 'stock_in' ? Math.abs(raw) : raw;
                  onAdjustStock(stockModal.product.id, delta, stockModal.type, stockModal.note || 'Stock adjustment');
                  setStockModal(null);
                  showNotice('Stock updated & movement logged.');
                }}
                className="glass-btn-primary rounded-xl px-4 py-1.5 text-xs font-semibold"
              >
                Apply
              </button>
            </div>
          </div>
        </div>
      )}

      {/* THERMAL / A4 RECEIPT PRINT MODAL */}
      {printBill && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#06101e]/60 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 text-[#0b1f3a] shadow-2xl">
            <div className="no-print mb-4 flex items-center justify-between border-b pb-3">
              <div className="flex gap-1.5">
                <button type="button" onClick={() => setPrintLayout('a4')} className={`rounded-lg px-3 py-1 text-xs font-semibold ${printLayout === 'a4' ? 'bg-blue-600 text-white' : 'bg-gray-100'}`}>A4 Invoice</button>
                <button type="button" onClick={() => setPrintLayout('thermal')} className={`rounded-lg px-3 py-1 text-xs font-semibold ${printLayout === 'thermal' ? 'bg-blue-600 text-white' : 'bg-gray-100'}`}>Thermal 80mm</button>
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => window.print()} className="glass-btn-primary inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold">
                  <Printer className="h-3.5 w-3.5" /> Print
                </button>
                <button type="button" onClick={() => setPrintBill(null)} className="rounded-lg border px-2.5 py-1 text-xs">Close</button>
              </div>
            </div>
            <div className={printLayout === 'thermal' ? 'mx-auto max-w-[300px] font-mono text-[11px]' : 'text-xs'}>
              <div className="text-center border-b pb-3">
                <div className="font-display text-base font-extrabold">{businessSettings.identity.displayName || institution.name}</div>
                <div className="text-[11px] text-[#5f7a96]">{businessSettings.contact.address}</div>
                <div className="mt-1 font-mono font-bold text-blue-700">COUNTER BILL: {printBill.billNumber}</div>
              </div>
              <div className="mt-3 flex justify-between text-[11px]">
                <div>Customer: <strong>{printBill.customerName}</strong></div>
                <div>{printBill.createdAt.slice(0, 10)}</div>
              </div>
              <table className="mt-3 w-full border-collapse text-left">
                <thead>
                  <tr className="border-y text-[10px] uppercase text-[#5f7a96]">
                    <th className="py-1.5">Item</th>
                    <th className="py-1.5 text-right">Qty</th>
                    <th className="py-1.5 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {printBill.items.map((it, i) => (
                    <tr key={i} className="border-b border-gray-100">
                      <td className="py-1.5">{it.name}</td>
                      <td className="py-1.5 text-right">{it.qty}</td>
                      <td className="py-1.5 text-right font-mono">{formatCurrencyINR(it.lineTotal)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="mt-3 space-y-1 text-right font-mono">
                <div>Taxable: {formatCurrencyINR(printBill.taxableAmount)}</div>
                {printBill.totalGst > 0 && <div>GST: {formatCurrencyINR(printBill.totalGst)}</div>}
                <div className="text-sm font-extrabold">Grand Total: {formatCurrencyINR(printBill.grandTotal)}</div>
                <div>Paid: {formatCurrencyINR(printBill.amountPaid)} · Balance: {formatCurrencyINR(printBill.balanceDue)}</div>
              </div>
              <div className="mt-4 text-center text-[10px] text-[#5f7a96]">
                Thank you · Cash/UPI Counter Receipt ({printBill.status.replace('_', ' ').toUpperCase()})
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
