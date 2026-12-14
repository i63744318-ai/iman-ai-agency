'use strict';
(function () {
  const loginForm = document.getElementById('loginForm');
  const loginMsg = document.getElementById('loginMsg');
  const panel = document.getElementById('panel');
  const leadList = document.getElementById('leadList');
  const logoutBtn = document.getElementById('logoutBtn');

  const SERVICE_FA = { website: 'ساخت وب‌سایت', automation: 'ساخت اتومیشن', training: 'آموزش هوش مصنوعی' };
  const STATUS_FA = { new: '🆕 جدید', contacted: '📞 تماس گرفته شد', customer: '✅ مشتری شد' };

  function esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, c =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function scoreBadge(score) {
    if (score == null) return '<span class="score-badge none">بدون نمره</span>';
    const cls = score < 40 ? 'score-badge low' : 'score-badge';
    return `<span class="${cls}">⭐ ${score}/100</span>`;
  }

  function renderLeads(leads) {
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
          <span>🕐 ${esc(lead.created_at)}</span>
        </div>
        <p class="lead-desc">${esc(lead.description)}</p>
        ${lead.ai_summary ? `<p class="lead-ai">🧠 ${esc(lead.ai_summary)}</p>` : ''}
        <div class="lead-actions">
          <label>وضعیت:
            <select data-status="${lead.id}">
              ${Object.entries(STATUS_FA).map(([v, label]) =>
                `<option value="${v}"${lead.status === v ? ' selected' : ''}>${label}</option>`).join('')}
            </select>
          </label>
          <a class="btn btn-gold btn-sm" href="tel:${esc(lead.phone)}">تماس 📞</a>
        </div>
      </article>`).join('');

    leadList.querySelectorAll('[data-status]').forEach(sel => {
      sel.addEventListener('change', async () => {
        const res = await fetch(`/api/admin/leads/${sel.dataset.status}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: sel.value }),
        });
        if (!res.ok) { alert('ذخیره وضعیت ناموفق بود.'); loadLeads(); }
      });
    });
  }

  async function loadLeads() {
    const res = await fetch('/api/admin/leads');
    if (res.status === 401) { showLogin(); return; }
    const data = await res.json();
    loginForm.hidden = true;
    panel.hidden = false;
    logoutBtn.hidden = false;
    renderLeads(data.leads || []);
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
    btn.disabled = true;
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
    } finally { btn.disabled = false; }
  });

  document.getElementById('refreshBtn').addEventListener('click', loadLeads);
  logoutBtn.addEventListener('click', async () => {
    await fetch('/api/admin/logout', { method: 'POST' }).catch(() => {});
    showLogin();
  });

  loadLeads(); // if session cookie still valid, go straight to panel
})();
