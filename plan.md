# Pixel-Perfect React/Vite Rebuild Plan

Goal: rebuild the existing static Maquina do Tempo funnel as a real React + Vite app, with the exported HTML as the source of truth. No iframe, no serving old HTML as pages, no approximation.

## Start Clean

This repository may already contain an incomplete/bad React/Vite implementation from a previous attempt. Treat that implementation as disposable.

Before rebuilding, remove these generated files/folders if they exist:

- `src/`
- `public/`
- `dist/`
- `node_modules/`
- `index.html`
- `package.json`
- `package-lock.json`
- `postcss.config.js`
- `tailwind.config.ts`
- `tsconfig.json`
- `tsconfig.node.json`
- `vite.config.ts`
- `vite.config.js`
- `vite.config.d.ts`
- `*.tsbuildinfo`

Do not remove these source/reference folders:

- `01-landing/`
- `02-quiz-1/`
- `02-quiz-2/`
- `02-quiz-3/`
- `03-lead-collection/`
- `04-checkout/`
- `04-checkout-2/`

Also keep:

- `plan.md`
- `.git/`
- `.vercel/` if deployment linkage is needed
- helper scripts unless explicitly told to remove them

After cleanup, create the React/Vite app fresh from the legacy HTML source files. Do not try to patch or preserve the previous React components.

## Rules

- Keep legacy folders untouched: `01-landing`, `02-quiz-1`, `02-quiz-2`, `02-quiz-3`, `03-lead-collection`, `04-checkout`, `04-checkout-2`.
- Use the original HTML files as the exact reference.
- Use the original assets from each folder or copy them into `public/assets/funnel/...`.
- Do not skip repeated testimonials, cards, FAQ items, banners, forms, footers, payment panels, or visual decorations.
- Do not simplify sections unless explicitly approved.
- Build one page at a time and verify before moving on.

## Setup

1. Create a root React + Vite + TypeScript app.
2. Add Tailwind or plain CSS modules, but preserve exact exported styling values where practical.
3. Add React Router routes:
   - `/`
   - `/quiz`
   - `/quiz/estilo`
   - `/quiz/criando`
   - `/lead`
   - `/checkout`
   - `/checkout/2`
4. Add legacy redirects:
   - `/01-landing/index.html` to `/`
   - `/02-quiz-1/index.html` to `/quiz`
   - `/02-quiz-2/index.html` to `/quiz/estilo`
   - `/02-quiz-3/index.html` to `/quiz/criando`
   - `/03-lead-collection/index.html` to `/lead`
   - `/04-checkout/index.html` to `/checkout`
   - `/04-checkout-2/index.html` to `/checkout/2`
5. Update `vercel.json` for Vite SPA rewrites to `/index.html`.

## Implementation Workflow

### 1. Landing Page First

Source: `01-landing/index.html`.

Extract the full page section order and port every section into React:

- header/nav
- promo banner
- hero
- rating pill
- hero image grid/carousel
- `Visto em` logos
- process/how-it-works section
- theme/gallery sections
- comparison/before-after
- all testimonial sections
- all review cards/carousels
- CTA discount block
- FAQ accordion
- footer

Do not move to other pages until landing matches visually.

### 2. Upload Page

Source: `02-quiz-1/index.html`.

Port:

- compact centered quiz shell
- logo header
- rating pill
- headline/subheadline
- upload dropzone
- file restrictions copy
- security note
- disabled/enabled continue button
- footer links

Implement file validation:

- `.jpg`, `.jpeg`, `.png`, `.heic`, `.heif`
- max 25 MB

### 3. Style Picker

Source: `02-quiz-2/index.html`.

Port:

- full grid of style cards
- selected state
- labels over images
- `200+` message
- security note
- continue button
- footer

### 4. Generation Page

Source: `02-quiz-3/index.html`.

Port:

- headline/subheadline
- testimonial/review carousel/cards
- uploaded image preview
- loading overlay
- circular progress indicator
- `Criando...` text

Implement mock timed progress and redirect to `/lead`.

### 5. Lead Page

Source: `03-lead-collection/index.html`.

Port:

- headline
- blurred selected portrait preview
- email prompt
- checklist benefits
- email input
- validation error state
- security note
- submit button
- footer

Store email in React state/localStorage.

### 6. Checkout Page

Source: `04-checkout/index.html`.

Port all sections:

- countdown/discount banner
- hero checkout headline
- image collage
- benefits
- coupon card
- pricing plan cards
- testimonials
- order summary
- payment method block
- card input placeholders/panel
- security notes
- FAQ
- footer

CTA routes to `/checkout/2`.

### 7. Checkout Step 2

Source: `04-checkout-2/index.html`.

Port same visual structure as original.

Final CTA should show placeholder payment action only; no real processor yet.

## State Architecture

- Add `FunnelContext`.
- Persist to localStorage under a versioned key, e.g. `maquina-do-tempo:funnel:v1`.
- Store:
  - uploaded file metadata
  - selected style
  - mock generation result
  - email
  - selected plan
- Direct visits should render gracefully.

## Generation Service Boundary

Add:

```ts
startGeneration({ photo, styleId, email }) => Promise<GenerationResult>
```

Keep it mocked for now, shaped so it can later call Supabase Edge Functions.

## Verification

For each page before moving on:

1. Run `npm run build`.
2. Run `npm run preview`.
3. Open original static page and React route side by side.
4. Compare at:
   - mobile width: 390px
   - desktop width: 1440px
5. Check:
   - section count
   - section order
   - all images present
   - all testimonial cards present
   - typography scale
   - spacing
   - colors
   - CTA placement
   - mobile layout
6. Fix differences before continuing.

## Acceptance Criteria

- No iframe.
- No route serves old HTML directly.
- All pages are React components.
- All visible sections from the original export are present.
- Legacy folders remain untouched.
- `npm run build` passes.
- Clean routes and legacy redirects work.
- Landing page includes every testimonial/review block from the original, not a sample subset.
- Checkout includes the actual multi-section layout and payment panel, not a simplified checkout.
