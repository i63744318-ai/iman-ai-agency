'use strict';
(function () {
  const loginForm = document.getElementById('loginForm');
  const loginMsg = document.getElementById('loginMsg');
  const panel = document.getElementById('panel');
  const leadList = document.getElementById('leadList');
  const logoutBtn = document.getElementById('logoutBtn');
  const panelMsg = document.getElementById('panelMsg');
  const refreshBtn = document.getElementById('refreshBtn');
  const dateFmt = new Intl.DateTimeFormat('fa-IR', { dateStyle: 'medium', timeStyle: 'short' });
  const numFmt = new Intl.NumberFormat('fa-IR');

  const SERVICE_FA = { website: 'ساخت وب‌سایت', automation: 'ساخت اتومیشن', training: 'آموزش هوش مصنوعی' };
  const STATUS_FA = { new: '🆕 جدید', contacted: '📞 تماس گرفته شد', customer: '✅ مشتری شد' };

  function esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, c =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function scoreBadge(score) {
    if (score == null) return '<span class="score-badge none">بدون نمره</span>';
    const cls = score < 40 ? 'score-badge low' : 'score-badge';
    return `<span class="${cls}">⭐ ${numFmt.format(score)}/${numFmt.format(100)}</span>`;
  }

  function fmtDate(value) {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? String(value ?? '') : dateFmt.format(d);
  }

  function renderLeads(leads) {
    leadList.setAttribute('aria-busy', 'false');
    if (!leads.length) {
      leadList.innerHTML = '<p class="empty">هنوز لیدی ثبت نشده 📭</p>';
      return;
    }
    leadList.innerHTML = leads.map(lead => `
      <article class="lead-item" data-id="${lead.id}">
        <div class="lead-top">
          <span class="lead-name">${esc(lead.name)}</span>
          ${scoreBadge(lead.score)}
        </div>
        <div class="lead-meta">
          <span>📱 <a dir="ltr" href="tel:${esc(lead.phone)}">${esc(lead.phone)}</a></span>
          <span>✉️ <a dir="ltr" href="mailto:${esc(lead.email)}">${esc(lead.email)}</a></span>
          <span>🛠 ${esc(SERVICE_FA[lead.service] || lead.service)}</span>
          <span>🕐 <time datetime="${esc(lead.created_at)}">${esc(fmtDate(lead.created_at))}</time></span>
        </div>
        <p class="lead-desc">${esc(lead.description)}</p>
        ${lead.ai_summary ? `<p class="lead-ai">🧠 ${esc(lead.ai_summary)}</p>` : ''}
        <div class="lead-actions">
          <label>وضعیت:
            <select name="status-${lead.id}" autocomplete="off" aria-label="وضعیت لید ${esc(lead.name)}" data-status="${lead.id}">
              ${Object.entries(STATUS_FA).map(([v, label]) =>
                `<option value="${v}"${lead.status === v ? ' selected' : ''}>${label}</option>`).join('')}
            </select>
          </label>
          <a class="btn btn-gold btn-sm" href="tel:${esc(lead.phone)}">تماس 📞</a>
        </div>
      </article>`).join('');

    leadList.querySelectorAll('[data-status]').forEach(sel => {
      sel.dataset.prev = sel.value;
      sel.addEventListener('change', async () => {
        const prev = sel.dataset.prev;
        sel.disabled = true;
        panelMsg.textContent = 'در حال ذخیره وضعیت…'; panelMsg.className = 'form-msg admin-status';
        try {
          const res = await fetch(`/api/admin/leads/${sel.dataset.status}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status: sel.value }),
          });
          if (!res.ok) throw new Error('save failed');
          sel.dataset.prev = sel.value;
          panelMsg.textContent = 'وضعیت ذخیره شد.'; panelMsg.classList.add('ok');
        } catch {
          sel.value = prev;
          panelMsg.textContent = 'ذخیره وضعیت ناموفق بود؛ دوباره تلاش کن.'; panelMsg.classList.add('bad');
        } finally { sel.disabled = false; }
      });
    });
  }

  async function loadLeads() {
    refreshBtn.disabled = true; refreshBtn.setAttribute('aria-busy', 'true');
    refreshBtn.innerHTML = '<span class="spinner" aria-hidden="true"></span> در حال بارگذاری…';
    leadList.setAttribute('aria-busy', 'true');
    if (!panel.hidden) leadList.innerHTML = '<p class="empty loading-state">در حال بارگذاری لیدها…</p>';
    try {
      const res = await fetch('/api/admin/leads');
      if (res.status === 401) { showLogin(); return; }
      if (!res.ok) throw new Error('load failed');
      const data = await res.json();
      loginForm.hidden = true;
      panel.hidden = false;
      logoutBtn.hidden = false;
      panelMsg.textContent = ''; panelMsg.className = 'form-msg admin-status';
      renderLeads(data.leads || []);
    } catch {
      if (!panel.hidden) {
        leadList.setAttribute('aria-busy', 'false');
        panelMsg.textContent = 'بارگذاری لیدها ناموفق بود؛ تازه‌سازی رو دوباره بزن.';
        panelMsg.className = 'form-msg admin-status bad';
        leadList.innerHTML = '<p class="empty">لیدها بارگذاری نشدن.</p>';
      } else { showLogin(); }
    } finally {
      refreshBtn.disabled = false; refreshBtn.setAttribute('aria-busy', 'false');
      refreshBtn.textContent = '↻ تازه‌سازی';
    }
  }

  function showLogin() {
    loginForm.hidden = false;
    panel.hidden = true;
    logoutBtn.hidden = true;
  }

  loginForm.addEventListener('submit', async e => {
    e.preventDefault();
    loginMsg.textContent = ''; loginMsg.className = 'form-msg';
    const btn = document.getElementById('loginBtn');
    btn.disabled = true; btn.setAttribute('aria-busy', 'true');
    btn.innerHTML = '<span class="spinner" aria-hidden="true"></span><span class="btn-label">در حال ورود…</span>';
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: document.getElementById('password').value }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.ok) { loginForm.reset(); loadLeads(); }
      else { loginMsg.textContent = data.error || 'ورود ناموفق بود.'; loginMsg.classList.add('bad'); }
    } catch {
      loginMsg.textContent = 'ارتباط با سرور برقرار نشد.';
      loginMsg.classList.add('bad');
    } finally {
      btn.disabled = false; btn.setAttribute('aria-busy', 'false');
      btn.innerHTML = '<span class="btn-label">ورود</span>';
    }
  });

  refreshBtn.addEventListener('click', loadLeads);
  logoutBtn.addEventListener('click', async () => {
    await fetch('/api/admin/logout', { method: 'POST' }).catch(() => {});
    showLogin();
  });

  loadLeads(); // if session cookie still valid, go straight to panel
})();
