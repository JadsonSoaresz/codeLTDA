document.body.classList.add('js-enabled');

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

document.getElementById('year').textContent = new Date().getFullYear();

/* Mobile nav */
const navToggle = document.getElementById('nav-toggle');
const mainNav = document.getElementById('main-nav');

const setNav = (open) => {
  mainNav.classList.toggle('open', open);
  navToggle.setAttribute('aria-expanded', String(open));
};

navToggle.addEventListener('click', () => setNav(!mainNav.classList.contains('open')));
mainNav.querySelectorAll('a').forEach(link => link.addEventListener('click', () => setNav(false)));
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setNav(false); });

/* Scroll-driven bits: header state, progress bar, process rail — batched in one rAF */
const header = document.getElementById('site-header');
const progressBar = document.querySelector('.scroll-progress span');
const steps = document.getElementById('steps');
const stepsFill = document.getElementById('steps-fill');
const stepItems = [...steps.querySelectorAll('.step')];
let lastY = window.scrollY;
let ticking = false;

const updateScroll = () => {
  const y = window.scrollY;
  const max = document.documentElement.scrollHeight - window.innerHeight;

  header.classList.toggle('scrolled', y > 10);
  header.classList.toggle('hidden', y > lastY && y > 400 && !mainNav.classList.contains('open'));
  lastY = y;

  progressBar.style.transform = `scaleX(${max > 0 ? y / max : 0})`;

  const rect = steps.getBoundingClientRect();
  const start = window.innerHeight * 0.8;
  const p = Math.min(1, Math.max(0, (start - rect.top) / (rect.height + start * 0.35)));
  stepsFill.style.setProperty('--p', p.toFixed(3));
  const vertical = window.innerWidth <= 900;
  stepItems.forEach((step, i) => {
    const threshold = vertical ? (step.offsetTop + 10) / steps.offsetHeight : i / stepItems.length;
    step.classList.toggle('on', p > threshold);
  });

  ticking = false;
};

window.addEventListener('scroll', () => {
  if (!ticking) { ticking = true; requestAnimationFrame(updateScroll); }
}, { passive: true });
window.addEventListener('resize', updateScroll);
updateScroll();

/* Active nav link */
const navLinks = [...mainNav.querySelectorAll('a[href^="#"]:not(.nav-cta)')];
const sectionObserver = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (!entry.isIntersecting) return;
    navLinks.forEach(a => a.classList.toggle('active', a.getAttribute('href') === `#${entry.target.id}`));
  });
}, { rootMargin: '-45% 0px -50% 0px' });
navLinks.forEach(a => {
  const section = document.querySelector(a.getAttribute('href'));
  if (section) sectionObserver.observe(section);
});

/* Reveal on scroll (siblings get a small stagger) */
const revealTargets = document.querySelectorAll('.reveal');
revealTargets.forEach(el => {
  const siblings = [...el.parentElement.children].filter(c => c.classList.contains('reveal'));
  el.style.setProperty('--d', `${siblings.indexOf(el) * 0.08}s`);
});

const revealObserver = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.classList.add('in-view');
      revealObserver.unobserve(entry.target);
    }
  });
}, { threshold: 0.15 });
revealTargets.forEach(el => revealObserver.observe(el));

/* Hero title "decode": each glyph keeps its real width, a random one is painted over it until it resolves */
const GLYPHS = '01<>/{}[]#$_=+*;';
const decode = (el, delay) => {
  const chars = [];
  const words = el.textContent.trim().split(' ');
  el.textContent = '';
  words.forEach((word, wi) => {
    const w = document.createElement('span');
    w.className = 'w';
    [...word].forEach(c => {
      const ch = document.createElement('span');
      ch.className = 'ch s';
      ch.textContent = c;
      w.appendChild(ch);
      chars.push(ch);
    });
    el.appendChild(w);
    if (wi < words.length - 1) el.appendChild(document.createTextNode(' '));
  });

  const total = 900;
  let t0 = null;
  let lastSwap = 0;
  const frame = (t) => {
    if (t0 === null) t0 = t + delay;
    const elapsed = t - t0;
    if (elapsed >= 0) {
      const resolved = Math.floor((elapsed / total) * chars.length);
      const swap = t - lastSwap > 45;
      chars.forEach((ch, i) => {
        if (i < resolved) {
          ch.classList.remove('s');
        } else if (swap) {
          ch.dataset.g = GLYPHS[(Math.random() * GLYPHS.length) | 0];
        }
      });
      if (swap) lastSwap = t;
      if (resolved >= chars.length) return;
    }
    requestAnimationFrame(frame);
  };
  chars.forEach(ch => { ch.dataset.g = GLYPHS[(Math.random() * GLYPHS.length) | 0]; });
  requestAnimationFrame(frame);
};

if (!reduceMotion) {
  const title = document.querySelector('.hero-title');
  title.setAttribute('aria-label', title.textContent.replace(/\s+/g, ' ').trim());
  document.querySelectorAll('[data-decode]').forEach((el, i) => {
    el.setAttribute('aria-hidden', 'true');
    decode(el, 250 + i * 420);
  });
}

/* Pause the hero video when it is off-screen or the tab is hidden */
const hero = document.querySelector('.hero');
const heroVideo = document.getElementById('hero-video');
let heroVisible = true;
const syncHero = () => {
  if (heroVisible && !document.hidden) heroVideo.play().catch(() => {});
  else heroVideo.pause();
};
new IntersectionObserver(([entry]) => { heroVisible = entry.isIntersecting; syncHero(); }).observe(hero);
document.addEventListener('visibilitychange', syncHero);

/* Circuit: traces draw in, then signals start running; nodes react to the cursor */
const circuit = document.getElementById('circuit');
const circuitWrap = circuit.parentElement;
const traces = circuit.querySelectorAll('.traces path');
const pulses = document.createElementNS('http://www.w3.org/2000/svg', 'g');
pulses.setAttribute('class', 'pulses');
pulses.setAttribute('stroke-linecap', 'round');
circuit.querySelectorAll('.traces path, .chip path').forEach((p, i) => p.style.setProperty('--i', i));
traces.forEach((p, i) => {
  const pulse = p.cloneNode();
  pulse.style.setProperty('--dur', `${(2.4 + Math.random() * 1.8).toFixed(2)}s`);
  pulse.style.setProperty('--delay', `${(i * 0.37 + Math.random()).toFixed(2)}s`);
  if (i < 3) pulse.style.animationDirection = 'reverse';
  pulses.appendChild(pulse);
});
circuit.insertBefore(pulses, circuit.querySelector('.chip'));

new IntersectionObserver(([entry]) => {
  if (entry.isIntersecting && !circuitWrap.classList.contains('live')) {
    setTimeout(() => circuitWrap.classList.add('live'), 1600);
  }
  pulses.style.display = entry.isIntersecting ? '' : 'none';
}, { threshold: 0.2 }).observe(circuitWrap);

if (finePointer) {
  const hotTargets = [...circuit.querySelectorAll('.nodes circle, .parts rect')].map(el => {
    const isRect = el.tagName === 'rect';
    return {
      el,
      x: isRect ? +el.getAttribute('x') + 8 : +el.getAttribute('cx'),
      y: isRect ? +el.getAttribute('y') + 8 : +el.getAttribute('cy'),
    };
  });
  const pt = circuit.createSVGPoint();
  let pending = null;
  circuit.addEventListener('pointermove', (e) => {
    pt.x = e.clientX; pt.y = e.clientY;
    if (pending) return;
    pending = requestAnimationFrame(() => {
      const p = pt.matrixTransform(circuit.getScreenCTM().inverse());
      hotTargets.forEach(t => t.el.classList.toggle('hot', Math.hypot(t.x - p.x, t.y - p.y) < 70));
      pending = null;
    });
  });
  circuit.addEventListener('pointerleave', () => hotTargets.forEach(t => t.el.classList.remove('hot')));
}

/* Service cards: spotlight follows the cursor */
document.querySelectorAll('.card').forEach(card => {
  card.addEventListener('pointermove', (e) => {
    const r = card.getBoundingClientRect();
    card.style.setProperty('--mx', `${e.clientX - r.left}px`);
    card.style.setProperty('--my', `${e.clientY - r.top}px`);
  });
});

/* Magnetic buttons */
if (finePointer && !reduceMotion) {
  document.querySelectorAll('.magnetic').forEach(btn => {
    btn.addEventListener('pointermove', (e) => {
      const r = btn.getBoundingClientRect();
      const x = (e.clientX - r.left - r.width / 2) * 0.25;
      const y = (e.clientY - r.top - r.height / 2) * 0.35;
      btn.style.transform = `translate(${x}px, ${y}px)`;
    });
    btn.addEventListener('pointerleave', () => { btn.style.transform = ''; });
  });
}

/* Contact form */
const CONTACT_EMAIL = 'contato@code.inf.br';
const form = document.getElementById('contact-form');
const formNote = document.getElementById('form-note');
const submitBtn = document.getElementById('btn-submit');

form.querySelectorAll('input, textarea').forEach(input => {
  input.addEventListener('input', () => input.parentElement.classList.remove('invalid'));
});

form.addEventListener('submit', (event) => {
  event.preventDefault();

  const invalid = [...form.querySelectorAll('input, textarea')].filter(input => !input.value.trim() || !input.checkValidity());
  form.querySelectorAll('.field').forEach(f => f.classList.remove('invalid'));
  if (invalid.length) {
    invalid.forEach(input => {
      void input.offsetWidth;
      input.parentElement.classList.add('invalid');
    });
    invalid[0].focus();
    formNote.textContent = 'Confira os campos destacados.';
    return;
  }

  const nome = form.nome.value.trim();
  const email = form.email.value.trim();
  const mensagem = form.mensagem.value.trim();

  const subject = encodeURIComponent(`Contato pelo site — ${nome}`);
  const body = encodeURIComponent(`Nome: ${nome}\nE-mail: ${email}\n\nMensagem:\n${mensagem}`);

  submitBtn.classList.remove('sent');
  void submitBtn.offsetWidth;
  submitBtn.classList.add('sent');
  formNote.textContent = 'Abrindo seu aplicativo de e-mail para enviar a mensagem...';
  setTimeout(() => {
    window.location.href = `mailto:${CONTACT_EMAIL}?subject=${subject}&body=${body}`;
  }, 450);
});

/* A hello for whoever opens the devtools */
console.log(
  '%c☕ CODE%c\nCurioso pelo código? A gente também. Fale com a gente: contato@code.inf.br',
  'font: 600 20px "Space Grotesk", sans-serif; color: #14a6a6;',
  'font: 12px "JetBrains Mono", monospace; color: #888;'
);
