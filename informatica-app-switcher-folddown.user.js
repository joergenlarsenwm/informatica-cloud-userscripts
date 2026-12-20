// ==UserScript==
// @name         Informatica Cloud - Compact Fold-Down App Switcher (All Services)
// @namespace    informatica-monitor-wide
// @version      1.1.0
// @description  Replaces Informatica Cloud's giant modal App Switcher across ALL modules/services with a sleek compact fold-down dropdown menu anchored beneath the header switcher, collapses cleanly on re-click or outside click, highlights the active service, and makes Data Integration always land on the Explore tab (explore/allProjects).
// @author       madder
// @match        https://*.informaticacloud.com/*
// @grant        GM_addStyle
// @run-at       document-start
// ==/UserScript==

(() => {
  'use strict';

  // Run only in top-level Informatica Cloud shell windows (skip nested iframes)
  if (window.self !== window.top) return;

  /* ==========================================================================
     1. Compact Fold-Down App Switcher CSS (Works Across All IDMC Modules)
     ========================================================================== */

  const CSS = `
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

  /* Compact fold-down menu anchored directly underneath the header product button */
  .app-switcher-dialog {
    position: fixed !important;
    top: var(--infa-switcher-top, 56px) !important;
    left: var(--infa-switcher-left, 122px) !important;
    right: auto !important;
    bottom: auto !important;
    width: 276px !important;
    min-width: 250px !important;
    max-width: 300px !important;
    height: auto !important;
    max-height: calc(100vh - var(--infa-switcher-top, 56px) - 12px) !important;
    margin: 0 !important;
    padding: 0 !important;
    border-radius: 8px !important;
    background-color: rgba(255, 255, 255, 0.96) !important;
    border: 1px solid rgba(15, 23, 42, 0.14) !important;
    box-shadow: 0 12px 32px rgba(0, 12, 36, 0.22), 0 2px 6px rgba(0, 0, 0, 0.08) !important;
    overflow: hidden !important;
    animation: none !important;
  }

  /* Automatically adopts frosted glass if paired with the Monitor v8/v9 wallpaper theme */
  html[data-infa-bg="on"]:not([data-infa-frost="none"]) .app-switcher-dialog {
    background-color: rgba(255, 255, 255, 0.78) !important;
    backdrop-filter: blur(20px) saturate(180%) !important;
    -webkit-backdrop-filter: blur(20px) saturate(180%) !important;
    border: 1px solid rgba(255, 255, 255, 0.6) !important;
  }

  .app-switcher-dialog .d-dialog__layers__main {
    width: 100% !important;
    height: auto !important;
    max-height: calc(100vh - var(--infa-switcher-top, 56px) - 12px) !important;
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
    max-height: calc(100vh - var(--infa-switcher-top, 56px) - 52px) !important;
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
    transition: none !important;
  }

  .app-switcher-dialog a.app-switcher-card:hover,
  .app-switcher-dialog a.app-switcher-card:focus-visible {
    background-color: rgba(10, 79, 199, 0.12) !important;
    outline: none !important;
  }

  /* Highlight whichever Informatica Cloud service/module is currently active */
  .app-switcher-dialog a.app-switcher-card[data-infa-current="true"] {
    background-color: rgba(10, 79, 199, 0.09) !important;
  }

  .app-switcher-dialog a.app-switcher-card[data-infa-current="true"] .app-switcher-card__title__text {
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
    transition: none !important;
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
  `;

  if (typeof GM_addStyle === 'function') {
    GM_addStyle(CSS);
  } else {
    const style = document.createElement('style');
    style.id = 'infa-app-switcher-folddown-style';
    style.textContent = CSS;
    (document.head || document.documentElement).appendChild(style);
  }

  /* ==========================================================================
     2. Dynamic Positioning, Click-to-Collapse & Data Integration Redirect
     ========================================================================== */

  const DI_ALL_PROJECTS_URL =
    `${window.location.origin}/diUI/products/integrationDesign/main/explore/allProjects`;

  const getProductTrigger = () =>
    document.querySelector(
      'button.shell__header__product, button[data-testid="shell-header-product"]'
    );

  const positionAppSwitcher = () => {
    const trigger = getProductTrigger();
    const header = document.querySelector('.d-shell__header, header.d-shell__header');
    if (!trigger) return;
    const tR = trigger.getBoundingClientRect();
    const hR = header ? header.getBoundingClientRect() : tR;
    const top = Math.max(36, Math.round(hR.bottom + 2));
    const left = Math.max(8, Math.min(Math.round(tR.left - 8), window.innerWidth - 290));
    document.documentElement.style.setProperty('--infa-switcher-top', `${top}px`);
    document.documentElement.style.setProperty('--infa-switcher-left', `${left}px`);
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
      new KeyboardEvent('keydown', {
        key: 'Escape',
        code: 'Escape',
        keyCode: 27,
        bubbles: true,
        cancelable: true,
      })
    );
  };

  const isDataIntegrationCard = (card) => {
    if (!card || !card.matches('a.app-switcher-card')) return false;
    const aria = (card.getAttribute('aria-label') || '').trim();
    if (aria === 'Data Integration') return true;
    const titleEl = card.querySelector('.app-switcher-card__title__text');
    return Boolean(titleEl && (titleEl.textContent || '').trim() === 'Data Integration');
  };

  const patchAppSwitcher = () => {
    const dialog = document.querySelector('.app-switcher-dialog');
    if (!dialog) return;

    positionAppSwitcher();

    // Highlight whichever module/service is currently open
    const trigger = getProductTrigger();
    const currentName =
      (trigger && (trigger.getAttribute('aria-label') || trigger.textContent || '').trim()) || '';

    for (const card of dialog.querySelectorAll('a.app-switcher-card')) {
      const label = (card.getAttribute('aria-label') || '').trim();
      const isCurrent = Boolean(currentName && label && label.toLowerCase() === currentName.toLowerCase());
      if (isCurrent) {
        card.dataset.infaCurrent = 'true';
      } else if (card.dataset.infaCurrent) {
        delete card.dataset.infaCurrent;
      }

      // Redirect Data Integration directly to Explore -> All Projects
      if (isDataIntegrationCard(card) && card.getAttribute('href') !== DI_ALL_PROJECTS_URL) {
        card.setAttribute('href', DI_ALL_PROJECTS_URL);
      }
    }
  };

  const bindListeners = () => {
    if (window.__infaAppSwitcherBound) return;
    window.__infaAppSwitcherBound = true;

    document.addEventListener(
      'click',
      (e) => {
        if (!e.isTrusted) return;

        // 1. Clicking trigger again OR clicking anywhere outside collapses the dropdown
        const openDialog = document.querySelector('.app-switcher-dialog');
        if (openDialog) {
          const insideDialog =
            e.target && e.target.closest && e.target.closest('.app-switcher-dialog');
          if (!insideDialog) {
            e.preventDefault();
            e.stopImmediatePropagation();
            closeAppSwitcher(openDialog);
            return;
          }
        }

        // 2. Opening the dropdown -> anchor immediately under current service trigger
        if (
          e.target &&
          e.target.closest &&
          e.target.closest('button.shell__header__product, button[data-testid="shell-header-product"]')
        ) {
          positionAppSwitcher();
          return;
        }

        // 3. Data Integration -> Explore / All Projects (preserves pin/favorite & info buttons)
        const card =
          e.target && e.target.closest
            ? e.target.closest('.app-switcher-dialog a.app-switcher-card')
            : null;
        if (!isDataIntegrationCard(card)) return;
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

    // Middle-click (auxclick) support on Data Integration card -> open Explore in new tab
    document.addEventListener(
      'auxclick',
      (e) => {
        if (!e.isTrusted || e.button !== 1) return;
        const card =
          e.target && e.target.closest
            ? e.target.closest('.app-switcher-dialog a.app-switcher-card')
            : null;
        if (!isDataIntegrationCard(card)) return;
        if (e.target.closest('.app-switcher-card__service-button, .app-switcher-card__info-wrapper')) {
          return;
        }
        e.preventDefault();
        e.stopImmediatePropagation();
        window.open(DI_ALL_PROJECTS_URL, '_blank', 'noopener');
      },
      true
    );

    window.addEventListener('resize', () => {
      if (document.querySelector('.app-switcher-dialog')) {
        positionAppSwitcher();
      }
    });
  };

  const boot = () => {
    if (!document.body) return;
    bindListeners();
    patchAppSwitcher();

    const observer = new MutationObserver((mutations) => {
      for (const m of mutations) {
        if (m.type === 'childList' && m.addedNodes.length) {
          if (document.querySelector('.app-switcher-dialog')) {
            patchAppSwitcher();
            break;
          }
        }
      }
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
    });
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})();
