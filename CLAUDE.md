# Claude Code Instructions for MolViewer

## Package Manager
This project uses **pnpm** (not npm or yarn).

- Install dependencies: `pnpm install`
- Add a package: `pnpm add <package>`
- Add dev dependency: `pnpm add -D <package>`
- Run scripts: `pnpm run <script>` or `pnpm <script>`

## Project Overview
MolViewer is a molecular visualization application built with:
- React 19
- TypeScript
- Three.js / React Three Fiber
- Zustand (state management) + zundo (undo/redo)
- Vite (build tool)

## Key Directories
- `src/components/ui/` - UI components (SequenceViewer, ContextMenu, Toolbar, etc.)
- `src/components/viewer/` - 3D viewer components (Labels3D, etc.)
- `src/components/representations/` - Molecular representations
- `src/store/moleculeStore.ts` - Main Zustand store with temporal middleware
- `src/hooks/` - Custom React hooks

## Build Commands
- `pnpm dev` - Start development server (port 3000)
- `pnpm build` - Production build (also generates static pages, sitemaps and social cards)
- `pnpm preview` - Preview production build
- `pnpm pages:dev` - Pages Functions over the dev server; `pnpm pages:preview` - Functions over `dist/`
- `pnpm test:run` - Unit tests once (`pnpm test` is watch mode)
- `pnpm mcp:dev` / `pnpm mcp:host` / `pnpm mcp:deploy` / `pnpm package:app` - ChatGPT/Claude app server, local test host, deploy, submission ZIP (see `workers/mcp/README.md`)

## Site / SEO Architecture
- **Landing pages** (`/pdb/:id`, `/af/:id`, `/s/:id`, `/embed/*`, `/compound/cid/:cid`) are Pages Functions in `functions/`. Data comes from `site/upstream/` (RCSB, PDBe, AlphaFold, UniProt), HTML and metadata from `site/render/`, injected into the SPA shell by `site/render/shell.ts`. Unknown IDs return 404. IDs outside `data/popularPdbs.json` / `data/alphafold.json` get `noindex, follow`, and links to them carry `rel="nofollow"` (`site/catalog.ts`).
- **Static pages** (tool pages, `/learn/*`, `/about`, `/compare`, `/collections/*`, `/compounds`, `/compound/:slug`), sitemaps and social cards are generated at build time by `site/build/` (a Vite plugin) from `site/content/` and `data/*.json`. The build fails on broken internal links.
- Visible page text lives in `<section id="page-info">` **outside** `#root` (React would replace anything inside `#root`), between `<!--page-info:start-->`/`<!--page-info:end-->` markers.
- `functions/_middleware.ts` 404s unknown paths (index.html carries a `mv-spa-shell` marker that real pages remove) and sets the CSP header (`site/csp.ts`). There is no CSP `<meta>` tag.
- The address bar follows the loaded scene (`src/hooks/useUrlSync.ts`); the startup load is `src/hooks/useInitialUrlLoad.ts`. Structures are loaded by `src/utils/structureLoader.ts`.
- Curated data (`data/*.json`) is validated by `scripts/validate-ids.ts` and `scripts/validate-compounds.ts`.
- **Social images**: `site/ogImages.ts` picks each page's image and its type/size (square images switch `twitter:card` to `summary`). Cards for curated entries show a molecule picture drawn by `site/moleculeArt.ts` from `data/og-art/*.json`, which `pnpm og:art` fetches and is committed (the build never calls upstream). Run it after adding catalog entries; the validators warn about entries without art. Other PDB IDs use RCSB's image via `functions/api/og/[source]/[id].png.ts`.
- Copy Link adds `?view=` (camera) for a single-structure scene; `useInitialUrlLoad` applies it and the address sync drops it.
- Product events: `src/utils/track.ts` -> `functions/api/event.ts` (Workers Analytics Engine). Schema 3: index1 is a per-tab session id (sessionStorage `mv-session`, started by `public/entry.js` on static pages and `startTrackingSession()` in the app; the widget and MCP use a new id per event); columns in `site/events.ts`; every event also carries the session's running totals (samples, real loads, file picker openings, failed loads), which `scripts/query-events.ts --funnel` reads as the max per session because Analytics Engine drops some rows inside busy sessions. Every structure load goes through `startLoad()` in `src/utils/loadTracking.ts` (started, then exactly one of loaded/failed/cancelled, plus rendered); `userInitiated` is required. Opt-out toggle on /privacy (`mv-analytics-off`); `?internal=1` tags the owner's browsers.
- **Chrome WAF rule**: the zone WAF challenges User-Agents claiming unreleased Chrome majors, from max(stable + 3, canary + 2) up.
  - `chrome-waf.yml` rewrites that rule daily from Chromium Dash (`scripts/ci/chrome-waf-threshold.sh`, secret `CLOUDFLARE_WAF_TOKEN`). The rule is found by its ref `chrome-unreleased-versions`; don't edit it by hand.
  - **A failed run is urgent.** The rule then fails closed: Canary and Dev users are challenged 2 to 4 weeks after the last successful run, Beta users 4 to 8 weeks after it, and stable users one to three weeks after Beta. The exact Canary and stable dates are in the rule's description. Failures open a `waf-threshold` issue.
  - The emergency fix is to disable the rule in the dashboard. The daily run keeps a disabled rule disabled (it copies `enabled` and warns in the run summary); turn it back on by hand once runs pass again.
  - The same happens silently if GitHub disables the schedule after 60 days without repo activity. Re-enable it in the Actions tab, or disable the rule.

## ChatGPT / Claude App (MCP)
- **Server**: separate Worker in `workers/mcp/` at `https://mcp.molviewer.bio/mcp` (this URL is permanent once submitted to OpenAI). Tools reuse `site/upstream/*`; the catalog search uses `data/*.json`.
- **Widget**: `src/widget/` is a second Vite build (`vite.widget.config.ts`) into `dist/widget/v1/`, loaded cross-origin by the host's sandboxed iframe. It talks to the host through `@modelcontextprotocol/ext-apps` first and `window.openai` only as a fallback. No New Relic in the widget.
- **Contract** between server and widget: `site/appContract.ts` (`_meta["molviewer/widget"]` payload, `ui://molviewer/viewer-v1.html`). Breaking changes bump `-v1` in the URI and the asset path together.
- **AlphaFold confidence** colors use AlphaFold DB's four pLDDT bands (`src/colors/domains/plddt.ts`) for models named `AF-*`, in the app and on the site.
- Compound lookups in the app refuse Chemical Weapons Convention Schedule 1 agents (`workers/mcp/src/safety.ts`).

## CSS Rules
- **Never use hardcoded color values** (e.g., `rgba(88, 166, 255, 0.15)`). Always use CSS custom properties from `src/index.css` (`--accent-color`, `--bg-primary`, etc.). For transparency, use `color-mix(in srgb, var(--accent-color) 15%, transparent)`.

## Performance Constraints
This is an **open-source project** with the following constraints:
- **No Web Workers**: Avoid suggesting Web Workers as they add complexity and bundle size for minimal benefit in this use case
- **Prefer simple, maintainable solutions** over complex optimizations
- Focus on algorithmic improvements (resolution, grid size) rather than architectural changes

## E2E Testing
- **Always use Playwright MCP** for e2e tests
- Run tests: `pnpm test:e2e`
- Tests located in `e2e/` directory
- CI (`e2e.yml`, `update-snapshots.yml`) tests the commit's per-deployment address (`<id>.molviewer.pages.dev`, where `<id>` starts Cloudflare's deployment id, not the commit hash), found by `scripts/ci/deployment-url.sh` from the `Cloudflare Pages` check run, not molviewer.bio, whose WAF challenges cloud runner IPs. `e2e/global-setup.ts` checks the target first.

### WebGL Testing Best Practices

Playwright performs "actionability checks" before each action, including a stability check that waits for elements to maintain the same bounding box across animation frames. WebGL canvas constantly repaints at 60fps, causing these checks to hang.

**Key rules:**

1. **Use `force: true` for clicks near WebGL canvas**
   ```typescript
   // BAD - may hang on stability check
   await saveButton.click();

   // GOOD - bypasses stability check
   await saveButton.click({ force: true });
   ```

2. **After a force click, wait for its result**
   Use a waiting assertion (`expect(...).toBeVisible()` and the like). Use `waitForTimeout()` only when nothing on the page shows that the click has taken effect.
   ```typescript
   // GOOD - waits until the click has taken effect
   await button.click({ force: true });
   await expect(panel).toBeVisible();

   // ONLY when nothing visible changes
   await button.click({ force: true });
   await page.waitForTimeout(300); // Allow React state to update
   ```

3. **Check `aria-pressed` for toggle buttons, not `isVisible()`**
   ```typescript
   // BAD - button is always visible, doesn't tell if it's active
   if (await replaceButton.isVisible()) { ... }

   // GOOD - checks actual toggle state
   if ((await replaceButton.getAttribute('aria-pressed')) !== 'true') {
     await replaceButton.click({ force: true });
   }
   ```

4. **DO NOT use `scrollIntoViewIfNeeded()`** - it hangs in headless mode with WebGL
   - `click()` already includes scroll functionality
   - See: https://github.com/microsoft/playwright/issues/18197

### Deprecated Playwright APIs

**NEVER use `networkidle` - it's deprecated.**

Use modern waiting strategies:

```typescript
// ❌ NEVER do this
await page.goto('/page', { waitUntil: 'networkidle' });

// ✅ Use these instead
await page.goto('/page', { waitUntil: 'domcontentloaded' });
await page.goto('/page', { waitUntil: 'load' });

// ✅ Or wait for specific conditions
await page.waitForSelector('[data-testid="content-loaded"]');
await page.waitForLoadState('domcontentloaded');
```

---

# MolViewer Improvement Plan

## Implementation Progress

### COMPLETED
| Priority | Feature | Status | Files Created/Modified |
|----------|---------|--------|------------------------|
| 1 | Sequence Viewer | DONE | `src/components/ui/SequenceViewer/` |
| 2a | Right-Click Context Menu | DONE | `src/components/ui/ContextMenu/` |
| 2b | Collapsible Panel Persistence | DONE | `CollapsibleSection.tsx` + 9 usages |
| 2c | Persistent 3D Labels | DONE | `src/components/viewer/Labels3D/` |
| 2d | Undo/Redo System | DONE | `moleculeStore.ts`, `Toolbar.tsx`, `useKeyboardShortcuts.ts` |
| 3 | Multi-Structure Support | DONE | `moleculeStore.ts`, `StructureList/`, `FileUpload.tsx` |

### REMAINING
| Priority | Feature | Status |
|----------|---------|--------|
| 2e | Touch/Mobile Improvements | Not started |
| 4 | Selection Language | Not started |

---

## Completed Features Detail

### 1. Sequence Viewer (Priority 1)
- Linear sequence display with one-letter amino acid codes
- Secondary structure color bars (helix=#ff69b4, sheet=#ffd700, coil=#808080)
- Bidirectional sync: click residue → highlight in 3D, click atom → scroll sequence
- Multi-chain support with chain selector tabs
- Legend showing SS color meanings

**Files:** `src/components/ui/SequenceViewer/`

### 2a. Right-Click Context Menu
- Actions: Focus, Measure From Here, Add Label, Select Residue, Select Chain
- Viewport boundary detection (menu stays within screen)
- ESC key and click-outside to close

**Files:** `src/components/ui/ContextMenu/`

### 2b. Collapsible Panel Persistence
- `storageKey` prop on `CollapsibleSection`
- State persists to localStorage with `mol3d-collapsed-` prefix
- Applied to all 9 CollapsibleSection usages

**Files:** `src/components/ui/CollapsibleSection.tsx`

### 2c. Persistent 3D Labels
- Labels appear above atoms using `@react-three/drei` Html
- Added via right-click context menu
- Deletable with × button

**Files:** `src/components/viewer/Labels3D/`

### 2d. Undo/Redo System
- Uses `zundo` package (Zustand temporal middleware)
- Keyboard: `Ctrl+Z` (undo), `Ctrl+Y` / `Ctrl+Shift+Z` (redo)
- Toolbar buttons with Undo2/Redo2 icons
- History limit: 50 states

**What's Tracked:**
- `representation` - Ball & Stick, Stick, Spacefill, etc.
- `colorScheme` - CPK, Chain, Residue Type, etc.
- `measurements` - Distance, Angle, Dihedral
- `labels` - 3D labels on atoms
- `surfaceSettings` - Surface opacity, type, visibility
- `componentSettings` - Per-component visibility

**What's NOT Tracked (transient):**
- `hoveredAtom`, `hoverPosition`
- `isLoading`, `error`
- `contextMenu`
- `selectedAtomIndices` (during measurement)

**Files:**
- `src/store/moleculeStore.ts` - temporal middleware, TemporalState, temporalStore export
- `src/components/ui/Toolbar.tsx` - Undo/Redo buttons
- `src/hooks/useKeyboardShortcuts.ts` - Ctrl+Z/Y shortcuts

### 3. Multi-Structure Support
- `Map<string, Structure>` store architecture with `activeStructureId`
- Add/Replace mode toggle in file upload (appears after first structure loaded)
- Structure list panel with visibility toggle and delete per structure
- Per-structure independent representation and color scheme settings
- Overlay vs Side-by-Side layout modes
- 10-structure limit (`MAX_STRUCTURES` constant)
- Full undo/redo integration for structure operations

**Files:**
- `src/store/moleculeStore.ts` - Structure map, actions for add/remove/visibility
- `src/components/ui/StructureList/` - Structure list panel with layout controls
- `src/components/ui/FileUpload.tsx` - Add/Replace mode toggle

---

## Remaining Features

### 2e. Touch/Mobile Improvements
- Test pinch-to-zoom in OrbitControls
- Test two-finger rotate
- Responsive sidebar (drawer on mobile < 768px)
- Larger touch targets
- Gesture hints overlay

### 4. Selection Language
Query-based atom/residue selection like PyMOL/Mol*:
```
chain A                    # All atoms in chain A
resname ALA                # All alanine residues
resid 10-20                # Residues 10-20
within 5 of resid 100      # Within 5Å of residue 100
protein                    # All protein atoms
backbone                   # CA, C, N, O atoms
```

**Files to Create:**
- `src/utils/selectionLanguage/parser.ts`
- `src/utils/selectionLanguage/evaluator.ts`
- `src/components/ui/SelectionInput.tsx`

---

## Current Capabilities

### What MolViewer Does Well
- Modern tech stack (React 19, Three.js, TypeScript)
- Multiple representations (Ball & Stick, Stick, Spacefill, Cartoon, Surfaces)
- Smart color schemes (CPK, Chain, Residue Type, B-factor, Rainbow, Secondary Structure)
- Measurement tools (Distance, Angle, Dihedral)
- Adaptive quality for performance
- Local storage persistence
- Dark/Light theme
- Keyboard shortcuts
- PDB ID lookup from RCSB
- Sequence Viewer with SS annotation
- Right-click context menu
- Persistent 3D labels
- Collapsible panel state persistence
- Undo/Redo system
- Multi-structure support (up to 10 structures, overlay/side-by-side layouts)