// ==UserScript==
// @name         Informatica Cloud Data Integration - Compact UI + 3-Way Sidebar
// @namespace    informatica-monitor-wide
// @version      1.3.0
// @description  Compact high-density Informatica Cloud Data Integration UI: 3-way collapsible left sidebar (Full 152px / Icon 44px / Hidden 0px) with instant 0ms tooltips (including + New..., opened assets, and Source Control Logs tab-reusing shortcut), compact 44px header & 38px Explore title bar, dynamic full-width Explore & My Jobs (MonitorJobs) tables with Monitor-style auto-width columns & floating hover actions, 24h YYYY.MM.DD HH:MM dates, and shared Font-Face & Size sync.
// @author       madder
// @match        https://*.informaticacloud.com/diUI/products/integrationDesign/*
// @grant        GM_addStyle
// @run-at       document-start
// ==/UserScript==

(() => {
  'use strict';

  if (window.self !== window.top) return;

  /* ==========================================================================
     1. Settings & Persistence (3-Way Sidebar Mode + Shared Font Face & Size)
     ========================================================================== */

  const STORAGE_KEYS = {
    sidebarMode: 'infa_di_sidebar_mode', // 'full' | 'icon' | 'hidden'
    preset: 'infa_v3_font_preset',       // shared with Monitor scripts
    size: 'infa_v3_font_size',
    custom: 'infa_v3_custom_font',
  };

  const VALID_SIDEBAR_MODES = new Set(['full', 'icon', 'hidden']);

  const FONT_GROUPS = [
    {
      label: 'Webfonts (Google Fonts)',
      items: [
        { id: 'ibm-plex-sans', name: 'IBM Plex Sans', stack: '"IBM Plex Sans", Roboto, Helvetica, Arial, sans-serif', gfont: 'IBM+Plex+Sans:wght@400;500;600;700' },
        { id: 'inter', name: 'Inter', stack: '"Inter", Roboto, Helvetica, Arial, sans-serif', gfont: 'Inter:wght@400;500;600;700' },
        { id: 'roboto-condensed', name: 'Roboto Condensed', stack: '"Roboto Condensed", Roboto, Helvetica, Arial, sans-serif', gfont: 'Roboto+Condensed:wght@400;500;600;700' },
        { id: 'source-sans-3', name: 'Source Sans 3', stack: '"Source Sans 3", Roboto, Helvetica, Arial, sans-serif', gfont: 'Source+Sans+3:wght@400;500;600;700' },
        { id: 'fira-sans', name: 'Fira Sans', stack: '"Fira Sans", Roboto, Helvetica, Arial, sans-serif', gfont: 'Fira+Sans:wght@400;500;600;700' },
        { id: 'public-sans', name: 'Public Sans', stack: '"Public Sans", Roboto, Helvetica, Arial, sans-serif', gfont: 'Public+Sans:wght@400;500;600;700' },
      ],
    },
    {
      label: 'Local System Fonts',
      items: [
        { id: 'default', name: 'Informatica Default (Roboto)', stack: 'Roboto, Helvetica, Arial, sans-serif' },
        { id: 'adwaita-sans', name: 'Adwaita Sans', stack: '"Adwaita Sans", system-ui, sans-serif' },
        { id: 'open-sans-condensed', name: 'Open Sans Condensed', stack: '"Open Sans Condensed", "Open Sans", sans-serif' },
        { id: 'noto-sans', name: 'Noto Sans', stack: '"Noto Sans", sans-serif' },
        { id: 'liberation-sans', name: 'Liberation Sans', stack: '"Liberation Sans", Arial, sans-serif' },
      ],
    },
    {
      label: 'Monospace / Tabular',
      items: [
        { id: 'jetbrains-mono', name: 'JetBrains Mono', stack: '"JetBrainsMono Nerd Font", "JetBrains Mono", monospace', gfont: 'JetBrains+Mono:wght@400;500;600' },
        { id: 'ibm-plex-mono', name: 'IBM Plex Mono', stack: '"IBM Plex Mono", monospace', gfont: 'IBM+Plex+Mono:wght@400;500;600' },
        { id: 'caskaydia', name: 'CaskaydiaCove (Local)', stack: '"CaskaydiaCove Nerd Font", monospace' },
        { id: 'adwaita-mono', name: 'Adwaita Mono (Local)', stack: '"Adwaita Mono", monospace' },
      ],
    },
    {
      label: 'Custom',
      items: [
        { id: 'custom', name: 'Custom Font...', stack: 'Roboto, Helvetica, Arial, sans-serif' },
      ],
    },
  ];

  const FONT_SIZES = ['11px', '11.5px', '12px', '12.5px', '13px', '14px'];
  const PRESET_MAP = new Map();
  for (const group of FONT_GROUPS) {
    for (const item of group.items) PRESET_MAP.set(item.id, item);
  }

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
      return {
        sidebarMode: VALID_SIDEBAR_MODES.has(rawSidebar) ? rawSidebar : 'full',
        presetId: localStorage.getItem(STORAGE_KEYS.preset) || 'ibm-plex-sans',
        fontSize: localStorage.getItem(STORAGE_KEYS.size) || '12.5px',
        customFont: localStorage.getItem(STORAGE_KEYS.custom) || '',
      };
    } catch {
      return { sidebarMode: 'full', presetId: 'ibm-plex-sans', fontSize: '12.5px', customFont: '' };
    }
  };

  const applySidebarMode = (mode) => {
    const normalized = VALID_SIDEBAR_MODES.has(mode) ? mode : 'full';
    if (document.documentElement) {
      document.documentElement.dataset.infaDiSidebar = normalized;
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

  {
    const { sidebarMode, presetId, fontSize, customFont } = getSavedState();
    applySidebarMode(sidebarMode);
    applyFontSettings(presetId, fontSize, customFont);
  }

  /* ==========================================================================
     2. Compact Data Integration CSS (3-Way Sidebar + Compact Explore & Lists)
     ========================================================================== */

  const COMPACT_CSS = `
  :root {
    --infa-font-family: "IBM Plex Sans", Roboto, Helvetica, Arial, sans-serif;
    --infa-font-size: 12.5px;
    --infa-sidebar-full-width: 152px;
    --infa-sidebar-icon-width: 44px;
  }

  /* Apply chosen font cleanly to text UI without touching icon fonts */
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
  .d-toolbar__find input,
  .iics-explore table.d-table,
  .iics-explore table.d-table th,
  .iics-explore table.d-table td,
  .iics-explore table.d-table button,
  .d-panel table.d-table,
  .d-panel table.d-table th,
  .d-panel table.d-table td,
  #MyJobs,
  #MyJobs .infaPanelTitle,
  #MyJobs .infaPanelTitle-name,
  #MyJobs .jobsViewSwitcher,
  #MyJobs .jobsBreadCrumb,
  #MyJobs .infaTable,
  #MyJobs .infaTable-title-name,
  #MyJobs .infaTable-title-count,
  #MyJobs .job-update-status,
  #MyJobs .job-update-timestamp,
  #MyJobs .infaTextBox input.infaField,
  #MyJobs .jqx-grid,
  #MyJobs .jqx-grid-column-header,
  #MyJobs .infaTableGrid-column-header-content,
  #MyJobs .jqx-grid-cell,
  #MyJobs .infaTableGridCell,
  #MyJobs .infaCardPager,
  #MyJobs .infaCardPager input,
  #MyJobs .infaCardPager select,
  #infa-di-sidebar-toggle,
  #infa-di-sidebar-toggle button,
  #infa-di-font-switcher,
  #infa-di-font-switcher select,
  #infa-di-instant-tooltip {
    font-family: var(--infa-font-family) !important;
  }

  /* Instant (0ms) hover-reveal across sidebar, tables, hover actions & tooltips */
  .d-shell.d-shell--vertical > .d-shell__nav .d-shell__nav__links__link,
  .d-shell.d-shell--vertical > .d-shell__nav .d-shell__nav__links--temporary > li,
  .d-shell.d-shell--vertical > .d-shell__nav .d-shell__nav__links--temporary .d-shell__nav__links__link__close-button,
  .iics-explore table.d-table tbody tr.d-table__body__row,
  .iics-explore table.d-table tbody td.d-table__body__cell,
  .iics-explore table.d-table tbody td.d-table__body__cell--row-actions,
  .iics-explore table.d-table tbody td.d-table__body__cell--row-actions *,
  #MyJobs .jqx-grid-cell,
  #MyJobs .floatingToolbar,
  #MyJobs .floatingToolbar *,
  .d-tooltip,
  [role="tooltip"] {
    transition-duration: 0s !important;
    transition-delay: 0s !important;
    animation-duration: 0s !important;
    animation-delay: 0s !important;
  }

  /* Instant 0ms custom tooltip for Icon rail & truncated left-menu items */
  .d-shell__nav__links__link--tooltip,
  [id^="tippy-"]:has(.d-shell__nav__links__link--tooltip) {
    display: none !important;
    visibility: hidden !important;
    opacity: 0 !important;
    pointer-events: none !important;
  }

  #infa-di-instant-tooltip {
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
     PART A: Compact 44px Header + 3-Way Left Sidebar (Full / Icon / Hidden)
     -------------------------------------------------------------------------- */

  .d-shell.d-shell--vertical {
    grid-template-areas:
      "Header Header Header"
      "Nav Main Right" !important;
    grid-template-columns: var(--infa-sidebar-full-width) minmax(0, 1fr) auto !important;
    grid-template-rows: 44px minmax(0, 1fr) !important;
  }

  html[data-infa-di-sidebar="full"] .d-shell.d-shell--vertical {
    grid-template-columns: var(--infa-sidebar-full-width) minmax(0, 1fr) auto !important;
  }

  html[data-infa-di-sidebar="icon"] .d-shell.d-shell--vertical {
    grid-template-columns: var(--infa-sidebar-icon-width) minmax(0, 1fr) auto !important;
  }

  html[data-infa-di-sidebar="hidden"] .d-shell.d-shell--vertical {
    grid-template-columns: 0px minmax(0, 1fr) auto !important;
  }

  .d-shell.d-shell--vertical > .d-shell__main {
    width: 100% !important;
    min-width: 0 !important;
    height: 100% !important;
    min-height: 0 !important;
    overflow: hidden !important;
  }

  /* Compact Top Header (72px -> 44px) */
  .d-shell.d-shell--vertical > .d-shell__header {
    position: relative !important;
    height: 44px !important;
    min-height: 44px !important;
    z-index: 30 !important;
  }

  .d-shell.d-shell--vertical > .d-shell__header .d-shell__header__main {
    height: 44px !important;
    min-height: 44px !important;
    padding: 0 10px !important;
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
  #infa-di-sidebar-toggle-wrap {
    display: inline-flex;
    align-items: center;
    margin-left: 14px;
    flex: 0 0 auto;
  }

  #infa-di-sidebar-toggle {
    display: inline-flex;
    align-items: center;
    height: 24px;
    padding: 1px;
    background-color: #f1f3f6;
    border: 1px solid #d4d7dc;
    border-radius: 4px;
    box-sizing: border-box;
  }

  #infa-di-sidebar-toggle button {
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

  #infa-di-sidebar-toggle button:hover {
    color: #0a4fc7;
  }

  #infa-di-sidebar-toggle button[aria-pressed="true"] {
    background-color: #ffffff;
    color: #0a4fc7;
    font-weight: 600;
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.08);
  }

  /* Compact Font-Face & Size Switcher in top header next to Org */
  #infa-di-font-switcher {
    margin-right: 8px;
    display: inline-flex;
    align-items: center;
    gap: 5px;
    flex: 0 0 auto;
    font-size: 11.5px;
    color: #555;
  }

  #infa-di-font-switcher .infa-fs-label {
    font-weight: 600;
    font-size: 11px;
    color: #5f6368;
    user-select: none;
  }

  #infa-di-font-switcher select {
    height: 22px;
    padding: 0 6px;
    font-size: 11.5px;
    line-height: 20px;
    color: #2c2c2c;
    background-color: #f7f8fa;
    border: 1px solid #d4d7dc;
    border-radius: 4px;
    cursor: pointer;
    outline: none;
  }

  #infa-di-font-switcher select:hover,
  #infa-di-font-switcher select:focus {
    background-color: #ffffff;
    border-color: #9aa4b2;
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
    box-sizing: border-box !important;
  }

  .d-shell.d-shell--vertical > .d-shell__header .d-shell__header__button-group .claire-lottie-button {
    width: 34px !important;
    height: 34px !important;
    min-width: 34px !important;
    min-height: 34px !important;
    margin: 2px !important;
    padding: 0 !important;
    display: inline-flex !important;
    align-items: center !important;
    justify-content: center !important;
    box-sizing: border-box !important;
  }

  .d-shell.d-shell--vertical > .d-shell__header .d-shell__header__button-group .claire-lottie-button > div {
    width: 34px !important;
    height: 34px !important;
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

  /* Compact Left Navigation Sidebar — 3 Authoritative States */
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

  /* Hide native bottom < Collapse footer, buttons & drag strip */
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

  /* STATE 1: Full (152px) */
  html[data-infa-di-sidebar="full"] .d-shell.d-shell--vertical > .d-shell__nav {
    width: var(--infa-sidebar-full-width) !important;
    min-width: var(--infa-sidebar-full-width) !important;
    max-width: var(--infa-sidebar-full-width) !important;
  }

  html[data-infa-di-sidebar="full"] .d-shell.d-shell--vertical > .d-shell__nav .d-shell__nav__links__link__label {
    display: inline-block !important;
    visibility: visible !important;
    opacity: 1 !important;
  }

  /* STATE 2: Icon Rail (44px, incl. + New... and opened assets) */
  html[data-infa-di-sidebar="icon"] .d-shell.d-shell--vertical > .d-shell__nav {
    width: var(--infa-sidebar-icon-width) !important;
    min-width: var(--infa-sidebar-icon-width) !important;
    max-width: var(--infa-sidebar-icon-width) !important;
  }

  html[data-infa-di-sidebar="icon"] .d-shell.d-shell--vertical > .d-shell__nav .d-shell__nav__links__link {
    justify-content: center !important;
    padding: 0 !important;
    gap: 0 !important;
  }

  html[data-infa-di-sidebar="icon"] .d-shell.d-shell--vertical > .d-shell__nav .d-shell__nav__links__link__label,
  html[data-infa-di-sidebar="icon"] .d-shell.d-shell--vertical > .d-shell__nav .d-shell__nav__links--temporary .d-shell__nav__links__link__close-button {
    display: none !important;
  }

  /* STATE 3: Hidden (0px) */
  html[data-infa-di-sidebar="hidden"] .d-shell.d-shell--vertical > .d-shell__nav {
    width: 0 !important;
    min-width: 0 !important;
    max-width: 0 !important;
    padding: 0 !important;
    border-right: 0 !important;
    overflow: hidden !important;
  }

  html[data-infa-di-sidebar="hidden"] .d-shell.d-shell--vertical > .d-shell__nav .d-shell__nav__links_group {
    display: none !important;
  }

  .d-shell.d-shell--vertical > .d-shell__nav .d-shell__nav__links_group {
    flex: 1 1 auto !important;
    min-height: 0 !important;
    padding: 0 !important;
    overflow-y: auto !important;
    overflow-x: hidden !important;
  }

  .d-shell.d-shell--vertical > .d-shell__nav .d-shell__nav__links {
    margin: 0 !important;
    padding: 0 !important;
    gap: 1px !important;
  }

  .d-shell.d-shell--vertical > .d-shell__nav .d-shell__nav__links > li {
    margin: 0 !important;
    padding: 0 !important;
  }

  /* Targets both <a> nav links and <span class="d-shell__nav__links__link new-button"> */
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
    cursor: pointer;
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

  /* Opened asset tabs in compact left sidebar */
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
     PART B: Compact DI Page Title Bars, Outer/Card Padding, Toolbars & Pagination
     -------------------------------------------------------------------------- */

  /* Note: in DI Explore, .d-shell__page__title is nested inside .iics-explore */
  .d-shell__main .d-shell__page__title {
    height: 38px !important;
    min-height: 38px !important;
    padding: 0 10px !important;
    align-items: center !important;
  }

  .d-shell__main .d-shell__page__title .d-shell__page__title__header {
    font-size: 16px !important;
    line-height: 1.2 !important;
    margin: 0 !important;
    height: auto !important;
  }

  .d-shell__main .d-shell__page__title .d-breadcrumbs {
    font-size: 12.5px !important;
    line-height: 1.2 !important;
    height: auto !important;
    display: flex !important;
    align-items: center !important;
  }

  .d-shell__main .d-shell__page__title .d-toolbar,
  .d-shell__main .d-shell__page__title .d-toolbar__content {
    height: 34px !important;
    min-height: 34px !important;
    align-items: center !important;
  }

  .d-shell__main .d-shell__page__title button.d-button {
    height: 26px !important;
    min-height: 26px !important;
    padding: 0 10px !important;
    font-size: 12px !important;
    line-height: 24px !important;
  }

  /* Reclaim 152px of wasted side padding on Explore & DI list pages */
  .d-shell__main .d-shell__page__content:has(.iics-explore__panel, #iics-explore-table, table.d-table) {
    padding: 0 8px 8px 8px !important;
  }

  .d-panel.iics-explore__panel,
  #d_panel_iics-explore-table {
    padding: 4px 10px 6px 10px !important;
    margin-bottom: 0 !important;
    border-radius: 6px !important;
  }

  .iics-explore__panel .d-section__header,
  #iics-explore-table .d-section__header {
    padding: 4px 0 6px 0 !important;
    height: auto !important;
    min-height: 0 !important;
  }

  .iics-explore__panel .d-section__header__container,
  #iics-explore-table .d-section__header__container {
    min-height: 30px !important;
    height: auto !important;
    align-items: center !important;
  }

  .iics-explore__panel .d-section__header__title,
  #iics-explore-table .d-section__header__title {
    font-size: 14px !important;
    line-height: 1.2 !important;
    margin: 0 !important;
  }

  .iics-explore__panel .d-section__content,
  #iics-explore-table .d-section__content {
    padding: 4px 0 4px 0 !important;
  }

  .iics-explore__panel .d-toolbar__find,
  .iics-explore__panel .d-toolbar__find input {
    height: 28px !important;
    min-height: 28px !important;
    font-size: 12px !important;
  }

  .iics-explore__panel .d-toolbar__find .d-input-icons-container {
    height: 26px !important;
    top: 1px !important;
    align-items: center !important;
  }

  .iics-explore__panel .d-section__header button.d-icon-button {
    width: 28px !important;
    height: 28px !important;
    min-width: 28px !important;
    min-height: 28px !important;
    padding: 0 !important;
  }

  /* Compact Pagination Bar (64px -> 32px) */
  .d-shell__main .d-pagination {
    height: 32px !important;
    min-height: 32px !important;
    padding: 2px 0 !important;
    font-size: 12px !important;
  }

  .d-shell__main .d-pagination input,
  .d-shell__main .d-pagination .d-dropdown__bar {
    height: 24px !important;
    min-height: 24px !important;
    font-size: 12px !important;
  }

  .d-shell__main .d-pagination button.d-icon-button {
    width: 24px !important;
    height: 24px !important;
    min-width: 24px !important;
    min-height: 24px !important;
  }

  /* --------------------------------------------------------------------------
     PART C: Compact Dynamic Explore / DI Tables + Floating Row Actions
     -------------------------------------------------------------------------- */

  .iics-explore .d-table-container,
  #iics-explore-table .d-table-container {
    max-height: calc(100vh - 166px) !important;
  }

  .iics-explore table.d-table,
  #iics-explore-table table.d-table {
    table-layout: auto !important;
    width: 100% !important;
    font-size: var(--infa-font-size) !important;
  }

  .iics-explore table.d-table thead tr.d-table__header__row,
  #iics-explore-table table.d-table thead tr.d-table__header__row {
    height: 28px !important;
  }

  .iics-explore table.d-table thead th.d-table__header__cell,
  #iics-explore-table table.d-table thead th.d-table__header__cell {
    width: auto !important;
    min-width: 0 !important;
    height: 28px !important;
    padding: 2px 6px 2px 0 !important;
    font-size: calc(var(--infa-font-size) - 0.5px) !important;
    line-height: 1.2 !important;
  }

  .iics-explore table.d-table thead th.d-table__header__cell .d-table__header__cell__main,
  #iics-explore-table table.d-table thead th.d-table__header__cell .d-table__header__cell__main {
    height: 22px !important;
    align-items: center !important;
  }

  .iics-explore table.d-table thead th.d-table__header__cell .d-table__header__cell__content,
  #iics-explore-table table.d-table thead th.d-table__header__cell .d-table__header__cell__content {
    padding: 1px 4px !important;
    height: auto !important;
    line-height: 1.2 !important;
  }

  .iics-explore table.d-table tbody tr.d-table__body__row,
  #iics-explore-table table.d-table tbody tr.d-table__body__row {
    height: auto !important;
  }

  .iics-explore table.d-table tbody td.d-table__body__cell,
  #iics-explore-table table.d-table tbody td.d-table__body__cell {
    height: auto !important;
    padding: 2px 6px 2px 0 !important;
    font-size: var(--infa-font-size) !important;
    line-height: 1.25 !important;
    vertical-align: middle !important;
  }

  .iics-explore table.d-table tbody td.d-table__body__cell .d-table__body__cell__content,
  #iics-explore-table table.d-table tbody td.d-table__body__cell .d-table__body__cell__content {
    padding: 1px 4px !important;
    line-height: 1.25 !important;
  }

  /* Keep indicator (4px), checkbox+menu spacer (58px) & pinned Name (left: 62px) flush */
  .iics-explore table.d-table thead th.d-table__header__cell--indicator,
  .iics-explore table.d-table tbody td.d-table__cell--indicator,
  #iics-explore-table table.d-table thead th.d-table__header__cell--indicator,
  #iics-explore-table table.d-table tbody td.d-table__cell--indicator {
    width: 4px !important;
    min-width: 4px !important;
    max-width: 4px !important;
    padding: 0 !important;
    box-sizing: border-box !important;
    left: 0 !important;
    overflow: hidden !important;
  }

  .iics-explore table.d-table thead th.d-table__header__cell--indicator .d-table__header__cell__content,
  .iics-explore table.d-table tbody td.d-table__cell--indicator .d-table__body__cell__content,
  #iics-explore-table table.d-table thead th.d-table__header__cell--indicator .d-table__header__cell__content,
  #iics-explore-table table.d-table tbody td.d-table__cell--indicator .d-table__body__cell__content {
    padding: 0 !important;
    width: 4px !important;
  }

  .iics-explore table.d-table thead th.d-table__header__cell--spacer,
  .iics-explore table.d-table tbody td.d-table__body__cell--spacer,
  .iics-explore table.d-table tbody td.d-table__cell--spacer,
  #iics-explore-table table.d-table thead th.d-table__header__cell--spacer,
  #iics-explore-table table.d-table tbody td.d-table__body__cell--spacer,
  #iics-explore-table table.d-table tbody td.d-table__cell--spacer {
    width: 58px !important;
    min-width: 58px !important;
    max-width: 58px !important;
    padding: 0 !important;
    box-sizing: border-box !important;
    left: 4px !important;
  }

  .iics-explore table.d-table thead th.d-table__header__cell--pinned--column[data-id="name"],
  .iics-explore table.d-table tbody td.d-table__body__cell--pinned--column[data-id="name"],
  #iics-explore-table table.d-table thead th.d-table__header__cell--pinned--column[data-id="name"],
  #iics-explore-table table.d-table tbody td.d-table__body__cell--pinned--column[data-id="name"] {
    left: 62px !important;
  }

  /* Shrink compact metadata columns (Updated On, Updated By, Type, Status, Tags) */
  .iics-explore table.d-table th[data-id="lastUpdatedTime"],
  .iics-explore table.d-table td[data-id="lastUpdatedTime"],
  .iics-explore table.d-table th[data-id="updatedBy"],
  .iics-explore table.d-table td[data-id="updatedBy"],
  .iics-explore table.d-table th[data-id="type"],
  .iics-explore table.d-table td[data-id="type"],
  .iics-explore table.d-table th[data-id="status"],
  .iics-explore table.d-table td[data-id="status"],
  .iics-explore table.d-table th[data-id="tags"],
  .iics-explore table.d-table td[data-id="tags"] {
    width: 1% !important;
    min-width: 0 !important;
    white-space: nowrap !important;
    padding-right: 14px !important;
    font-variant-numeric: tabular-nums;
  }

  .iics-explore table.d-table td[data-id="lastUpdatedTime"] .d-table__body__cell__content,
  .iics-explore table.d-table td[data-id="updatedBy"] .d-table__body__cell__content,
  .iics-explore table.d-table td[data-id="type"] .d-table__body__cell__content,
  .iics-explore table.d-table td[data-id="status"] .d-table__body__cell__content {
    width: auto !important;
    white-space: nowrap !important;
    overflow: visible !important;
    text-overflow: clip !important;
  }

  /* Give Name & Description full fluid space without premature truncation */
  .iics-explore table.d-table th[data-id="name"],
  .iics-explore table.d-table td[data-id="name"] {
    width: auto !important;
    min-width: 180px !important;
  }

  .iics-explore table.d-table th[data-id="description"],
  .iics-explore table.d-table td[data-id="description"] {
    width: auto !important;
    min-width: 180px !important;
  }

  .iics-explore table.d-table td[data-id="name"] .d-table__body__cell__content,
  .iics-explore table.d-table td[data-id="description"] .d-table__body__cell__content {
    width: auto !important;
    white-space: normal !important;
    overflow: visible !important;
    text-overflow: clip !important;
    overflow-wrap: break-word;
    word-break: break-word;
    line-height: 1.25 !important;
  }

  /* Collapse row-actions column to 0px & float hover action icons (with last-row wobble fix) */
  .iics-explore table.d-table thead th.d-table__header__cell--row-actions,
  #iics-explore-table table.d-table thead th.d-table__header__cell--row-actions {
    width: 0 !important;
    min-width: 0 !important;
    max-width: 0 !important;
    padding: 0 !important;
    border-left: 0 !important;
    border-right: 0 !important;
    overflow: hidden !important;
  }

  .iics-explore table.d-table thead th:has(+ th.d-table__header__cell--row-actions) .d-table__header__cell__resize-handle,
  #iics-explore-table table.d-table thead th:has(+ th.d-table__header__cell--row-actions) .d-table__header__cell__resize-handle {
    right: 0 !important;
    width: 4px !important;
  }

  .iics-explore table.d-table tbody td.d-table__body__cell--row-actions,
  #iics-explore-table table.d-table tbody td.d-table__body__cell--row-actions {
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

  .iics-explore table.d-table tbody td.d-table__body__cell--row-actions > .d-table__body__cell__content:empty {
    display: none !important;
  }

  .iics-explore table.d-table tbody td.d-table__body__cell--row-actions > .d-table__body__cell__content:not(:empty) {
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

  .iics-explore table.d-table tbody td.d-table__body__cell--row-actions button {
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

  .iics-explore table.d-table tbody td.d-table__body__cell--row-actions d-icon.d-row-actions-menu__trigger {
    width: 14px !important;
    height: 14px !important;
    line-height: 14px !important;
    font-size: 14px !important;
    display: inline-flex !important;
    align-items: center !important;
    justify-content: center !important;
    overflow: hidden !important;
  }

  /* --------------------------------------------------------------------------
     PART D: Data Integration "My Jobs" (MonitorJobs / Symphony jqxGrid)
             Styled to match Monitor's compact high-density Jobs list
     -------------------------------------------------------------------------- */

  .d-shell__page__content.symphonyPage:has(#MyJobs) {
    padding: 0 !important;
    overflow: hidden !important;
  }

  .d-shell__page__content.symphonyPage:has(#MyJobs) > .infaWSContents,
  .d-shell__page__content.symphonyPage:has(#MyJobs) > .infaWSContents > .activeInstance,
  #MyJobs,
  #MyJobs > .ui-infa-page-standard {
    height: 100% !important;
    min-height: 0 !important;
    overflow: hidden !important;
  }

  #MyJobs > .ui-infa-page-standard {
    display: flex !important;
    flex-direction: column !important;
  }

  /* Compact 34px Page Title Bar (50px -> 34px) */
  #MyJobs .infaPanelTitle {
    position: static !important;
    flex: 0 0 auto !important;
    height: 34px !important;
    min-height: 34px !important;
    line-height: 34px !important;
    padding: 0 10px !important;
    display: flex !important;
    align-items: center !important;
    background-color: #f4f4f4 !important;
    box-sizing: border-box !important;
  }

  #MyJobs .infaPanelTitle-title,
  #MyJobs .jobsHeader.pageTitle {
    display: inline-flex !important;
    align-items: center !important;
    height: 34px !important;
    line-height: 1.2 !important;
    margin: 0 !important;
    padding: 0 !important;
    gap: 8px !important;
  }

  #MyJobs .infaPanelTitle-name.page-title.jobsTitle {
    font-size: 16px !important;
    line-height: 1.2 !important;
    margin: 0 !important;
    padding: 0 !important;
  }

  #MyJobs .jobsHeader .divider {
    height: 16px !important;
    margin: 0 2px !important;
  }

  #MyJobs .jobsViewSwitcher .currView,
  #MyJobs .jobsBreadCrumb {
    font-size: 12.5px !important;
    line-height: 1.2 !important;
  }

  /* Reclaim outer & card horizontal padding */
  #MyJobs .infaWSContentBodyOuter.ui-infa-panel-outer {
    position: static !important;
    top: 0 !important;
    flex: 1 1 auto !important;
    min-height: 0 !important;
    height: auto !important;
    padding: 0 8px 8px 8px !important;
    overflow: hidden !important;
    box-sizing: border-box !important;
  }

  #MyJobs .infaWSContentBody.jobsWorkspaceBody {
    height: 100% !important;
    padding: 4px 10px 6px 10px !important;
    border-radius: 6px !important;
    background-color: #ffffff !important;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08) !important;
    box-sizing: border-box !important;
  }

  #MyJobs .jobsTable,
  #MyJobs .infaTable,
  #MyJobs .infaTableContent {
    height: 100% !important;
    min-height: 0 !important;
    display: flex !important;
    flex-direction: column !important;
  }

  /* Compact 30px Jobs Toolbar */
  #MyJobs .infaTableHeader {
    flex: 0 0 auto !important;
    padding: 2px 0 6px 0 !important;
    height: auto !important;
    min-height: 0 !important;
  }

  #MyJobs .infaTableToolbar {
    height: 30px !important;
    min-height: 30px !important;
    padding: 0 !important;
    display: flex !important;
    align-items: center !important;
    justify-content: space-between !important;
  }

  #MyJobs .infaTableTitle {
    display: inline-flex !important;
    align-items: center !important;
    gap: 6px !important;
    font-size: 14px !important;
    line-height: 1.2 !important;
  }

  #MyJobs .infaTableButtonSet {
    display: inline-flex !important;
    align-items: center !important;
    gap: 4px !important;
  }

  #MyJobs .job-update-timestamp {
    font-size: 11.5px !important;
    font-variant-numeric: tabular-nums !important;
  }

  #MyJobs button.infaButton-toolbar-icon {
    height: 28px !important;
    min-height: 28px !important;
    width: 28px !important;
    min-width: 28px !important;
    padding: 0 !important;
    display: inline-flex !important;
    align-items: center !important;
    justify-content: center !important;
  }

  #MyJobs button.infaButton-toolbar-icon[title="Sort"] {
    width: 34px !important;
    min-width: 34px !important;
  }

  #MyJobs .infaTextBox input.infaField {
    height: 28px !important;
    min-height: 28px !important;
    padding-top: 2px !important;
    padding-bottom: 2px !important;
    font-size: 12px !important;
    box-sizing: border-box !important;
  }

  /* Compact jqxGrid Surface, Headers & Rows (preserve inline display:none on hidden cols!) */
  #MyJobs .infaTableInner {
    flex: 1 1 auto !important;
    min-height: 0 !important;
    height: auto !important;
    position: relative !important;
  }

  #MyJobs .jqx-grid {
    border: 0 !important;
    font-size: var(--infa-font-size) !important;
  }

  #MyJobs .jqx-grid-column-header[style*="display: none"],
  #MyJobs .jqx-grid-cell[style*="display: none"] {
    display: none !important;
  }

  #MyJobs .jqx-grid-column-header {
    background-color: #f7f8fa !important;
    border: 0 !important;
    border-bottom: 1px solid #dfe3e8 !important;
    font-size: calc(var(--infa-font-size) - 0.5px) !important;
    font-weight: 600 !important;
    box-sizing: border-box !important;
  }

  #MyJobs .jqx-grid-column-header > div {
    display: flex !important;
    align-items: center !important;
    height: 100% !important;
  }

  #MyJobs .infaTableGrid-column-header-content {
    padding: 0 6px !important;
    display: inline-flex !important;
    align-items: center !important;
    white-space: nowrap !important;
    overflow: hidden !important;
    text-overflow: ellipsis !important;
  }

  #MyJobs .infaTableGrid-sortIcon {
    position: static !important;
    margin: 0 0 0 4px !important;
    padding: 0 !important;
    flex: 0 0 auto !important;
  }

  #MyJobs .jqx-grid-cell {
    background-color: transparent !important;
    border: 0 !important;
    border-bottom: 1px solid #eceef2 !important;
    box-sizing: border-box !important;
  }

  #MyJobs [role="row"]:hover > .jqx-grid-cell {
    background-color: #ecf3ff !important;
  }

  #MyJobs .jqx-grid-cell-selected {
    background-color: #e0ecff !important;
  }

  #MyJobs .infaTableGridCell {
    padding: 0 6px !important;
    font-size: var(--infa-font-size) !important;
    line-height: 1.25 !important;
    font-variant-numeric: tabular-nums !important;
    display: flex !important;
    align-items: center !important;
    height: 100% !important;
    box-sizing: border-box !important;
  }

  #MyJobs .infaTableGridCell img,
  #MyJobs .infaTableGridCell svg {
    width: 15px !important;
    height: 15px !important;
    flex: 0 0 auto !important;
  }

  /* Monitor-style right-aligned floating hover actions inside compact 28px jqxGrid rows */
  #MyJobs .floatingToolbar {
    position: absolute !important;
    left: auto !important;
    right: 2px !important;
    top: 1px !important;
    bottom: 2px !important;
    height: auto !important;
    margin-left: 0 !important;
    padding: 0 4px 0 22px !important;
    display: inline-flex !important;
    align-items: center !important;
    gap: 2px !important;
    background: linear-gradient(90deg, rgba(236, 243, 255, 0) 0%, #ecf3ff 18px, #ecf3ff 100%) !important;
    box-shadow: none !important;
    border: 0 !important;
    z-index: 600 !important;
  }

  #MyJobs .floatingToolbar .infaTableGrid-rowAction,
  #MyJobs .floatingToolbar .gridActionMenuButton {
    width: 24px !important;
    height: 24px !important;
    min-width: 24px !important;
    min-height: 24px !important;
    padding: 0 !important;
    margin: 0 !important;
    display: inline-flex !important;
    align-items: center !important;
    justify-content: center !important;
    border-radius: 4px !important;
    line-height: 1 !important;
    overflow: hidden !important;
  }

  #MyJobs .floatingToolbar svg {
    width: 14px !important;
    height: 14px !important;
  }

  /* Compact 32px Pagination Footer (51px -> 32px) */
  #MyJobs .infaCardPager.infaPager {
    flex: 0 0 auto !important;
    height: 32px !important;
    min-height: 32px !important;
    line-height: 32px !important;
    margin: 0 !important;
    padding: 2px 0 0 0 !important;
    font-size: 12px !important;
    border-top: 1px solid #eceef2 !important;
    display: flex !important;
    align-items: center !important;
    box-sizing: border-box !important;
  }

  #MyJobs .infaCardPager input,
  #MyJobs .infaCardPager select,
  #MyJobs .infaCardPager .page-arrow {
    height: 22px !important;
    min-height: 22px !important;
    line-height: 20px !important;
    font-size: 12px !important;
  }
  `;

  if (typeof GM_addStyle === 'function') {
    GM_addStyle(COMPACT_CSS);
  } else {
    const style = document.createElement('style');
    style.id = 'infa-di-compact-style';
    style.textContent = COMPACT_CSS;
    (document.head || document.documentElement).appendChild(style);
  }

  // Sync sidebar & shared font changes across tabs
  window.addEventListener('storage', (ev) => {
    if (ev.key === STORAGE_KEYS.sidebarMode) {
      const { sidebarMode } = getSavedState();
      applySidebarMode(sidebarMode);
      syncSidebarToggle(sidebarMode);
    } else if (
      ev.key === STORAGE_KEYS.preset ||
      ev.key === STORAGE_KEYS.size ||
      ev.key === STORAGE_KEYS.custom
    ) {
      const { presetId, fontSize, customFont } = getSavedState();
      applyFontSettings(presetId, fontSize, customFont);
      scheduleMyJobsAutoFit(120);
    }
  });

  /* ==========================================================================
     3. UI Controls: [Full | Icon | Hidden] Toggle, Aa Font Switcher, 0ms Tooltips
     ========================================================================== */

  const syncSidebarToggle = (mode) => {
    const toggle = document.getElementById('infa-di-sidebar-toggle');
    if (!toggle) return;
    for (const btn of toggle.querySelectorAll('button[data-mode]')) {
      btn.setAttribute('aria-pressed', String(btn.dataset.mode === mode));
    }
  };

  const ensureNavLinkTooltips = () => {
    const links = document.querySelectorAll('.d-shell__nav .d-shell__nav__links__link');
    for (const link of links) {
      const lbl = link.querySelector('.d-shell__nav__links__link__label');
      const txt =
        (lbl && lbl.textContent ? lbl.textContent.trim() : '') ||
        (link.getAttribute('aria-label') || '').trim();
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
      instantTooltipEl = document.getElementById('infa-di-instant-tooltip');
      if (!instantTooltipEl && document.body) {
        instantTooltipEl = document.createElement('div');
        instantTooltipEl.id = 'infa-di-instant-tooltip';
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
    const mode = document.documentElement.dataset.infaDiSidebar || 'full';
    const lbl = link.querySelector('.d-shell__nav__links__link__label');
    const text =
      link.dataset.infaTooltip ||
      (lbl && lbl.textContent ? lbl.textContent.trim() : '') ||
      (link.getAttribute('aria-label') || '').trim();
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
    const top = Math.max(
      4,
      Math.min(rect.top + (rect.height - tipRect.height) / 2, window.innerHeight - tipRect.height - 4)
    );
    tip.style.left = `${Math.round(left)}px`;
    tip.style.top = `${Math.round(top)}px`;
  };

  const bindInstantTooltips = () => {
    if (window.__infaDiInstantTooltipBound) return;
    window.__infaDiInstantTooltipBound = true;

    document.addEventListener(
      'pointerover',
      (ev) => {
        const link =
          ev.target && ev.target.closest
            ? ev.target.closest('.d-shell__nav .d-shell__nav__links__link')
            : null;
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
        const related =
          ev.relatedTarget && ev.relatedTarget.closest
            ? ev.relatedTarget.closest('.d-shell__nav .d-shell__nav__links__link')
            : null;
        if (related !== instantTooltipTarget) hideInstantTooltip();
      },
      true
    );

    document.addEventListener('pointerdown', hideInstantTooltip, true);
    window.addEventListener('scroll', hideInstantTooltip, true);
    window.addEventListener('blur', hideInstantTooltip);
  };

  const mountHeaderControls = () => {
    const headerMain = document.querySelector('.d-shell__header__main');
    if (!headerMain) return;
    const btnGroup = headerMain.querySelector('.d-shell__header__button-group');
    const state = getSavedState();

    // 1. 3-Way [Full | Icon | Hidden] Sidebar Toggle
    if (!document.getElementById('infa-di-sidebar-toggle-wrap')) {
      const wrap = document.createElement('div');
      wrap.id = 'infa-di-sidebar-toggle-wrap';
      wrap.title = 'Switch left navigation sidebar: Full (152px), Icon rail (44px), or Hidden (0px)';

      const toggle = document.createElement('div');
      toggle.id = 'infa-di-sidebar-toggle';
      toggle.setAttribute('role', 'group');
      toggle.setAttribute('aria-label', 'Left navigation sidebar mode');

      for (const m of [
        { id: 'full', label: 'Full', title: 'Full compact left menu (152px)' },
        { id: 'icon', label: 'Icon', title: 'Icon-only rail (44px)' },
        { id: 'hidden', label: 'Hidden', title: 'Hide left menu (0px / full width)' },
      ]) {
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
          scheduleMyJobsAutoFit(100);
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

    // 2. Shared Aa Font-Face & Size Switcher right before Organization in top bar
    if (!document.getElementById('infa-di-font-switcher')) {
      const fsWrap = document.createElement('div');
      fsWrap.id = 'infa-di-font-switcher';
      fsWrap.title = 'Font face and size (shared with Monitor scripts)';

      const label = document.createElement('span');
      label.className = 'infa-fs-label';
      label.textContent = 'Aa';

      const fontSelect = document.createElement('select');
      fontSelect.setAttribute('aria-label', 'Font face');
      for (const group of FONT_GROUPS) {
        const og = document.createElement('optgroup');
        og.label = group.label;
        for (const item of group.items) {
          const opt = document.createElement('option');
          opt.value = item.id;
          opt.textContent =
            item.id === 'custom' && state.customFont ? `Custom (${state.customFont})` : item.name;
          og.appendChild(opt);
        }
        fontSelect.appendChild(og);
      }
      fontSelect.value = PRESET_MAP.has(state.presetId) ? state.presetId : 'ibm-plex-sans';

      const sizeSelect = document.createElement('select');
      sizeSelect.setAttribute('aria-label', 'Font size');
      for (const sz of FONT_SIZES) {
        const opt = document.createElement('option');
        opt.value = sz;
        opt.textContent = sz;
        sizeSelect.appendChild(opt);
      }
      sizeSelect.value = FONT_SIZES.includes(state.fontSize) ? state.fontSize : '12.5px';

      let lastValid = fontSelect.value;
      fontSelect.addEventListener('change', () => {
        const nextId = fontSelect.value;
        let nextCustom = getSavedState().customFont;
        if (nextId === 'custom') {
          const entered = window.prompt('Enter any locally installed font family name:', nextCustom || 'Cantarell');
          if (!entered || !entered.trim()) {
            fontSelect.value = lastValid;
            return;
          }
          nextCustom = entered.trim();
          try {
            localStorage.setItem(STORAGE_KEYS.custom, nextCustom);
          } catch {
            // ignore
          }
          const cOpt = fontSelect.querySelector('option[value="custom"]');
          if (cOpt) cOpt.textContent = `Custom (${nextCustom})`;
        }
        lastValid = nextId;
        try {
          localStorage.setItem(STORAGE_KEYS.preset, nextId);
        } catch {
          // ignore
        }
        applyFontSettings(nextId, sizeSelect.value, nextCustom);
        scheduleMyJobsAutoFit(150);
      });

      sizeSelect.addEventListener('change', () => {
        const nextSize = sizeSelect.value;
        try {
          localStorage.setItem(STORAGE_KEYS.size, nextSize);
        } catch {
          // ignore
        }
        applyFontSettings(fontSelect.value, nextSize, getSavedState().customFont);
        scheduleMyJobsAutoFit(120);
      });

      fsWrap.appendChild(label);
      fsWrap.appendChild(fontSelect);
      fsWrap.appendChild(sizeSelect);

      const orgContainer = btnGroup && btnGroup.querySelector('.shell__header__org_container');
      if (orgContainer && orgContainer.parentNode) {
        orgContainer.parentNode.insertBefore(fsWrap, orgContainer);
      } else if (btnGroup && btnGroup.parentNode === headerMain) {
        headerMain.insertBefore(fsWrap, btnGroup);
      } else {
        headerMain.appendChild(fsWrap);
      }
    }
  };

  const SOURCE_CONTROL_LOGS_URL =
    `${window.location.origin}/cloudUI/products/monitor/main/sourceControlLogs`;
  const SOURCE_CONTROL_WINDOW_NAME = 'infa_di_source_control_logs';
  let sourceControlWin = null;

  const openOrReuseSourceControlLogs = () => {
    // 1. If we already hold an open same-origin handle, focus without redundant reload when still on Source Control Logs
    if (sourceControlWin && !sourceControlWin.closed) {
      try {
        if (!/\/sourceControlLogs(?:\/|\?|$)/i.test(sourceControlWin.location.pathname)) {
          sourceControlWin.location.href = SOURCE_CONTROL_LOGS_URL;
        }
        sourceControlWin.focus();
        return;
      } catch {
        // Fall through to named window.open
      }
    }

    // 2. Named target opens a new tab on first click and reuses that same tab across reloads
    sourceControlWin = window.open(SOURCE_CONTROL_LOGS_URL, SOURCE_CONTROL_WINDOW_NAME);
    if (sourceControlWin) {
      sourceControlWin.focus();
    }
  };

  const mountSourceControlLogsLink = () => {
    if (document.getElementById('infa-di-source-control-logs-item')) return;
    const navList = document.querySelector(
      '.d-shell__nav .d-shell__nav__links_group > ul.d-shell__nav__links:not(.d-shell__nav__links--temporary)'
    );
    if (!navList) return;

    const li = document.createElement('li');
    li.id = 'infa-di-source-control-logs-item';

    const a = document.createElement('a');
    a.className = 'd-shell__nav__links__link';
    a.href = SOURCE_CONTROL_LOGS_URL;
    a.target = SOURCE_CONTROL_WINDOW_NAME;
    a.setAttribute('aria-label', 'Source Control Logs');
    a.dataset.infaTooltip = 'Source Control Logs';
    a.style.textDecoration = 'none';
    a.style.color = 'inherit';

    a.addEventListener('click', (e) => {
      // Let Ctrl/Cmd/Shift/middle-click follow native browser behavior if user explicitly wants a separate tab
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      openOrReuseSourceControlLogs();
    });

    const iconSpan = document.createElement('span');
    iconSpan.className = 'd-shell__nav__links__link__icon';
    // Crisp 16x16 diamond Git-branch icon matching Monitor's Source Control Logs icon
    iconSpan.innerHTML =
      '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M8 1.4L14.6 8 8 14.6 1.4 8 8 1.4z"/>' +
      '<circle cx="6.5" cy="5.6" r="1.05" fill="currentColor" stroke="none"/>' +
      '<circle cx="6.5" cy="10.4" r="1.05" fill="currentColor" stroke="none"/>' +
      '<circle cx="10.2" cy="8" r="1.05" fill="currentColor" stroke="none"/>' +
      '<line x1="6.5" y1="6.4" x2="6.5" y2="9.6"/>' +
      '<path d="M6.5 7.2c0 0.8 1.1 0.8 2.8 0.8"/>' +
      '</svg>';

    const labelSpan = document.createElement('span');
    labelSpan.className = 'd-shell__nav__links__link__label';
    labelSpan.textContent = 'Source Control Logs';

    a.appendChild(iconSpan);
    a.appendChild(labelSpan);
    li.appendChild(a);
    navList.appendChild(li);
  };

  /* ==========================================================================
     4. My Jobs (Symphony jqxGrid) Dynamic Monitor-Style Column Auto-Sizing
     ========================================================================== */

  const MYJOBS_SHRINK_COLS = new Set([
    'subtasks',
    'startTime',
    'endTime',
    'duration',
    'rowsProcessed',
    'successRows',
    'errorRows',
    'runtimeEnvName',
    'startedBy',
    'assetType',
    'status',
  ]);

  const MYJOBS_FLUID_WEIGHTS = {
    instanceName: 3.0,
    errorMessage: 2.5,
    assetName: 2.0,
    location: 1.2,
  };

  let myJobsFitTimer = null;
  let myJobsManuallyResized = false;
  let myJobsApplyingWidths = false;
  let myJobsResizeObserver = null;
  const boundJqxGrids = new WeakSet();
  let measureCtx = null;

  const measureTextPx = (text, font) => {
    if (!measureCtx) {
      const c = document.createElement('canvas');
      measureCtx = c.getContext('2d');
    }
    if (!measureCtx) return text.length * 7;
    measureCtx.font = font;
    return Math.ceil(measureCtx.measureText(text).width);
  };

  const autoFitMyJobsGrid = () => {
    if (myJobsManuallyResized || myJobsApplyingWidths) return;
    const gridEl = document.querySelector('#MyJobs .infaTableInner .jqx-grid');
    const innerEl = document.querySelector('#MyJobs .infaTableInner');
    const jq = window.jQuery || window.$;
    if (!gridEl || !innerEl || !jq) return;

    const $grid = jq(gridEl);
    const data = $grid.data('jqxGrid');
    const inst = data && data.instance;
    if (!inst || !inst.columns || !Array.isArray(inst.columns.records)) return;

    const availW = Math.floor(innerEl.getBoundingClientRect().width);
    const availH = Math.floor(innerEl.getBoundingClientRect().height);
    if (availW < 300 || availH < 80) return;

    const visibleCols = inst.columns.records.filter((c) => c && !c.hidden && c.datafield);
    if (!visibleCols.length) return;

    const cs = getComputedStyle(gridEl);
    const fontFamily = cs.fontFamily || 'sans-serif';
    const fontSizePx = parseFloat(cs.fontSize) || 12;
    const bodyFont = `400 ${fontSizePx}px ${fontFamily}`;
    const headerFont = `600 ${Math.max(10.5, fontSizePx - 0.5)}px ${fontFamily}`;

    // Gather current rendered cell texts per column
    const rows = Array.from(gridEl.querySelectorAll('[role="row"]'));
    const allCols = inst.columns.records;
    const maxSampleW = new Map();

    for (const col of visibleCols) {
      const headerTxt = (col.text || col.datafield || '').trim();
      const sortPad = col.datafield === 'startTime' || col.datafield === 'endTime' ? 18 : 8;
      maxSampleW.set(col.datafield, measureTextPx(headerTxt, headerFont) + 16 + sortPad);
    }

    for (const row of rows) {
      const cells = row.querySelectorAll('[role="gridcell"]');
      for (let i = 0; i < cells.length && i < allCols.length; i++) {
        const col = allCols[i];
        if (!col || col.hidden || !col.datafield) continue;
        const cell = cells[i];
        if (cell.style.display === 'none') continue;
        const txt = (cell.textContent || '').trim();
        if (!txt) continue;
        const iconPad = col.datafield === 'status' || col.datafield === 'instanceName' ? 24 : 0;
        const w = measureTextPx(txt, bodyFont) + 18 + iconPad;
        if (w > (maxSampleW.get(col.datafield) || 0)) {
          maxSampleW.set(col.datafield, w);
        }
      }
    }

    const widths = new Map();
    let usedW = 0;
    const fluidCols = [];

    for (const col of visibleCols) {
      const field = col.datafield;
      const sample = maxSampleW.get(field) || 80;
      if (MYJOBS_SHRINK_COLS.has(field)) {
        const minW = field === 'subtasks' ? 68 : field === 'status' ? 78 : 74;
        const target = Math.max(minW, Math.min(sample + 6, 220));
        widths.set(field, target);
        usedW += target;
      } else {
        fluidCols.push(col);
      }
    }

    const remaining = Math.max(0, availW - usedW);
    if (fluidCols.length) {
      let totalWeight = 0;
      for (const col of fluidCols) {
        totalWeight += MYJOBS_FLUID_WEIGHTS[col.datafield] || 1.0;
      }
      let assignedFluid = 0;
      for (let i = 0; i < fluidCols.length; i++) {
        const col = fluidCols[i];
        const field = col.datafield;
        const weight = MYJOBS_FLUID_WEIGHTS[field] || 1.0;
        const w =
          i === fluidCols.length - 1
            ? Math.max(120, remaining - assignedFluid)
            : Math.max(120, Math.floor((remaining * weight) / totalWeight));
        widths.set(field, w);
        assignedFluid += w;
      }
    }

    myJobsApplyingWidths = true;
    try {
      $grid.jqxGrid('beginupdate');
      $grid.jqxGrid({
        width: availW,
        height: availH,
        columnsheight: 28,
        rowsheight: 28,
      });

      for (const col of visibleCols) {
        const field = col.datafield;
        const targetW = widths.get(field);
        if (!targetW) continue;
        // Clear jQWidgets internal _width="auto" flag so explicit pixel width takes effect
        col._width = null;
        col._percentagewidth = null;
        const lookedUp = typeof inst._getcolumn === 'function' ? inst._getcolumn(field) : null;
        if (lookedUp) {
          lookedUp._width = null;
          lookedUp._percentagewidth = null;
        }
        $grid.jqxGrid('setcolumnproperty', field, 'width', targetW);
      }
      $grid.jqxGrid('endupdate');
    } catch {
      // ignore transient grid states during SPA mount/unmount
    } finally {
      myJobsApplyingWidths = false;
    }
  };

  const scheduleMyJobsAutoFit = (delay = 80) => {
    if (myJobsFitTimer) clearTimeout(myJobsFitTimer);
    myJobsFitTimer = setTimeout(() => {
      myJobsFitTimer = null;
      autoFitMyJobsGrid();
    }, delay);
  };

  const bindMyJobsGrid = () => {
    const gridEl = document.querySelector('#MyJobs .infaTableInner .jqx-grid');
    const innerEl = document.querySelector('#MyJobs .infaTableInner');
    if (!gridEl || !innerEl || boundJqxGrids.has(gridEl)) return;
    boundJqxGrids.add(gridEl);
    myJobsManuallyResized = false;

    const jq = window.jQuery || window.$;
    if (jq) {
      const $grid = jq(gridEl);
      $grid.on('bindingcomplete pagechanged sort filter', () => {
        processDatesSubtree(document.getElementById('MyJobs') || document.body);
        scheduleMyJobsAutoFit(60);
      });
      $grid.on('columnresized', () => {
        if (!myJobsApplyingWidths) myJobsManuallyResized = true;
      });
    }

    if (myJobsResizeObserver) myJobsResizeObserver.disconnect();
    if (typeof ResizeObserver === 'function') {
      myJobsResizeObserver = new ResizeObserver(() => scheduleMyJobsAutoFit(80));
      myJobsResizeObserver.observe(innerEl);
    }

    scheduleMyJobsAutoFit(120);
  };

  /* ==========================================================================
     5. 24-Hour Dot Date/Time Formatter (YYYY.MM.DD HH:MM, matching Monitor)
     ========================================================================== */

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

  const DATE_SKIP_TAGS = new Set([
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
  const RE_TIME_12H = /\b(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)\b/gi;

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
    out = out.replace(RE_TIME_12H, (match, hour, min, sec, meridiem) => {
      const hh = to24Hour(hour, meridiem);
      if (hh === null) return match;
      return `${hh}:${min}${sec ? `:${sec}` : ''}`;
    });
    return out;
  };

  const shouldSkipDateEl = (el) => {
    if (!el || el.nodeType !== Node.ELEMENT_NODE) return true;
    if (DATE_SKIP_TAGS.has(el.tagName) || el.isContentEditable) return true;
    return Boolean(
      el.closest &&
        el.closest(
          'script, style, noscript, textarea, input, select, code, pre, [contenteditable="true"], [contenteditable=""], #infa-di-font-switcher, #infa-di-sidebar-toggle-wrap, #infa-di-instant-tooltip'
        )
    );
  };

  const processDateTextNode = (node) => {
    if (!node || node.nodeType !== Node.TEXT_NODE) return;
    if (shouldSkipDateEl(node.parentElement)) return;
    const prev = node.nodeValue;
    if (!prev || !prev.trim()) return;
    const next = formatDateTimeString(prev);
    if (next !== prev) node.nodeValue = next;
  };

  const processDatesSubtree = (root) => {
    if (!root) return;
    if (root.nodeType === Node.TEXT_NODE) {
      processDateTextNode(root);
      return;
    }
    if (root.nodeType !== Node.ELEMENT_NODE && root.nodeType !== Node.DOCUMENT_NODE) return;
    if (root.nodeType === Node.ELEMENT_NODE && shouldSkipDateEl(root)) return;

    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        return shouldSkipDateEl(node.parentElement)
          ? NodeFilter.FILTER_REJECT
          : NodeFilter.FILTER_ACCEPT;
      },
    });
    let cur;
    while ((cur = walker.nextNode())) processDateTextNode(cur);
  };

  const boot = () => {
    if (!document.body) return;
    mountHeaderControls();
    mountSourceControlLogsLink();
    ensureNavLinkTooltips();
    bindInstantTooltips();
    bindMyJobsGrid();
    processDatesSubtree(document.body);

    const observer = new MutationObserver((mutations) => {
      mountHeaderControls();
      mountSourceControlLogsLink();
      bindMyJobsGrid();
      let navUpdated = false;
      for (const m of mutations) {
        if (m.type === 'characterData') {
          processDateTextNode(m.target);
        } else if (m.type === 'childList' && m.addedNodes.length) {
          navUpdated = true;
          for (const added of m.addedNodes) {
            processDatesSubtree(added);
          }
        }
      }
      if (navUpdated) ensureNavLinkTooltips();
      observer.takeRecords();
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
    });
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})();
