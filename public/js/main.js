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

  function showErrors(errors) {
    form.querySelectorAll('.err').forEach(el => {
      el.textContent = errors[el.dataset.err] || '';
    });
  }

  form.addEventListener('submit', async e => {
    e.preventDefault();
    showErrors({});
    msg.textContent = ''; msg.className = 'form-msg';
    btn.disabled = true; btn.textContent = 'در حال ارسال…';

    const payload = Object.fromEntries(new FormData(form).entries());
    try {
      const res = await fetch('/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.ok) {
        form.reset();
        msg.textContent = '✅ درخواستت ثبت شد! به‌زودی باهات تماس می‌گیریم.';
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
})();
// Reveal on scroll (framer-motion principle, native + reduced-motion safe)
(function(){const els=document.querySelectorAll('.reveal');
 if(!('IntersectionObserver' in window)||matchMedia('(prefers-reduced-motion: reduce)').matches){els.forEach(e=>e.classList.add('in'));return;}
 const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target);}}),{threshold:.12});
 els.forEach(e=>io.observe(e));})();
