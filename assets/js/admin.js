/* iman admin: login, list leads, status/delete, fetch AI models. */
(function () {
  'use strict';
  var token = sessionStorage.getItem('iman-admin-token') || '';

  function api(path, body) {
    return fetch('/.netlify/functions/' + path, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body || {})
    }).then(function (r) { return r.json().then(function (j) { return { status: r.status, body: j }; }); });
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function showPanel() {
    document.getElementById('loginBox').style.display = 'none';
    document.getElementById('panel').style.display = 'block';
    loadLeads();
    var url = localStorage.getItem('iman-ai-url') || '';
    var model = localStorage.getItem('iman-ai-model') || '';
    if (url) document.getElementById('aiUrl').value = url;
    if (model) document.getElementById('aiModel').value = model;
  }

  async function login() {
    var pw = document.getElementById('pw').value;
    var msg = document.getElementById('loginMsg');
    msg.className = 'form-msg'; msg.textContent = '';
    var r = await api('admin-leads', { action: 'login', password: pw });
    if (r.status === 200 && r.body.ok && r.body.token) {
      token = r.body.token;
      sessionStorage.setItem('iman-admin-token', token);
      showPanel();
    } else {
      msg.className = 'form-msg err'; msg.textContent = 'رمز اشتباه است.';
    }
  }

  async function loadLeads() {
    var box = document.getElementById('leads');
    box.innerHTML = '<p class="small">در حال بارگذاری…</p>';
    var r = await api('admin-leads', { action: 'list', token: token });
    if (r.status === 401 || !r.body.ok) {
      sessionStorage.removeItem('iman-admin-token'); token = '';
      document.getElementById('panel').style.display = 'none';
      document.getElementById('loginBox').style.display = 'block';
      return;
    }
    var leads = r.body.leads || [];
    document.getElementById('stats').textContent =
      'تعداد لید: ' + leads.length + (leads.length ? ' — میانگین نمره: ' + Math.round(leads.reduce(function (a, l) { return a + (l.score || 0); }, 0) / leads.length) : '');
    if (!leads.length) { box.innerHTML = '<p class="small">هنوز لیدی ثبت نشده است.</p>'; return; }
    box.innerHTML = leads.map(function (l) {
      return '<div class="lead"><div class="lead-head"><strong>' + esc(l.name) + '</strong>' +
        '<span class="score-badge">' + (l.score == null ? '—' : l.score + ' / 100') + '</span></div>' +
        '<div class="meta">' + esc(l.phone || '') + ' · ' + esc(l.email || '') + ' · ' + esc(l.service || '') + ' · ' + esc(l.created_at || '') + '</div>' +
        '<p>' + esc(l.message || '') + '</p>' +
        (l.summary ? '<p class="small">خلاصه: ' + esc(l.summary) + '</p>' : '') +
        '<label>وضعیت<select data-id="' + esc(l.id) + '" class="statusSel">' +
        ['new', 'contacted', 'done'].map(function (s) {
          return '<option value="' + s + '"' + (l.status === s ? ' selected' : '') + '>' + s + '</option>';
        }).join('') + '</select></label>' +
        ' <button class="btn btn-ghost delBtn" data-id="' + esc(l.id) + '" type="button">حذف</button></div>';
    }).join('');
    box.querySelectorAll('.statusSel').forEach(function (sel) {
      sel.addEventListener('change', async function () {
        await api('admin-leads', { action: 'update-status', token: token, id: sel.getAttribute('data-id'), status: sel.value });
        loadLeads();
      });
    });
    box.querySelectorAll('.delBtn').forEach(function (b) {
      b.addEventListener('click', async function () {
        if (!confirm('این لید حذف شود؟')) return;
        await api('admin-leads', { action: 'delete', token: token, id: b.getAttribute('data-id') });
        loadLeads();
      });
    });
  }

  async function fetchModels() {
    var msg = document.getElementById('modelsMsg');
    var list = document.getElementById('modelsList');
    msg.className = 'form-msg'; msg.textContent = 'در حال دریافت…'; list.innerHTML = '';
    var baseUrl = document.getElementById('aiUrl').value.trim();
    var apiKey = document.getElementById('aiKey').value.trim();
    localStorage.setItem('iman-ai-url', baseUrl);
    var r = await api('fetch-models', { token: token, apiKey: apiKey, baseUrl: baseUrl });
    if (!r.body.ok) {
      msg.className = 'form-msg err';
      msg.textContent = r.body.error || 'دریافت لیست مدل‌ها ناموفق بود.';
      return;
    }
    var models = r.body.models || [];
    msg.className = 'form-msg ok';
    msg.textContent = models.length ? models.length + ' مدل پیدا شد.' : 'لیست خالی برگشت.';
    list.innerHTML = models.map(function (m) {
      return '<button type="button" class="lang-btn modelChip">' + esc(m) + '</button>';
    }).join('');
    list.querySelectorAll('.modelChip').forEach(function (chip) {
      chip.addEventListener('click', function () {
        document.getElementById('aiModel').value = chip.textContent;
        localStorage.setItem('iman-ai-model', chip.textContent);
        document.getElementById('modelHint').textContent =
          'مدل انتخاب شد. آن را در Netlify با نام AI_MODEL تنظیم کنید.';
      });
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    document.getElementById('loginBtn').addEventListener('click', login);
    document.getElementById('pw').addEventListener('keydown', function (e) { if (e.key === 'Enter') login(); });
    document.getElementById('refreshBtn').addEventListener('click', loadLeads);
    document.getElementById('logoutBtn').addEventListener('click', function () {
      sessionStorage.removeItem('iman-admin-token'); token = '';
      document.getElementById('panel').style.display = 'none';
      document.getElementById('loginBox').style.display = 'block';
    });
    document.getElementById('fetchModelsBtn').addEventListener('click', fetchModels);
    document.getElementById('aiModel').addEventListener('change', function (e) {
      localStorage.setItem('iman-ai-model', e.target.value);
    });
    if (token) showPanel();
  });
})();
