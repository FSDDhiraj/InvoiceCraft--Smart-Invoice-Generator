/**
 * InvoiceCraft - Invoice Builder JS
 * Fixes: PDF export (print), form validation, NaN handling,
 *        floating-point precision, localStorage persistence,
 *        debounced preview, XSS-safe DOM, loading states
 */

document.addEventListener('DOMContentLoaded', () => {

  /* ── State ──────────────────────────────────────────────── */
  let items = [{ desc: '', qty: 1, price: 0 }];
  let gstRate = 18;
  let gstOn = false;
  let currency = '$';
  let status = 'draft';

  const CURRENCIES = { USD: '$', EUR: '€', GBP: '£', INR: '₹', AED: 'AED ', CAD: 'C$', AUD: 'A$' };
  const STORAGE_KEY = 'ic-invoice-draft';

  /* ── DOM Refs ───────────────────────────────────────────── */
  const $ = id => document.getElementById(id);

  // Business
  const bizName = $('biz-name');
  const bizAddr = $('biz-address');
  const bizEmail = $('biz-email');
  const bizPhone = $('biz-phone');
  // Client
  const clientName = $('client-name');
  const clientAddr = $('client-address');
  const clientEmail = $('client-email');
  // Invoice meta
  const invNumber = $('inv-number');
  const invDate = $('inv-date');
  const invDue = $('inv-due');
  const invNotes = $('inv-notes');
  // Controls
  const currencySelect = $('currency-select');
  const statusSelect = $('status-select');
  const gstToggle = $('gst-toggle');
  const gstRateInput = $('gst-rate');
  const gstRateWrap = $('gst-rate-wrap');
  const itemsBody = $('items-body');
  const btnAddRow = $('btn-add-row');
  const btnSave = $('btn-save');
  const btnDownload = $('btn-download');

  /* ── Helpers ────────────────────────────────────────────── */
  // Floating-point safe math
  function roundTwo(val) {
    return Number(parseFloat(val).toFixed(2));
  }

  function safeNum(val) {
    const n = parseFloat(val);
    return isNaN(n) ? 0 : n;
  }

  // Safe text (XSS prevention)
  function setText(id, val) {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  }

  function formatDate(val) {
    if (!val) return '—';
    // Use UTC to avoid timezone offset issues
    const parts = val.split('-');
    if (parts.length === 3) {
      const d = new Date(Date.UTC(+parts[0], +parts[1] - 1, +parts[2]));
      return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' });
    }
    return val;
  }

  /* ── Validation ─────────────────────────────────────────── */
  function validateEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  }

  function validateForm() {
    const errors = [];

    if (!bizName?.value?.trim()) errors.push('Business Name is required.');
    if (!clientName?.value?.trim()) errors.push('Client Name is required.');

    if (bizEmail?.value && !validateEmail(bizEmail.value)) {
      errors.push('Business email is invalid.');
    }
    if (clientEmail?.value && !validateEmail(clientEmail.value)) {
      errors.push('Client email is invalid.');
    }

    // Check items
    const hasValidItem = items.some(i => i.desc.trim() !== '' && i.qty > 0 && i.price >= 0);
    if (!hasValidItem) errors.push('Add at least one valid line item.');

    items.forEach((item, idx) => {
      if (item.qty < 0) errors.push(`Row ${idx + 1}: Qty must be positive.`);
      if (item.price < 0) errors.push(`Row ${idx + 1}: Price cannot be negative.`);
    });

    // GST rate validation (0–100%)
    if (gstOn && (gstRate < 0 || gstRate > 100)) {
      errors.push('GST rate must be between 0% and 100%.');
    }

    return errors;
  }

  function showValidationErrors(errors) {
    errors.forEach((msg, i) => {
      setTimeout(() => Toast.error(msg), i * 200);
    });
  }

  function markFieldError(el, hasError) {
    if (!el) return;
    el.style.borderColor = hasError ? 'var(--accent-red)' : '';
    el.style.boxShadow = hasError ? '0 0 0 3px rgba(239,68,68,0.12)' : '';
  }

  /* ── LocalStorage Persistence ───────────────────────────── */
  function saveDraft() {
    try {
      const draft = {
        bizName: bizName?.value || '',
        bizAddr: bizAddr?.value || '',
        bizEmail: bizEmail?.value || '',
        bizPhone: bizPhone?.value || '',
        clientName: clientName?.value || '',
        clientAddr: clientAddr?.value || '',
        clientEmail: clientEmail?.value || '',
        invNumber: invNumber?.value || '',
        invDate: invDate?.value || '',
        invDue: invDue?.value || '',
        invNotes: invNotes?.value || '',
        currency: currencySelect?.value || 'USD',
        status: statusSelect?.value || 'draft',
        gstOn,
        gstRate,
        items: items.map(i => ({ ...i }))
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
    } catch (e) {
      // localStorage may be unavailable
    }
  }

  function loadDraft() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return false;
      const d = JSON.parse(raw);
      if (bizName && d.bizName) bizName.value = d.bizName;
      if (bizAddr && d.bizAddr) bizAddr.value = d.bizAddr;
      if (bizEmail && d.bizEmail) bizEmail.value = d.bizEmail;
      if (bizPhone && d.bizPhone) bizPhone.value = d.bizPhone;
      if (clientName && d.clientName) clientName.value = d.clientName;
      if (clientAddr && d.clientAddr) clientAddr.value = d.clientAddr;
      if (clientEmail && d.clientEmail) clientEmail.value = d.clientEmail;
      if (invNotes && d.invNotes) invNotes.value = d.invNotes;
      if (invNumber && d.invNumber) invNumber.value = d.invNumber;
      if (invDate && d.invDate) invDate.value = d.invDate;
      if (invDue && d.invDue) invDue.value = d.invDue;
      if (currencySelect && d.currency) {
        currencySelect.value = d.currency;
        currency = CURRENCIES[d.currency] || '$';
      }
      if (statusSelect && d.status) statusSelect.value = d.status;
      gstOn = !!d.gstOn;
      gstRate = safeNum(d.gstRate) || 18;
      if (d.items && Array.isArray(d.items) && d.items.length) {
        items = d.items.map(i => ({
          desc: String(i.desc || ''),
          qty: safeNum(i.qty) || 1,
          price: safeNum(i.price) || 0
        }));
      }
      status = d.status || 'draft';

      // Sync UI state
      if (gstToggle) gstToggle.classList.toggle('active', gstOn);
      if (gstRateWrap) gstRateWrap.style.display = gstOn ? 'flex' : 'none';
      if (gstRateInput) gstRateInput.value = gstRate;
      return true;
    } catch (e) {
      return false;
    }
  }

  /* ── Set Defaults ───────────────────────────────────────── */
  const hasDraft = loadDraft();
  if (!hasDraft) {
    if (invDate) invDate.valueAsDate = new Date();
    if (invDue) {
      const due = new Date();
      due.setDate(due.getDate() + 30);
      invDue.valueAsDate = due;
    }
    if (invNumber) invNumber.value = 'INV-' + String(Math.floor(Math.random() * 9000) + 1000);
    if (gstRateInput) gstRateInput.value = 18;
  }

  /* ── Render Items Table ─────────────────────────────────── */
  function renderItems() {
    if (!itemsBody) return;
    itemsBody.innerHTML = '';

    items.forEach((item, idx) => {
      const amount = roundTwo(item.qty * item.price).toFixed(2);
      const tr = document.createElement('tr');

      // Build TD cells safely (no innerHTML with user data)
      const tdDesc = document.createElement('td');
      const inpDesc = document.createElement('input');
      inpDesc.className = 'input item-desc';
      inpDesc.dataset.idx = idx;
      inpDesc.dataset.field = 'desc';
      inpDesc.value = item.desc;
      inpDesc.placeholder = 'Item description…';
      inpDesc.setAttribute('aria-label', `Item ${idx + 1} description`);
      tdDesc.appendChild(inpDesc);

      const tdQty = document.createElement('td');
      const inpQty = document.createElement('input');
      inpQty.className = 'input item-qty';
      inpQty.dataset.idx = idx;
      inpQty.dataset.field = 'qty';
      inpQty.type = 'number';
      inpQty.min = '0.01';
      inpQty.step = '1';
      inpQty.value = item.qty;
      inpQty.style.width = '70px';
      inpQty.setAttribute('aria-label', `Item ${idx + 1} quantity`);
      tdQty.appendChild(inpQty);

      const tdPrice = document.createElement('td');
      const inpPrice = document.createElement('input');
      inpPrice.className = 'input item-price';
      inpPrice.dataset.idx = idx;
      inpPrice.dataset.field = 'price';
      inpPrice.type = 'number';
      inpPrice.min = '0';
      inpPrice.step = '0.01';
      inpPrice.value = item.price;
      inpPrice.style.width = '100px';
      inpPrice.setAttribute('aria-label', `Item ${idx + 1} price`);
      tdPrice.appendChild(inpPrice);

      const tdAmt = document.createElement('td');
      tdAmt.className = 'item-amount';
      tdAmt.textContent = `${currency}${amount}`;

      const tdDel = document.createElement('td');
      const btnDel = document.createElement('button');
      btnDel.className = 'btn-remove-row';
      btnDel.dataset.idx = idx;
      btnDel.title = 'Remove item';
      btnDel.setAttribute('aria-label', `Remove item ${idx + 1}`);
      btnDel.textContent = '✕';
      tdDel.appendChild(btnDel);

      tr.appendChild(tdDesc);
      tr.appendChild(tdQty);
      tr.appendChild(tdPrice);
      tr.appendChild(tdAmt);
      tr.appendChild(tdDel);
      itemsBody.appendChild(tr);
    });

    // Bind row inputs
    itemsBody.querySelectorAll('.input').forEach(input => {
      input.addEventListener('input', onItemChange);
    });
    itemsBody.querySelectorAll('.btn-remove-row').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const idx = parseInt(e.currentTarget.dataset.idx);
        if (items.length > 1) {
          items.splice(idx, 1);
          renderItems();
          updatePreview();
          saveDraft();
        } else {
          Toast.warning('At least one item is required.');
        }
      });
    });
  }

  const debouncedUpdatePreview = debounce(() => {
    updatePreview();
    saveDraft();
  }, 250);

  function onItemChange(e) {
    const idx = parseInt(e.target.dataset.idx);
    const field = e.target.dataset.field;
    if (field === 'desc') {
      items[idx][field] = e.target.value;
    } else {
      const val = safeNum(e.target.value);
      if (val < 0) {
        markFieldError(e.target, true);
        Toast.warning('Values cannot be negative.');
        return;
      }
      markFieldError(e.target, false);
      items[idx][field] = val;
    }
    // Update amount cell in-place
    const row = e.target.closest('tr');
    const amount = roundTwo(items[idx].qty * items[idx].price).toFixed(2);
    if (row) {
      const amtCell = row.querySelector('.item-amount');
      if (amtCell) amtCell.textContent = currency + amount;
    }
    updateTotals();
    debouncedUpdatePreview();
  }

  /* ── Totals ─────────────────────────────────────────────── */
  function calcTotals() {
    const subtotal = roundTwo(items.reduce((s, i) => s + safeNum(i.qty) * safeNum(i.price), 0));
    const gstAmt = gstOn ? roundTwo(subtotal * safeNum(gstRate) / 100) : 0;
    const total = roundTwo(subtotal + gstAmt);
    return { subtotal, gstAmt, total };
  }

  function updateTotals() {
    const { subtotal, gstAmt, total } = calcTotals();
    const sub = $('total-subtotal');
    const gst = $('total-gst');
    const tot = $('total-grand');
    const gstRow = $('gst-total-row');

    if (sub) sub.textContent = currency + subtotal.toFixed(2);
    if (gst) gst.textContent = currency + gstAmt.toFixed(2);
    if (tot) tot.textContent = currency + total.toFixed(2);
    if (gstRow) gstRow.style.display = gstOn ? '' : 'none';
  }

  /* ── Add Row ────────────────────────────────────────────── */
  btnAddRow?.addEventListener('click', () => {
    items.push({ desc: '', qty: 1, price: 0 });
    renderItems();
    updatePreview();
    saveDraft();
    // Focus new row desc
    setTimeout(() => {
      const inputs = itemsBody?.querySelectorAll('.item-desc');
      inputs?.[inputs.length - 1]?.focus();
    }, 50);
  });

  /* ── Currency ───────────────────────────────────────────── */
  currencySelect?.addEventListener('change', (e) => {
    currency = CURRENCIES[e.target.value] || '$';
    renderItems();
    updateTotals();
    updatePreview();
    saveDraft();
  });

  /* ── GST ────────────────────────────────────────────────── */
  gstToggle?.addEventListener('click', () => {
    gstOn = !gstOn;
    gstToggle.classList.toggle('active', gstOn);
    gstToggle.setAttribute('aria-checked', gstOn ? 'true' : 'false');
    if (gstRateWrap) gstRateWrap.style.display = gstOn ? 'flex' : 'none';
    updateTotals();
    updatePreview();
    saveDraft();
  });
  if (gstToggle) {
    gstToggle.setAttribute('role', 'switch');
    gstToggle.setAttribute('aria-checked', 'false');
    gstToggle.setAttribute('aria-label', 'Toggle GST');
  }

  gstRateInput?.addEventListener('input', (e) => {
    const val = safeNum(e.target.value);
    if (val < 0 || val > 100) {
      markFieldError(e.target, true);
      Toast.warning('GST rate must be between 0% and 100%.');
      return;
    }
    markFieldError(e.target, false);
    gstRate = val;
    updateTotals();
    debouncedUpdatePreview();
  });

  if (gstRateWrap) gstRateWrap.style.display = gstOn ? 'flex' : 'none';

  /* ── Status ─────────────────────────────────────────────── */
  statusSelect?.addEventListener('change', (e) => {
    status = e.target.value;
    updatePreview();
    saveDraft();
  });

  /* ── All Form Inputs → Live Preview ─────────────────────── */
  const allFormInputs = document.querySelectorAll('.form-panel input, .form-panel textarea, .form-panel select');
  allFormInputs.forEach(input => {
    input.addEventListener('input', debouncedUpdatePreview);
    input.addEventListener('change', debouncedUpdatePreview);
  });

  /* ── Live Preview Update ────────────────────────────────── */
  function updatePreview() {
    const { subtotal, gstAmt, total } = calcTotals();
    const cur = currency;

    // Header
    setText('prev-inv-number', invNumber?.value || 'INV-0001');
    setText('prev-inv-date', formatDate(invDate?.value));
    setText('prev-inv-due', formatDate(invDue?.value));
    setText('prev-biz-name', bizName?.value || 'Your Business');
    setText('prev-biz-name2', bizName?.value || 'Your Business');
    setText('prev-biz-addr', bizAddr?.value || '');
    setText('prev-biz-email', bizEmail?.value || '');
    setText('prev-biz-phone', bizPhone?.value || '');
    setText('prev-client-name', clientName?.value || 'Client Name');
    setText('prev-client-addr', clientAddr?.value || '');
    setText('prev-client-email', clientEmail?.value || '');

    // Items — build DOM safely
    const itemsList = document.getElementById('prev-items');
    if (itemsList) {
      itemsList.innerHTML = '';
      items.forEach(item => {
        const amt = roundTwo(safeNum(item.qty) * safeNum(item.price)).toFixed(2);
        const row = document.createElement('div');
        row.className = 'invoice-doc-item-row';

        const descDiv = document.createElement('div');
        const nameSpan = document.createElement('div');
        nameSpan.className = 'invoice-doc-item-name';
        nameSpan.textContent = item.desc || 'Item';
        descDiv.appendChild(nameSpan);

        const qtyDiv = document.createElement('div');
        qtyDiv.className = 'invoice-doc-item-num';
        qtyDiv.textContent = item.qty;

        const priceDiv = document.createElement('div');
        priceDiv.className = 'invoice-doc-item-num';
        priceDiv.textContent = `${cur}${safeNum(item.price).toFixed(2)}`;

        const totalDiv = document.createElement('div');
        totalDiv.className = 'invoice-doc-item-total';
        totalDiv.textContent = `${cur}${amt}`;

        row.appendChild(descDiv);
        row.appendChild(qtyDiv);
        row.appendChild(priceDiv);
        row.appendChild(totalDiv);
        itemsList.appendChild(row);
      });
    }

    // Totals
    setText('prev-subtotal', cur + subtotal.toFixed(2));
    setText('prev-gst-label', `GST (${gstRate}%)`);
    setText('prev-gst', cur + gstAmt.toFixed(2));
    setText('prev-total', cur + total.toFixed(2));
    const gstRow = document.getElementById('prev-gst-row');
    if (gstRow) gstRow.style.display = gstOn ? '' : 'none';

    // Notes
    setText('prev-notes', invNotes?.value || 'Thank you for your business!');
    const notesSection = document.getElementById('prev-notes-section');
    if (notesSection) notesSection.style.display = invNotes?.value ? '' : 'none';

    // Status badge
    const statusEl = document.getElementById('prev-status');
    if (statusEl) {
      const labels = { paid: 'Paid', pending: 'Pending', overdue: 'Overdue', draft: 'Draft' };
      statusEl.textContent = labels[status] || 'Draft';
      statusEl.className = 'invoice-doc-footer-status status-' + status;
    }
  }

  /* ── PDF Export (Print) ─────────────────────────────────── */
  function exportPDF() {
    // Show loading state
    const btn = $('btn-download');
    const btn2 = $('btn-download-2');
    const originalText = btn?.innerHTML;
    const originalText2 = btn2?.innerHTML;

    if (btn) {
      btn.disabled = true;
      btn.innerHTML = `<svg class="spin-icon" width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/></svg> Generating…`;
    }
    if (btn2) {
      btn2.disabled = true;
      btn2.textContent = '…';
    }

    Toast.info('Preparing PDF for print…');

    // Slight delay to ensure preview is fully updated and spinner visible
    setTimeout(() => {
      // Inject print-specific styles
      const printStyle = document.createElement('style');
      printStyle.id = 'ic-print-style';
      printStyle.textContent = `
        @media print {
          @page {
    size: A4;
    margin: 0;
  }

  * {
    -webkit-print-color-adjust: exact !important;
    print-color-adjust: exact !important;
  }

  html,
  body {
    width: 210mm;
    height: auto;
    margin: 0 !important;
    padding: 0 !important;
    overflow: visible !important;
    background: #ffffff !important;
  }

  body * {
    visibility: hidden !important;
  }

  .preview-panel,
  .preview-panel * {
    visibility: visible !important;
  }

  .preview-panel {
    position: absolute !important;
    left: 0 !important;
    top: 0 !important;
    width: 100% !important;
    margin: 0 !important;
    padding: 24px !important;
    overflow: visible !important;
    background: #ffffff !important;

    display: flex !important;
    justify-content: center !important;
    align-items: flex-start !important;
  }

  .invoice-doc {
    width: 794px !important;
    max-width: 794px !important;
    background: #ffffff !important;

    box-shadow: none !important;
    border-radius: 0 !important;

    overflow: visible !important;

    page-break-inside: avoid !important;
    break-inside: avoid !important;
  }

  .invoice-doc-header,
  .invoice-doc-body,
  .invoice-doc-items,
  .invoice-doc-totals {
    overflow: visible !important;
  }

  .sidebar,
  .top-navbar,
  .form-panel,
  .preview-toolbar,
  .sidebar-collapse-btn,
  #toast-container,
  .btn {
    display: none !important;
  }
          .sidebar, .top-navbar, .form-panel, .preview-toolbar,
          .sidebar-collapse-btn, #toast-container, .btn { display: none !important; }
          .main-area { margin-left: 0 !important; }
          .builder-layout { display: block !important; }
          .preview-panel {
            padding: 0 !important;
            max-height: none !important;
            overflow: visible !important;
            background: #fff !important;
          }
          .invoice-doc {
            box-shadow: none !important;
            max-width: 100% !important;
            border-radius: 0 !important;
          }
          .invoice-doc-body { background: #fff !important; }
        }
      `;
      document.head.appendChild(printStyle);
      window.scrollTo(0, 0);
      document.body.offsetHeight;// bug fixed aadded this lines to ensure styles are applied before print dialog opens
      window.print();

      // Restore after print dialog
      setTimeout(() => {
        printStyle.remove();
        if (btn) {
          btn.disabled = false;
          btn.innerHTML = originalText;
        }
        if (btn2) {
          btn2.disabled = false;
          btn2.innerHTML = originalText2;
        }
      }, 1000);
    }, 400);
  }

  btnDownload?.addEventListener('click', exportPDF);

  /* ── Save Draft ─────────────────────────────────────────── */
  btnSave?.addEventListener('click', () => {
    const errors = validateForm();
    if (errors.length) {
      showValidationErrors(errors);
      // Highlight required empty fields
      markFieldError(bizName, !bizName?.value?.trim());
      markFieldError(clientName, !clientName?.value?.trim());
      return;
    }
    saveDraft();
    Toast.success('Invoice saved as draft!');
  });

  /* ── Wire Up second download button ────────────────────── */
  $('btn-download-2')?.addEventListener('click', exportPDF);

  /* ── Init ───────────────────────────────────────────────── */
  renderItems();
  updateTotals();
  updatePreview();

  // Auto-save on unload
  window.addEventListener('beforeunload', saveDraft);
});
