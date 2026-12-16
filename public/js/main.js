'use strict';
(function () {
  document.getElementById('year').textContent = new Date().getFullYear();

  // Mobile menu
  const burger = document.getElementById('burger');
  const navLinks = document.getElementById('navLinks');
  burger.addEventListener('click', () => {
    const open = navLinks.classList.toggle('open');
    burger.classList.toggle('open', open);
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'بستن منو' : 'باز کردن منو');
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && navLinks.classList.contains('open')) {
      navLinks.classList.remove('open'); burger.classList.remove('open');
      burger.setAttribute('aria-expanded', 'false'); burger.focus();
    }
  });
  navLinks.addEventListener('click', e => {
    if (e.target.tagName === 'A') {
      navLinks.classList.remove('open');
      burger.classList.remove('open');
      burger.setAttribute('aria-expanded', 'false');
    }
  });

  // Service cards pre-select the form service
  const serviceSelect = document.getElementById('f-service');
  document.querySelectorAll('[data-service]').forEach(link => {
    link.addEventListener('click', () => { serviceSelect.value = link.dataset.service; });
  });

  // Lead form
  const form = document.getElementById('leadForm');
  const msg = document.getElementById('formMsg');
  const btn = document.getElementById('submitBtn');

  const fieldOf = { name: 'f-name', phone: 'f-phone', email: 'f-email', service: 'f-service', description: 'f-desc' };
  function showErrors(errors) {
    form.querySelectorAll('.err').forEach(el => {
      const text = errors[el.dataset.err] || '';
      el.textContent = text;
      const input = document.getElementById(fieldOf[el.dataset.err]);
      if (input) { if (text) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid'); }
    });
    const first = Object.keys(errors).find(k => errors[k] && fieldOf[k]);
    if (first) document.getElementById(fieldOf[first]).focus();
  }

  form.addEventListener('submit', async e => {
    e.preventDefault();
    showErrors({});
    msg.textContent = ''; msg.className = 'form-msg';
    btn.disabled = true; btn.textContent = 'در حال ارسال…';

    const payload = Object.fromEntries(new FormData(form).entries());
    // Persian/Arabic digits -> ASCII so Iranian mobile numbers validate
    payload.phone = String(payload.phone || '').replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
    try {
      const res = await fetch('/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.ok) {
        form.reset();
        msg.textContent = 'درخواستت ثبت شد؛ به‌زودی باهات تماس می‌گیریم.';
        msg.classList.add('ok');
      } else if (data.errors) {
        showErrors(data.errors);
        msg.textContent = 'لطفاً خطاهای فرم رو اصلاح کن.';
        msg.classList.add('bad');
      } else {
        msg.textContent = data.error || 'خطایی رخ داد؛ دوباره تلاش کن.';
        msg.classList.add('bad');
      }
    } catch {
      msg.textContent = 'ارتباط با سرور برقرار نشد؛ اینترنتت رو چک کن و دوباره تلاش کن.';
      msg.classList.add('bad');
    } finally {
      btn.disabled = false; btn.textContent = 'ارسال درخواست ←';
    }
  });
  const sticky = document.querySelector('.sticky-cta');
  if (sticky && 'IntersectionObserver' in window) {
    const seen = new Set();
    const io = new IntersectionObserver(es => {
      es.forEach(e => e.isIntersecting ? seen.add(e.target) : seen.delete(e.target));
      sticky.classList.toggle('hidden', seen.size > 0);
    }, { threshold: 0.15 });
    document.querySelectorAll('.hero, .contact').forEach(el => io.observe(el));
  }
})();
