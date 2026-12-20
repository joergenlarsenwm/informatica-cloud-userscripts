// ==UserScript==
// @name         Informatica Cloud - Global Background & Frosted Glass (All Services)
// @namespace    informatica-monitor-wide
// @version      1.1.0
// @description  Applies your local background image and 3-level frosted glass choice (None / Soft / Full) from Monitor across ALL Informatica Cloud modules/services (Data Integration, Monitor, Administrator, Application Integration, etc.) via shared same-origin IndexedDB & localStorage, with live cross-tab sync.
// @author       madder
// @match        https://*.informaticacloud.com/*
// @grant        GM_addStyle
// @run-at       document-start
// ==/UserScript==

(() => {
  'use strict';

  if (window.self !== window.top) return;

  /* ==========================================================================
     1. Shared Same-Origin Persistence (Exact Same Keys & IndexedDB as Monitor v8/v9)
     ========================================================================== */

  const STORAGE_KEYS = {
    bgEnabled: 'infa_v8_bg_enabled',       // '1' | '0'
    bgCustomName: 'infa_v8_bg_custom_name',
    frostLevel: 'infa_v8_frost_level',     // 'none' | 'soft' | 'full'
  };

  const VALID_FROST_LEVELS = new Set(['none', 'soft', 'full']);

  const IDB_NAME = 'infa_monitor_v8_assets';
  const IDB_STORE = 'wallpapers';
  const IDB_KEY = 'custom_bg';

  let activeObjectUrl = null;
  let hasLoadedLocalBg = false;

  const openBgDb = () =>
    new Promise((resolve, reject) => {
      if (!window.indexedDB) {
        reject(new Error('IndexedDB unavailable'));
        return;
      }
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });

  const saveLocalBgBlob = async (blob, filename) => {
    const db = await openBgDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(blob, IDB_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    try {
      localStorage.setItem(STORAGE_KEYS.bgCustomName, filename || 'local-image');
    } catch {
      // ignore
    }
  };

  const loadLocalBgBlob = async () => {
    try {
      const db = await openBgDb();
      const blob = await new Promise((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, 'readonly');
        const req = tx.objectStore(IDB_STORE).get(IDB_KEY);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
      });
      db.close();
      return blob;
    } catch {
      return null;
    }
  };

  const clearLocalBgBlob = async () => {
    try {
      const db = await openBgDb();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).delete(IDB_KEY);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      db.close();
    } catch {
      // ignore
    }
    try {
      localStorage.removeItem(STORAGE_KEYS.bgCustomName);
    } catch {
      // ignore
    }
  };

  const getSavedState = () => {
    try {
      const rawBg = localStorage.getItem(STORAGE_KEYS.bgEnabled);
      const rawFrost = localStorage.getItem(STORAGE_KEYS.frostLevel);
      return {
        bgEnabled: rawBg === '1',
        bgCustomName: localStorage.getItem(STORAGE_KEYS.bgCustomName) || '',
        frostLevel: VALID_FROST_LEVELS.has(rawFrost) ? rawFrost : 'full',
      };
    } catch {
      return { bgEnabled: false, bgCustomName: '', frostLevel: 'full' };
    }
  };

  const setBgImageUrl = (url) => {
    if (!document.documentElement) return;
    if (url) {
      document.documentElement.style.setProperty('--infa-bg-image', `url("${url}")`);
    } else {
      document.documentElement.style.removeProperty('--infa-bg-image');
    }
  };

  const applyBgEnabled = (enabled) => {
    if (document.documentElement) {
      document.documentElement.dataset.infaBg = enabled && hasLoadedLocalBg ? 'on' : 'off';
    }
  };

  const applyFrostLevel = (level) => {
    const normalized = VALID_FROST_LEVELS.has(level) ? level : 'full';
    if (document.documentElement) {
      document.documentElement.dataset.infaFrost = normalized;
    }
  };

  const syncFrostToggle = (level) => {
    const toggle = document.getElementById('infa-frost-toggle');
    if (!toggle) return;
    for (const btn of toggle.querySelectorAll('button[data-frost]')) {
      btn.setAttribute('aria-pressed', String(btn.dataset.frost === level));
    }
  };

  const syncBgControls = (enabled, hasCustom) => {
    const toggleBtn = document.getElementById('infa-bg-toggle');
    if (toggleBtn) {
      const isOn = Boolean(enabled && hasCustom);
      toggleBtn.setAttribute('aria-pressed', String(isOn));
      const { bgCustomName } = getSavedState();
      if (!hasCustom) {
        toggleBtn.title = 'No local background set (using Informatica default) — click to pick a local image';
      } else {
        toggleBtn.title = isOn
          ? `Local background ON (${bgCustomName || 'local image'}) — click to return to Informatica default`
          : `Local background OFF (${bgCustomName || 'local image'}) — click to enable`;
      }
    }
    const resetBtn = document.getElementById('infa-bg-reset');
    if (resetBtn) {
      resetBtn.hidden = !hasCustom;
    }
  };

  const applyLocalBgState = async () => {
    const blob = await loadLocalBgBlob();
    if (activeObjectUrl) {
      URL.revokeObjectURL(activeObjectUrl);
      activeObjectUrl = null;
    }
    const { bgEnabled } = getSavedState();
    if (blob instanceof Blob) {
      hasLoadedLocalBg = true;
      activeObjectUrl = URL.createObjectURL(blob);
      setBgImageUrl(activeObjectUrl);
      applyBgEnabled(bgEnabled);
      syncBgControls(bgEnabled, true);
    } else {
      hasLoadedLocalBg = false;
      setBgImageUrl(null);
      applyBgEnabled(false);
      syncBgControls(false, false);
    }
  };

  // Apply persisted state immediately at document-start
  {
    const { frostLevel } = getSavedState();
    applyFrostLevel(frostLevel);
    applyBgEnabled(false);
    applyLocalBgState();
  }

  /* ==========================================================================
     2. Systemwide Background + 3-Level Frosted Glass CSS (All IDMC Services)
     ========================================================================== */

  const CSS = `
  :root {
    --infa-bg-image: none;
    --infa-glass-blur: 16px;
    --infa-glass-sat: 165%;
  }

  /* Controls styling (matches Monitor v8/v9 & DI compact header) */
  #infa-bg-controls,
  #infa-frost-toggle {
    display: inline-flex;
    align-items: center;
    height: 24px;
    padding: 1px;
    gap: 1px;
    margin-right: 8px;
    background-color: #f1f3f6;
    border: 1px solid #d4d7dc;
    border-radius: 4px;
    box-sizing: border-box;
    flex: 0 0 auto;
    font-family: var(--infa-font-family, Roboto, Helvetica, Arial, sans-serif);
  }

  html[data-infa-bg="off"] #infa-frost-toggle {
    display: none !important;
  }

  #infa-bg-controls button,
  #infa-frost-toggle button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 4px;
    height: 20px;
    padding: 0 6px;
    border: 0;
    border-radius: 3px;
    background: transparent;
    color: #555;
    font-family: inherit;
    font-size: 11px;
    font-weight: 500;
    line-height: 20px;
    cursor: pointer;
    user-select: none;
  }

  #infa-bg-controls button:hover,
  #infa-frost-toggle button:hover {
    color: #0a4fc7;
    background-color: rgba(255, 255, 255, 0.7);
  }

  #infa-bg-controls button#infa-bg-toggle[aria-pressed="true"],
  #infa-frost-toggle button[aria-pressed="true"] {
    background-color: #ffffff;
    color: #0a4fc7;
    font-weight: 600;
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.08);
  }

  #infa-bg-controls button#infa-bg-pick,
  #infa-bg-controls button#infa-bg-reset {
    padding: 0 5px;
  }

  #infa-bg-controls button#infa-bg-reset[hidden] {
    display: none !important;
  }

  /* --- Base Full-Bleed Wallpaper (Active across all IDMC shells when BG is ON) --- */
  html[data-infa-bg="on"] .d-shell,
  html[data-infa-bg="on"] .d-shell.d-shell--vertical {
    background-color: #071326 !important;
    background-image: var(--infa-bg-image) !important;
    background-size: cover !important;
    background-position: center center !important;
    background-repeat: no-repeat !important;
    background-attachment: fixed !important;
  }

  html[data-infa-bg="on"] .d-shell > .d-shell__main,
  html[data-infa-bg="on"] .d-shell__page__content,
  html[data-infa-bg="on"] .iics-explore,
  html[data-infa-bg="on"] .d-panel:has(> .jobs-table-panel),
  html[data-infa-bg="on"] #MyJobs .infaWSContentBodyOuter.ui-infa-panel-outer {
    background: transparent !important;
    background-image: none !important;
    box-shadow: none !important;
  }

  /* --- LEVEL 1 (NONE): Solid crisp native white UI surfaces over wallpaper --- */
  html[data-infa-bg="on"][data-infa-frost="none"] .d-shell__main .d-shell__page__title,
  html[data-infa-bg="on"][data-infa-frost="none"] #MyJobs .infaPanelTitle {
    background-color: #ffffff !important;
    border-bottom: 1px solid #e2e5ea !important;
    margin-bottom: 8px !important;
  }

  html[data-infa-bg="on"][data-infa-frost="none"] .d-shell__page__content .d-panel:not(:has(> .jobs-table-panel)),
  html[data-infa-bg="on"][data-infa-frost="none"] .d-panel.jobs-table-panel,
  html[data-infa-bg="on"][data-infa-frost="none"] .d-panel.iics-explore__panel,
  html[data-infa-bg="on"][data-infa-frost="none"] #MyJobs .infaWSContentBody.jobsWorkspaceBody {
    background-color: #ffffff !important;
    box-shadow: 0 4px 18px rgba(0, 12, 36, 0.22) !important;
  }

  /* --- LEVEL 2 (SOFT) & LEVEL 3 (FULL) SHARED: Frosted Shell Chrome & Outer Cards --- */
  html[data-infa-bg="on"]:is([data-infa-frost="soft"], [data-infa-frost="full"]) .d-shell > .d-shell__header {
    background-color: rgba(255, 255, 255, 0.72) !important;
    backdrop-filter: blur(var(--infa-glass-blur)) saturate(var(--infa-glass-sat)) !important;
    -webkit-backdrop-filter: blur(var(--infa-glass-blur)) saturate(var(--infa-glass-sat)) !important;
    border-bottom: 1px solid rgba(255, 255, 255, 0.48) !important;
    box-shadow: 0 1px 12px rgba(0, 10, 30, 0.12) !important;
  }

  html[data-infa-bg="on"]:is([data-infa-frost="soft"], [data-infa-frost="full"]) .d-shell > .d-shell__header .d-shell__header__main {
    background-color: transparent !important;
  }

  html[data-infa-bg="on"]:is([data-infa-frost="soft"], [data-infa-frost="full"]) .d-shell > .d-shell__nav {
    background-color: rgba(255, 255, 255, 0.68) !important;
    backdrop-filter: blur(var(--infa-glass-blur)) saturate(var(--infa-glass-sat)) !important;
    -webkit-backdrop-filter: blur(var(--infa-glass-blur)) saturate(var(--infa-glass-sat)) !important;
    border-right: 1px solid rgba(255, 255, 255, 0.42) !important;
    box-shadow: 1px 0 14px rgba(0, 10, 30, 0.10) !important;
  }

  html[data-infa-bg="on"]:is([data-infa-frost="soft"], [data-infa-frost="full"]) .d-shell > .d-shell__nav .d-shell__nav__links__link:hover,
  html[data-infa-bg="on"]:is([data-infa-frost="soft"], [data-infa-frost="full"]) .d-shell > .d-shell__nav .d-shell__nav__links--temporary > li:hover {
    background-color: rgba(255, 255, 255, 0.55) !important;
  }

  html[data-infa-bg="on"]:is([data-infa-frost="soft"], [data-infa-frost="full"]) .d-shell > .d-shell__nav .d-shell__nav__links__link[aria-current="page"],
  html[data-infa-bg="on"]:is([data-infa-frost="soft"], [data-infa-frost="full"]) .d-shell > .d-shell__nav .d-shell__nav__links--temporary > li:has(> a[aria-current="page"]) {
    background-color: rgba(10, 79, 199, 0.14) !important;
  }

  html[data-infa-bg="on"]:is([data-infa-frost="soft"], [data-infa-frost="full"]) .d-shell__main .d-shell__page__title,
  html[data-infa-bg="on"]:is([data-infa-frost="soft"], [data-infa-frost="full"]) #MyJobs .infaPanelTitle {
    background-color: rgba(255, 255, 255, 0.64) !important;
    backdrop-filter: blur(14px) saturate(var(--infa-glass-sat)) !important;
    -webkit-backdrop-filter: blur(14px) saturate(var(--infa-glass-sat)) !important;
    border-bottom: 1px solid rgba(255, 255, 255, 0.42) !important;
    box-shadow: 0 2px 10px rgba(0, 10, 30, 0.08) !important;
    margin-bottom: 8px !important;
  }

  html[data-infa-bg="on"]:is([data-infa-frost="soft"], [data-infa-frost="full"]) .d-shell__main .d-shell__page__title .d-toolbar,
  html[data-infa-bg="on"]:is([data-infa-frost="soft"], [data-infa-frost="full"]) .d-shell__main .d-shell__page__title .d-container--grey {
    background: transparent !important;
    background-color: transparent !important;
  }

  html[data-infa-bg="on"]:is([data-infa-frost="soft"], [data-infa-frost="full"]) .d-shell__page__content .d-panel:not(:has(> .jobs-table-panel)),
  html[data-infa-bg="on"]:is([data-infa-frost="soft"], [data-infa-frost="full"]) .d-panel.jobs-table-panel,
  html[data-infa-bg="on"]:is([data-infa-frost="soft"], [data-infa-frost="full"]) .d-panel.iics-explore__panel,
  html[data-infa-bg="on"]:is([data-infa-frost="soft"], [data-infa-frost="full"]) #MyJobs .infaWSContentBody.jobsWorkspaceBody {
    background-color: rgba(255, 255, 255, 0.72) !important;
    backdrop-filter: blur(var(--infa-glass-blur)) saturate(var(--infa-glass-sat)) !important;
    -webkit-backdrop-filter: blur(var(--infa-glass-blur)) saturate(var(--infa-glass-sat)) !important;
    border: 1px solid rgba(255, 255, 255, 0.55) !important;
    box-shadow:
      0 8px 32px rgba(0, 12, 36, 0.24),
      inset 0 1px 0 rgba(255, 255, 255, 0.75) !important;
  }

  html[data-infa-bg="on"]:is([data-infa-frost="soft"], [data-infa-frost="full"]) .d-shell > .d-shell__header .d-shell__header__button-group button.d-icon-button:not(.d-shell__header__overflow-trigger) {
    background-color: rgba(255, 255, 255, 0.45) !important;
  }

  html[data-infa-bg="on"]:is([data-infa-frost="soft"], [data-infa-frost="full"]) .d-shell > .d-shell__header .d-shell__header__button-group button.d-icon-button:not(.d-shell__header__overflow-trigger):hover {
    background-color: rgba(255, 255, 255, 0.80) !important;
  }

  html[data-infa-bg="on"]:is([data-infa-frost="soft"], [data-infa-frost="full"]) #infa-bg-controls,
  html[data-infa-bg="on"]:is([data-infa-frost="soft"], [data-infa-frost="full"]) #infa-frost-toggle,
  html[data-infa-bg="on"]:is([data-infa-frost="soft"], [data-infa-frost="full"]) #infa-sidebar-toggle,
  html[data-infa-bg="on"]:is([data-infa-frost="soft"], [data-infa-frost="full"]) #infa-di-sidebar-toggle {
    background-color: rgba(255, 255, 255, 0.50) !important;
    border-color: rgba(255, 255, 255, 0.65) !important;
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.6) !important;
  }

  html[data-infa-bg="on"]:is([data-infa-frost="soft"], [data-infa-frost="full"]) #infa-font-switcher select,
  html[data-infa-bg="on"]:is([data-infa-frost="soft"], [data-infa-frost="full"]) #infa-di-font-switcher select {
    background-color: rgba(255, 255, 255, 0.62) !important;
    border-color: rgba(15, 23, 42, 0.16) !important;
  }

  html[data-infa-bg="on"]:is([data-infa-frost="soft"], [data-infa-frost="full"]) .d-popover,
  html[data-infa-bg="on"]:is([data-infa-frost="soft"], [data-infa-frost="full"]) .d-menu,
  html[data-infa-bg="on"]:is([data-infa-frost="soft"], [data-infa-frost="full"]) [role="menu"],
  html[data-infa-bg="on"]:is([data-infa-frost="soft"], [data-infa-frost="full"]) .d-dropdown__menu {
    background-color: rgba(255, 255, 255, 0.90) !important;
    backdrop-filter: blur(14px) saturate(150%) !important;
    -webkit-backdrop-filter: blur(14px) saturate(150%) !important;
  }

  /* --- LEVEL 3 (FULL): Frosted Lists, Tables, Headers, Toolbars & Pagination Across All Services --- */
  html[data-infa-bg="on"][data-infa-frost="full"] .d-shell__page__content .d-section,
  html[data-infa-bg="on"][data-infa-frost="full"] .d-shell__page__content .d-section__header,
  html[data-infa-bg="on"][data-infa-frost="full"] .d-shell__page__content .d-section__header__container,
  html[data-infa-bg="on"][data-infa-frost="full"] .d-shell__page__content .d-section__content,
  html[data-infa-bg="on"][data-infa-frost="full"] .d-shell__page__content .d-section__content__inner,
  html[data-infa-bg="on"][data-infa-frost="full"] .d-shell__page__content .jobs-table__section,
  html[data-infa-bg="on"][data-infa-frost="full"] .d-shell__page__content .jobs-table__loading-wrap,
  html[data-infa-bg="on"][data-infa-frost="full"] .d-shell__page__content .d-toolbar,
  html[data-infa-bg="on"][data-infa-frost="full"] .d-shell__page__content .d-toolbar__content,
  html[data-infa-bg="on"][data-infa-frost="full"] .d-shell__page__content .d-pagination,
  html[data-infa-bg="on"][data-infa-frost="full"] .d-shell__page__content nav[aria-label="pagination"],
  html[data-infa-bg="on"][data-infa-frost="full"] .d-shell__page__content .d-table-footer,
  html[data-infa-bg="on"][data-infa-frost="full"] .d-shell__page__content .d-filter {
    background: transparent !important;
    background-color: transparent !important;
  }

  html[data-infa-bg="on"][data-infa-frost="full"] .d-shell__page__content .d-panel:not(:has(> .jobs-table-panel)),
  html[data-infa-bg="on"][data-infa-frost="full"] .d-panel.jobs-table-panel,
  html[data-infa-bg="on"][data-infa-frost="full"] .d-panel.iics-explore__panel,
  html[data-infa-bg="on"][data-infa-frost="full"] #MyJobs .infaWSContentBody.jobsWorkspaceBody {
    background-color: rgba(255, 255, 255, 0.64) !important;
    backdrop-filter: blur(18px) saturate(170%) !important;
    -webkit-backdrop-filter: blur(18px) saturate(170%) !important;
  }

  html[data-infa-bg="on"][data-infa-frost="full"] .d-shell__page__content .d-table-container,
  html[data-infa-bg="on"][data-infa-frost="full"] .d-shell__page__content table.d-table,
  html[data-infa-bg="on"][data-infa-frost="full"] .d-shell__page__content table.d-table thead,
  html[data-infa-bg="on"][data-infa-frost="full"] .d-shell__page__content table.d-table thead tr.d-table__header__row,
  html[data-infa-bg="on"][data-infa-frost="full"] .d-shell__page__content table.d-table tbody,
  html[data-infa-bg="on"][data-infa-frost="full"] .d-shell__page__content table.d-table tbody tr.d-table__body__row,
  html[data-infa-bg="on"][data-infa-frost="full"] .d-shell__page__content table.d-table tbody td.d-table__body__cell,
  html[data-infa-bg="on"][data-infa-frost="full"] #MyJobs .jqx-grid,
  html[data-infa-bg="on"][data-infa-frost="full"] #MyJobs .jqx-widget-content,
  html[data-infa-bg="on"][data-infa-frost="full"] #MyJobs .jqx-grid-content,
  html[data-infa-bg="on"][data-infa-frost="full"] #MyJobs .jqx-grid-cell {
    background: transparent !important;
    background-color: transparent !important;
  }

  html[data-infa-bg="on"][data-infa-frost="full"] .d-shell__page__content table.d-table tbody td.d-table__body__cell,
  html[data-infa-bg="on"][data-infa-frost="full"] #MyJobs .jqx-grid-cell {
    border-bottom-color: rgba(15, 23, 42, 0.11) !important;
  }

  html[data-infa-bg="on"][data-infa-frost="full"] .d-shell__page__content table.d-table thead th.d-table__header__cell,
  html[data-infa-bg="on"][data-infa-frost="full"] #MyJobs .jqx-grid-column-header {
    background-color: rgba(255, 255, 255, 0.28) !important;
    backdrop-filter: blur(12px) saturate(150%) !important;
    -webkit-backdrop-filter: blur(12px) saturate(150%) !important;
    box-shadow: inset 0 -1px 0 rgba(15, 23, 42, 0.14) !important;
  }

  html[data-infa-bg="on"][data-infa-frost="full"] .d-shell__page__content table.d-table tbody tr.d-table__body__row:hover,
  html[data-infa-bg="on"][data-infa-frost="full"] .d-shell__page__content table.d-table tbody tr.d-table__body__row:hover > td.d-table__body__cell,
  html[data-infa-bg="on"][data-infa-frost="full"] #MyJobs [role="row"]:hover > .jqx-grid-cell {
    background-color: rgba(236, 243, 255, 0.52) !important;
  }

  html[data-infa-bg="on"][data-infa-frost="full"] .d-shell__page__content table.d-table tbody td.d-table__body__cell--row-actions > .d-table__body__cell__content:not(:empty),
  html[data-infa-bg="on"][data-infa-frost="full"] #MyJobs .floatingToolbar {
    background: linear-gradient(90deg, rgba(236, 243, 255, 0) 0%, rgba(236, 243, 255, 0.85) 18px, rgba(236, 243, 255, 0.92) 100%) !important;
  }

  html[data-infa-bg="on"][data-infa-frost="full"] .d-shell__page__content .d-section__header button.d-version-2.d-icon-button {
    background-color: rgba(236, 243, 255, 0.65) !important;
  }

  html[data-infa-bg="on"][data-infa-frost="full"] .d-shell__page__content .d-section__header button.d-version-2.d-icon-button:hover {
    background-color: rgba(236, 243, 255, 0.92) !important;
  }

  html[data-infa-bg="on"][data-infa-frost="full"] .d-shell__page__content .d-toolbar__find input,
  html[data-infa-bg="on"][data-infa-frost="full"] .d-shell__page__content .d-pagination input,
  html[data-infa-bg="on"][data-infa-frost="full"] .d-shell__page__content .d-pagination .d-dropdown__bar,
  html[data-infa-bg="on"][data-infa-frost="full"] #MyJobs .infaTextBox input.infaField,
  html[data-infa-bg="on"][data-infa-frost="full"] #MyJobs .infaCardPager input,
  html[data-infa-bg="on"][data-infa-frost="full"] #MyJobs .infaCardPager select {
    background-color: rgba(255, 255, 255, 0.58) !important;
    border-color: rgba(15, 23, 42, 0.18) !important;
  }

  html[data-infa-bg="on"][data-infa-frost="full"] .d-shell__page__content .d-toolbar__find input:focus,
  html[data-infa-bg="on"][data-infa-frost="full"] .d-shell__page__content .d-pagination input:focus,
  html[data-infa-bg="on"][data-infa-frost="full"] #MyJobs .infaTextBox input.infaField:focus {
    background-color: rgba(255, 255, 255, 0.90) !important;
  }

  html[data-infa-bg="on"][data-infa-frost="full"] .jobs-table__last-updated,
  html[data-infa-bg="on"][data-infa-frost="full"] #MyJobs .job-update-timestamp {
    color: rgba(15, 23, 42, 0.72) !important;
  }
  `;

  if (typeof GM_addStyle === 'function') {
    GM_addStyle(CSS);
  } else {
    const style = document.createElement('style');
    style.id = 'infa-global-bg-frost-style';
    style.textContent = CSS;
    (document.head || document.documentElement).appendChild(style);
  }

  /* ==========================================================================
     3. Mount Controls Next to Organization (Skipped if Monitor v8/v9 Already Mounted)
     ========================================================================== */

  const mountBgAndFrostControls = () => {
    const headerMain = document.querySelector('.d-shell__header__main');
    if (!headerMain) return;
    const btnGroup = headerMain.querySelector('.d-shell__header__button-group');
    const state = getSavedState();

    if (!document.getElementById('infa-bg-controls')) {
      const bgWrap = document.createElement('div');
      bgWrap.id = 'infa-bg-controls';

      const toggleBtn = document.createElement('button');
      toggleBtn.id = 'infa-bg-toggle';
      toggleBtn.type = 'button';
      toggleBtn.setAttribute('aria-pressed', String(state.bgEnabled && hasLoadedLocalBg));
      toggleBtn.innerHTML =
        '<svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">' +
        '<rect x="1.5" y="2.5" width="13" height="11" rx="1.5"/>' +
        '<circle cx="5.5" cy="6" r="1.2"/>' +
        '<path d="M2 12l3.5-3.5 2.5 2.5 2.5-3 3.5 4"/>' +
        '</svg><span>BG</span>';

      const fileInput = document.createElement('input');
      fileInput.type = 'file';
      fileInput.accept = 'image/*';
      fileInput.style.display = 'none';
      fileInput.addEventListener('change', async () => {
        const file = fileInput.files && fileInput.files[0];
        fileInput.value = '';
        if (!file) return;
        try {
          await saveLocalBgBlob(file, file.name);
          try {
            localStorage.setItem(STORAGE_KEYS.bgEnabled, '1');
          } catch {
            // ignore
          }
          await applyLocalBgState();
        } catch (err) {
          console.error('[Infa Global BG] Failed to store local background image:', err);
        }
      });

      toggleBtn.addEventListener('click', () => {
        if (!hasLoadedLocalBg) {
          fileInput.click();
          return;
        }
        const next = document.documentElement.dataset.infaBg !== 'on';
        applyBgEnabled(next);
        try {
          localStorage.setItem(STORAGE_KEYS.bgEnabled, next ? '1' : '0');
        } catch {
          // ignore
        }
        syncBgControls(next, hasLoadedLocalBg);
      });

      const pickBtn = document.createElement('button');
      pickBtn.id = 'infa-bg-pick';
      pickBtn.type = 'button';
      pickBtn.title = 'Choose a local image file as background (shared across all Informatica Cloud services)';
      pickBtn.setAttribute('aria-label', 'Choose local background image');
      pickBtn.innerHTML =
        '<svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">' +
        '<path d="M1.5 4.5a1.5 1.5 0 0 1 1.5-1.5h3l1.5 1.5H13a1.5 1.5 0 0 1 1.5 1.5v6A1.5 1.5 0 0 1 13 13.5H3A1.5 1.5 0 0 1 1.5 12V4.5z"/>' +
        '</svg>';
      pickBtn.addEventListener('click', () => fileInput.click());

      const resetBtn = document.createElement('button');
      resetBtn.id = 'infa-bg-reset';
      resetBtn.type = 'button';
      resetBtn.title = 'Clear saved local background image and restore Informatica default';
      resetBtn.setAttribute('aria-label', 'Clear local background image');
      resetBtn.hidden = !hasLoadedLocalBg;
      resetBtn.innerHTML =
        '<svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' +
        '<line x1="3.5" y1="3.5" x2="12.5" y2="12.5"/>' +
        '<line x1="12.5" y1="3.5" x2="3.5" y2="12.5"/>' +
        '</svg>';
      resetBtn.addEventListener('click', async () => {
        await clearLocalBgBlob();
        try {
          localStorage.setItem(STORAGE_KEYS.bgEnabled, '0');
        } catch {
          // ignore
        }
        await applyLocalBgState();
      });

      bgWrap.appendChild(toggleBtn);
      bgWrap.appendChild(pickBtn);
      bgWrap.appendChild(resetBtn);
      bgWrap.appendChild(fileInput);

      const orgContainer = btnGroup && btnGroup.querySelector('.shell__header__org_container');
      if (orgContainer && orgContainer.parentNode) {
        orgContainer.parentNode.insertBefore(bgWrap, orgContainer);
      } else if (btnGroup && btnGroup.parentNode === headerMain) {
        headerMain.insertBefore(bgWrap, btnGroup);
      } else {
        headerMain.appendChild(bgWrap);
      }

      syncBgControls(state.bgEnabled, hasLoadedLocalBg);
    }

    if (!document.getElementById('infa-frost-toggle')) {
      const frostToggle = document.createElement('div');
      frostToggle.id = 'infa-frost-toggle';
      frostToggle.setAttribute('role', 'group');
      frostToggle.setAttribute('aria-label', 'Frosted glass level');

      for (const lv of [
        { id: 'none', label: 'None', title: 'No frosting (solid white UI cards over wallpaper)' },
        { id: 'soft', label: 'Soft', title: 'Soft frosting (frosted chrome & sidebar, solid lists)' },
        { id: 'full', label: 'Full', title: 'Full frosting (frosted chrome, sidebar & lists)' },
      ]) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.dataset.frost = lv.id;
        btn.textContent = lv.label;
        btn.title = lv.title;
        btn.setAttribute('aria-pressed', String(state.frostLevel === lv.id));
        btn.addEventListener('click', () => {
          applyFrostLevel(lv.id);
          syncFrostToggle(lv.id);
          try {
            localStorage.setItem(STORAGE_KEYS.frostLevel, lv.id);
          } catch {
            // ignore
          }
        });
        frostToggle.appendChild(btn);
      }

      const bgEl = document.getElementById('infa-bg-controls');
      if (bgEl && bgEl.parentNode) {
        bgEl.parentNode.insertBefore(frostToggle, bgEl.nextSibling);
      } else if (btnGroup && btnGroup.parentNode === headerMain) {
        headerMain.insertBefore(frostToggle, btnGroup);
      } else {
        headerMain.appendChild(frostToggle);
      }
    }
  };

  // Real-time sync when you change BG or Frost level in another tab (e.g. Monitor <-> DI)
  window.addEventListener('storage', (ev) => {
    if (ev.key === STORAGE_KEYS.bgEnabled) {
      const { bgEnabled } = getSavedState();
      applyBgEnabled(bgEnabled);
      syncBgControls(bgEnabled && hasLoadedLocalBg, hasLoadedLocalBg);
    } else if (ev.key === STORAGE_KEYS.bgCustomName) {
      applyLocalBgState();
    } else if (ev.key === STORAGE_KEYS.frostLevel) {
      const { frostLevel } = getSavedState();
      applyFrostLevel(frostLevel);
      syncFrostToggle(frostLevel);
    }
  });

  const boot = () => {
    if (!document.body) return;
    mountBgAndFrostControls();

    const observer = new MutationObserver(() => {
      if (!document.getElementById('infa-bg-controls') || !document.getElementById('infa-frost-toggle')) {
        mountBgAndFrostControls();
      }
    });

    observer.observe(document.body, { childList: true, subtree: true });
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})();
