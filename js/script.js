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
const lightSections = [...document.querySelectorAll('.about, .values, .process, .faq, .cta, .clients')];
let lastY = window.scrollY;
let ticking = false;

const updateScroll = () => {
  const y = window.scrollY;
  const max = document.documentElement.scrollHeight - window.innerHeight;

  header.classList.toggle('scrolled', y > 10);
  header.classList.toggle('hidden', y > lastY && y > 400 && !mainNav.classList.contains('open'));
  lastY = y;

  // Probe the line behind the nav so the glass can switch to dark text over light sections
  const probe = header.offsetTop + header.offsetHeight / 2;
  header.classList.toggle('on-light', lightSections.some(s => {
    const r = s.getBoundingClientRect();
    return r.top <= probe && r.bottom >= probe;
  }));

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
    moveBubble();
  });
}, { rootMargin: '-45% 0px -50% 0px' });
navLinks.forEach(a => {
  const section = document.querySelector(a.getAttribute('href'));
  if (section) sectionObserver.observe(section);
});

/* Glass bubble that glides to the hovered link, then settles back on the active one */
const bubble = document.createElement('span');
bubble.className = 'nav-bubble';
bubble.setAttribute('aria-hidden', 'true');
mainNav.prepend(bubble);

let hovered = null;
function moveBubble() {
  const target = hovered || navLinks.find(a => a.classList.contains('active'));
  bubble.classList.toggle('show', Boolean(target));
  if (!target) return;
  bubble.style.setProperty('--x', `${target.offsetLeft}px`);
  bubble.style.setProperty('--w', `${target.offsetWidth}px`);
}
navLinks.forEach(a => {
  a.addEventListener('mouseenter', () => { hovered = a; moveBubble(); });
  a.addEventListener('mouseleave', () => { hovered = null; moveBubble(); });
});
window.addEventListener('resize', moveBubble);
document.fonts?.ready.then(moveBubble);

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

/* ---------- Signature motion ---------- */
const SCRAMBLE = '01<>/{}[]#$_=+*;';

/* Section titles: wrap every word so it can rise from behind a mask */
const splitWords = (root) => {
  let wi = 0;
  const walk = (node) => {
    [...node.childNodes].forEach(child => {
      if (child.nodeType === Node.TEXT_NODE) {
        const frag = document.createDocumentFragment();
        child.textContent.split(/(\s+)/).forEach(part => {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
          const outer = document.createElement('span');
          const inner = document.createElement('span');
          outer.className = 'wd';
          inner.textContent = part;
          inner.style.setProperty('--wi', wi++);
          outer.appendChild(inner);
          frag.appendChild(outer);
        });
        child.replaceWith(frag);
      } else if (child.nodeType === Node.ELEMENT_NODE && child.tagName !== 'BR') {
        walk(child);
      }
    });
  };
  walk(root);
};

if (!reduceMotion) {
  document.querySelectorAll('.section-title, .about-title, .cta-title').forEach(title => {
    title.setAttribute('aria-label', title.textContent.replace(/\s+/g, ' ').trim());
    splitWords(title);
    [...title.children].forEach(c => c.setAttribute('aria-hidden', 'true'));
    title.classList.add('split');
    if (!title.classList.contains('reveal')) revealObserver.observe(title);
  });
}

/* Small mono labels (01, 02 / 05...) scramble before settling */
const scramble = (el) => {
  const final = el.textContent;
  let frame = 0;
  const steps = 10;
  const tick = () => {
    frame++;
    el.textContent = [...final].map((c, i) =>
      c === ' ' || c === '/' || frame / steps > (i + 1) / final.length ? c : SCRAMBLE[(Math.random() * SCRAMBLE.length) | 0]
    ).join('');
    if (frame < steps) setTimeout(tick, 45);
    else el.textContent = final;
  };
  tick();
};

/* Eyebrows type themselves in like a code comment */
const typeOut = (el) => {
  const text = el.textContent;
  el.setAttribute('aria-label', text);
  el.textContent = '';
  const out = document.createElement('span');
  out.setAttribute('aria-hidden', 'true');
  const caret = document.createElement('span');
  caret.className = 'caret';
  caret.setAttribute('aria-hidden', 'true');
  el.append(out, caret);
  return () => {
    let i = 0;
    const step = () => {
      out.textContent = text.slice(0, ++i);
      if (i < text.length) setTimeout(step, 28 + Math.random() * 40);
      else caret.classList.add('done');
    };
    setTimeout(step, 250);
  };
};

if (!reduceMotion) {
  const onceVisible = (els, fn, threshold = 0.6) => {
    const io = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        io.unobserve(entry.target);
        fn(entry.target);
      });
    }, { threshold });
    els.forEach(el => io.observe(el));
  };

  const typers = new Map();
  [...document.querySelectorAll('.eyebrow')].filter(el => !el.querySelector('.eyebrow-dot')).forEach(el => typers.set(el, typeOut(el)));
  onceVisible([...typers.keys()], el => typers.get(el)());

  onceVisible(document.querySelectorAll('.value-index, .card-index'), scramble, 1);

  const quote = document.querySelector('.intro-quote');
  quote.style.setProperty('--qh', `${quote.offsetHeight}px`);
  window.addEventListener('resize', () => quote.style.setProperty('--qh', `${quote.offsetHeight}px`));

  /* Process numbers scramble the first time the rail reaches their step */
  new MutationObserver((records) => records.forEach(r => {
    const step = r.target;
    if (step.classList.contains('on') && !step.dataset.seen) {
      step.dataset.seen = '1';
      scramble(step.querySelector('.step-index'));
    }
  })).observe(steps, { subtree: true, attributes: true, attributeFilter: ['class'] });
}

/* FAQ: answers open and close with their real height instead of snapping */
document.querySelectorAll('.faq-item').forEach(item => {
  const answer = item.querySelector('p');
  item.querySelector('summary').addEventListener('click', (e) => {
    if (reduceMotion) return;
    e.preventDefault();
    const easing = 'cubic-bezier(0.22, 1, 0.36, 1)';
    if (item.open) {
      const anim = answer.animate(
        [{ height: `${answer.offsetHeight}px`, paddingBottom: '24px', opacity: 1 }, { height: '0px', paddingBottom: '0px', opacity: 0 }],
        { duration: 320, easing }
      );
      anim.onfinish = () => { item.open = false; };
    } else {
      item.open = true;
      answer.animate(
        [{ height: '0px', paddingBottom: '0px', opacity: 0 }, { height: `${answer.offsetHeight}px`, paddingBottom: '24px', opacity: 1 }],
        { duration: 420, easing }
      );
    }
  });
});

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

/* Circuit capabilities: tabs below the board and hotspots on it stay in sync */
const capTabs = [...document.querySelectorAll('.cap-tab')];
const capSpots = [...circuit.querySelectorAll('.spot')];

const setCap = (key, focus = false) => {
  capTabs.forEach(tab => {
    const on = tab.dataset.cap === key;
    tab.setAttribute('aria-selected', String(on));
    tab.tabIndex = on ? 0 : -1;
    document.getElementById(tab.getAttribute('aria-controls')).hidden = !on;
    if (on && focus) tab.focus();
  });
  capSpots.forEach(spot => spot.classList.toggle('active', spot.dataset.cap === key));
};

capTabs.forEach((tab, i) => {
  tab.addEventListener('click', () => setCap(tab.dataset.cap));
  tab.addEventListener('keydown', (e) => {
    const dir = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (e.key === 'Home' || e.key === 'End' || dir) {
      e.preventDefault();
      const next = e.key === 'Home' ? 0 : e.key === 'End' ? capTabs.length - 1 : (i + dir + capTabs.length) % capTabs.length;
      setCap(capTabs[next].dataset.cap, true);
    }
  });
});

capSpots.forEach(spot => {
  spot.addEventListener('click', () => setCap(spot.dataset.cap));
  if (finePointer) spot.addEventListener('pointerenter', () => setCap(spot.dataset.cap));
});

setCap(capTabs[0].dataset.cap);

/* Service cards: spotlight follows the cursor */
document.querySelectorAll('.card').forEach(card => {
  card.addEventListener('pointermove', (e) => {
    const r = card.getBoundingClientRect();
    card.style.setProperty('--mx', `${e.clientX - r.left}px`);
    card.style.setProperty('--my', `${e.clientY - r.top}px`);
    if (finePointer && !reduceMotion) {
      const rx = ((e.clientY - r.top) / r.height - 0.5) * -5;
      const ry = ((e.clientX - r.left) / r.width - 0.5) * 6;
      card.style.transform = `perspective(900px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translateY(-4px)`;
    }
  });
  card.addEventListener('pointerleave', () => { card.style.transform = ''; });
});

/* CTA card: a soft light follows the cursor */
const ctaCard = document.querySelector('.cta-card');
ctaCard.addEventListener('pointermove', (e) => {
  const r = ctaCard.getBoundingClientRect();
  ctaCard.style.setProperty('--mx', `${e.clientX - r.left}px`);
  ctaCard.style.setProperty('--my', `${e.clientY - r.top}px`);
});

/* Hero logo drifts slightly against the cursor */
if (finePointer && !reduceMotion) {
  const heroVisual = document.querySelector('.hero-visual');
  document.querySelector('.hero').addEventListener('pointermove', (e) => {
    const x = (e.clientX / window.innerWidth - 0.5) * -18;
    const y = (e.clientY / window.innerHeight - 0.5) * -14;
    heroVisual.style.setProperty('--px', `${x.toFixed(1)}px`);
    heroVisual.style.setProperty('--py', `${y.toFixed(1)}px`);
  });
}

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

/* Contact form
   FORM_ENDPOINT: URL of a form backend that accepts a JSON POST (e.g. Formspree).
   While it is empty, the form falls back to opening the visitor's e-mail app, and the
   thank-you message is NOT shown, since receipt cannot be confirmed that way. */
const FORM_ENDPOINT = '';
const CONTACT_EMAIL = 'contato@code.inf.br';
const form = document.getElementById('contact-form');
const formNote = document.getElementById('form-note');
const formSuccess = document.getElementById('form-success');
const submitBtn = document.getElementById('btn-submit');
const submitLabel = submitBtn.querySelector('.btn-label');

form.querySelectorAll('input, textarea').forEach(input => {
  input.addEventListener('input', () => input.parentElement.classList.remove('invalid'));
});

form.addEventListener('submit', async (event) => {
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

  if (FORM_ENDPOINT) {
    submitBtn.disabled = true;
    submitLabel.textContent = 'Enviando...';
    formNote.textContent = '';
    try {
      const res = await fetch(FORM_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ nome, email, mensagem, _subject: `Contato pelo site — ${nome}` }),
      });
      if (!res.ok) throw new Error(res.status);
      form.reset();
      form.hidden = true;
      formSuccess.hidden = false;
      formSuccess.focus();
    } catch {
      formNote.textContent = `Não foi possível enviar agora. Tente novamente ou escreva para ${CONTACT_EMAIL}.`;
    } finally {
      submitBtn.disabled = false;
      submitLabel.textContent = 'Solicitar contato';
    }
    return;
  }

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
  '%cCODE%c\nCurioso pelo código? A gente também. Fale com a gente: contato@code.inf.br',
  'font: 600 20px "Space Grotesk", sans-serif; color: #14a6a6;',
  'font: 12px "JetBrains Mono", monospace; color: #888;'
);
