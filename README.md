# Informatica Cloud Userscripts

A collection of modular [Violentmonkey](https://violentmonkey.github.io/) userscripts that modernize and compact the **Informatica Intelligent Data Management Cloud (IDMC)** web interface across Monitor, Data Integration, and all other IDMC services.

## Scripts

| Script | Version | Scope (`@match`) | Highlights |
| --- | --- | --- | --- |
| [`informatica-monitor-v9.user.js`](informatica-monitor-v9.user.js) | `9.1.0` | Monitor & ActiveVOS (`cloudUI/products/monitor/*`, `activevos-central/*`) | High-density compact Monitor UI, dynamic full-width Jobs table with auto-width `Status` & floating hover actions, 3-way collapsible left sidebar (`Full` / `Icon` / `Hidden`) with `0ms` hover tooltips, `Aa` font-face & size switcher, local background image picker + 3-level frosted glass (`None` / `Soft` / `Full`), 24h `YYYY.MM.DD HH:MM` dates, and fold-down app switcher linking Data Integration straight to `explore/allProjects`. |
| [`informatica-app-switcher-folddown.user.js`](informatica-app-switcher-folddown.user.js) | `1.1.0` | All IDMC services (`*.informaticacloud.com/*`) | Replaces the oversized modal App Switcher across every IDMC module with a sleek fold-down dropdown menu anchored under the header switcher, click-to-collapse behavior, active-service highlight, and direct `Data Integration` → `Explore (All Projects)` navigation. Coexists cleanly with Monitor v9. |
| [`informatica-background-frosted-global.user.js`](informatica-background-frosted-global.user.js) | `1.1.0` | All IDMC services (`*.informaticacloud.com/*`) | Extends your local background image and 3-level frosted glass choice (`None` / `Soft` / `Full`) from Monitor to all IDMC modules (Data Integration Explore & My Jobs, Administrator, Application Integration, etc.) via shared same-origin `IndexedDB` and `localStorage` with live cross-tab sync. |
| [`informatica-di-compact.user.js`](informatica-di-compact.user.js) | `1.3.0` | Data Integration (`diUI/products/integrationDesign/*`) | High-density compact Data Integration UI: 3-way collapsible left sidebar (`Full` / `Icon` / `Hidden`) with `0ms` tooltips, `Source Control Logs` shortcut in the left menu (reuses a single named tab), compact Explore (`All Projects`) table, Monitor-style auto-sized `My Jobs` (`MonitorJobs`) grid with floating hover actions, 24h `YYYY.MM.DD HH:MM` dates, and shared `Aa` font switcher synced with Monitor. |
| [`informatica-di-pull-enhanced.user.js`](informatica-di-pull-enhanced.user.js) | `1.0.0` | Data Integration Pull (`diUI/products/integrationDesign/*`) | Enhances the Git Pull wizard (`/main/pull`): defaults **Items Per Page** to `50` (instead of `7`) across all Pull steps and defaults **Pull Method** to *"Only pull modified assets in a commit hash"* without overriding manual changes. |

## Installation (Violentmonkey)

1. Install the **Violentmonkey** browser extension (Chrome / Vivaldi / Edge / Firefox).
2. Open any `.user.js` file in this repository and click **Raw** (or paste its contents into Violentmonkey via **Dashboard → `+` → New**).
3. Save and reload your Informatica Cloud tab.

## Recommended Setup

All 5 scripts are designed to work together without conflicts:
- Install **`informatica-monitor-v9.user.js`** for the Monitor UI and local background/frost controls.
- Install **`informatica-app-switcher-folddown.user.js`** and **`informatica-background-frosted-global.user.js`** to bring the fold-down app menu and background/frosted glass to every IDMC service.
- Install **`informatica-di-compact.user.js`** and **`informatica-di-pull-enhanced.user.js`** for Data Integration compact mode, Monitor-style `My Jobs`, and Pull defaults.

## Notes

- All scripts use generic `https://*.informaticacloud.com/*` `@match` patterns and `window.location.origin` so they work on any IDMC pod without hardcoding organization or region URLs.
- Custom background images are stored locally in your browser's `IndexedDB` (`infa_monitor_v8_assets`) — nothing is uploaded externally.
