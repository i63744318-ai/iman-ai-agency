/* iman — frontend: bilingual toggle + live animated 3D-style hero canvas. */
(function () {
  'use strict';

  var I18N = {
    fa: {
      nav_services: 'خدمات', nav_about: 'درباره ما', nav_contact: 'تماس با ما',
      nav_cta: 'شروع پروژه',
      hero_badge: 'آژانس هوش مصنوعی iman',
      hero_title: 'هوش مصنوعی، <span>ساده و کاربردی</span> برای کسب‌وکار شما',
      hero_lead: 'وب‌سایت می‌سازیم، کارها را اتوماتیک می‌کنیم و هوش مصنوعی را به شما آموزش می‌دهیم — سریع، زیبا و قابل اندازه‌گیری.',
      hero_cta1: 'مشاوره رایگان', hero_cta2: 'خدمات ما',
      stat1: 'پروژه تحویل‌شده', stat2: 'ساعت اتومیشن', stat3: 'هنرجو',
      services_title: 'خدمات <span>ما</span>',
      services_sub: 'سه خدمت اصلی آژانس iman — از ایده تا اجرا.',
      s1_t: 'ساختن وب‌سایت', s1_d: 'وب‌سایت سریع، زیبا و واکنش‌گرا برای موبایل، دسکتاپ، آیفون و آیپد.',
      s2_t: 'ساختن اتومیشن', s2_d: 'اتومیشن با n8n و ابزارهای هوش مصنوعی؛ کارهای تکراری را حذف کنید.',
      s3_t: 'آموزش هوش مصنوعی', s3_d: 'آموزش عملی و ساده هوش مصنوعی برای شما و تیم‌تان.',
      about_title: 'درباره <span>ما</span>',
      about_p1: 'iman یک آژانس هوش مصنوعی است. ما به کسب‌وکارها کمک می‌کنیم با وب‌سایت، اتومیشن و آموزش، سریع‌تر و هوشمندتر کار کنند.',
      about_p2: 'هدف ما ساده است: تکنولوژی پیچیده را به یک ابزار ساده و سودمند برای شما تبدیل کنیم.',
      contact_title: 'تماس <span>با ما</span>',
      contact_sub: 'پیام بفرستید؛ تیم ما بر اساس اولویت با شما تماس می‌گیرد.',
      f_name: 'نام', f_phone: 'شماره تماس', f_email: 'ایمیل', f_service: 'خدمت موردنیاز', f_msg: 'پیام شما',
      f_service_web: 'ساختن وب‌سایت', f_service_auto: 'ساختن اتومیشن', f_service_ai: 'آموزش هوش مصنوعی', f_service_other: 'سایر',
      f_send: 'ارسال پیام', f_sending: 'در حال ارسال…',
      f_ok: 'پیام شما رسید. به‌زودی با شما تماس می‌گیریم.',
      f_err: 'ارسال نشد. دوباره تلاش کنید.',
      f_fill: 'لطفاً همه فیلدهای لازم را کامل کنید.',
      footer: 'آژانس هوش مصنوعی iman — وب‌سایت، اتومیشن و آموزش هوش مصنوعی.'
    },
    en: {
      nav_services: 'Services', nav_about: 'About', nav_contact: 'Contact',
      nav_cta: 'Start a project',
      hero_badge: 'iman AI Agency',
      hero_title: 'AI, <span>simple and useful</span> for your business',
      hero_lead: 'We build websites, automate your work, and teach you AI — fast, beautiful, and measurable.',
      hero_cta1: 'Free consultation', hero_cta2: 'Our services',
      stat1: 'Projects delivered', stat2: 'Automation hours', stat3: 'Students',
      services_title: 'Our <span>Services</span>',
      services_sub: 'Three core services from iman — from idea to launch.',
      s1_t: 'Website Building', s1_d: 'Fast, beautiful, responsive websites for mobile, desktop, iPhone and iPad.',
      s2_t: 'Automation Building', s2_d: 'Automation with n8n and AI tools — remove repetitive work.',
      s3_t: 'AI Training', s3_d: 'Practical, simple AI training for you and your team.',
      about_title: 'About <span>Us</span>',
      about_p1: 'iman is an AI agency. We help businesses work faster and smarter with websites, automation, and training.',
      about_p2: 'Our goal is simple: turn complex technology into a simple, useful tool for you.',
      contact_title: 'Contact <span>Us</span>',
      contact_sub: 'Send a message — our team will contact you in priority order.',
      f_name: 'Name', f_phone: 'Phone', f_email: 'Email', f_service: 'Service needed', f_msg: 'Your message',
      f_service_web: 'Website building', f_service_auto: 'Automation building', f_service_ai: 'AI training', f_service_other: 'Other',
      f_send: 'Send message', f_sending: 'Sending…',
      f_ok: 'Message received. We will contact you soon.',
      f_err: 'Send failed. Please try again.',
      f_fill: 'Please fill in all required fields.',
      footer: 'iman AI Agency — websites, automation, and AI training.'
    }
  };

  var lang = localStorage.getItem('iman-lang') || 'fa';

  function applyLang(l) {
    lang = l;
    localStorage.setItem('iman-lang', l);
    document.documentElement.lang = l;
    document.documentElement.dir = l === 'fa' ? 'rtl' : 'ltr';
    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      var k = el.getAttribute('data-i18n');
      if (I18N[l][k] !== undefined) el.innerHTML = I18N[l][k];
    });
    document.querySelectorAll('[data-i18n-ph]').forEach(function (el) {
      var k = el.getAttribute('data-i18n-ph');
      if (I18N[l][k] !== undefined) el.placeholder = I18N[l][k];
    });
    var btn = document.getElementById('langBtn');
    if (btn) btn.textContent = l === 'fa' ? 'EN' : 'فارسی';
  }

  document.addEventListener('DOMContentLoaded', function () {
    applyLang(lang);
    var btn = document.getElementById('langBtn');
    if (btn) btn.addEventListener('click', function () { applyLang(lang === 'fa' ? 'en' : 'fa'); });
    var burger = document.getElementById('burger');
    var links = document.getElementById('navLinks');
    if (burger && links) burger.addEventListener('click', function () { links.classList.toggle('open'); });
    if (links) links.querySelectorAll('a').forEach(function (a) {
      a.addEventListener('click', function () { links.classList.remove('open'); });
    });
    startHero();
    var form = document.getElementById('leadForm');
    if (form) form.addEventListener('submit', submitLead);
  });

  function showMsg(kind, html) {
    var m = document.getElementById('formMsg');
    if (!m) return;
    m.className = 'form-msg ' + kind;
    m.innerHTML = html;
  }

  async function submitLead(e) {
    e.preventDefault();
    var form = e.target;
    var data = {
      name: form.name.value.trim(),
      phone: form.phone.value.trim(),
      email: form.email.value.trim(),
      message: form.message.value.trim(),
      service: form.service.value,
      website: form.website ? form.website.value : '' // honeypot
    };
    if (!data.name || !data.phone || !data.message) { showMsg('err', I18N[lang].f_fill); return; }
    var btn = form.querySelector('button[type=submit]');
    btn.disabled = true; btn.textContent = I18N[lang].f_sending;
    try {
      var res = await fetch('/.netlify/functions/submit-lead', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      var out = await res.json().catch(function () { return {}; });
      if (!res.ok || !out.ok) throw new Error(out.error || 'failed');
      var html = I18N[lang].f_ok;
      if (typeof out.score === 'number') {
        html += '<br><span class="score">' + out.score + ' / 100</span>';
        if (out.summary) html += '<br>' + escapeHtml(out.summary);
      }
      showMsg('ok', html);
      form.reset();
    } catch (err) {
      showMsg('err', I18N[lang].f_err);
    } finally {
      btn.disabled = false; btn.textContent = I18N[lang].f_send;
    }
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* Live animated hero: particles + orbiting rings, black/yellow. Respects reduced motion. */
  function startHero() {
    var canvas = document.getElementById('heroCanvas');
    if (!canvas) return;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var ctx = canvas.getContext('2d');
    var W, H, parts = [], t = 0, raf;
    function resize() {
      var r = canvas.parentElement.getBoundingClientRect();
      W = canvas.width = r.width; H = canvas.height = r.height;
      var n = Math.min(90, Math.floor(W * H / 16000));
      parts = [];
      for (var i = 0; i < n; i++) {
        parts.push({
          x: Math.random() * W, y: Math.random() * H,
          r: Math.random() * 2.2 + 0.6,
          vx: (Math.random() - 0.5) * 0.35, vy: (Math.random() - 0.5) * 0.35,
          yellow: Math.random() < 0.45
        });
      }
    }
    function frame() {
      t += 0.008;
      ctx.clearRect(0, 0, W, H);
      // orbiting rings
      var cx = W * 0.72, cy = H * 0.45;
      for (var k = 0; k < 3; k++) {
        ctx.beginPath();
        ctx.ellipse(cx, cy, 150 + k * 55, 55 + k * 22, -0.35 + t * 0.15 * (k % 2 ? 1 : -1), 0, Math.PI * 2);
        ctx.strokeStyle = k === 1 ? 'rgba(255,212,0,0.55)' : 'rgba(255,212,0,0.18)';
        ctx.lineWidth = k === 1 ? 2 : 1;
        ctx.stroke();
      }
      // glowing core
      var g = ctx.createRadialGradient(cx, cy, 0, cx, cy, 110);
      g.addColorStop(0, 'rgba(255,212,0,0.55)');
      g.addColorStop(1, 'rgba(255,212,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(cx, cy, 110, 0, Math.PI * 2); ctx.fill();
      // particles + links
      for (var i = 0; i < parts.length; i++) {
        var p = parts[i];
        p.x += p.vx; p.y += p.vy;
        if (p.x < 0 || p.x > W) p.vx *= -1;
        if (p.y < 0 || p.y > H) p.vy *= -1;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = p.yellow ? 'rgba(255,212,0,0.9)' : 'rgba(255,255,255,0.55)';
        ctx.fill();
      }
      for (var a = 0; a < parts.length; a++) {
        for (var b = a + 1; b < parts.length; b++) {
          var dx = parts[a].x - parts[b].x, dy = parts[a].y - parts[b].y, d = dx * dx + dy * dy;
          if (d < 110 * 110) {
            ctx.beginPath(); ctx.moveTo(parts[a].x, parts[a].y); ctx.lineTo(parts[b].x, parts[b].y);
            ctx.strokeStyle = 'rgba(255,212,0,' + (0.12 * (1 - Math.sqrt(d) / 110)) + ')';
            ctx.lineWidth = 1; ctx.stroke();
          }
        }
      }
      raf = requestAnimationFrame(frame);
    }
    resize();
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) cancelAnimationFrame(raf); else raf = requestAnimationFrame(frame);
    });
    raf = requestAnimationFrame(frame);
  }
})();
