// ==UserScript==
// @name         Informatica Cloud Data Integration - Pull Enhanced
// @namespace    informatica-monitor-wide
// @version      1.0.0
// @description  Enhances Informatica Cloud Data Integration Pull: defaults Items Per Page to 50 (instead of 7) on every Pull step/page, and defaults Pull Method to "Only pull modified assets in a commit hash" without overriding manual user changes.
// @author       madder
// @match        https://*.informaticacloud.com/diUI/products/integrationDesign/*
// @grant        none
// @run-at       document-idle
// ==/UserScript==

(() => {
  'use strict';

  if (window.self !== window.top) return;
  if (window.__infaDiPullEnhancedInstalled) return;
  window.__infaDiPullEnhancedInstalled = true;

  const TARGET_PAGE_SIZE = '50';
  const TARGET_PULL_METHOD_REGEX = /only pull modified assets in a commit hash/i;

  const handledRadios = new WeakSet();
  const handledDropdowns = new WeakSet();
  let dropdownBusy = false;
  let scheduledTimer = null;

  const isPullRoute = () =>
    /\/diUI\/products\/integrationDesign\/main\/pull(?:\/|\?|$)/i.test(window.location.pathname);

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  const getRadioLabel = (radio) => {
    if (!radio) return null;
    const wrapped = radio.closest('label');
    if (wrapped) return wrapped;
    if (radio.id) {
      try {
        return document.querySelector(`label[for="${CSS.escape(radio.id)}"]`);
      } catch {
        return null;
      }
    }
    return null;
  };

  /* 1. Default Pull Method -> "Only pull modified assets in a commit hash" */
  const applyDefaultPullMethod = () => {
    if (!isPullRoute()) return false;

    const radio =
      document.querySelector('input[type="radio"][name="pullType"][value="true"]') ||
      Array.from(document.querySelectorAll('input[type="radio"]')).find((r) => {
        const lbl = getRadioLabel(r);
        return lbl && TARGET_PULL_METHOD_REGEX.test(lbl.textContent || '');
      });

    if (!radio || radio.disabled || handledRadios.has(radio)) return false;
    // Wait until actually visible in the wizard step
    const label = getRadioLabel(radio);
    const rectTarget = label || radio;
    if (rectTarget.getBoundingClientRect().height === 0) return false;

    handledRadios.add(radio);

    if (!radio.checked) {
      (label || radio).click();
      return true;
    }
    return false;
  };

  /* 2. Default Items Per Page -> 50 on any visible Pull pagination control */
  const setDropdownToTargetSize = async (dropdown) => {
    if (!dropdown || handledDropdowns.has(dropdown)) return false;

    const input = dropdown.querySelector('[data-testid="dropdown-search"], input');
    const bar = dropdown.querySelector('[data-testid="dropdown-bar"][role="combobox"], [role="combobox"]');
    const btn = dropdown.querySelector('[data-testid="dropdown-button"], button[aria-label="open menu"]');

    // Skip if still loading / disabled / hidden (do NOT mark handled so we retry once enabled)
    if (!input || !bar || !btn || btn.disabled) return false;
    if (dropdown.getBoundingClientRect().height === 0) return false;

    handledDropdowns.add(dropdown);

    if ((input.value || '').trim() === TARGET_PAGE_SIZE) return false;

    btn.click();

    const menuId = bar.getAttribute('aria-controls');
    let menu = null;
    for (let i = 0; i < 25; i++) {
      menu =
        (menuId && document.getElementById(menuId)) ||
        document.querySelector('.d-dropdown__menu[role="listbox"], .d-dropdown__menu');
      if (menu && menu.querySelector('[role="option"]')) break;
      await sleep(30);
    }

    if (!menu) return false;

    const targetOption =
      menu.querySelector(`[role="option"][data-testid="${TARGET_PAGE_SIZE}"]`) ||
      Array.from(menu.querySelectorAll('[role="option"]')).find(
        (opt) => (opt.textContent || '').trim() === TARGET_PAGE_SIZE
      );

    if (targetOption) {
      targetOption.click();
      return true;
    }

    // Close menu cleanly if target page size isn't present in this dropdown
    btn.click();
    return false;
  };

  const getUnhandledDropdowns = () =>
    Array.from(document.querySelectorAll('[data-testid="pagination-page-dropdown-count"]')).filter(
      (dd) => {
        if (handledDropdowns.has(dd)) return false;
        if (dd.getBoundingClientRect().height === 0) return false;
        const btn = dd.querySelector('[data-testid="dropdown-button"], button[aria-label="open menu"]');
        return Boolean(btn && !btn.disabled);
      }
    );

  const processPullControls = async () => {
    if (!isPullRoute()) return;

    applyDefaultPullMethod();

    if (dropdownBusy) return;
    const dropdowns = getUnhandledDropdowns();
    if (!dropdowns.length) return;

    dropdownBusy = true;
    try {
      for (const dd of dropdowns) {
        if (!isPullRoute()) break;
        await setDropdownToTargetSize(dd);
        await sleep(60);
      }
    } finally {
      dropdownBusy = false;
      // If another pagination control mounted/enabled while we were busy, run one more pass
      if (isPullRoute() && getUnhandledDropdowns().length > 0) {
        scheduleProcess(80);
      }
    }
  };

  const scheduleProcess = (delay = 60) => {
    if (!isPullRoute()) return;
    if (scheduledTimer) clearTimeout(scheduledTimer);
    scheduledTimer = setTimeout(() => {
      scheduledTimer = null;
      processPullControls();
    }, delay);
  };

  /* Hook SPA route transitions (Data Integration uses history.pushState) */
  const hookHistory = () => {
    for (const method of ['pushState', 'replaceState']) {
      const orig = history[method];
      if (typeof orig !== 'function') continue;
      history[method] = function (...args) {
        const res = orig.apply(this, args);
        scheduleProcess(120);
        return res;
      };
    }
    window.addEventListener('popstate', () => scheduleProcess(120));
  };

  const boot = () => {
    if (!document.body) return;
    hookHistory();
    scheduleProcess(100);

    const observer = new MutationObserver(() => {
      if (isPullRoute()) {
        scheduleProcess(60);
      }
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['disabled', 'aria-disabled'],
    });
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})();
