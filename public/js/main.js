'use strict';
(function () {
  var yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = new Intl.DateTimeFormat('fa-IR', { year: 'numeric' }).format(new Date());

  /* Mobile menu */
  var burger = document.getElementById('burger');
  var navLinks = document.getElementById('navLinks');
  function setMenu(open) {
    navLinks.classList.toggle('open', open);
    burger.classList.toggle('open', open);
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'بستن منو' : 'باز کردن منو');
  }
  burger.addEventListener('click', function () { setMenu(!navLinks.classList.contains('open')); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && navLinks.classList.contains('open')) { setMenu(false); burger.focus(); }
  });
  document.addEventListener('click', function (e) {
    if (navLinks.classList.contains('open') && !navLinks.contains(e.target) && !burger.contains(e.target)) setMenu(false);
  });
  navLinks.addEventListener('click', function (e) { if (e.target.closest('a')) setMenu(false); });
  window.addEventListener('resize', function () {
    if (window.innerWidth > 900 && navLinks.classList.contains('open')) setMenu(false);
  }, { passive: true });

  /* Planner: service + goal -> output / first step / what we need */
  var PLANS = {
    website: {
      label: 'وب‌سایت',
      goals: {
        sell: { label: 'فروش آنلاین', out: 'سایت فروش + فرم سفارش/درخواست', step: 'مشاوره رایگان و شناخت محصول', need: 'لیست محصول‌ها و هدفت', starter: 'برای فروش آنلاین کسب‌وکارم وب‌سایت می‌خوام. ' },
        leads: { label: 'گرفتن درخواست مشتری', out: 'سایت + فرم لید + پنل مدیریت', step: 'مشاوره رایگان', need: 'خدمات و مشتری هدفت', starter: 'برای گرفتن درخواست مشتری وب‌سایت می‌خوام. ' },
        brand: { label: 'معرفی و اعتبار برند', out: 'سایت معرفی حرفه‌ای و سریع', step: 'مشاوره رایگان', need: 'لوگو و متن‌های پایه‌ت', starter: 'برای معرفی و اعتبار برندم وب‌سایت می‌خوام. ' }
      }
    },
    automation: {
      label: 'اتومیشن',
      goals: {
        leads: { label: 'از دست ندادن لید', out: 'ثبت + نمره‌دهی + اعلان تلگرام', step: 'بررسی فرآیند فعلی‌ت', need: 'مسیر فعلی درخواست‌ها', starter: 'می‌خوام درخواست مشتری‌ها خودکار ثبت و اولویت‌بندی بشن. ' },
        manual: { label: 'کم کردن کار دستی', out: 'خودکارسازی کار تکراری تیمت', step: 'شناخت کارهای تکراری', need: 'لیست کارهای دستی روزانه', starter: 'برای کم کردن کار دستی تیمم اتومیشن می‌خوام. ' },
        report: { label: 'گزارش و پیگیری', out: 'پنل پیگیری + گزارش خودکار', step: 'بررسی داده‌های فعلی', need: 'منبع داده‌ت (فرم/اکسل/سایت)', starter: 'برای گزارش‌گیری و پیگیری خودکار اتومیشن می‌خوام. ' }
      }
    },
    training: {
      label: 'آموزش',
      goals: {
        self: { label: 'یادگیری خودم', out: 'مسیر عملی + پروژه واقعی خودت', step: 'تعیین سطح و هدف', need: 'هدفت از یادگیری', starter: 'برای خودم آموزش کاربردی هوش مصنوعی می‌خوام. ' },
        team: { label: 'آموزش تیمم', out: 'آموزش تیمی با خروجی قابل استفاده', step: 'شناخت نیاز تیم', need: 'تعداد و سطح تیمت', starter: 'برای تیمم آموزش کاربردی هوش مصنوعی می‌خوام. ' },
        income: { label: 'درآمد با هوش مصنوعی', out: 'مهارت + نمونه‌کار + مسیر مشتری', step: 'تعیین سطح و هدف درآمدی', need: 'زمان و مهارت فعلی‌ت', starter: 'می‌خوام با هوش مصنوعی درآمد بسازم و آموزش عملی لازم دارم. ' }
      }
    }
  };
  var serviceSelect = document.getElementById('f-service');
  var descEl = document.getElementById('f-desc');
  var goalWrap = document.getElementById('goalChips');
  var curService = 'website', curGoal = 'sell', starterApplied = '';

  function renderGoals() {
    goalWrap.innerHTML = '';
    Object.keys(PLANS[curService].goals).forEach(function (key) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'chip' + (key === curGoal ? ' active' : '');
      b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(key === curGoal));
      b.dataset.goal = key; b.textContent = PLANS[curService].goals[key].label;
      b.addEventListener('click', function () { curGoal = key; renderGoals(); renderPlan(); });
      goalWrap.appendChild(b);
    });
  }
  function renderPlan() {
    var g = PLANS[curService].goals[curGoal];
    document.getElementById('planOutput').textContent = g.out;
    document.getElementById('planStep').textContent = g.step;
    document.getElementById('planNeed').textContent = g.need;
    document.getElementById('planSummary').textContent = PLANS[curService].label + ' برای «' + g.label + '» — فرم با همین انتخاب پر می‌شه.';
    serviceSelect.value = curService;
  }
  document.querySelectorAll('[data-plan]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      curService = btn.dataset.plan;
      curGoal = Object.keys(PLANS[curService].goals)[0];
      document.querySelectorAll('[data-plan]').forEach(function (b) {
        var on = b === btn;
        b.classList.toggle('active', on);
        b.setAttribute('aria-checked', String(on));
      });
      renderGoals(); renderPlan();
    });
  });
  document.getElementById('planCta').addEventListener('click', function () {
    var starter = PLANS[curService].goals[curGoal].starter;
    if (!descEl.value.trim() || descEl.value === starterApplied) {
      descEl.value = starter; starterApplied = starter;
    }
    serviceSelect.value = curService;
  });
  renderGoals(); renderPlan();

  /* Service cards preselect form (no dirty flag: user typed nothing yet) */
  document.querySelectorAll('[data-service]').forEach(function (link) {
    link.addEventListener('click', function () { serviceSelect.value = link.dataset.service; });
  });

  /* Lead form */
  var form = document.getElementById('leadForm');
  var msg = document.getElementById('formMsg');
  var btn = document.getElementById('submitBtn');
  var BTN_HTML = '<span class="btn-label">ارسال و رزرو مشاوره رایگان ←</span>';
  var fieldOf = { name: 'f-name', phone: 'f-phone', email: 'f-email', service: 'f-service', description: 'f-desc' };
  var errOf = { name: 'err-name', phone: 'err-phone', email: 'err-email', service: 'err-service', description: 'err-description' };
  var formDirty = false;

  function showErrors(errors, focusFirst) {
    Object.keys(fieldOf).forEach(function (key) {
      var text = errors[key] || '';
      document.getElementById(errOf[key]).textContent = text;
      var input = document.getElementById(fieldOf[key]);
      if (text) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid');
    });
    if (focusFirst) {
      var first = Object.keys(errors).find(function (k) { return errors[k] && fieldOf[k]; });
      if (first) document.getElementById(fieldOf[first]).focus();
    }
  }
  form.querySelectorAll('input,select,textarea').forEach(function (el) {
    el.addEventListener('input', function () {
      formDirty = true;
      el.removeAttribute('aria-invalid');
      var key = Object.keys(fieldOf).find(function (k) { return fieldOf[k] === el.id; });
      if (key) document.getElementById(errOf[key]).textContent = '';
    });
  });
  window.addEventListener('beforeunload', function (e) {
    if (!formDirty) return;
    e.preventDefault(); e.returnValue = '';
  });

  function normalizeDigits(s) {
    return String(s || '')
      .replace(/[۰-۹]/g, function (d) { return '۰۱۲۳۴۵۶۷۸۹'.indexOf(d); })
      .replace(/[٠-٩]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); });
  }
  function validate(p) {
    var errors = {};
    if (String(p.name || '').trim().length < 2) errors.name = 'نامت رو کامل بنویس.';
    if (!/^\+?\d{10,15}$/.test(String(p.phone || '').replace(/[\s()-]/g, ''))) errors.phone = 'شماره موبایل معتبر نیست؛ مثل 09123456789.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(p.email || '').trim())) errors.email = 'ایمیل معتبر نیست؛ مثل you@mail.com.';
    if (!p.service) errors.service = 'نوع خدمت رو انتخاب کن.';
    if (String(p.description || '').trim().length < 10) errors.description = 'توضیح پروژه رو کمی کامل‌تر بنویس (حداقل ۱۰ حرف).';
    return errors;
  }
  function resetBtn() { btn.disabled = false; btn.removeAttribute('aria-busy'); btn.innerHTML = BTN_HTML; }

  form.addEventListener('submit', async function (e) {
    e.preventDefault();
    if (btn.disabled) return;
    showErrors({}, false);
    msg.textContent = ''; msg.className = 'form-msg';
    var payload = Object.fromEntries(new FormData(form).entries());
    payload.phone = normalizeDigits(payload.phone);
    var localErrors = validate(payload);
    if (Object.keys(localErrors).length) {
      showErrors(localErrors, true);
      msg.textContent = 'چند مورد رو اصلاح کن تا درخواستت ارسال بشه.';
      msg.classList.add('bad');
      return;
    }
    btn.disabled = true; btn.setAttribute('aria-busy', 'true');
    btn.innerHTML = '<span class="spinner" aria-hidden="true"></span><span class="btn-label">در حال ارسال…</span>';
    try {
      var res = await fetch('/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      var data = await res.json().catch(function () { return {}; });
      if (res.ok && data.ok) {
        form.reset(); formDirty = false; starterApplied = '';
        renderPlan();
        msg.textContent = 'درخواستت ثبت شد ✓ قدم بعدی: بررسی و تماس برای مشاوره رایگان.';
        msg.classList.add('ok');
        msg.focus({ preventScroll: false });
      } else if (data.errors) {
        showErrors(data.errors, true);
        msg.textContent = 'لطفاً خطاهای فرم رو اصلاح کن.';
        msg.classList.add('bad');
      } else {
        msg.textContent = data.error || 'خطایی رخ داد؛ دوباره تلاش کن.';
        msg.classList.add('bad');
      }
    } catch (err) {
      msg.textContent = 'ارتباط با سرور برقرار نشد؛ اینترنتت رو چک کن و دوباره تلاش کن.';
      msg.classList.add('bad');
    } finally { resetBtn(); }
  });

  /* Sticky CTA hides over hero + contact */
  var sticky = document.getElementById('stickyCta');
  if (sticky && 'IntersectionObserver' in window) {
    var seen = new Set();
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (en) { if (en.isIntersecting) seen.add(en.target); else seen.delete(en.target); });
      sticky.classList.toggle('hidden', seen.size > 0);
    }, { threshold: 0.12 });
    document.querySelectorAll('.hero, .contact').forEach(function (el) { io.observe(el); });
  }
})();
