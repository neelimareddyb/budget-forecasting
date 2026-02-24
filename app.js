/* Dashboard JS - polished interactions and charts */
(() => {
  const form = document.getElementById('predict-form');
  const submitBtn = document.getElementById('submit-btn');
  const spinner = document.getElementById('spinner');
  const errorEl = document.getElementById('form-error');
  const resultSection = document.getElementById('result-card');
  const predValueEl = document.getElementById('pred-value');
  const predMetaEl = document.getElementById('pred-meta');
  const historySection = document.querySelector('.history-card');
  const historyList = document.getElementById('history-list');
  const sampleBtn = document.getElementById('sample-btn');
  const resetBtn = document.getElementById('reset-btn');
  const clearHistoryBtn = document.getElementById('clear-history-btn');
  const copyBtn = document.getElementById('copy-btn');
  const toastEl = document.getElementById('toast');
  const sparkSvg = document.getElementById('sparkline');
  const themeToggle = document.getElementById('themeToggle');
  const debugToggle = document.getElementById('debugToggle');
  const debugCard = document.getElementById('debug-card');
  const lastJsonEl = document.getElementById('last-json');

  const HISTORY_KEY = 'predict_history_v1';

  const presets = {
    demo: { prior_visits: 120, prior_spend: 5200.50, treatment: 1, impressions: 50000, clicks: 1200, conversion: 80, revenue: 25000 }
  };

  function setLoading(on) {
    submitBtn.disabled = on;
    spinner.hidden = !on;
    spinner.setAttribute('aria-hidden', !on);
  }
  function showError(msg){ if (errorEl) { errorEl.textContent = msg; errorEl.hidden = false; } }
  function clearError(){ if (errorEl) { errorEl.hidden = true; errorEl.textContent = ''; } }

  function showToast(msg, timeout = 2000) {
    if (!toastEl) return;
    toastEl.textContent = msg; toastEl.classList.add('show'); toastEl.hidden = false;
    setTimeout(() => { toastEl.classList.remove('show'); setTimeout(()=> toastEl.hidden = true, 160); }, timeout);
  }

  function animateNumber(el, from, to, duration = 700) {
    const start = performance.now();
    requestAnimationFrame(function tick(now) {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      el.textContent = (from + (to - from) * eased).toLocaleString(undefined, {maximumFractionDigits: 2});
      if (t < 1) requestAnimationFrame(tick);
    });
  }

  function saveHistory(entry) {
    const list = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
    list.unshift(entry);
    localStorage.setItem(HISTORY_KEY, JSON.stringify(list.slice(0, 16)));
    renderHistory();
  }

  function renderHistory() {
    const list = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
    historyList.innerHTML = '';
    if (!list.length) { if (historySection) historySection.hidden = true; clearSpark(); return; }
    if (historySection) historySection.hidden = false;

    // Prepare value range to color-code badges
    const vals = list.map(it => Number(it.value)).filter(v => !isNaN(v));
    const max = vals.length ? Math.max(...vals) : 0;
    const min = vals.length ? Math.min(...vals) : 0;
    const range = Math.max(1, max - min);

    list.forEach(i => {
      const li = document.createElement('li');
      const t = new Date(i.time).toLocaleString();
      const v = Number(i.value);
      let badgeHTML = `<strong class="badge">${i.value}</strong>`;
      if (!isNaN(v)) {
        const norm = (v - min) / range;
        const hue = Math.round(220 - norm * 220);
        const bg = `hsl(${hue} 80% 55%)`;
        badgeHTML = `<strong class="badge" style="background:${bg};color:#fff;padding:6px 10px;border-radius:8px">${i.value}</strong>`;
      }
      li.innerHTML = `<div><div style="font-weight:700">${t}</div><div class="meta">${i.meta||''}</div></div><div>${badgeHTML}</div>`;
      historyList.appendChild(li);
    });
    renderSpark(vals);
  }

  function clearHistory() {
    localStorage.removeItem(HISTORY_KEY);
    renderHistory();
    showToast('History cleared');
  }

  function renderSpark(values = []) {
    if (!sparkSvg) return;
    const w = 140, h = 40;
    if (!values.length) { clearSpark(); return; }
    const max = Math.max(...values);
    const min = Math.min(...values);
    const range = Math.max(1, max - min);
    const pts = values.slice(0, 24).reverse(); // show recent first
    const step = w / Math.max(1, pts.length - 1);
    const coords = pts.map((v, i) => {
      const x = (i * step);
      const y = h - ((v - min) / range) * (h - 6) - 3; // padding
      return `${x.toFixed(2)},${y.toFixed(2)}`;
    });

    sparkSvg.innerHTML = `
      <defs>
        <linearGradient id="sg1" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="var(--accent)" />
          <stop offset="100%" stop-color="var(--accent-2)" />
        </linearGradient>
      </defs>
      <polyline points="${coords.join(' ')}" fill="none" stroke="url(#sg1)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" />
    `;
  }

  function clearSpark() { if (sparkSvg) sparkSvg.innerHTML = ''; }

  function copyResult() {
    const text = predValueEl.textContent.trim();
    if (!text || text === '—') { showToast('Nothing to copy'); return; }
    navigator.clipboard?.writeText(text).then(()=> showToast('Copied result')).catch(()=> showToast('Copy failed'));
  }

  // Live input validation
  const inputs = Array.from(form.querySelectorAll('input'));
  function validateInput(input) {
    const name = input.name; const val = input.value;
    let ok = true;
    if (!val && val !== '0') ok = false;
    if (name === 'treatment' && !/^[01]$/.test(val)) ok = false;
    input.classList.toggle('valid', ok);
    input.classList.toggle('invalid', !ok);
    return ok;
  }

  inputs.forEach(inp => inp.addEventListener('input', () => validateInput(inp)));

  sampleBtn?.addEventListener('click', () => {
    const demo = presets.demo;
    Object.entries(demo).forEach(([k, v]) => {
      const el = form.querySelector(`[name="${k}"]`);
      if (el) el.value = v;
    });
    inputs.forEach(i => validateInput(i));
    showToast('Sample data loaded');
  });

  resetBtn?.addEventListener('click', () => {
    form.reset();
    inputs.forEach(i => { i.classList.remove('valid','invalid'); });
    if (resultSection) resultSection.querySelector('.result-value').textContent = '—';
    showToast('Form reset');
  });

  clearHistoryBtn?.addEventListener('click', () => { clearHistory(); });
  copyBtn?.addEventListener('click', copyResult);

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearError();

    const fm = new FormData(form);
    for (const [k, v] of fm.entries()) {
      if (!v && v !== '0') { showError('Please fill in all fields.'); return; }
      if (k === 'treatment' && !/^[01]$/.test(v)) { showError('Treatment must be 0 or 1.'); return; }
    }

    setLoading(true);
    try {
      const res = await fetch(form.action || '/predict', {
        method: form.method || 'POST',
        body: fm,
        headers: { 'Accept': 'application/json' }
      });

      let data;
      try { data = await res.json(); } catch { data = await res.text(); }

      setLoading(false);

      if (!res.ok) {
        showError(data && data.error ? data.error : 'Prediction failed.');
        return;
      }

      let value, meta, confidence;
      if (typeof data === 'object' && data !== null && 'prediction' in data) {
        value = Number(data.prediction);
        meta = data.message || '';
        confidence = typeof data.confidence === 'number' ? data.confidence : null;
      } else {
        value = isNaN(Number(data)) ? data : Number(data);
        meta = '';
      }

      // show raw JSON in debug panel (dev)
      if (lastJsonEl) { lastJsonEl.textContent = JSON.stringify(data, null, 2); }

      if (resultSection) resultSection.querySelector('.result-value')?.textContent = '—';
      resultSection && (resultSection.hidden = false);
      const current = Number(predValueEl.textContent.replace(/,/g, '')) || 0;
      animateNumber(predValueEl, current, typeof value === 'number' ? value : 0);
      predMetaEl.textContent = meta;

      // animate confidence if provided
      if (confidence !== undefined && confidence !== null) {
        const pct = Math.round(Math.max(0, Math.min(1, confidence)) * 100);
        const bar = document.querySelector('.bar');
        bar && (bar.style.width = pct + '%');
        document.getElementById('confidence-score').textContent = pct + '%';
      } else {
        const bar = document.querySelector('.bar');
        bar && (bar.style.width = '0%');
        document.getElementById('confidence-score').textContent = '—';
      }

      const card = document.getElementById('result-card');
      card && (card.classList.remove('pop'), void card.offsetWidth, card.classList.add('pop'));

      const numericValue = typeof value === 'number' ? value : NaN;
      saveHistory({ time: Date.now(), value: numericValue, meta });
      showToast('Prediction ready');

      // push to charts
      pushToTrend(numericValue || 0);
      updateBreakdown({ revC: fm.get('revenue')||0, clickC: fm.get('clicks')||0, priorC: fm.get('prior_spend')||0, convC: fm.get('conversion')||0 });
    } catch (err) {
      setLoading(false);
      showError('Network error. Try again.');
      console.error(err);
    }
  });

  // Initialize charts
  const trendCtx = document.getElementById('trendChart')?.getContext('2d');
  const breakdownCtx = document.getElementById('breakdownChart')?.getContext('2d');

  let trendChart = null;
  if (trendCtx) {
    const grad = trendCtx.createLinearGradient(0, 0, 0, 200);
    grad.addColorStop(0, 'rgba(11,95,255,0.14)');
    grad.addColorStop(1, 'rgba(11,95,255,0.02)');

    trendChart = new Chart(trendCtx, {
      type: 'line',
      data: { labels: [], datasets: [{ label: 'Prediction', data: [], borderColor: 'rgba(11,95,255,0.95)', backgroundColor: grad, tension: 0.3, fill: true, pointRadius: 2 }] },
      options: { plugins: { legend: { display: false }, tooltip: { mode: 'index', intersect: false } }, interaction: { mode: 'nearest', axis: 'x', intersect: false }, scales: { x: { display: true, grid: { color: 'rgba(15,23,36,0.03)' } }, y: { beginAtZero: true, grid: { color: 'rgba(15,23,36,0.03)' } } }, animation: { duration: 500 } }
    });
  }

  let breakdownChart = null;
  if (breakdownCtx) {
    breakdownChart = new Chart(breakdownCtx, {
      type: 'doughnut',
      data: { labels: ['Revenue', 'Clicks', 'Prior Spend', 'Conversions'], datasets: [{ data: [0,0,0,0], backgroundColor: ['#0b5fff','#00b5d8','#f6b462','#9b59b6'], hoverOffset: 6 }] },
      options: { plugins: { legend: { position: 'bottom' } }, animation: { duration: 420 } }
    });
  }

  function pushToTrend(value) {
    if (!trendChart) return;
    const labels = trendChart.data.labels;
    const ds = trendChart.data.datasets[0].data;
    const now = new Date();
    const label = now.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
    labels.push(label); ds.push(value);
    if (labels.length>24){ labels.shift(); ds.shift(); }
    trendChart.update();
  }

  function updateBreakdown(components){
    if (!breakdownChart) return;
    breakdownChart.data.datasets[0].data = [Number(components.revC)||0, Number(components.clickC)||0, Number(components.priorC)||0, Number(components.convC)||0];
    breakdownChart.update();
  }

  // When history changes, update KPIs and charts
  function updateDashboardFromHistory(){
    const list = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
    document.getElementById('kpi-count').textContent = list.length;
    if (list.length){ document.getElementById('kpi-last').textContent = list[0].value; document.getElementById('kpi-confidence').textContent = list[0].meta || '—'; }
    const vals = list.map(i=>Number(i.value)).filter(v=>!isNaN(v));
    if (vals.length) { vals.slice(0,8).reverse().forEach(v=>pushToTrend(v)); }
  }

  // hook into saveHistory so it updates dashboard
  const origSaveHistory = saveHistory;
  saveHistory = function(entry){ origSaveHistory(entry); updateDashboardFromHistory(); };

  // initial
  spinner.hidden = true;
  renderHistory();
  updateDashboardFromHistory();

  // Theme restore
  if (localStorage.getItem('theme') === 'dark') document.body.classList.add('dark');
  themeToggle?.addEventListener('click', () => {
    document.body.classList.toggle('dark');
    localStorage.setItem('theme', document.body.classList.contains('dark') ? 'dark' : 'light');
  });

  // Debug JSON panel
  if (localStorage.getItem('debug') === '1') { debugCard && (debugCard.hidden = false); }
  debugToggle?.addEventListener('click', () => {
    if (!debugCard) return;
    debugCard.hidden = !debugCard.hidden;
    localStorage.setItem('debug', debugCard.hidden ? '0' : '1');
  });
})();