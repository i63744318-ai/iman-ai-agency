'use strict';
(function () {
  document.getElementById('year').textContent = new Intl.DateTimeFormat('fa-IR', { year: 'numeric' }).format(new Date());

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
      burger.setAttribute('aria-label', 'باز کردن منو');
    }
  });
  window.addEventListener('resize', () => {
    if (window.innerWidth > 768 && navLinks.classList.contains('open')) {
      navLinks.classList.remove('open'); burger.classList.remove('open');
      burger.setAttribute('aria-expanded', 'false');
      burger.setAttribute('aria-label', 'باز کردن منو');
    }
  }, { passive: true });

  // Marquee pause control (autoplay motion > 5s)
  const marquee = document.querySelector('.marquee');
  const marqueePause = document.getElementById('marqueePause');
  if (marquee && marqueePause) {
    marqueePause.addEventListener('click', () => {
      const paused = marquee.classList.toggle('paused');
      marqueePause.setAttribute('aria-pressed', String(paused));
      marqueePause.setAttribute('aria-label', paused ? 'ادامه حرکت نوار' : 'توقف حرکت نوار');
      marqueePause.textContent = paused ? 'ادامه' : 'توقف';
    });
  }

  // Service cards pre-select the form service
  const serviceSelect = document.getElementById('f-service');
  document.querySelectorAll('[data-service]').forEach(link => {
    link.addEventListener('click', () => { serviceSelect.value = link.dataset.service; formDirty = true; });
  });

  // Lead form
  let formDirty = false;
  // Practical project planner (replaces decorative canvas)
  const plans={website:['سایت + فرم درخواست','مشاوره رایگان'],automation:['ثبت و اولویت‌بندی خودکار','بررسی فرآیند فعلی'],training:['مسیر عملی + پروژه واقعی','تعیین سطح و هدف']};
  document.querySelectorAll('[data-plan]').forEach(btn=>btn.addEventListener('click',()=>{
    document.querySelectorAll('[data-plan]').forEach(b=>{b.classList.toggle('active',b===btn);b.setAttribute('aria-pressed',String(b===btn))});
    const [out,step]=plans[btn.dataset.plan];
    document.getElementById('planOutput').textContent=out;
    document.getElementById('planStep').textContent=step;
    serviceSelect.value=btn.dataset.plan; formDirty=true;
  }));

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

  window.addEventListener('beforeunload', e => {
    if (!formDirty) return;
    e.preventDefault();
    e.returnValue = '';
  });
  form.querySelectorAll('input,select,textarea').forEach(el => {
    el.addEventListener('input', () => { formDirty = true;
      el.removeAttribute('aria-invalid');
      const key = Object.keys(fieldOf).find(k => fieldOf[k] === el.id);
      const err = key && form.querySelector(`[data-err="${key}"]`);
      if (err) err.textContent = '';
    });
  });

  function validate(payload) {
    const errors = {};
    if (String(payload.name || '').trim().length < 2) errors.name = 'نامت رو کامل بنویس.';
    if (!/^\+?\d{10,15}$/.test(String(payload.phone || '').replace(/[\s()-]/g, ''))) errors.phone = 'شماره موبایل معتبر نیست؛ مثل 09123456789.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(payload.email || '').trim())) errors.email = 'ایمیل معتبر نیست؛ مثل you@mail.com.';
    if (!payload.service) errors.service = 'نوع خدمت رو انتخاب کن.';
    if (String(payload.description || '').trim().length < 10) errors.description = 'توضیح پروژه رو کمی کامل‌تر بنویس (حداقل ۱۰ حرف).';
    return errors;
  }

  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (btn.disabled) return;
    showErrors({});
    msg.textContent = ''; msg.className = 'form-msg';
    btn.disabled = true; btn.setAttribute('aria-busy', 'true'); btn.innerHTML = '<span class="spinner" aria-hidden="true"></span><span class="btn-label">در حال ارسال…</span>';

    const payload = Object.fromEntries(new FormData(form).entries());
    // Persian/Arabic digits -> ASCII so Iranian mobile numbers validate
    payload.phone = String(payload.phone || '').replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
    const localErrors = validate(payload);
    if (Object.keys(localErrors).length) {
      showErrors(localErrors);
      msg.textContent = 'چند مورد رو اصلاح کن تا درخواستت ارسال بشه.';
      msg.classList.add('bad');
      btn.disabled = false; btn.setAttribute('aria-busy', 'false'); btn.innerHTML = '<span class="btn-label">ارسال درخواست ←</span>';
      return;
    }
    try {
      const res = await fetch('/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.ok) {
        form.reset(); formDirty = false;
        msg.textContent = 'درخواستت ثبت شد. قدم بعدی: بررسی و تماس برای مشاوره رایگان.';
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
      btn.disabled = false; btn.setAttribute('aria-busy', 'false'); btn.innerHTML = '<span class="btn-label">ارسال درخواست ←</span>';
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
