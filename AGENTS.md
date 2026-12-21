# AGENTS.md

Guidance for coding agents working in this repository. Humans: see
[CONTRIBUTING.md](CONTRIBUTING.md), the same rules apply.

- **Stack:** Astro (static output), React islands, Tailwind CSS v4, Paraglide
  for i18n. Package manager: Bun. `bun dev` serves on port 10002.
- **Check:** `bun run build` must pass. There are no tests.
- **Locales:** `en` (source) and `fr`, compiled by the Paraglide Vite plugin
  with the `url` strategy: `/` is English, `/fr/` is French. `src/pages/fr/`
  re-exports or mirrors the English pages, and `src/middleware.ts` sets the
  locale per prerendered page.
- **Docs prose is not in messages:** each page under `src/pages/docs/` has a
  translated copy under `src/pages/fr/docs/` with the same markup. Edit both.
  Only the layout chrome (`src/layouts/DocsLayout.astro`) uses messages.
- **Messages:** `messages/<locale>.json`. No hard-coded user-facing string.
  Never call `m.*()` at module top level: both locales render from one module
  evaluation.
- **Production:** nginx (`nginx/default.conf`) serves `dist/`. It redirects
  French browsers from the English pages to `/fr/...` unless the language
  select recorded a choice in the `PARAGLIDE_LOCALE` cookie. `astro dev` has
  no such redirect. The CSP lives in that file too.
- **Deploy:** merging to `main` builds `ghcr.io/rawtoh-io/rawtoh-web`, applies
  `deploy/k8s` to the `rawtoh` namespace and restarts `deployment/web`. Keep
  the `app.kubernetes.io/part-of: rawtoh` label: the Deployment's selector
  cannot change.
