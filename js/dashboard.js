/**
 * InvoiceCraft - Dashboard JS
 * Fixes: sidebar collapse layout sync, chart responsiveness,
 *        skeleton reveal, mobile sidebar overlay close,
 *        search debounce, error handling, keyboard UX
 */

document.addEventListener('DOMContentLoaded', () => {

  /* ── Sidebar Collapse ───────────────────────────────────── */
  const sidebar       = document.getElementById('sidebar');
  const mainArea      = document.getElementById('main-area');
  const collapseBtn   = document.getElementById('sidebar-collapse-btn');
  const SIDEBAR_KEY   = 'ic-sidebar-collapsed';

  function setSidebarState(collapsed) {
    sidebar?.classList.toggle('collapsed', collapsed);
    mainArea?.classList.toggle('collapsed', collapsed);
    collapseBtn?.classList.toggle('collapsed', collapsed);
    if (collapsed !== undefined) {
      localStorage.setItem(SIDEBAR_KEY, collapsed ? '1' : '0');
    }
    // Resize chart after sidebar transition
    setTimeout(() => {
      window.dispatchEvent(new Event('resize'));
    }, 310);
  }

  // Restore state
  setSidebarState(localStorage.getItem(SIDEBAR_KEY) === '1');

  collapseBtn?.addEventListener('click', () => {
    const isCollapsed = sidebar?.classList.contains('collapsed');
    setSidebarState(!isCollapsed);
  });

  // Mobile: overlay close — click outside sidebar to close
  const mobileToggle = document.getElementById('mobile-sidebar-toggle');
  mobileToggle?.addEventListener('click', () => {
    sidebar?.classList.toggle('mobile-open');
    document.body.style.overflow = sidebar?.classList.contains('mobile-open') ? 'hidden' : '';
  });

  // Mobile overlay backdrop click to close sidebar
  document.addEventListener('click', (e) => {
    if (window.innerWidth <= 768 &&
        sidebar?.classList.contains('mobile-open') &&
        !sidebar.contains(e.target) &&
        e.target !== mobileToggle) {
      sidebar.classList.remove('mobile-open');
      document.body.style.overflow = '';
    }
  });

  /* ── Skeleton → Content ─────────────────────────────────── */
  const skeletonEls = document.querySelectorAll('#skeleton-stats, #skeleton-table');
  const realEls     = document.querySelectorAll('.real-content');

  setTimeout(() => {
    skeletonEls.forEach(el => {
      el.style.transition = 'opacity 0.4s';
      el.style.opacity = '0';
      setTimeout(() => el.remove(), 400);
    });
    realEls.forEach(el => {
      el.style.display = '';
      el.style.opacity = '0';
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          el.style.transition = 'opacity 0.5s';
          el.style.opacity = '1';
        });
      });
    });

    // Trigger counters and chart after skeletons clear
    setTimeout(() => {
      initCounters();
      initChart();
    }, 500);
  }, 900);

  /* ── Animated Counters ──────────────────────────────────── */
  function initCounters() {
    document.querySelectorAll('[data-count]').forEach(el => {
      const target = parseFloat(el.dataset.count);
      if (isNaN(target)) return;
      const prefix = el.dataset.prefix || '';
      const suffix = el.dataset.suffix || '';
      if (typeof animateCounter === 'function') {
        animateCounter(el, target, 1600, prefix, suffix);
      }
    });
  }

  /* ── Revenue Chart ──────────────────────────────────────── */
  let chartInstance = null;

  function initChart() {
    const canvas = document.getElementById('revenue-chart');
    if (!canvas || typeof Chart === 'undefined') return;

    // Destroy previous instance for re-renders (theme change, resize)
    if (chartInstance) {
      chartInstance.destroy();
      chartInstance = null;
    }

    const isDark     = document.documentElement.getAttribute('data-theme') === 'dark';
    const gridColor  = isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)';
    const textColor  = isDark ? '#475569' : '#94a3b8';

    let gradient;
    try {
      gradient = canvas.getContext('2d').createLinearGradient(0, 0, 0, 240);
      gradient.addColorStop(0,   'rgba(99,102,241,0.25)');
      gradient.addColorStop(1,   'rgba(99,102,241,0)');
    } catch (e) {
      gradient = 'rgba(99,102,241,0.15)';
    }

    chartInstance = new Chart(canvas, {
      type: 'line',
      data: {
        labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
        datasets: [{
          label: 'Revenue',
          data: [4200, 5800, 4900, 7200, 6800, 9100, 8400, 11200, 9800, 12600, 11000, 14800],
          borderColor: '#6366f1',
          borderWidth: 2.5,
          backgroundColor: gradient,
          fill: true,
          tension: 0.4,
          pointRadius: 4,
          pointBackgroundColor: '#6366f1',
          pointBorderColor: isDark ? '#1a2235' : '#fff',
          pointBorderWidth: 2,
          pointHoverRadius: 6,
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: isDark ? '#1e293b' : '#fff',
            titleColor: isDark ? '#f1f5f9' : '#0f172a',
            bodyColor:  isDark ? '#94a3b8'  : '#475569',
            borderColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)',
            borderWidth: 1,
            padding: 12,
            cornerRadius: 12,
            callbacks: {
              label: ctx => ` $${ctx.parsed.y.toLocaleString()}`
            }
          }
        },
        scales: {
          x: {
            grid: { color: gridColor },
            ticks: { color: textColor, font: { size: 12, family: 'Inter' } }
          },
          y: {
            grid: { color: gridColor },
            ticks: {
              color: textColor,
              font: { size: 12, family: 'Inter' },
              callback: v => '$' + (v >= 1000 ? (v / 1000).toFixed(0) + 'k' : v)
            }
          }
        }
      }
    });
  }

  // Re-init chart on theme change (for correct colors)
  document.querySelectorAll('.theme-btn, .js-theme-toggle').forEach(btn => {
    btn.addEventListener('click', () => {
      setTimeout(initChart, 350);
    });
  });

  // Re-render chart on window resize (handles sidebar collapse too)
  window.addEventListener('resize', debounce(() => {
    if (chartInstance) chartInstance.resize();
  }, 200));

  /* ── Invoice Table Row Hover & Click ────────────────────── */
  document.querySelectorAll('.invoice-row').forEach(row => {
    row.style.cursor = 'pointer';
    row.setAttribute('tabindex', '0');
    row.setAttribute('role', 'button');
    row.setAttribute('aria-label', `View invoice: ${row.querySelector('td')?.textContent?.trim() || ''}`);

    const openDetail = () => {
      Toast.info('Opening invoice details…');
    };

    row.addEventListener('click', openDetail);
    row.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openDetail();
      }
    });
  });

  /* ── Quick Action Buttons ───────────────────────────────── */
  document.getElementById('btn-export')?.addEventListener('click', () => {
    // Show loading state
    const btn = document.getElementById('btn-export');
    const orig = btn.innerHTML;
    btn.disabled = true;
    btn.textContent = 'Exporting…';
    setTimeout(() => {
      btn.disabled = false;
      btn.innerHTML = orig;
      Toast.success('Report exported successfully!');
    }, 800);
  });

  /* ── Search with Debounce ───────────────────────────────── */
  const searchInput = document.getElementById('dash-search');

  const performSearch = debounce((query) => {
    const q = query.toLowerCase().trim();
    let found = 0;
    document.querySelectorAll('.invoice-row').forEach(row => {
      const text = row.textContent.toLowerCase();
      const visible = !q || text.includes(q);
      row.style.display = visible ? '' : 'none';
      if (visible) found++;
    });
    // Show empty state if no results
    const tbody = document.querySelector('.table tbody');
    const existingEmpty = document.getElementById('search-empty-row');
    if (existingEmpty) existingEmpty.remove();
    if (found === 0 && q && tbody) {
      const emptyRow = document.createElement('tr');
      emptyRow.id = 'search-empty-row';
      const td = document.createElement('td');
      td.colSpan = 6;
      td.style.textAlign = 'center';
      td.style.padding = '32px 16px';
      td.style.color = 'var(--text-tertiary)';
      td.textContent = `No invoices found for "${query}"`;
      emptyRow.appendChild(td);
      tbody.appendChild(emptyRow);
    }
  }, 250);

  searchInput?.addEventListener('input', (e) => {
    performSearch(e.target.value);
  });

  // ESC to clear search
  searchInput?.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      searchInput.value = '';
      performSearch('');
      searchInput.blur();
    }
  });

  /* ── Mobile Sidebar Toggle Visibility ───────────────────── */
  function updateMobileToggleVisibility() {
    const toggle = document.getElementById('mobile-sidebar-toggle');
    if (toggle) {
      toggle.style.display = window.innerWidth <= 768 ? 'flex' : 'none';
    }
  }
  updateMobileToggleVisibility();
  window.addEventListener('resize', debounce(updateMobileToggleVisibility, 200));

  /* ── Sidebar Tooltip on Collapsed State ─────────────────── */
  document.querySelectorAll('.sidebar-link').forEach(link => {
    const labelEl = link.querySelector('.sidebar-link-text');
    if (!labelEl) return;
    const label = labelEl.textContent.trim();
    if (label) link.setAttribute('title', label);
  });

});
