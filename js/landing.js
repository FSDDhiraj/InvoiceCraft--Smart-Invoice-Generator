/**
 * InvoiceCraft - Landing Page JS
 * FAQ accordion, pricing toggle, hero animations
 */

document.addEventListener('DOMContentLoaded', () => {

  /* ── FAQ Accordion ──────────────────────────────────────── */
  const faqItems = document.querySelectorAll('.faq-item');
  faqItems.forEach(item => {
    const question = item.querySelector('.faq-question');
    question.addEventListener('click', () => {
      const isOpen = item.classList.contains('open');
      // Close all
      faqItems.forEach(i => i.classList.remove('open'));
      // Open clicked unless it was already open
      if (!isOpen) item.classList.add('open');
    });
  });

  /* ── Pricing Toggle ─────────────────────────────────────── */
  const pricingToggle = document.getElementById('pricing-toggle');
  const monthlyPrices = document.querySelectorAll('.price-monthly');
  const yearlyPrices  = document.querySelectorAll('.price-yearly');
  const toggleLabelMonthly = document.getElementById('toggle-monthly');
  const toggleLabelYearly  = document.getElementById('toggle-yearly');

  let isYearly = false;

  if (pricingToggle) {
    pricingToggle.addEventListener('click', () => {
      isYearly = !isYearly;
      pricingToggle.classList.toggle('active', isYearly);

      monthlyPrices.forEach(el => el.style.display = isYearly ? 'none' : 'block');
      yearlyPrices.forEach(el  => el.style.display = isYearly ? 'block' : 'none');

      if (toggleLabelMonthly) toggleLabelMonthly.classList.toggle('active', !isYearly);
      if (toggleLabelYearly)  toggleLabelYearly.classList.toggle('active', isYearly);
    });

    // Init hidden
    yearlyPrices.forEach(el => el.style.display = 'none');
  }

  /* ── Animated counters in hero stats ───────────────────── */
  const statCounters = document.querySelectorAll('[data-count]');
  if (statCounters.length) {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          const el = entry.target;
          const target = parseFloat(el.dataset.count);
          const prefix = el.dataset.prefix || '';
          const suffix = el.dataset.suffix || '';
          animateCounter(el, target, 1800, prefix, suffix);
          observer.unobserve(el);
        }
      });
    }, { threshold: 0.5 });
    statCounters.forEach(el => observer.observe(el));
  }

  /* ── Smooth CTA link scroll ─────────────────────────────── */
  document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', (e) => {
      const target = document.querySelector(anchor.getAttribute('href'));
      if (target) {
        e.preventDefault();
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  });

  /* ── Demo toast on CTA ──────────────────────────────────── */
  const startFreeBtn = document.getElementById('btn-start-free');
  if (startFreeBtn) {
    startFreeBtn.addEventListener('click', (e) => {
      e.preventDefault();
      Toast.success('Welcome! Redirecting to dashboard…');
      setTimeout(() => { window.location.href = 'dashboard.html'; }, 1200);
    });
  }

  const watchDemoBtn = document.getElementById('btn-watch-demo');
  if (watchDemoBtn) {
    watchDemoBtn.addEventListener('click', (e) => {
      e.preventDefault();
      Modal.open('demo-modal');
    });
  }
});
