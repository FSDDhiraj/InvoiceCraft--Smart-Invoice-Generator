/**
 * InvoiceCraft - Global JavaScript
 * Shared utilities: theme, toast, modal, scroll reveal, navbar
 * Fixes: theme persistence, modal focus trap, mobile menu scroll lock,
 *        dead sidebar links → Coming Soon toast, debounce, accessibility
 */

/* ── Debounce Utility ─────────────────────────────────────── */
function debounce(fn, delay = 300) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

/* ── Theme ────────────────────────────────────────────────── */
const Theme = (() => {
  const HTML = document.documentElement;
  const KEY  = 'ic-theme';

  function get() {
    return localStorage.getItem(KEY) || 'light';
  }

  function set(theme) {
    HTML.setAttribute('data-theme', theme);
    localStorage.setItem(KEY, theme);
    // Update icons
    document.querySelectorAll('.icon-sun').forEach(el => {
      el.style.display = theme === 'dark' ? 'none' : 'block';
    });
    document.querySelectorAll('.icon-moon').forEach(el => {
      el.style.display = theme === 'light' ? 'none' : 'block';
    });
  }

  function toggle() {
    set(get() === 'light' ? 'dark' : 'light');
  }

  function init() {
    // Restore persisted theme immediately (before DOMContentLoaded)
    set(get());
    document.querySelectorAll('.theme-btn, .js-theme-toggle').forEach(btn => {
      btn.addEventListener('click', toggle);
    });
  }

  return { init, get, set, toggle };
})();

// Apply theme ASAP to prevent flash
Theme.init();

/* ── Toast Notifications ──────────────────────────────────── */
const Toast = (() => {
  let container;

  function getContainer() {
    if (!container) {
      container = document.getElementById('toast-container');
      if (!container) {
        container = document.createElement('div');
        container.id = 'toast-container';
        container.setAttribute('aria-live', 'polite');
        container.setAttribute('aria-atomic', 'false');
        document.body.appendChild(container);
      }
    }
    return container;
  }

  const ICONS = {
    success: '✓',
    error:   '✕',
    warning: '!',
    info:    'i'
  };

  function show(message, type = 'info', duration = 3500) {
    const c     = getContainer();
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.setAttribute('role', 'status');
    toast.setAttribute('aria-label', `${type}: ${message}`);

    // Use textContent for XSS safety — build DOM nodes instead of innerHTML
    const leftBar  = document.createElement('div');
    leftBar.className = 'toast-left-bar';

    const iconEl = document.createElement('div');
    iconEl.className = 'toast-icon';
    iconEl.textContent = ICONS[type] || 'i';

    const msgEl = document.createElement('span');
    msgEl.textContent = message;

    toast.appendChild(leftBar);
    toast.appendChild(iconEl);
    toast.appendChild(msgEl);

    toast.addEventListener('click', () => dismiss(toast));
    c.appendChild(toast);

    const timer = setTimeout(() => dismiss(toast), duration);
    toast._dismissTimer = timer;
    return toast;
  }

  function dismiss(toast) {
    if (toast._dismissTimer) clearTimeout(toast._dismissTimer);
    toast.classList.add('hide');
    setTimeout(() => toast.remove(), 350);
  }

  return {
    success: (m, d) => show(m, 'success', d),
    error:   (m, d) => show(m, 'error',   d),
    warning: (m, d) => show(m, 'warning', d),
    info:    (m, d) => show(m, 'info',    d),
    show
  };
})();

/* ── Modal ────────────────────────────────────────────────── */
const Modal = (() => {
  let previouslyFocused = null;

  const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

  function getFocusable(modal) {
    return Array.from(modal.querySelectorAll(FOCUSABLE));
  }

  function trapFocus(modal, e) {
    const focusable = getFocusable(modal);
    if (!focusable.length) return;
    const first = focusable[0];
    const last  = focusable[focusable.length - 1];
    if (e.key === 'Tab') {
      if (e.shiftKey) {
        if (document.activeElement === first) {
          e.preventDefault();
          last.focus();
        }
      } else {
        if (document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    }
  }

  function open(id) {
    const el = document.getElementById(id);
    if (!el) return;
    previouslyFocused = document.activeElement;
    el.classList.add('open');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    // Focus first focusable element
    const focusable = getFocusable(el);
    if (focusable.length) setTimeout(() => focusable[0].focus(), 50);
    // Bind focus trap
    el._trapHandler = (e) => trapFocus(el, e);
    el.addEventListener('keydown', el._trapHandler);
  }

  function close(id) {
    const el = id ? document.getElementById(id) : document.querySelector('.modal-overlay.open');
    if (!el) return;
    el.classList.remove('open');
    el.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    if (el._trapHandler) {
      el.removeEventListener('keydown', el._trapHandler);
      delete el._trapHandler;
    }
    // Restore focus
    if (previouslyFocused && previouslyFocused.focus) {
      previouslyFocused.focus();
      previouslyFocused = null;
    }
  }

  function init() {
    // Set initial aria-hidden on all modals
    document.querySelectorAll('.modal-overlay').forEach(overlay => {
      overlay.setAttribute('aria-hidden', 'true');
      overlay.setAttribute('role', 'dialog');
      // Close on overlay click
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) close(overlay.id);
      });
    });

    // Trigger buttons
    document.querySelectorAll('[data-modal-open]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        open(btn.dataset.modalOpen);
      });
    });
    document.querySelectorAll('[data-modal-close]').forEach(btn => {
      btn.addEventListener('click', () => close(btn.dataset.modalClose));
    });

    // Escape key
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') close();
    });
  }

  return { open, close, init };
})();

/* ── Scroll Reveal ────────────────────────────────────────── */
const ScrollReveal = (() => {
  function init() {
    const els = document.querySelectorAll('.reveal, .reveal-left, .reveal-right, .reveal-scale');
    if (!els.length) return;

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });

    els.forEach(el => observer.observe(el));
  }
  return { init };
})();

/* ── Navbar Scroll Behavior ───────────────────────────────── */
const Navbar = (() => {
  function init() {
    const nav = document.querySelector('.navbar');
    if (!nav) return;

    function onScroll() {
      nav.classList.toggle('scrolled', window.scrollY > 20);
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    // Hamburger toggle — with scroll lock + outside click close
    const hamburger  = document.querySelector('.hamburger');
    const mobileMenu = document.querySelector('.mobile-menu');
    if (hamburger && mobileMenu) {
      hamburger.addEventListener('click', () => {
        const isOpen = mobileMenu.classList.contains('open');
        if (isOpen) {
          closeMobileMenu();
        } else {
          openMobileMenu();
        }
      });

      // Close on nav link click
      mobileMenu.querySelectorAll('.nav-link, .btn').forEach(link => {
        link.addEventListener('click', closeMobileMenu);
      });

      // Close on outside click (document level)
      document.addEventListener('click', (e) => {
        if (mobileMenu.classList.contains('open') &&
            !mobileMenu.contains(e.target) &&
            !hamburger.contains(e.target)) {
          closeMobileMenu();
        }
      });
    }

    function openMobileMenu() {
      hamburger.classList.add('open');
      mobileMenu.classList.add('open');
      document.body.style.overflow = 'hidden'; // Prevent background scroll
      hamburger.setAttribute('aria-expanded', 'true');
    }

    function closeMobileMenu() {
      hamburger.classList.remove('open');
      mobileMenu.classList.remove('open');
      document.body.style.overflow = '';
      hamburger.setAttribute('aria-expanded', 'false');
    }
  }
  return { init };
})();

/* ── Dead Sidebar Links → "Coming Soon" ───────────────────── */
function initDeadLinks() {
  // Only pure "#" links in sidebar/footer (not data-modal-open triggers)
  document.querySelectorAll('a[href="#"]:not([data-modal-open])').forEach(link => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      const label = link.querySelector('.sidebar-link-text, .footer-link, span')?.textContent?.trim()
                    || link.textContent.trim();
      Toast.info(`${label} — Coming Soon!`);
    });
  });
}

/* ── Animated Number Counter ──────────────────────────────── */
function animateCounter(el, target, duration = 1500, prefix = '', suffix = '') {
  const start = 0;
  const startTime = performance.now();
  const isDecimal = target % 1 !== 0;

  function update(currentTime) {
    const elapsed  = currentTime - startTime;
    const progress = Math.min(elapsed / duration, 1);
    // Ease out
    const eased = 1 - Math.pow(1 - progress, 3);
    const value  = start + (target - start) * eased;
    el.textContent = prefix + (isDecimal ? value.toFixed(1) : Math.floor(value).toLocaleString()) + suffix;
    if (progress < 1) requestAnimationFrame(update);
  }
  requestAnimationFrame(update);
}

/* ── Page Enter Animation ─────────────────────────────────── */
function initPageEnter() {
  document.body.classList.add('page-enter');
}

/* ── Keyboard Navigation for Interactive Elements ─────────── */
function initKeyboardNav() {
  // Allow Enter key to trigger click on elements with role="button"
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.getAttribute('role') === 'button') {
      e.target.click();
    }
  });
}

/* ── Init All ─────────────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', () => {
  initPageEnter();
  // Theme.init() already called at top for instant application
  Modal.init();
  ScrollReveal.init();
  Navbar.init();
  initDeadLinks();
  initKeyboardNav();
});
