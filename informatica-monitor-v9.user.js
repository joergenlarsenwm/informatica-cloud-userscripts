// ==UserScript==
// @name         Informatica Cloud Monitor - Compact v9 (Fold-Down App Menu + DI All Projects + BG/Frost + 3-Way Sidebar + Wide Table + Font Switcher + 24h Dates)
// @namespace    informatica-monitor-wide
// @version      9.1.0
// @description  Compact high-density Informatica Cloud Monitor UI: converts the Monitor app switcher into a sleek fold-down dropdown menu with Data Integration linking straight to explore/allProjects, toggleable local background image with 3-level frost toggle (None/Soft/Full), 3-way left sidebar toggle (Full/Icon/Hidden), instant 0ms hover tooltips, Font-Face & Size switcher on the Data Integration bar, auto-width Status & floating hover actions, and 24h YYYY.MM.DD HH:MM date formatting.
// @author       madder
// @match        https://*.informaticacloud.com/cloudUI/products/monitor/*
// @match        https://*.informaticacloud.com/activevos-central/*
// @grant        GM_addStyle
// @run-at       document-start
// ==/UserScript==

(() => {
  'use strict';

  const IS_TOP = window.self === window.top;

  /* ==========================================================================
     1. Settings & Persistence (Sidebar Mode + Local Background + Font Face & Size)
     ========================================================================== */

  const STORAGE_KEYS = {
    sidebarMode: 'infa_v7_sidebar_mode', // 'full' | 'icon' | 'hidden'
    bgEnabled: 'infa_v8_bg_enabled',     // '1' | '0'
    bgCustomName: 'infa_v8_bg_custom_name',
    frostLevel: 'infa_v8_frost_level',   // 'none' | 'soft' | 'full'
    preset: 'infa_v3_font_preset',
    size: 'infa_v3_font_size',
    custom: 'infa_v3_custom_font',
  };

  const VALID_SIDEBAR_MODES = new Set(['full', 'icon', 'hidden']);
  const VALID_FROST_LEVELS = new Set(['none', 'soft', 'full']);

  const FONT_GROUPS = [
    {
      label: 'Webfonts (Google Fonts)',
      items: [
        {
          id: 'ibm-plex-sans',
          name: 'IBM Plex Sans',
          stack: '"IBM Plex Sans", Roboto, Helvetica, Arial, sans-serif',
          gfont: 'IBM+Plex+Sans:wght@400;500;600;700',
        },
        {
          id: 'inter',
          name: 'Inter',
          stack: '"Inter", Roboto, Helvetica, Arial, sans-serif',
          gfont: 'Inter:wght@400;500;600;700',
        },
        {
          id: 'roboto-condensed',
          name: 'Roboto Condensed',
          stack: '"Roboto Condensed", Roboto, Helvetica, Arial, sans-serif',
          gfont: 'Roboto+Condensed:wght@400;500;600;700',
        },
        {
          id: 'source-sans-3',
          name: 'Source Sans 3',
          stack: '"Source Sans 3", Roboto, Helvetica, Arial, sans-serif',
          gfont: 'Source+Sans+3:wght@400;500;600;700',
        },
        {
          id: 'fira-sans',
          name: 'Fira Sans',
          stack: '"Fira Sans", Roboto, Helvetica, Arial, sans-serif',
          gfont: 'Fira+Sans:wght@400;500;600;700',
        },
        {
          id: 'public-sans',
          name: 'Public Sans',
          stack: '"Public Sans", Roboto, Helvetica, Arial, sans-serif',
          gfont: 'Public+Sans:wght@400;500;600;700',
        },
      ],
    },
    {
      label: 'Local System Fonts',
      items: [
        {
          id: 'default',
          name: 'Informatica Default (Roboto)',
          stack: 'Roboto, Helvetica, Arial, sans-serif',
        },
        {
          id: 'adwaita-sans',
          name: 'Adwaita Sans',
          stack: '"Adwaita Sans", system-ui, sans-serif',
        },
        {
          id: 'open-sans-condensed',
          name: 'Open Sans Condensed',
          stack: '"Open Sans Condensed", "Open Sans", sans-serif',
        },
        {
          id: 'noto-sans',
          name: 'Noto Sans',
          stack: '"Noto Sans", sans-serif',
        },
        {
          id: 'liberation-sans',
          name: 'Liberation Sans',
          stack: '"Liberation Sans", Arial, sans-serif',
        },
      ],
    },
    {
      label: 'Monospace / Tabular',
      items: [
        {
          id: 'jetbrains-mono',
          name: 'JetBrains Mono',
          stack: '"JetBrainsMono Nerd Font", "JetBrains Mono", monospace',
          gfont: 'JetBrains+Mono:wght@400;500;600',
        },
        {
          id: 'ibm-plex-mono',
          name: 'IBM Plex Mono',
          stack: '"IBM Plex Mono", monospace',
          gfont: 'IBM+Plex+Mono:wght@400;500;600',
        },
        {
          id: 'caskaydia',
          name: 'CaskaydiaCove (Local)',
          stack: '"CaskaydiaCove Nerd Font", monospace',
        },
        {
          id: 'adwaita-mono',
          name: 'Adwaita Mono (Local)',
          stack: '"Adwaita Mono", monospace',
        },
      ],
    },
    {
      label: 'Custom',
      items: [
        {
          id: 'custom',
          name: 'Custom Font...',
          stack: 'Roboto, Helvetica, Arial, sans-serif',
        },
      ],
    },
  ];

  const FONT_SIZES = ['11px', '11.5px', '12px', '12.5px', '13px', '14px'];
  const PRESET_MAP = new Map();
  for (const group of FONT_GROUPS) {
    for (const item of group.items) PRESET_MAP.set(item.id, item);
  }

  /* --- IndexedDB storage for custom local wallpaper files (no 5MB limit) --- */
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
      // ignore storage quota errors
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

  const setBgImageUrl = (url) => {
    if (!document.documentElement) return;
    if (url) {
      document.documentElement.style.setProperty('--infa-bg-image', `url("${url}")`);
    } else {
      document.documentElement.style.removeProperty('--infa-bg-image');
    }
  };

  const applyLocalBgState = async () => {
    if (!IS_TOP) return;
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

  const loadedGFonts = new Set();

  const ensureGoogleFont = (gfontSpec) => {
    if (!gfontSpec || loadedGFonts.has(gfontSpec)) return;
    loadedGFonts.add(gfontSpec);
    const inject = () => {
      const id = `infa-gfont-${gfontSpec.replace(/[^a-z0-9]/gi, '_')}`;
      if (document.getElementById(id)) return;
      const link = document.createElement('link');
      link.id = id;
      link.rel = 'stylesheet';
      link.href = `https://fonts.googleapis.com/css2?family=${gfontSpec}&display=swap`;
      (document.head || document.documentElement).appendChild(link);
    };
    if (document.head || document.documentElement) inject();
    else document.addEventListener('DOMContentLoaded', inject, { once: true });
  };

  const getSavedState = () => {
    try {
      const rawSidebar = localStorage.getItem(STORAGE_KEYS.sidebarMode);
      const rawBg = localStorage.getItem(STORAGE_KEYS.bgEnabled);
      const rawFrost = localStorage.getItem(STORAGE_KEYS.frostLevel);
      return {
        sidebarMode: VALID_SIDEBAR_MODES.has(rawSidebar) ? rawSidebar : 'full',
        bgEnabled: rawBg === '1',
        bgCustomName: localStorage.getItem(STORAGE_KEYS.bgCustomName) || '',
        frostLevel: VALID_FROST_LEVELS.has(rawFrost) ? rawFrost : 'full',
        presetId: localStorage.getItem(STORAGE_KEYS.preset) || 'ibm-plex-sans',
        fontSize: localStorage.getItem(STORAGE_KEYS.size) || '12.5px',
        customFont: localStorage.getItem(STORAGE_KEYS.custom) || '',
      };
    } catch {
      return {
        sidebarMode: 'full',
        bgEnabled: false,
        bgCustomName: '',
        frostLevel: 'full',
        presetId: 'ibm-plex-sans',
        fontSize: '12.5px',
        customFont: '',
      };
    }
  };

  const applySidebarMode = (mode) => {
    const normalized = VALID_SIDEBAR_MODES.has(mode) ? mode : 'full';
    if (document.documentElement) {
      document.documentElement.dataset.infaSidebar = normalized;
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

  const applyFontSettings = (presetId, fontSize, customFont = '') => {
    const preset = PRESET_MAP.get(presetId) || PRESET_MAP.get('ibm-plex-sans');
    let stack = preset.stack;
    if (preset.id === 'custom' && customFont.trim()) {
      const cleaned = customFont.trim().replace(/^["']|["']$/g, '');
      stack = `"${cleaned}", Roboto, Helvetica, Arial, sans-serif`;
    } else if (preset.gfont) {
      ensureGoogleFont(preset.gfont);
    }

    const root = document.documentElement;
    if (root) {
      root.style.setProperty('--infa-font-family', stack);
      root.style.setProperty('--infa-font-size', fontSize || '12.5px');
    }
  };

  // Apply persisted sidebar, background, frost & font state immediately at document-start
  {
    const { sidebarMode, frostLevel, presetId, fontSize, customFont } = getSavedState();
    if (IS_TOP) {
      applySidebarMode(sidebarMode);
      applyFrostLevel(frostLevel);
      applyBgEnabled(false); // stays native default until a saved local image loads
      applyLocalBgState();
    }
    applyFontSettings(presetId, fontSize, customFont);
  }

  /* ==========================================================================
     2. Compact High-Density CSS + Toggleable Background Image Theme
     ========================================================================== */

  const COMPACT_CSS = `
  :root {
    --infa-font-family: "IBM Plex Sans", Roboto, Helvetica, Arial, sans-serif;
    --infa-font-size: 12.5px;
    --infa-sidebar-full-width: 152px;
    --infa-sidebar-icon-width: 44px;
    --infa-bg-image: none;
    --infa-glass-blur: 16px;
    --infa-glass-sat: 165%;
  }

  /* Apply chosen font cleanly to text UI without touching icon fonts (d-icon, etc.) */
  body,
  .d-shell,
  .d-shell__header__product-name,
  .shell__header__product,
  .shell__header__org__label,
  .d-shell__nav__links__link,
  .d-shell__nav__links__link__label,
  .d-shell__page__title,
  .d-shell__page__title__header,
  .d-breadcrumbs,
  .d-section__header__title,
  .jobs-table__section-title,
  .jobs-table__last-updated,
  .d-toolbar__find input,
  table.jobs-table-panel__table,
  table.jobs-table-panel__table th,
  table.jobs-table-panel__table td,
  table.jobs-table-panel__table button,
  #infa-sidebar-toggle,
  #infa-sidebar-toggle button,
  #infa-bg-controls,
  #infa-bg-controls button,
  #infa-frost-toggle,
  #infa-frost-toggle button,
  #infa-font-switcher,
  #infa-font-switcher select,
  #infa-instant-tooltip {
    font-family: var(--infa-font-family) !important;
  }

  /* Instant (0ms) hover-reveal across sidebar, Jobs table rows, hover actions & tooltips */
  .d-shell.d-shell--vertical > .d-shell__nav .d-shell__nav__links__link,
  .d-shell.d-shell--vertical > .d-shell__nav .d-shell__nav__links--temporary > li,
  .d-shell.d-shell--vertical > .d-shell__nav .d-shell__nav__links--temporary .d-shell__nav__links__link__close-button,
  table.jobs-table-panel__table tbody tr.d-table__body__row,
  table.jobs-table-panel__table tbody td.d-table__body__cell,
  table.jobs-table-panel__table tbody td.d-table__body__cell--row-actions,
  table.jobs-table-panel__table tbody td.d-table__body__cell--row-actions *,
  .d-tooltip,
  [role="tooltip"] {
    transition-duration: 0s !important;
    transition-delay: 0s !important;
    animation-duration: 0s !important;
    animation-delay: 0s !important;
  }

  /* Instant 0ms custom tooltip for Icon rail & truncated left-menu taskflow names */
  #infa-instant-tooltip {
    position: fixed;
    left: 0;
    top: 0;
    z-index: 99999;
    display: none;
    pointer-events: none;
    padding: 4px 8px;
    border-radius: 4px;
    background-color: #1e293b;
    color: #ffffff;
    font-size: 12px;
    font-weight: 500;
    line-height: 1.25;
    white-space: nowrap;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.22);
  }

  /* --------------------------------------------------------------------------
     PART A: Compact Top Header + 3-Way Sidebar Toggle + BG Toggle next to Org
     -------------------------------------------------------------------------- */

  .d-shell.d-shell--vertical {
    grid-template-areas:
      "Header Header Header"
      "Nav Main Right" !important;
    grid-template-columns: var(--infa-sidebar-full-width) minmax(0, 1fr) auto !important;
    grid-template-rows: 44px minmax(0, 1fr) !important;
  }

  html[data-infa-sidebar="full"] .d-shell.d-shell--vertical {
    grid-template-columns: var(--infa-sidebar-full-width) minmax(0, 1fr) auto !important;
  }

  html[data-infa-sidebar="icon"] .d-shell.d-shell--vertical {
    grid-template-columns: var(--infa-sidebar-icon-width) minmax(0, 1fr) auto !important;
  }

  html[data-infa-sidebar="hidden"] .d-shell.d-shell--vertical {
    grid-template-columns: 0px minmax(0, 1fr) auto !important;
  }

  .d-shell.d-shell--vertical > .d-shell__main {
    width: 100% !important;
    min-width: 0 !important;
    height: 100% !important;
    min-height: 0 !important;
    overflow: hidden !important;
  }

  /* Compact Top Header (72px -> 44px) with unclipped notification badge */
  .d-shell.d-shell--vertical > .d-shell__header {
    position: relative !important;
    height: 44px !important;
    min-height: 44px !important;
    z-index: 30 !important;
  }

  .d-shell.d-shell--vertical > .d-shell__header .d-shell__header__main {
    height: 44px !important;
    min-height: 44px !important;
    padding: 0 10px 0 10px !important;
    overflow: visible !important;
    display: flex !important;
    align-items: center !important;
  }

  .d-shell.d-shell--vertical > .d-shell__header .d-shell__header__infa-logo {
    width: 112px !important;
    height: 26px !important;
    background-size: contain !important;
    background-position: left center !important;
  }

  .d-shell.d-shell--vertical > .d-shell__header .d-shell__header__product-name,
  .d-shell.d-shell--vertical > .d-shell__header .shell__header__product {
    font-size: 14px !important;
    line-height: 1.2 !important;
  }

  /* 3-Way Segmented [Full | Icon | Hidden] Sidebar Toggle in top header */
  #infa-sidebar-toggle-wrap {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    margin-left: 14px;
    flex: 0 0 auto;
  }

  #infa-sidebar-toggle {
    display: inline-flex;
    align-items: center;
    height: 24px;
    padding: 1px;
    background-color: #f1f3f6;
    border: 1px solid #d4d7dc;
    border-radius: 4px;
    box-sizing: border-box;
  }

  #infa-sidebar-toggle button {
    height: 20px;
    padding: 0 7px;
    border: 0;
    border-radius: 3px;
    background: transparent;
    color: #555;
    font-size: 11px;
    font-weight: 500;
    line-height: 20px;
    cursor: pointer;
    user-select: none;
  }

  #infa-sidebar-toggle button:hover {
    color: #0a4fc7;
  }

  #infa-sidebar-toggle button[aria-pressed="true"] {
    background-color: #ffffff;
    color: #0a4fc7;
    font-weight: 600;
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.08);
  }

  /* Background Image Toggle + Local File Picker (right next to Organization in top bar) */
  #infa-bg-controls {
    margin-left: 0;
    margin-right: 8px;
    display: inline-flex;
    align-items: center;
    height: 24px;
    padding: 1px;
    gap: 1px;
    background-color: #f1f3f6;
    border: 1px solid #d4d7dc;
    border-radius: 4px;
    box-sizing: border-box;
    flex: 0 0 auto;
  }

  #infa-bg-controls button {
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
    font-size: 11px;
    font-weight: 500;
    line-height: 20px;
    cursor: pointer;
    user-select: none;
  }

  #infa-bg-controls button:hover {
    color: #0a4fc7;
    background-color: rgba(255, 255, 255, 0.7);
  }

  #infa-bg-controls button#infa-bg-toggle[aria-pressed="true"] {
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

  /* 3-Level Frost Segmented Toggle [None | Soft | Full] (shown next to BG when active) */
  #infa-frost-toggle {
    margin-right: 8px;
    display: inline-flex;
    align-items: center;
    height: 24px;
    padding: 1px;
    background-color: #f1f3f6;
    border: 1px solid #d4d7dc;
    border-radius: 4px;
    box-sizing: border-box;
    flex: 0 0 auto;
  }

  html[data-infa-bg="off"] #infa-frost-toggle {
    display: none !important;
  }

  #infa-frost-toggle button {
    height: 20px;
    padding: 0 6px;
    border: 0;
    border-radius: 3px;
    background: transparent;
    color: #555;
    font-size: 11px;
    font-weight: 500;
    line-height: 20px;
    cursor: pointer;
    user-select: none;
  }

  #infa-frost-toggle button:hover {
    color: #0a4fc7;
  }

  #infa-frost-toggle button[aria-pressed="true"] {
    background-color: #ffffff;
    color: #0a4fc7;
    font-weight: 600;
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.08);
  }

  .d-shell.d-shell--vertical > .d-shell__header .d-shell__header__button-group {
    height: 36px !important;
    display: inline-flex !important;
    align-items: center !important;
    margin-left: auto !important;
  }

  .d-shell.d-shell--vertical > .d-shell__header .d-shell__header__button-group > span:not(.d-shell__header__overflow-trigger-wrapper),
  .d-shell.d-shell--vertical > .d-shell__header .d-shell__header__button-group > div,
  .d-shell.d-shell--vertical > .d-shell__header .shell__header__org_container,
  .d-shell.d-shell--vertical > .d-shell__header .shell__header__user__container,
  .d-shell.d-shell--vertical > .d-shell__header .shell__header__help__container {
    height: 34px !important;
    width: auto !important;
    display: inline-flex !important;
    align-items: center !important;
  }

  .d-shell.d-shell--vertical > .d-shell__header .d-shell__header__button-group button.d-icon-button:not(.d-shell__header__overflow-trigger) {
    width: 30px !important;
    height: 30px !important;
    min-width: 30px !important;
    min-height: 30px !important;
    margin: 2px !important;
    padding: 4px !important;
    display: inline-flex !important;
    align-items: center !important;
    justify-content: center !important;
  }

  .d-shell.d-shell--vertical > .d-shell__header .d-shell__header__button-group .icon-button__badge {
    min-width: 16px !important;
    width: auto !important;
    height: 16px !important;
    padding: 0 4px !important;
    font-size: 10px !important;
    line-height: 16px !important;
    top: -4px !important;
    right: -4px !important;
    box-sizing: border-box !important;
  }

  /* --------------------------------------------------------------------------
     PART A2: Background Image + 3-Level Frosting (None / Soft / Full)
     -------------------------------------------------------------------------- */

  /* Base Wallpaper (shared by all 3 frost levels when BG is ON) */
  html[data-infa-bg="on"] .d-shell.d-shell--vertical {
    background-color: #071326 !important;
    background-image: var(--infa-bg-image) !important;
    background-size: cover !important;
    background-position: center center !important;
    background-repeat: no-repeat !important;
    background-attachment: fixed !important;
  }

  html[data-infa-bg="on"] .d-shell.d-shell--vertical > .d-shell__main,
  html[data-infa-bg="on"] .d-shell__page__content,
  html[data-infa-bg="on"] .d-panel:has(> .jobs-table-panel) {
    background: transparent !important;
    background-image: none !important;
    box-shadow: none !important;
  }

  /* LEVEL 1 — NONE: Solid crisp native white UI surfaces over the background image */
  html[data-infa-bg="on"][data-infa-frost="none"] .d-shell__main > .d-shell__page__title {
    background-color: #ffffff !important;
    border-bottom: 1px solid #e2e5ea !important;
    margin-bottom: 8px !important;
  }

  html[data-infa-bg="on"][data-infa-frost="none"] .d-panel.jobs-table-panel,
  html[data-infa-bg="on"][data-infa-frost="none"] .d-shell__page__content .d-panel:not(:has(> .jobs-table-panel)) {
    background-color: #ffffff !important;
    box-shadow: 0 4px 18px rgba(0, 12, 36, 0.22) !important;
  }

  /* LEVEL 2 (SOFT) & LEVEL 3 (FULL) SHARED: Frosted Header, Sidebar, Title Bar, Outer Card & Controls */
  html[data-infa-bg="on"]:is([data-infa-frost="soft"], [data-infa-frost="full"]) .d-shell.d-shell--vertical > .d-shell__header {
    background-color: rgba(255, 255, 255, 0.72) !important;
    backdrop-filter: blur(var(--infa-glass-blur)) saturate(var(--infa-glass-sat)) !important;
    -webkit-backdrop-filter: blur(var(--infa-glass-blur)) saturate(var(--infa-glass-sat)) !important;
    border-bottom: 1px solid rgba(255, 255, 255, 0.48) !important;
    box-shadow: 0 1px 12px rgba(0, 10, 30, 0.12) !important;
  }

  html[data-infa-bg="on"]:is([data-infa-frost="soft"], [data-infa-frost="full"]) .d-shell.d-shell--vertical > .d-shell__header .d-shell__header__main {
    background-color: transparent !important;
  }

  html[data-infa-bg="on"]:is([data-infa-frost="soft"], [data-infa-frost="full"]) .d-shell.d-shell--vertical > .d-shell__nav {
    background-color: rgba(255, 255, 255, 0.68) !important;
    backdrop-filter: blur(var(--infa-glass-blur)) saturate(var(--infa-glass-sat)) !important;
    -webkit-backdrop-filter: blur(var(--infa-glass-blur)) saturate(var(--infa-glass-sat)) !important;
    border-right: 1px solid rgba(255, 255, 255, 0.42) !important;
    box-shadow: 1px 0 14px rgba(0, 10, 30, 0.10) !important;
  }

  html[data-infa-bg="on"]:is([data-infa-frost="soft"], [data-infa-frost="full"]) .d-shell.d-shell--vertical > .d-shell__nav .d-shell__nav__links__link:hover,
  html[data-infa-bg="on"]:is([data-infa-frost="soft"], [data-infa-frost="full"]) .d-shell.d-shell--vertical > .d-shell__nav .d-shell__nav__links--temporary > li:hover {
    background-color: rgba(255, 255, 255, 0.55) !important;
  }

  html[data-infa-bg="on"]:is([data-infa-frost="soft"], [data-infa-frost="full"]) .d-shell.d-shell--vertical > .d-shell__nav .d-shell__nav__links__link[aria-current="page"],
  html[data-infa-bg="on"]:is([data-infa-frost="soft"], [data-infa-frost="full"]) .d-shell.d-shell--vertical > .d-shell__nav .d-shell__nav__links--temporary > li:has(> a[aria-current="page"]) {
    background-color: rgba(10, 79, 199, 0.14) !important;
  }

  html[data-infa-bg="on"]:is([data-infa-frost="soft"], [data-infa-frost="full"]) .d-shell.d-shell--vertical > .d-shell__nav .d-shell__nav__links--temporary:not(:empty) {
    border-top: 1px solid rgba(15, 23, 42, 0.12) !important;
  }

  html[data-infa-bg="on"]:is([data-infa-frost="soft"], [data-infa-frost="full"]) .d-shell__main > .d-shell__page__title {
    background-color: rgba(255, 255, 255, 0.64) !important;
    backdrop-filter: blur(14px) saturate(var(--infa-glass-sat)) !important;
    -webkit-backdrop-filter: blur(14px) saturate(var(--infa-glass-sat)) !important;
    border-bottom: 1px solid rgba(255, 255, 255, 0.42) !important;
    box-shadow: 0 2px 10px rgba(0, 10, 30, 0.08) !important;
    margin-bottom: 8px !important;
  }

  html[data-infa-bg="on"]:is([data-infa-frost="soft"], [data-infa-frost="full"]) .d-panel.jobs-table-panel,
  html[data-infa-bg="on"]:is([data-infa-frost="soft"], [data-infa-frost="full"]) .d-shell__page__content .d-panel:not(:has(> .jobs-table-panel)) {
    background-color: rgba(255, 255, 255, 0.72) !important;
    backdrop-filter: blur(var(--infa-glass-blur)) saturate(var(--infa-glass-sat)) !important;
    -webkit-backdrop-filter: blur(var(--infa-glass-blur)) saturate(var(--infa-glass-sat)) !important;
    border: 1px solid rgba(255, 255, 255, 0.55) !important;
    box-shadow:
      0 8px 32px rgba(0, 12, 36, 0.24),
      inset 0 1px 0 rgba(255, 255, 255, 0.75) !important;
  }

  html[data-infa-bg="on"]:is([data-infa-frost="soft"], [data-infa-frost="full"]) .d-shell.d-shell--vertical > .d-shell__header .d-shell__header__button-group button.d-icon-button:not(.d-shell__header__overflow-trigger) {
    background-color: rgba(255, 255, 255, 0.45) !important;
  }

  html[data-infa-bg="on"]:is([data-infa-frost="soft"], [data-infa-frost="full"]) .d-shell.d-shell--vertical > .d-shell__header .d-shell__header__button-group button.d-icon-button:not(.d-shell__header__overflow-trigger):hover {
    background-color: rgba(255, 255, 255, 0.80) !important;
  }

  html[data-infa-bg="on"]:is([data-infa-frost="soft"], [data-infa-frost="full"]) #infa-sidebar-toggle,
  html[data-infa-bg="on"]:is([data-infa-frost="soft"], [data-infa-frost="full"]) #infa-bg-controls,
  html[data-infa-bg="on"]:is([data-infa-frost="soft"], [data-infa-frost="full"]) #infa-frost-toggle {
    background-color: rgba(255, 255, 255, 0.50) !important;
    border-color: rgba(255, 255, 255, 0.65) !important;
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.6) !important;
  }

  html[data-infa-bg="on"]:is([data-infa-frost="soft"], [data-infa-frost="full"]) #infa-font-switcher select {
    background-color: rgba(255, 255, 255, 0.62) !important;
    border-color: rgba(15, 23, 42, 0.16) !important;
  }

  html[data-infa-bg="on"]:is([data-infa-frost="soft"], [data-infa-frost="full"]) #infa-font-switcher select:hover,
  html[data-infa-bg="on"]:is([data-infa-frost="soft"], [data-infa-frost="full"]) #infa-font-switcher select:focus {
    background-color: rgba(255, 255, 255, 0.90) !important;
  }

  html[data-infa-bg="on"]:is([data-infa-frost="soft"], [data-infa-frost="full"]) .d-popover,
  html[data-infa-bg="on"]:is([data-infa-frost="soft"], [data-infa-frost="full"]) .d-menu,
  html[data-infa-bg="on"]:is([data-infa-frost="soft"], [data-infa-frost="full"]) [role="menu"] {
    background-color: rgba(255, 255, 255, 0.90) !important;
    backdrop-filter: blur(14px) saturate(150%) !important;
    -webkit-backdrop-filter: blur(14px) saturate(150%) !important;
  }

  /* LEVEL 3 — FULL: Frosted Glass Jobs Lists, Headers, Rows, Toolbar & Pagination */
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

  html[data-infa-bg="on"][data-infa-frost="full"] .d-panel.jobs-table-panel,
  html[data-infa-bg="on"][data-infa-frost="full"] .d-shell__page__content .d-panel:not(:has(> .jobs-table-panel)) {
    background-color: rgba(255, 255, 255, 0.64) !important;
    backdrop-filter: blur(18px) saturate(170%) !important;
    -webkit-backdrop-filter: blur(18px) saturate(170%) !important;
  }

  html[data-infa-bg="on"][data-infa-frost="full"] .d-panel.jobs-table-panel .d-table-container,
  html[data-infa-bg="on"][data-infa-frost="full"] table.jobs-table-panel__table,
  html[data-infa-bg="on"][data-infa-frost="full"] table.jobs-table-panel__table thead,
  html[data-infa-bg="on"][data-infa-frost="full"] table.jobs-table-panel__table thead tr.d-table__header__row,
  html[data-infa-bg="on"][data-infa-frost="full"] table.jobs-table-panel__table tbody,
  html[data-infa-bg="on"][data-infa-frost="full"] table.jobs-table-panel__table tbody tr.d-table__body__row,
  html[data-infa-bg="on"][data-infa-frost="full"] table.jobs-table-panel__table tbody td.d-table__body__cell {
    background: transparent !important;
    background-color: transparent !important;
  }

  html[data-infa-bg="on"][data-infa-frost="full"] table.jobs-table-panel__table tbody td.d-table__body__cell {
    border-bottom-color: rgba(15, 23, 42, 0.11) !important;
  }

  html[data-infa-bg="on"][data-infa-frost="full"] table.jobs-table-panel__table thead th.d-table__header__cell {
    background-color: rgba(255, 255, 255, 0.28) !important;
    backdrop-filter: blur(12px) saturate(150%) !important;
    -webkit-backdrop-filter: blur(12px) saturate(150%) !important;
    box-shadow: inset 0 -1px 0 rgba(15, 23, 42, 0.14) !important;
  }

  html[data-infa-bg="on"][data-infa-frost="full"] .jobs-table__section .jobs-table__last-updated {
    color: rgba(15, 23, 42, 0.72) !important;
  }

  html[data-infa-bg="on"][data-infa-frost="full"] table.jobs-table-panel__table tbody tr.d-table__body__row:hover,
  html[data-infa-bg="on"][data-infa-frost="full"] table.jobs-table-panel__table tbody tr.d-table__body__row:hover > td.d-table__body__cell {
    background-color: rgba(236, 243, 255, 0.52) !important;
  }

  html[data-infa-bg="on"][data-infa-frost="full"] table.jobs-table-panel__table tbody td.d-table__body__cell--row-actions > .d-table__body__cell__content:not(:empty) {
    background: linear-gradient(90deg, rgba(236, 243, 255, 0) 0%, rgba(236, 243, 255, 0.85) 18px, rgba(236, 243, 255, 0.92) 100%) !important;
  }

  html[data-infa-bg="on"][data-infa-frost="full"] .jobs-table__section > .d-section__header button.d-version-2.d-icon-button {
    background-color: rgba(236, 243, 255, 0.65) !important;
  }

  html[data-infa-bg="on"][data-infa-frost="full"] .jobs-table__section > .d-section__header button.d-version-2.d-icon-button:hover {
    background-color: rgba(236, 243, 255, 0.92) !important;
  }

  html[data-infa-bg="on"][data-infa-frost="full"] .jobs-table__section > .d-section__header .d-toolbar__find input,
  html[data-infa-bg="on"][data-infa-frost="full"] .d-shell__page__content .d-pagination input,
  html[data-infa-bg="on"][data-infa-frost="full"] .d-shell__page__content .d-pagination select {
    background-color: rgba(255, 255, 255, 0.58) !important;
    border-color: rgba(15, 23, 42, 0.18) !important;
  }

  html[data-infa-bg="on"][data-infa-frost="full"] .jobs-table__section > .d-section__header .d-toolbar__find input:focus,
  html[data-infa-bg="on"][data-infa-frost="full"] .d-shell__page__content .d-pagination input:focus {
    background-color: rgba(255, 255, 255, 0.90) !important;
  }

  /* --------------------------------------------------------------------------
     PART A3: Compact Left Navigation Sidebar — 3 Authoritative States
     -------------------------------------------------------------------------- */

  .d-shell.d-shell--vertical > .d-shell__nav {
    display: flex !important;
    flex-direction: column !important;
    width: var(--infa-sidebar-full-width) !important;
    min-width: var(--infa-sidebar-full-width) !important;
    max-width: var(--infa-sidebar-full-width) !important;
    height: 100% !important;
    min-height: 0 !important;
    padding: 4px 0 0 0 !important;
    background-color: #ffffff !important;
    border-right: 1px solid #dfdfdf !important;
    box-shadow: none !important;
    overflow: hidden !important;
    z-index: 10 !important;
  }

  /* Hide native bottom < Collapse footer, buttons & drag strip (replaced by unified 3-way toggle) */
  .d-shell.d-shell--vertical > .d-shell__nav .d-shell__nav__bottom-group,
  .d-shell.d-shell--vertical > .d-shell__nav [class*="bottom-group"],
  .d-shell.d-shell--vertical > .d-shell__nav .d-shell__nav__bottom-group__collapse-button,
  .d-shell.d-shell--vertical > .d-shell__nav button[aria-label*="Collapse" i],
  .d-shell.d-shell--vertical > .d-shell__nav button[aria-label*="Expand" i],
  .d-shell.d-shell--vertical > .d-shell__nav .d-shell__nav__resize-handle {
    display: none !important;
    visibility: hidden !important;
    height: 0 !important;
    min-height: 0 !important;
    padding: 0 !important;
    margin: 0 !important;
    border: 0 !important;
    overflow: hidden !important;
    pointer-events: none !important;
  }

  /* STATE 1: Full (152px, labels & taskflow close buttons always visible) */
  html[data-infa-sidebar="full"] .d-shell.d-shell--vertical > .d-shell__nav {
    width: var(--infa-sidebar-full-width) !important;
    min-width: var(--infa-sidebar-full-width) !important;
    max-width: var(--infa-sidebar-full-width) !important;
  }

  html[data-infa-sidebar="full"] .d-shell.d-shell--vertical > .d-shell__nav .d-shell__nav__links__link__label {
    display: inline-block !important;
    visibility: visible !important;
    opacity: 1 !important;
  }

  /* STATE 2: Icon Rail (44px, centered icons, labels & close buttons hidden) */
  html[data-infa-sidebar="icon"] .d-shell.d-shell--vertical > .d-shell__nav {
    width: var(--infa-sidebar-icon-width) !important;
    min-width: var(--infa-sidebar-icon-width) !important;
    max-width: var(--infa-sidebar-icon-width) !important;
  }

  html[data-infa-sidebar="icon"] .d-shell.d-shell--vertical > .d-shell__nav .d-shell__nav__links__link {
    justify-content: center !important;
    padding: 0 !important;
    gap: 0 !important;
  }

  html[data-infa-sidebar="icon"] .d-shell.d-shell--vertical > .d-shell__nav .d-shell__nav__links__link__label,
  html[data-infa-sidebar="icon"] .d-shell.d-shell--vertical > .d-shell__nav .d-shell__nav__links--temporary .d-shell__nav__links__link__close-button {
    display: none !important;
  }

  /* STATE 3: Hidden (0px, 100% viewport width) */
  html[data-infa-sidebar="hidden"] .d-shell.d-shell--vertical > .d-shell__nav {
    width: 0 !important;
    min-width: 0 !important;
    max-width: 0 !important;
    padding: 0 !important;
    border-right: 0 !important;
    overflow: hidden !important;
  }

  html[data-infa-sidebar="hidden"] .d-shell.d-shell--vertical > .d-shell__nav .d-shell__nav__links_group {
    display: none !important;
  }

  .d-shell.d-shell--vertical > .d-shell__nav .d-shell__nav__links_group {
    flex: 1 1 auto !important;
    min-height: 0 !important;
    padding: 0 !important;
    overflow-y: auto !important;
    overflow-x: hidden !important;
  }

  /* Primary Monitor navigation items */
  .d-shell.d-shell--vertical > .d-shell__nav .d-shell__nav__links {
    margin: 0 !important;
    padding: 0 !important;
    gap: 1px !important;
  }

  .d-shell.d-shell--vertical > .d-shell__nav .d-shell__nav__links > li {
    margin: 0 !important;
    padding: 0 !important;
  }

  .d-shell.d-shell--vertical > .d-shell__nav .d-shell__nav__links__link {
    display: flex !important;
    align-items: center !important;
    height: 30px !important;
    min-height: 30px !important;
    padding: 0 8px !important;
    gap: 7px !important;
    font-size: 12px !important;
    line-height: 1.2 !important;
    border-left: 3px solid transparent !important;
    box-sizing: border-box !important;
  }

  .d-shell.d-shell--vertical > .d-shell__nav .d-shell__nav__links__link:hover {
    background-color: #f4f7fc !important;
    color: #0a4fc7 !important;
  }

  .d-shell.d-shell--vertical > .d-shell__nav .d-shell__nav__links__link[aria-current="page"] {
    background-color: #ecf3ff !important;
    color: #0a4fc7 !important;
    border-left: 3px solid #0a4fc7 !important;
    font-weight: 600 !important;
  }

  .d-shell.d-shell--vertical > .d-shell__nav .d-shell__nav__links__link__icon {
    display: inline-flex !important;
    align-items: center !important;
    justify-content: center !important;
    width: 16px !important;
    height: 16px !important;
    margin: 0 !important;
    flex: 0 0 auto !important;
  }

  .d-shell.d-shell--vertical > .d-shell__nav .d-shell__nav__links__link__icon img,
  .d-shell.d-shell--vertical > .d-shell__nav .d-shell__nav__links__link__icon svg {
    width: 16px !important;
    height: 16px !important;
  }

  .d-shell.d-shell--vertical > .d-shell__nav .d-shell__nav__links__link__label {
    font-size: 12px !important;
    white-space: nowrap !important;
    overflow: hidden !important;
    text-overflow: ellipsis !important;
    min-width: 0 !important;
  }

  /* Opened taskflow items inside the compact left sidebar */
  .d-shell.d-shell--vertical > .d-shell__nav .d-shell__nav__links--temporary:empty {
    display: none !important;
  }

  .d-shell.d-shell--vertical > .d-shell__nav .d-shell__nav__links--temporary:not(:empty) {
    margin-top: 4px !important;
    padding-top: 4px !important;
    border-top: 1px solid #eceef2 !important;
  }

  .d-shell.d-shell--vertical > .d-shell__nav .d-shell__nav__links--temporary::before,
  .d-shell.d-shell--vertical > .d-shell__nav .d-shell__nav__links--temporary::after,
  .d-shell.d-shell--vertical > .d-shell__nav .d-shell__nav__links--temporary > li::before,
  .d-shell.d-shell--vertical > .d-shell__nav .d-shell__nav__links--temporary > li::after {
    display: none !important;
    content: none !important;
  }

  .d-shell.d-shell--vertical > .d-shell__nav .d-shell__nav__links--temporary > li {
    display: flex !important;
    align-items: center !important;
    width: 100% !important;
    height: 28px !important;
    border-left: 3px solid transparent !important;
    box-sizing: border-box !important;
  }

  .d-shell.d-shell--vertical > .d-shell__nav .d-shell__nav__links--temporary > li:hover {
    background-color: #f4f7fc !important;
  }

  .d-shell.d-shell--vertical > .d-shell__nav .d-shell__nav__links--temporary > li:has(> a[aria-current="page"]) {
    background-color: #ecf3ff !important;
    border-left: 3px solid #0a4fc7 !important;
  }

  .d-shell.d-shell--vertical > .d-shell__nav .d-shell__nav__links--temporary .d-shell__nav__links__link {
    flex: 1 1 auto !important;
    min-width: 0 !important;
    height: 28px !important;
    min-height: 28px !important;
    padding: 0 2px 0 5px !important;
    gap: 5px !important;
    font-size: 11.5px !important;
    border-left: 0 !important;
    background-color: transparent !important;
  }

  .d-shell.d-shell--vertical > .d-shell__nav .d-shell__nav__links--temporary .d-shell__nav__links__link:hover,
  .d-shell.d-shell--vertical > .d-shell__nav .d-shell__nav__links--temporary .d-shell__nav__links__link[aria-current="page"] {
    background-color: transparent !important;
    border-left: 0 !important;
  }

  .d-shell.d-shell--vertical > .d-shell__nav .d-shell__nav__links--temporary .d-shell__nav__links__link__label {
    font-size: 11.5px !important;
  }

  .d-shell.d-shell--vertical > .d-shell__nav .d-shell__nav__links--temporary .d-shell__nav__links__link__close-button {
    position: static !important;
    top: auto !important;
    right: auto !important;
    bottom: auto !important;
    left: auto !important;
    transform: none !important;
    display: inline-flex !important;
    align-items: center !important;
    justify-content: center !important;
    flex: 0 0 auto !important;
    width: 18px !important;
    height: 18px !important;
    min-width: 18px !important;
    min-height: 18px !important;
    margin: 0 3px 0 0 !important;
    padding: 0 !important;
    border-radius: 3px !important;
    opacity: 0.45 !important;
    background: transparent !important;
    cursor: pointer !important;
  }

  .d-shell.d-shell--vertical > .d-shell__nav .d-shell__nav__links--temporary > li:hover .d-shell__nav__links__link__close-button,
  .d-shell.d-shell--vertical > .d-shell__nav .d-shell__nav__links--temporary .d-shell__nav__links__link__close-button:hover {
    opacity: 1 !important;
  }

  .d-shell.d-shell--vertical > .d-shell__nav .d-shell__nav__links--temporary .d-shell__nav__links__link__close-button:hover {
    background-color: rgba(10, 79, 199, 0.12) !important;
  }

  .d-shell.d-shell--vertical > .d-shell__nav .d-shell__nav__links--temporary .d-shell__nav__links__link__close-button__icon {
    width: 11px !important;
    height: 11px !important;
  }

  /* --------------------------------------------------------------------------
     PART B: Compact Page Title Bar (Data Integration + Right-Aligned Font Selector)
             & Minimal Outer/Card Padding + Compact Jobs Toolbar
     -------------------------------------------------------------------------- */

  .d-shell__main > .d-shell__page__title {
    height: 34px !important;
    min-height: 34px !important;
    padding: 0 10px !important;
    align-items: center !important;
    gap: 8px !important;
  }

  .d-shell__main > .d-shell__page__title .d-shell__page__title__header {
    font-size: 16px !important;
    line-height: 1.2 !important;
    margin: 0 !important;
    height: auto !important;
  }

  .d-shell__main > .d-shell__page__title .d-breadcrumbs {
    font-size: 12px !important;
    line-height: 1.2 !important;
    height: auto !important;
    display: flex !important;
    align-items: center !important;
  }

  .d-shell__main > .d-shell__page__title .d-toolbar,
  .d-shell__main > .d-shell__page__title .d-toolbar__content {
    height: 34px !important;
    flex: 0 0 auto !important;
    width: auto !important;
  }

  /* Compact Font-Face & Size Switcher pushed flush right on the Data Integration line */
  #infa-font-switcher {
    margin-left: auto !important;
    order: 99 !important;
    display: inline-flex !important;
    align-items: center !important;
    gap: 5px !important;
    padding: 0 !important;
    flex: 0 0 auto !important;
    font-size: 11.5px;
    color: #555;
  }

  #infa-font-switcher .infa-fs-label {
    font-weight: 600;
    font-size: 11px;
    color: #5f6368;
    letter-spacing: 0.02em;
    user-select: none;
  }

  #infa-font-switcher select {
    height: 22px;
    padding: 0 6px;
    font-size: 11.5px;
    line-height: 20px;
    color: #2c2c2c;
    background-color: #ffffff;
    border: 1px solid #d4d7dc;
    border-radius: 4px;
    cursor: pointer;
    outline: none;
  }

  #infa-font-switcher select:hover {
    border-color: #9aa4b2;
  }

  #infa-font-switcher select:focus {
    border-color: #0a4fc7;
    box-shadow: 0 0 0 1px rgba(10, 79, 199, 0.2);
  }

  .d-shell__page__content:has(.jobs-table-panel) {
    padding: 0 8px 8px 8px !important;
  }

  .d-panel:has(> .jobs-table-panel) {
    padding: 0 !important;
    margin-bottom: 0 !important;
    border-radius: 6px !important;
  }

  .d-panel.jobs-table-panel {
    padding: 4px 10px 8px 10px !important;
    margin-bottom: 0 !important;
    border-radius: 6px !important;
  }

  .jobs-table__section > .d-section__content {
    padding: 0 0 4px 0 !important;
    grid-template-columns: minmax(0, 1fr) !important;
  }

  .d-table-container:has(.jobs-table-panel__table) {
    max-height: calc(100vh - 148px) !important;
  }

  .jobs-table__section > .d-section__header {
    padding: 4px 0 6px 0 !important;
    height: auto !important;
    min-height: 0 !important;
  }

  .jobs-table__section > .d-section__header .d-section__header__container {
    min-height: 30px !important;
    height: auto !important;
    align-items: center !important;
  }

  .jobs-table__section > .d-section__header .d-section__header__title,
  .jobs-table__section > .d-section__header .d-section__header__title__tooltip,
  .jobs-table__section > .d-section__header .jobs-table__section-title {
    font-size: 14px !important;
    line-height: 1.2 !important;
    height: auto !important;
    margin: 0 !important;
  }

  .jobs-table__section > .d-section__header .d-toolbar,
  .jobs-table__section > .d-section__header .d-toolbar__content,
  .jobs-table__section > .d-section__header .jobs-table__toolbar-custom {
    height: 30px !important;
    min-height: 30px !important;
    align-items: center !important;
  }

  .jobs-table__section > .d-section__header .jobs-table__last-updated {
    font-size: 11.5px !important;
    font-variant-numeric: tabular-nums;
  }

  .jobs-table__section > .d-section__header button[aria-label="Refresh"],
  .jobs-table__section > .d-section__header button[aria-label="Filter"],
  .jobs-table__section > .d-section__header button[aria-label="Sort"],
  .jobs-table__section > .d-section__header .d-toolbar__content > span:has(> button[aria-label="Filter"]),
  .jobs-table__section > .d-section__header .d-toolbar__content > span:has(> button[aria-label="Sort"]) {
    height: 28px !important;
    width: 28px !important;
    min-width: 28px !important;
    min-height: 28px !important;
    padding: 0 !important;
    display: inline-flex !important;
    align-items: center !important;
    justify-content: center !important;
  }

  .jobs-table__section > .d-section__header button[aria-label="Refresh"] d-icon,
  .jobs-table__section > .d-section__header button[aria-label="Filter"] d-icon,
  .jobs-table__section > .d-section__header button[aria-label="Sort"] d-icon {
    width: 16px !important;
    height: 16px !important;
  }

  .jobs-table__section > .d-section__header .d-toolbar__find {
    height: 28px !important;
    min-height: 28px !important;
  }

  .jobs-table__section > .d-section__header .d-toolbar__find input {
    height: 28px !important;
    min-height: 28px !important;
    padding-top: 2px !important;
    padding-bottom: 2px !important;
    font-size: 12px !important;
  }

  .jobs-table__section > .d-section__header .d-toolbar__find .d-input-icons-container {
    height: 26px !important;
    top: 1px !important;
    align-items: center !important;
  }

  .jobs-table__section > .d-section__header .d-toolbar__find .d-input--clear-button {
    width: 20px !important;
    height: 20px !important;
    min-width: 20px !important;
    min-height: 20px !important;
  }

  /* --------------------------------------------------------------------------
     PART C: Compact High-Density Dynamic Table + Auto-Width Status + Floating Actions
     -------------------------------------------------------------------------- */

  table.jobs-table-panel__table {
    table-layout: auto !important;
    width: 100% !important;
    font-size: var(--infa-font-size) !important;
  }

  table.jobs-table-panel__table thead tr.d-table__header__row {
    height: 28px !important;
  }

  table.jobs-table-panel__table thead th.d-table__header__cell {
    width: auto !important;
    min-width: 0 !important;
    height: 28px !important;
    padding: 2px 6px 2px 0 !important;
    font-size: calc(var(--infa-font-size) - 0.5px) !important;
    line-height: 1.2 !important;
  }

  table.jobs-table-panel__table thead th.d-table__header__cell .d-table__header__cell__main {
    height: 22px !important;
    align-items: center !important;
  }

  table.jobs-table-panel__table thead th.d-table__header__cell .d-table__header__cell__content {
    padding: 1px 4px !important;
    height: auto !important;
    line-height: 1.2 !important;
  }

  table.jobs-table-panel__table tbody tr.d-table__body__row {
    height: auto !important;
    padding: 0 !important;
  }

  table.jobs-table-panel__table tbody td.d-table__body__cell {
    height: auto !important;
    padding: 3px 6px 3px 0 !important;
    font-size: var(--infa-font-size) !important;
    line-height: 1.25 !important;
    vertical-align: middle !important;
  }

  table.jobs-table-panel__table tbody td.d-table__body__cell .d-table__body__cell__content {
    padding: 1px 4px !important;
    line-height: 1.25 !important;
  }

  table.jobs-table-panel__table thead th.d-table__header__cell--indicator,
  table.jobs-table-panel__table tbody td.d-table__cell--indicator {
    width: 4px !important;
    min-width: 4px !important;
    max-width: 4px !important;
    padding-left: 0 !important;
    padding-right: 0 !important;
  }

  table.jobs-table-panel__table thead th.d-table__header__cell--row-actions {
    width: 0 !important;
    min-width: 0 !important;
    max-width: 0 !important;
    padding: 0 !important;
    border-left: 0 !important;
    border-right: 0 !important;
    overflow: hidden !important;
  }

  table.jobs-table-panel__table thead th.d-table__header__cell--row-actions .d-table__header__cell__main,
  table.jobs-table-panel__table thead th.d-table__header__cell--row-actions .d-table__header__cell__content {
    width: 0 !important;
    min-width: 0 !important;
    padding: 0 !important;
    margin: 0 !important;
    overflow: hidden !important;
  }

  table.jobs-table-panel__table thead th:has(+ th.d-table__header__cell--row-actions) .d-table__header__cell__resize-handle {
    right: 0 !important;
    width: 4px !important;
  }

  table.jobs-table-panel__table tbody td.d-table__body__cell--row-actions {
    position: sticky !important;
    right: 0 !important;
    width: 0 !important;
    min-width: 0 !important;
    max-width: 0 !important;
    padding: 0 !important;
    border-left: 0 !important;
    border-right: 0 !important;
    overflow: visible !important;
    z-index: 5 !important;
  }

  table.jobs-table-panel__table tbody td.d-table__body__cell--row-actions > .d-table__body__cell__content:empty {
    display: none !important;
  }

  table.jobs-table-panel__table tbody td.d-table__body__cell--row-actions > .d-table__body__cell__content:not(:empty) {
    position: absolute !important;
    right: 0 !important;
    top: 1px !important;
    bottom: 1px !important;
    transform: none !important;
    display: inline-flex !important;
    align-items: center !important;
    justify-content: flex-end !important;
    width: max-content !important;
    height: auto !important;
    min-height: 0 !important;
    padding: 0 2px 0 20px !important;
    background: linear-gradient(90deg, rgba(236, 243, 255, 0) 0%, #ecf3ff 18px, #ecf3ff 100%) !important;
    overflow: visible !important;
    white-space: nowrap !important;
    z-index: 10 !important;
  }

  table.jobs-table-panel__table tbody td.d-table__body__cell--row-actions .d-render-row-actions-btn,
  table.jobs-table-panel__table tbody td.d-table__body__cell--row-actions .d-row-actions-menu__wrapper button {
    width: 24px !important;
    height: 24px !important;
    min-width: 24px !important;
    min-height: 24px !important;
    padding: 0 !important;
    line-height: 1 !important;
    overflow: hidden !important;
    display: inline-flex !important;
    align-items: center !important;
    justify-content: center !important;
  }

  table.jobs-table-panel__table tbody td.d-table__body__cell--row-actions .d-render-row-actions-btn {
    margin-right: 3px !important;
  }

  table.jobs-table-panel__table tbody td.d-table__body__cell--row-actions .d-row-actions-menu__wrapper {
    margin-right: 0 !important;
    display: inline-flex !important;
    align-items: center !important;
  }

  table.jobs-table-panel__table tbody td.d-table__body__cell--row-actions .jobs-table__inline-action-icon {
    width: 14px !important;
    height: 14px !important;
  }

  /* Prevent inherited 25px line-height on d-icon from overflowing last row by +4px & causing scrollbar wobble */
  table.jobs-table-panel__table tbody td.d-table__body__cell--row-actions d-icon.d-row-actions-menu__trigger {
    width: 14px !important;
    height: 14px !important;
    line-height: 14px !important;
    font-size: 14px !important;
    display: inline-flex !important;
    align-items: center !important;
    justify-content: center !important;
    overflow: hidden !important;
  }

  table.jobs-table-panel__table th[data-id="subtasks"],
  table.jobs-table-panel__table td[data-id="subtasks"],
  table.jobs-table-panel__table th[data-id="startTime"],
  table.jobs-table-panel__table td[data-id="startTime"],
  table.jobs-table-panel__table th[data-id="endTime"],
  table.jobs-table-panel__table td[data-id="endTime"],
  table.jobs-table-panel__table th[data-id="duration"],
  table.jobs-table-panel__table td[data-id="duration"],
  table.jobs-table-panel__table th[data-id="rowsProcessed"],
  table.jobs-table-panel__table td[data-id="rowsProcessed"],
  table.jobs-table-panel__table th[data-id="runtimeEnvName"],
  table.jobs-table-panel__table td[data-id="runtimeEnvName"],
  table.jobs-table-panel__table th[data-id="status"],
  table.jobs-table-panel__table td[data-id="status"] {
    width: 1% !important;
    min-width: 0 !important;
    white-space: nowrap !important;
    font-variant-numeric: tabular-nums;
  }

  table.jobs-table-panel__table th[data-id="subtasks"] .d-table__header__cell__content,
  table.jobs-table-panel__table th[data-id="startTime"] .d-table__header__cell__content,
  table.jobs-table-panel__table th[data-id="endTime"] .d-table__header__cell__content,
  table.jobs-table-panel__table th[data-id="duration"] .d-table__header__cell__content,
  table.jobs-table-panel__table th[data-id="rowsProcessed"] .d-table__header__cell__content,
  table.jobs-table-panel__table th[data-id="runtimeEnvName"] .d-table__header__cell__content,
  table.jobs-table-panel__table th[data-id="status"] .d-table__header__cell__content {
    padding-right: 10px !important;
  }

  table.jobs-table-panel__table tbody td[data-id="subtasks"],
  table.jobs-table-panel__table tbody td[data-id="startTime"],
  table.jobs-table-panel__table tbody td[data-id="endTime"],
  table.jobs-table-panel__table tbody td[data-id="duration"],
  table.jobs-table-panel__table tbody td[data-id="rowsProcessed"],
  table.jobs-table-panel__table tbody td[data-id="runtimeEnvName"],
  table.jobs-table-panel__table tbody td[data-id="status"] {
    padding-right: 10px !important;
  }

  table.jobs-table-panel__table tbody td[data-id="subtasks"] .d-table__body__cell__content,
  table.jobs-table-panel__table tbody td[data-id="startTime"] .d-table__body__cell__content,
  table.jobs-table-panel__table tbody td[data-id="endTime"] .d-table__body__cell__content,
  table.jobs-table-panel__table tbody td[data-id="duration"] .d-table__body__cell__content,
  table.jobs-table-panel__table tbody td[data-id="rowsProcessed"] .d-table__body__cell__content,
  table.jobs-table-panel__table tbody td[data-id="runtimeEnvName"] .d-table__body__cell__content,
  table.jobs-table-panel__table tbody td[data-id="status"] .d-table__body__cell__content {
    width: auto !important;
    white-space: nowrap !important;
    overflow: visible !important;
    text-overflow: clip !important;
  }

  table.jobs-table-panel__table th[data-id="instanceName"],
  table.jobs-table-panel__table td[data-id="instanceName"] {
    width: auto !important;
    min-width: 160px !important;
  }

  table.jobs-table-panel__table th[data-id="assetName"],
  table.jobs-table-panel__table td[data-id="assetName"] {
    width: auto !important;
    min-width: 130px !important;
  }

  table.jobs-table-panel__table th[data-id="location"],
  table.jobs-table-panel__table td[data-id="location"] {
    width: auto !important;
    min-width: 110px !important;
  }

  table.jobs-table-panel__table tbody td[data-id="instanceName"] .d-table__body__cell__content,
  table.jobs-table-panel__table tbody td[data-id="assetName"] .d-table__body__cell__content,
  table.jobs-table-panel__table tbody td[data-id="location"] .d-table__body__cell__content {
    display: block;
    width: auto !important;
    height: auto !important;
    white-space: normal !important;
    overflow: visible !important;
    text-overflow: clip !important;
    overflow-wrap: anywhere;
    word-break: break-word;
    line-height: 1.25 !important;
  }

  table.jobs-table-panel__table .jobs-table__instance-icon,
  table.jobs-table-panel__table .jobs-table__status-icon {
    width: 16px !important;
    height: 16px !important;
  }

  table.jobs-table-panel__table .jobs-table__instance-name {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    max-width: 100%;
    white-space: normal !important;
  }

  table.jobs-table-panel__table .jobs-table__instance-name > :not(img),
  table.jobs-table-panel__table .jobs-table__asset-link {
    white-space: normal !important;
    overflow: visible !important;
    text-overflow: clip !important;
    overflow-wrap: anywhere;
    word-break: break-word;
    text-align: left;
    line-height: 1.25 !important;
  }

  table.jobs-table-panel__table .jobs-table__status-cell {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    white-space: nowrap !important;
  }

  table.jobs-table-panel__table .jobs-table__status-text {
    white-space: nowrap !important;
    overflow: visible !important;
    text-overflow: clip !important;
    line-height: 1.25 !important;
  }

  /* --------------------------------------------------------------------------
     PART D: Compact Fold-Down Product Switcher Menu (Monitor v)
     -------------------------------------------------------------------------- */

  /* Transparent backdrop (still intercepts outside clicks to close cleanly) */
  .d-dimmer:has(.app-switcher-dialog) {
    background-color: transparent !important;
    backdrop-filter: none !important;
  }

  .d-dialog-container:has(.app-switcher-dialog) {
    padding: 0 !important;
  }

  .d-dialog-container__no-borders:has(.app-switcher-dialog) {
    justify-content: flex-start !important;
    align-items: flex-start !important;
  }

  /* Compact fold-down menu anchored directly underneath Monitor v */
  .app-switcher-dialog {
    position: fixed !important;
    top: var(--infa-switcher-top, 46px) !important;
    left: var(--infa-switcher-left, 122px) !important;
    right: auto !important;
    bottom: auto !important;
    width: 276px !important;
    min-width: 250px !important;
    max-width: 300px !important;
    height: auto !important;
    max-height: calc(100vh - 58px) !important;
    margin: 0 !important;
    padding: 0 !important;
    border-radius: 8px !important;
    background-color: rgba(255, 255, 255, 0.96) !important;
    border: 1px solid rgba(15, 23, 42, 0.14) !important;
    box-shadow: 0 12px 32px rgba(0, 12, 36, 0.22), 0 2px 6px rgba(0, 0, 0, 0.08) !important;
    overflow: hidden !important;
    animation: none !important;
  }

  /* Frosted glass fold-down menu when wallpaper + frost are active */
  html[data-infa-bg="on"]:not([data-infa-frost="none"]) .app-switcher-dialog {
    background-color: rgba(255, 255, 255, 0.78) !important;
    backdrop-filter: blur(20px) saturate(180%) !important;
    -webkit-backdrop-filter: blur(20px) saturate(180%) !important;
    border: 1px solid rgba(255, 255, 255, 0.6) !important;
  }

  .app-switcher-dialog .d-dialog__layers__main {
    width: 100% !important;
    height: auto !important;
    max-height: calc(100vh - 58px) !important;
    display: flex !important;
    flex-direction: column !important;
    background: transparent !important;
  }

  /* Hide oversized modal header, "Services" subheader & stray close (×) button */
  .app-switcher-dialog .d-dialog__header,
  .app-switcher-dialog .app-switcher-sub-header,
  .app-switcher-dialog button[data-testid="close-dialog"],
  .app-switcher-dialog .d-dialog__close,
  .app-switcher-dialog > button[aria-label="Close Dialog"] {
    display: none !important;
  }

  .app-switcher-dialog .d-dialog__content {
    padding: 4px !important;
    margin: 0 !important;
    flex: 1 1 auto !important;
    min-height: 0 !important;
    max-height: calc(100vh - 96px) !important;
    overflow-y: auto !important;
    overflow-x: hidden !important;
    scrollbar-width: thin !important;
    background: transparent !important;
  }

  .app-switcher-dialog .app-switcher-content {
    width: 100% !important;
    height: auto !important;
    display: flex !important;
    flex-direction: column !important;
    background: transparent !important;
  }

  /* Convert 3-column tile grid into a sleek single-column vertical dropdown */
  .app-switcher-dialog .app-switcher-content__panel,
  .app-switcher-dialog .app-switcher-content__panel--grid {
    display: flex !important;
    flex-direction: column !important;
    gap: 1px !important;
    width: 100% !important;
    height: auto !important;
    padding: 2px !important;
    margin: 0 !important;
    background: transparent !important;
    border: 0 !important;
    box-shadow: none !important;
  }

  .app-switcher-dialog a.app-switcher-card {
    display: flex !important;
    flex-direction: row !important;
    align-items: center !important;
    width: 100% !important;
    height: 28px !important;
    min-height: 28px !important;
    padding: 0 8px !important;
    margin: 0 !important;
    gap: 8px !important;
    border: 0 !important;
    border-radius: 5px !important;
    background: transparent !important;
    box-shadow: none !important;
    text-decoration: none !important;
    box-sizing: border-box !important;
  }

  .app-switcher-dialog a.app-switcher-card:hover,
  .app-switcher-dialog a.app-switcher-card:focus-visible {
    background-color: rgba(10, 79, 199, 0.12) !important;
    outline: none !important;
  }

  .app-switcher-dialog a.app-switcher-card[aria-label="Monitor"] {
    background-color: rgba(10, 79, 199, 0.08) !important;
  }

  .app-switcher-dialog a.app-switcher-card[aria-label="Monitor"] .app-switcher-card__title__text {
    color: #0a4fc7 !important;
    font-weight: 600 !important;
  }

  .app-switcher-dialog a.app-switcher-card > img {
    width: 18px !important;
    height: 18px !important;
    min-width: 18px !important;
    max-width: 18px !important;
    object-fit: contain !important;
    flex: 0 0 auto !important;
    margin: 0 !important;
    padding: 0 !important;
  }

  .app-switcher-dialog .app-switcher-card__title {
    display: flex !important;
    flex-direction: row !important;
    align-items: center !important;
    flex: 1 1 auto !important;
    min-width: 0 !important;
    height: 100% !important;
    padding: 0 !important;
    margin: 0 !important;
    gap: 6px !important;
  }

  .app-switcher-dialog .app-switcher-card__title__text {
    order: 1 !important;
    flex: 1 1 auto !important;
    min-width: 0 !important;
    font-family: var(--infa-font-family, Roboto, Helvetica, Arial, sans-serif) !important;
    font-size: 12.5px !important;
    font-weight: 500 !important;
    line-height: 1.2 !important;
    color: #1f2937 !important;
    white-space: nowrap !important;
    overflow: hidden !important;
    text-overflow: ellipsis !important;
  }

  .app-switcher-dialog a.app-switcher-card:hover .app-switcher-card__title__text {
    color: #0a4fc7 !important;
  }

  .app-switcher-dialog .app-switcher-card__service-button {
    order: 2 !important;
    margin-left: auto !important;
    flex: 0 0 auto !important;
    display: inline-flex !important;
    align-items: center !important;
    justify-content: center !important;
    width: 16px !important;
    height: 16px !important;
    opacity: 0.25 !important;
  }

  .app-switcher-dialog a.app-switcher-card:hover .app-switcher-card__service-button,
  .app-switcher-dialog .app-switcher-card__service-button:hover {
    opacity: 0.9 !important;
  }

  .app-switcher-dialog .app-switcher-card__info-wrapper {
    display: none !important;
  }

  .app-switcher-dialog .d-dialog__footer {
    padding: 4px 6px !important;
    margin: 0 !important;
    min-height: 0 !important;
    height: auto !important;
    background: transparent !important;
    border-top: 1px solid rgba(15, 23, 42, 0.08) !important;
  }

  .app-switcher-dialog .d-dialog__footer .d-dialog__footer__buttons,
  .app-switcher-dialog .d-dialog__footer .app-switcher-footer__button {
    width: 100% !important;
    margin: 0 !important;
    padding: 0 !important;
    justify-content: center !important;
  }

  .app-switcher-dialog .d-dialog__footer button[data-testid="show-all-button"] {
    width: 100% !important;
    height: 26px !important;
    min-height: 26px !important;
    padding: 0 8px !important;
    font-family: var(--infa-font-family, Roboto, Helvetica, Arial, sans-serif) !important;
    font-size: 11.5px !important;
    font-weight: 500 !important;
    color: #0a4fc7 !important;
    background: transparent !important;
    border-radius: 4px !important;
    justify-content: center !important;
  }

  .app-switcher-dialog .d-dialog__footer button[data-testid="show-all-button"]:hover {
    background-color: rgba(10, 79, 199, 0.08) !important;
  }

  /* Allow long Status text to wrap cleanly only on narrow viewports */
  @media (max-width: 1200px) {
    table.jobs-table-panel__table th[data-id="status"],
    table.jobs-table-panel__table td[data-id="status"],
    table.jobs-table-panel__table tbody td[data-id="status"] .d-table__body__cell__content,
    table.jobs-table-panel__table .jobs-table__status-cell,
    table.jobs-table-panel__table .jobs-table__status-text {
      white-space: normal !important;
      overflow-wrap: break-word;
      word-break: break-word;
    }
  }
  `;

  // Sync font family inside Taskflow activevos-central iframes too (without altering layout chrome)
  const IFRAME_FONT_CSS = `
  body, table, th, td, input, select, button {
    font-family: var(--infa-font-family, "IBM Plex Sans", Roboto, Helvetica, Arial, sans-serif);
  }
  `;

  const injectStyle = (css, id) => {
    if (typeof GM_addStyle === 'function') {
      GM_addStyle(css);
    } else {
      const style = document.createElement('style');
      style.id = id;
      style.textContent = css;
      (document.head || document.documentElement).appendChild(style);
    }
  };

  if (IS_TOP) {
    injectStyle(COMPACT_CSS, 'infa-monitor-v9-style');
  } else {
    injectStyle(IFRAME_FONT_CSS, 'infa-monitor-v9-iframe-font');
  }

  // Live-sync sidebar, background & font changes across tabs/iframes
  window.addEventListener('storage', (ev) => {
    if (ev.key === STORAGE_KEYS.sidebarMode && IS_TOP) {
      const { sidebarMode } = getSavedState();
      applySidebarMode(sidebarMode);
      syncSidebarToggle(sidebarMode);
    } else if (ev.key === STORAGE_KEYS.bgEnabled && IS_TOP) {
      const { bgEnabled } = getSavedState();
      applyBgEnabled(bgEnabled);
      syncBgControls(bgEnabled && hasLoadedLocalBg, hasLoadedLocalBg);
    } else if (ev.key === STORAGE_KEYS.bgCustomName && IS_TOP) {
      applyLocalBgState();
    } else if (ev.key === STORAGE_KEYS.frostLevel && IS_TOP) {
      const { frostLevel } = getSavedState();
      applyFrostLevel(frostLevel);
      syncFrostToggle(frostLevel);
    } else if (
      ev.key === STORAGE_KEYS.preset ||
      ev.key === STORAGE_KEYS.size ||
      ev.key === STORAGE_KEYS.custom
    ) {
      const { presetId, fontSize, customFont } = getSavedState();
      applyFontSettings(presetId, fontSize, customFont);
    }
  });

  /* ==========================================================================
     3. UI Controls:
        - 3-Way [Full | Icon | Hidden] Sidebar Toggle (top header, left)
        - Background [BG | 📁 | ↺] Toggle & Local Picker (top header, next to Org)
        - Font-Face & Size Switcher (right-aligned on the Data Integration bar)
        - Instant 0ms tooltips for Icon rail & truncated taskflow items
     ========================================================================== */

  const syncSidebarToggle = (mode) => {
    const toggle = document.getElementById('infa-sidebar-toggle');
    if (!toggle) return;
    for (const btn of toggle.querySelectorAll('button[data-mode]')) {
      btn.setAttribute('aria-pressed', String(btn.dataset.mode === mode));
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

  const ensureNavLinkTooltips = () => {
    if (!IS_TOP) return;
    const links = document.querySelectorAll('.d-shell__nav .d-shell__nav__links__link');
    for (const link of links) {
      const lbl = link.querySelector('.d-shell__nav__links__link__label');
      const txt = lbl && lbl.textContent ? lbl.textContent.trim() : '';
      if (txt && link.dataset.infaTooltip !== txt) {
        link.dataset.infaTooltip = txt;
      }
      if (link.hasAttribute('title')) {
        link.removeAttribute('title');
      }
    }
  };

  let instantTooltipEl = null;
  let instantTooltipTarget = null;

  const getInstantTooltip = () => {
    if (!instantTooltipEl || !instantTooltipEl.isConnected) {
      instantTooltipEl = document.getElementById('infa-instant-tooltip');
      if (!instantTooltipEl && document.body) {
        instantTooltipEl = document.createElement('div');
        instantTooltipEl.id = 'infa-instant-tooltip';
        document.body.appendChild(instantTooltipEl);
      }
    }
    return instantTooltipEl;
  };

  const hideInstantTooltip = () => {
    instantTooltipTarget = null;
    const tip = getInstantTooltip();
    if (tip) tip.style.display = 'none';
  };

  const showInstantTooltip = (link) => {
    if (!link) return;
    const mode = document.documentElement.dataset.infaSidebar || 'full';
    const lbl = link.querySelector('.d-shell__nav__links__link__label');
    const text = link.dataset.infaTooltip || (lbl && lbl.textContent ? lbl.textContent.trim() : '');
    if (!text) return;

    const isTruncated = lbl && lbl.scrollWidth > lbl.clientWidth + 1;
    if (mode !== 'icon' && !isTruncated) {
      hideInstantTooltip();
      return;
    }

    const tip = getInstantTooltip();
    if (!tip) return;
    instantTooltipTarget = link;
    tip.textContent = text;
    tip.style.display = 'block';

    const rect = link.getBoundingClientRect();
    const tipRect = tip.getBoundingClientRect();
    const left = Math.min(rect.right + 6, window.innerWidth - tipRect.width - 8);
    const top = Math.max(4, Math.min(rect.top + (rect.height - tipRect.height) / 2, window.innerHeight - tipRect.height - 4));
    tip.style.left = `${Math.round(left)}px`;
    tip.style.top = `${Math.round(top)}px`;
  };

  const bindInstantTooltips = () => {
    if (!IS_TOP || window.__infaInstantTooltipBound) return;
    window.__infaInstantTooltipBound = true;

    document.addEventListener(
      'pointerover',
      (ev) => {
        const link = ev.target && ev.target.closest ? ev.target.closest('.d-shell__nav .d-shell__nav__links__link') : null;
        if (link) {
          if (link !== instantTooltipTarget) showInstantTooltip(link);
        } else if (instantTooltipTarget) {
          hideInstantTooltip();
        }
      },
      true
    );

    document.addEventListener(
      'pointerout',
      (ev) => {
        if (!instantTooltipTarget) return;
        const related = ev.relatedTarget && ev.relatedTarget.closest
          ? ev.relatedTarget.closest('.d-shell__nav .d-shell__nav__links__link')
          : null;
        if (related !== instantTooltipTarget) {
          hideInstantTooltip();
        }
      },
      true
    );

    document.addEventListener('pointerdown', hideInstantTooltip, true);
    window.addEventListener('scroll', hideInstantTooltip, true);
    window.addEventListener('blur', hideInstantTooltip);
  };

  const mountHeaderControls = () => {
    if (!IS_TOP) return;
    const headerMain = document.querySelector('.d-shell__header__main');
    if (!headerMain) return;

    const btnGroup = headerMain.querySelector('.d-shell__header__button-group');
    const state = getSavedState();

    // 1. Mount 3-Way [Full | Icon | Hidden] Sidebar Toggle (left side next to Monitor v)
    if (!document.getElementById('infa-sidebar-toggle-wrap')) {
      const wrap = document.createElement('div');
      wrap.id = 'infa-sidebar-toggle-wrap';
      wrap.title = 'Switch left navigation sidebar: Full (152px), Icon rail (44px), or Hidden (0px)';

      const toggle = document.createElement('div');
      toggle.id = 'infa-sidebar-toggle';
      toggle.setAttribute('role', 'group');
      toggle.setAttribute('aria-label', 'Left navigation sidebar mode');

      const modes = [
        { id: 'full', label: 'Full', title: 'Full compact left menu (152px)' },
        { id: 'icon', label: 'Icon', title: 'Icon-only rail (44px)' },
        { id: 'hidden', label: 'Hidden', title: 'Hide left menu (0px / full width)' },
      ];

      for (const m of modes) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.dataset.mode = m.id;
        btn.textContent = m.label;
        btn.title = m.title;
        btn.setAttribute('aria-pressed', String(state.sidebarMode === m.id));
        btn.addEventListener('click', () => {
          applySidebarMode(m.id);
          syncSidebarToggle(m.id);
          try {
            localStorage.setItem(STORAGE_KEYS.sidebarMode, m.id);
          } catch {
            // ignore
          }
          window.dispatchEvent(new Event('resize'));
        });
        toggle.appendChild(btn);
      }

      wrap.appendChild(toggle);
      if (btnGroup && btnGroup.parentNode === headerMain) {
        headerMain.insertBefore(wrap, btnGroup);
      } else {
        headerMain.appendChild(wrap);
      }
    }

    // 2. Mount Background Toggle + Local File Picker (right next to Organization in top line)
    if (!document.getElementById('infa-bg-controls')) {
      const bgWrap = document.createElement('div');
      bgWrap.id = 'infa-bg-controls';

      const toggleBtn = document.createElement('button');
      toggleBtn.id = 'infa-bg-toggle';
      toggleBtn.type = 'button';
      toggleBtn.setAttribute('aria-pressed', String(state.bgEnabled));
      toggleBtn.innerHTML =
        '<svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">' +
        '<rect x="1.5" y="2.5" width="13" height="11" rx="1.5"/>' +
        '<circle cx="5.5" cy="6" r="1.2"/>' +
        '<path d="M2 12l3.5-3.5 2.5 2.5 2.5-3 3.5 4"/>' +
        '</svg><span>BG</span>';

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
          console.error('[Infa Monitor v8] Failed to store local background image:', err);
        }
      });

      const pickBtn = document.createElement('button');
      pickBtn.id = 'infa-bg-pick';
      pickBtn.type = 'button';
      pickBtn.title = 'Choose a local image file as background (saved in browser IndexedDB)';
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

    // 3. Mount 3-Level Frost Toggle [None | Soft | Full] right beside [BG | 📁 | ×]
    if (!document.getElementById('infa-frost-toggle')) {
      const frostToggle = document.createElement('div');
      frostToggle.id = 'infa-frost-toggle';
      frostToggle.setAttribute('role', 'group');
      frostToggle.setAttribute('aria-label', 'Frosted glass level');

      const levels = [
        { id: 'none', label: 'None', title: 'No frosting (solid white UI cards over wallpaper)' },
        { id: 'soft', label: 'Soft', title: 'Soft frosting (frosted chrome & sidebar, solid Jobs list)' },
        { id: 'full', label: 'Full', title: 'Full frosting (frosted chrome, sidebar & Jobs list)' },
      ];

      for (const lv of levels) {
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

  const createFontSwitcherElement = () => {
    const { presetId, fontSize, customFont } = getSavedState();

    const wrap = document.createElement('div');
    wrap.id = 'infa-font-switcher';
    wrap.title = 'Experiment with UI font face and size (saved in localStorage)';

    const label = document.createElement('span');
    label.className = 'infa-fs-label';
    label.textContent = 'Aa';

    const fontSelect = document.createElement('select');
    fontSelect.id = 'infa-font-select';
    fontSelect.setAttribute('aria-label', 'Font face');

    for (const group of FONT_GROUPS) {
      const optgroup = document.createElement('optgroup');
      optgroup.label = group.label;
      for (const item of group.items) {
        const opt = document.createElement('option');
        opt.value = item.id;
        opt.textContent =
          item.id === 'custom' && customFont
            ? `Custom (${customFont})`
            : item.name;
        optgroup.appendChild(opt);
      }
      fontSelect.appendChild(optgroup);
    }
    fontSelect.value = PRESET_MAP.has(presetId) ? presetId : 'ibm-plex-sans';

    const sizeSelect = document.createElement('select');
    sizeSelect.id = 'infa-size-select';
    sizeSelect.setAttribute('aria-label', 'Font size');
    for (const sz of FONT_SIZES) {
      const opt = document.createElement('option');
      opt.value = sz;
      opt.textContent = sz;
      sizeSelect.appendChild(opt);
    }
    sizeSelect.value = FONT_SIZES.includes(fontSize) ? fontSize : '12.5px';

    let lastValidPreset = fontSelect.value;

    fontSelect.addEventListener('change', () => {
      const nextId = fontSelect.value;
      let nextCustom = getSavedState().customFont;

      if (nextId === 'custom') {
        const entered = window.prompt(
          'Enter any locally installed font family name (e.g. "Cantarell", "Hack", "DejaVu Sans Condensed"):',
          nextCustom || 'Cantarell'
        );
        if (!entered || !entered.trim()) {
          fontSelect.value = lastValidPreset;
          return;
        }
        nextCustom = entered.trim();
        try {
          localStorage.setItem(STORAGE_KEYS.custom, nextCustom);
        } catch {
          // ignore
        }
        const customOpt = fontSelect.querySelector('option[value="custom"]');
        if (customOpt) customOpt.textContent = `Custom (${nextCustom})`;
      }

      lastValidPreset = nextId;
      try {
        localStorage.setItem(STORAGE_KEYS.preset, nextId);
      } catch {
        // ignore
      }
      applyFontSettings(nextId, sizeSelect.value, nextCustom);
    });

    sizeSelect.addEventListener('change', () => {
      const nextSize = sizeSelect.value;
      try {
        localStorage.setItem(STORAGE_KEYS.size, nextSize);
      } catch {
        // ignore
      }
      applyFontSettings(fontSelect.value, nextSize, getSavedState().customFont);
    });

    wrap.appendChild(label);
    wrap.appendChild(fontSelect);
    wrap.appendChild(sizeSelect);
    return wrap;
  };

  const getVisiblePageTitle = () => {
    const titles = document.querySelectorAll('.d-shell__main > .d-shell__page__title');
    for (const el of titles) {
      if (el.offsetParent !== null && getComputedStyle(el).display !== 'none') {
        return el;
      }
    }
    return null;
  };

  // Mount (or move on route change) the Font Switcher into the active "Data Integration" page title row
  const mountFontSwitcher = () => {
    if (!IS_TOP) return;
    const existing = document.getElementById('infa-font-switcher');
    if (existing && existing.parentElement && existing.parentElement.offsetParent !== null) {
      return;
    }

    const visibleTitle = getVisiblePageTitle();
    if (!visibleTitle) return;

    if (existing) {
      if (existing.parentElement !== visibleTitle) {
        visibleTitle.appendChild(existing);
      }
      return;
    }

    visibleTitle.appendChild(createFontSwitcherElement());
  };

  /* ==========================================================================
     3B. Fold-Down App Switcher Anchor + Data Integration -> All Projects Link
     ========================================================================== */

  const DI_ALL_PROJECTS_URL =
    `${window.location.origin}/diUI/products/integrationDesign/main/explore/allProjects`;

  const positionAppSwitcher = () => {
    if (!IS_TOP) return;
    const trigger = document.querySelector('button.shell__header__product');
    const header = document.querySelector('.d-shell__header');
    if (!trigger || !header) return;
    const tR = trigger.getBoundingClientRect();
    const hR = header.getBoundingClientRect();
    document.documentElement.style.setProperty('--infa-switcher-top', `${Math.round(hR.bottom + 2)}px`);
    document.documentElement.style.setProperty('--infa-switcher-left', `${Math.max(8, Math.round(tR.left - 8))}px`);
  };

  const patchAppSwitcher = () => {
    if (!IS_TOP) return;
    const dialog = document.querySelector('.app-switcher-dialog');
    if (!dialog) return;
    positionAppSwitcher();
    const diLink = dialog.querySelector('a.app-switcher-card[aria-label="Data Integration"]');
    if (diLink && diLink.getAttribute('href') !== DI_ALL_PROJECTS_URL) {
      diLink.setAttribute('href', DI_ALL_PROJECTS_URL);
    }
  };

  const closeAppSwitcher = (dialog) => {
    const dlg = dialog || document.querySelector('.app-switcher-dialog');
    if (!dlg) return;
    const closeBtn = dlg.querySelector(
      'button[data-testid="close-dialog"], button[aria-label="Close Dialog"], .d-dialog__close'
    );
    if (closeBtn) {
      closeBtn.click();
      return;
    }
    dlg.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true, cancelable: true })
    );
  };

  const bindAppSwitcherEnhancements = () => {
    if (!IS_TOP || window.__infaAppSwitcherBound) return;
    window.__infaAppSwitcherBound = true;

    document.addEventListener(
      'click',
      (e) => {
        // Ignore our own programmatic closeBtn.click()
        if (!e.isTrusted) return;

        const openDialog = document.querySelector('.app-switcher-dialog');
        if (openDialog) {
          // Clicking Monitor v again OR clicking anywhere outside the fold-down menu collapses it
          const insideDialog = e.target && e.target.closest && e.target.closest('.app-switcher-dialog');
          if (!insideDialog) {
            e.preventDefault();
            e.stopImmediatePropagation();
            closeAppSwitcher(openDialog);
            return;
          }
        }

        if (e.target && e.target.closest && e.target.closest('button.shell__header__product')) {
          positionAppSwitcher();
          return;
        }
        const diLink =
          e.target && e.target.closest
            ? e.target.closest('.app-switcher-dialog a.app-switcher-card[aria-label="Data Integration"]')
            : null;
        if (!diLink) return;
        // Preserve star/favorite and info sub-controls inside the card
        if (e.target.closest('.app-switcher-card__service-button, .app-switcher-card__info-wrapper')) {
          return;
        }
        e.preventDefault();
        e.stopImmediatePropagation();
        if (e.metaKey || e.ctrlKey || e.shiftKey) {
          window.open(DI_ALL_PROJECTS_URL, '_blank', 'noopener');
        } else if (e.button === 0) {
          window.location.assign(DI_ALL_PROJECTS_URL);
        }
      },
      true
    );

    window.addEventListener('resize', () => {
      if (document.querySelector('.app-switcher-dialog')) {
        positionAppSwitcher();
      }
    });
  };

  /* ==========================================================================
     4. 24-Hour Dot Date/Time Formatter (YYYY.MM.DD HH:MM)
        Covers Running Jobs, All Jobs, Subtasks, Toolbars & Taskflow Properties
     ========================================================================== */

  if (window.__infaMonitorDateFormatterInstalled) return;
  window.__infaMonitorDateFormatterInstalled = true;

  const MONTHS = {
    jan: '01', january: '01',
    feb: '02', february: '02',
    mar: '03', march: '03',
    apr: '04', april: '04',
    may: '05',
    jun: '06', june: '06',
    jul: '07', july: '07',
    aug: '08', august: '08',
    sep: '09', sept: '09', september: '09',
    oct: '10', october: '10',
    nov: '11', november: '11',
    dec: '12', december: '12',
  };

  const SKIP_TAGS = new Set([
    'SCRIPT', 'STYLE', 'NOSCRIPT', 'TEXTAREA', 'INPUT', 'SELECT', 'CODE', 'PRE',
  ]);

  const pad2 = (n) => String(n).padStart(2, '0');

  const to24Hour = (hourStr, meridiem) => {
    let h = parseInt(hourStr, 10);
    if (Number.isNaN(h)) return null;
    if (meridiem) {
      if (h < 1 || h > 12) return null;
      const m = meridiem.toUpperCase();
      if (m === 'AM' && h === 12) h = 0;
      else if (m === 'PM' && h !== 12) h += 12;
    } else if (h < 0 || h > 23) {
      return null;
    }
    return pad2(h);
  };

  const MONTH_GROUP =
    '(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)';

  const RE_DATE_TIME = new RegExp(
    `\\b${MONTH_GROUP}\\.?\\s+(\\d{1,2}),\\s+(\\d{4})(?:,\\s*|\\s+at\\s+|\\s+)(\\d{1,2}):(\\d{2})(?::(\\d{2}))?(?:\\s*(AM|PM))?\\b`,
    'gi'
  );
  const RE_SLASH_DATE_TIME =
    /\b(\d{4})\/(\d{2})\/(\d{2})\s+(\d{1,2}):(\d{2})(?::(\d{2}))?(\.\d{1,3})?(?:\s*(AM|PM))?\b/gi;
  const RE_TIME_12H = /\b(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)\b/gi;
  const RE_DATE_ONLY = new RegExp(
    `\\b${MONTH_GROUP}\\.?\\s+(\\d{1,2}),\\s+(\\d{4})\\b`,
    'gi'
  );

  const formatDateTimeString = (text) => {
    if (!text || typeof text !== 'string') return text;

    let out = text.replace(
      RE_DATE_TIME,
      (match, mon, day, year, hour, min, sec, meridiem) => {
        const mm = MONTHS[mon.toLowerCase()];
        const dd = parseInt(day, 10);
        const hh = to24Hour(hour, meridiem);
        if (!mm || dd < 1 || dd > 31 || hh === null) return match;
        return `${year}.${mm}.${pad2(dd)} ${hh}:${min}${sec ? `:${sec}` : ''}`;
      }
    );

    out = out.replace(
      RE_SLASH_DATE_TIME,
      (match, year, mm, dd, hour, min, sec, ms, meridiem) => {
        const hh = to24Hour(hour, meridiem);
        if (hh === null) return match;
        return `${year}.${mm}.${dd} ${hh}:${min}${sec ? `:${sec}` : ''}${ms || ''}`;
      }
    );

    out = out.replace(RE_TIME_12H, (match, hour, min, sec, meridiem) => {
      const hh = to24Hour(hour, meridiem);
      if (hh === null) return match;
      return `${hh}:${min}${sec ? `:${sec}` : ''}`;
    });

    out = out.replace(RE_DATE_ONLY, (match, mon, day, year) => {
      const mm = MONTHS[mon.toLowerCase()];
      const dd = parseInt(day, 10);
      if (!mm || dd < 1 || dd > 31) return match;
      return `${year}.${mm}.${pad2(dd)}`;
    });

    return out;
  };

  const shouldSkipElement = (el) => {
    if (!el || el.nodeType !== Node.ELEMENT_NODE) return true;
    if (SKIP_TAGS.has(el.tagName)) return true;
    if (el.isContentEditable) return true;
    if (
      el.closest &&
      el.closest(
        'script, style, noscript, textarea, input, select, code, pre, [contenteditable="true"], [contenteditable=""], #infa-font-switcher, #infa-sidebar-toggle-wrap, #infa-bg-controls, #infa-frost-toggle, #infa-instant-tooltip'
      )
    ) {
      return true;
    }
    return false;
  };

  const processTextNode = (node) => {
    if (!node || node.nodeType !== Node.TEXT_NODE) return false;
    if (shouldSkipElement(node.parentElement)) return false;
    const prev = node.nodeValue;
    if (!prev || !prev.trim()) return false;
    const next = formatDateTimeString(prev);
    if (next !== prev) {
      node.nodeValue = next;
      return true;
    }
    return false;
  };

  const processElementAttrs = (el) => {
    if (shouldSkipElement(el)) return false;
    const prevTitle = el.getAttribute('title');
    if (prevTitle) {
      const nextTitle = formatDateTimeString(prevTitle);
      if (nextTitle !== prevTitle) {
        el.setAttribute('title', nextTitle);
        return true;
      }
    }
    return false;
  };

  const processSubtree = (root) => {
    if (!root) return;
    if (root.nodeType === Node.TEXT_NODE) {
      processTextNode(root);
      return;
    }
    if (root.nodeType !== Node.ELEMENT_NODE && root.nodeType !== Node.DOCUMENT_NODE) {
      return;
    }
    if (root.nodeType === Node.ELEMENT_NODE) {
      if (shouldSkipElement(root)) return;
      processElementAttrs(root);
      for (const el of root.querySelectorAll('[title]')) {
        processElementAttrs(el);
      }
    }

    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        return shouldSkipElement(node.parentElement)
          ? NodeFilter.FILTER_REJECT
          : NodeFilter.FILTER_ACCEPT;
      },
    });

    let current;
    while ((current = walker.nextNode())) {
      processTextNode(current);
    }
  };

  const boot = () => {
    if (!document.body) return;
    mountHeaderControls();
    mountFontSwitcher();
    ensureNavLinkTooltips();
    bindInstantTooltips();
    bindAppSwitcherEnhancements();
    patchAppSwitcher();
    processSubtree(document.body);

    const observer = new MutationObserver((mutations) => {
      if (IS_TOP) {
        mountHeaderControls();
        mountFontSwitcher();
      }
      for (const m of mutations) {
        if (m.type === 'characterData') {
          processTextNode(m.target);
        } else if (m.type === 'attributes') {
          if (m.attributeName === 'title') processElementAttrs(m.target);
        } else if (m.type === 'childList') {
          if (IS_TOP && m.addedNodes.length) {
            ensureNavLinkTooltips();
            patchAppSwitcher();
          }
          for (const added of m.addedNodes) {
            processSubtree(added);
          }
        }
      }
      observer.takeRecords();
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ['title', 'style', 'class'],
    });
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})();
