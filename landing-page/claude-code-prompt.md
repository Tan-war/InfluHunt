# Claude Code prompt: InfluHunt landing page (from Homepage.png)

Copy everything below the line into Claude Code, run from the InfluHunt project folder.

---

Rebuild the logged-out landing page (`src/pages/Landing.jsx`, route `/`) so it matches the design mockup `Homepage.png` in the project root **as closely as possible**. Open `Homepage.png` and look at it before you start, and compare against it again when you finish. The mockup is 1440px wide; all measurements below are taken at that width.

Build only this page. Do not change any other page, and do not add features that are not described here.

## 1. Ground rules

- Stack stays the same: React 18, Vite, Tailwind CSS 3, React Router 6, Lucide icons, JavaScript (no TypeScript). No new npm packages.
- Keep the existing logic at the top of `Landing.jsx`: while auth is loading show `<Spinner />`, and signed-in users are redirected with `<Navigate to={homeFor(role)} replace />`. The new design is only for logged-out visitors.
- **This page has its own brand look that differs from the rest of the app** (navy and orange instead of the Apple-style blue). That is intentional. Add the new colours as *new* Tailwind tokens with a `brand-` prefix and use them only on this page. Do **not** change the existing `page`, `ink`, `muted`, `line`, `accent` tokens, `src/components/ui.js`, or `TopBar.jsx`.
- All copy below is **verbatim**. Keep the straight apostrophes as typed, the middle dots ` · ` and the square-bracket placeholders like `[Name]` and `[Budget]` exactly as shown.
- Transitions 200ms ease, no bounce. Must work at 375px wide with no horizontal scrolling.

## 2. Layout change in `App.jsx`

Right now every route renders inside `<main className="mx-auto w-full max-w-content px-6 py-10">`. The landing page needs full-width bands (nav bar, dark CTA band, footer), so on `pathname === '/'` render `<Landing />` **outside** that constrained `<main>` (still wrapped in the `ErrorBoundary`). All other routes must behave exactly as before. The global `TopBar` is already hidden on `/`; keep it that way, because the landing page has its own nav.

## 3. Font

The mockup uses a bold geometric sans with tight letter spacing. Use **Plus Jakarta Sans** (weights 400, 500, 600, 700, 800) from Google Fonts: add the `<link rel="preconnect">` and stylesheet `<link>` tags to `index.html`, add a Tailwind font family `brand: ['"Plus Jakarta Sans"', ...existing system stack]`, and apply `font-brand` only on the landing page's root element. The rest of the app keeps the system font.

## 4. Colour tokens (add to `tailwind.config.js` under `colors`)

Hex values were sampled from the PNG.

| Token | Hex | Used for |
|---|---|---|
| `brand-navy` | `#17142E` | Headings, body ink, dark buttons, dark cards, CTA band |
| `brand-orange` | `#FF5A1F` | Orange buttons, logo "Hunt", step number circles on dark card |
| `brand-rust` | `#C2410C` | The word "you", "View profile" link, arrows on category cards |
| `brand-peach` | `#FFB38A` | "Get your first break" card background |
| `brand-bg` | `#F8F7FC` | Page background (very light lavender-white) |
| `brand-lilac` | `#F1EDFF` | Eyebrow pill, skill chips, photo placeholder circle |
| `brand-slate` | `#5B5775` | Secondary/body text on light backgrounds |
| `brand-haze` | `#C9C3E6` | Secondary text on navy (NEW ROLE label, role meta, CTA subtext) |
| `brand-border` | `#EBE9F2` | 1px borders on nav, white cards, category tiles |
| `brand-green` | `#15803D` | "Open to work" text |
| `brand-green-bg` | `#E7F6EC` | "Open to work" chip background |

Other colours: the eyebrow labels on the dark card are `#D1D0D5`; the eyebrow label on the peach card is `#453440`.

## 5. Page container

All content (except full-bleed band backgrounds) sits in a centred container: `max-width: 1184px; padding: 0 24px` (content width 1136px at 1440, left edge at x=152). Page background `brand-bg`.

## 6. Sections, top to bottom

### 6.1 Nav bar (full width)
- White background, height 76px, 1px bottom border `brand-border`. Content inside the page container, logo left, links right, vertically centred.
- **Logo** (left): an infinity-style mark (two joined loops, about 30×16px: left loop `brand-navy`, right loop `brand-orange`), then 10px gap, then the wordmark **Influ**Hunt at 24px, weight 800, tight tracking (-0.02em): "Influ" in `brand-navy`, "Hunt" in `brand-orange`. Build the mark as a small inline SVG component `LogoMark` (two overlapping/connected rounded loops drawn with a ~3px stroke) so it can be reused larger in the CTA band and smaller in the footer. Logo links to `/`.
- **Right side**, items 24px apart: text links `How it works`, `Find talent`, `Find work` (15px, weight 600, `brand-navy`, hover opacity 70%), then a **Log in** pill button: `brand-navy` background, white text, 16px weight 700, height 44px, padding 0 24px, fully rounded.
- Links: `How it works` scrolls smoothly to the `#how-it-works` section; `Find talent` goes to `loginPath('/recruiter/talent', 'recruiter')`; `Find work` goes to `/find`; `Log in` goes to `/login`.
- Below 768px: hide the three text links, keep logo and Log in.

### 6.2 Hero
Two columns at ≥1024px: left column about 570px wide, right column 440px wide aligned to the right edge of the container. Top padding ~72px below the nav, bottom padding ~72px.

**Left column**
1. Eyebrow pill: `For influencers at every stage`, 13px weight 600 `brand-navy`, background `brand-lilac`, height 28px, padding 0 12px, fully rounded, inline-block.
2. 24px gap, then the H1 over three lines at desktop:
   `Established or` / `brand new, there's` / `a place for you.`
   Size 64px, line-height 1.05 (≈67px), weight 800, letter-spacing -0.035em, `brand-navy`. The word **`you`** is `brand-rust`; the full stop after it stays navy. Let it wrap naturally (max-width ~600px) instead of hard-coding `<br>`s, but check the line breaks match the mockup at 1440.
3. 28px gap, paragraph (max-width ~560px, 19px, line-height 30px, weight 500, `brand-slate`):
   `Where influencers grow together. Established influencers find editors, managers and collaborators. Rising influencers find their first real break.`
4. 28px gap, two pill buttons 12px apart, height 48px, padding 0 24px, 16px weight 700:
   - `I'm building a team`: `brand-navy` background, white text. Links to `loginPath('/recruiter/onboarding', 'recruiter')`.
   - `I'm looking for work`: `brand-orange` background, `brand-navy` text. Links to `/find`.
   Hover: opacity 90%.

**Right column** (two stacked preview cards, purely decorative, not clickable except "View profile"). Vertically, the top of the first card lines up with the H1's first line (~55px below the eyebrow pill).
1. **Talent card**: white, width 440px, 1px `brand-border` border, radius 16px, padding 20px.
   - Row: a 48px circle `brand-lilac` with the word `Photo` centred (12px, `brand-slate`), then 12px gap, then two lines: `[Name]` (16px weight 700 navy) and `Video editor · Reels and Shorts` (14px weight 500 `brand-slate`).
   - 16px gap, chips row (8px apart): `Premiere Pro`, `Captions`. Chip: `brand-lilac` bg, `brand-navy` text, 13px weight 600, height 30px, padding 0 12px, fully rounded.
   - 14px gap, bottom row with space-between: left chip `Open to work` (`brand-green-bg` bg, `brand-green` text, 13px weight 600, same chip shape); right link `View profile` (14px weight 700, `brand-rust`, underlined) linking to `/find`.
   - Decoration: a soft `brand-peach` circle (~120px, 60% opacity) sitting *behind* the card so only a thin sliver peeks out past its right edge, around the chips row. Keep it subtle; hide it below 1024px.
2. **Role card**: 16px below the talent card, width 400px, right-aligned (so it is indented 40px from the talent card's left edge), `brand-navy` background, radius 16px, padding 20px.
   - `NEW ROLE`: 13px weight 700, uppercase, letter-spacing 0.08em, `brand-haze`.
   - 8px gap, `Thumbnail designer for a travel channel`: 19px weight 700, white, line-height 24px (wraps to two lines).
   - 10px gap, `Remote · Part-time · [Budget]`: 14px weight 500, `brand-haze`.

Below 1024px: single column; the two cards go under the buttons, full width (max 440px), the role card no longer indented.

### 6.3 "How InfluHunt works" (`id="how-it-works"`)
- Heading `How InfluHunt works`: 38px weight 800, letter-spacing -0.025em, navy. ~40px below it, the cards.
- Two equal cards side by side, 24px gap, radius 24px, padding 44px 40px 40px, both stretch to the same height.

**Left card**: background `brand-navy`.
- Eyebrow `FOR ESTABLISHED INFLUENCERS`: 13px weight 700, uppercase, letter-spacing 0.08em, `#D1D0D5`.
- 20px gap, title `Build your team`: 30px weight 800, white, letter-spacing -0.02em.
- 24px gap, three steps, 24px apart. Each step: a 36px circle (`brand-orange` background, `brand-navy` number, 15px weight 800) then 16px gap, then a title (19px weight 700, white) and description (15px, line-height 24px, weight 500, `brand-slate`, max-width ~400px):
  1. `Post a role` / `Describe the help you need, from editing to channel management.`
  2. `Meet talent` / `Browse profiles that lead with real work samples.`
  3. `Hire and grow` / `Work together, leave reviews, and keep your best people close.`
- 28px gap, button `Post a role`: `brand-orange` bg, `brand-navy` text, 16px weight 700, height 48px, padding 0 24px, pill. Links to `loginPath('/recruiter/jobs/new', 'recruiter')`.

**Right card**: background `brand-peach`. Same structure and spacing.
- Eyebrow `FOR RISING INFLUENCERS` in `#453440`.
- Title `Get your first break` in `brand-navy`.
- Step circles: `brand-navy` background, white number. Titles navy, descriptions 15px weight 500 `brand-navy`:
  1. `Show your work` / `Build a profile around what you have made, not your follower count.`
  2. `Apply to real roles` / `Work with influencers you already watch and admire.`
  3. `Grow together` / `Earn references and badges, and move from first gig to core team.`
- Button `Create your profile`: `brand-navy` bg, white text, same size. Links to `loginPath('/profile', 'applicant')`.
- Pin both buttons to the bottom of their cards so they line up horizontally.

Accessibility note: the step descriptions on the navy card are low contrast in the mockup (`#5B5775` on `#17142E`). Match the mockup, but keep that colour in one place (e.g. a `brand-dim` token) so it is easy to lighten later.

Below 768px: cards stack, full width, padding 28px 24px, title 26px.

### 6.4 "Find help for every part of your channel"
- ~80px top margin. Heading `Find help for every part of your channel`: 38px weight 800, letter-spacing -0.025em, navy. 28px gap to the grid.
- Grid of 8 tiles, 4 columns, 16px gap; each row's tiles have equal height (min 66px). Tile: white, 1px `brand-border`, radius 16px, padding 0 22px, flex row with space-between, label left (18px weight 600 navy, may wrap to two lines), and a right arrow `→` in `brand-rust` on the right (use Lucide `ArrowRight` 18px, stroke 2.25). Hover: border becomes `brand-navy` and the arrow moves 3px right (200ms).
- Tiles in order: `Video editing`, `Thumbnail design`, `Scriptwriting`, `Channel management`, `Brand deals`, `Photography`, `Community management`, `Collabs`.
- Each tile links to `/find`.
- Responsive: 4 columns ≥1024px, 2 columns from 480px to 1023px, 1 column below 480px.

### 6.5 CTA band (full width)
- ~72px top margin. Full-bleed `brand-navy` background, 1px `#D0CFD8` line on top edge, height ~198px (padding ~72px 0). Content in the page container.
- Left group: a large `LogoMark` (~64×36px) with the left loop **white** and right loop `brand-orange`, 24px gap, then:
  - `Where influencers grow together.`: 34px weight 800, white, letter-spacing -0.025em.
  - 6px gap, `Join free, whether you are hiring or getting started.`: 17px weight 500, `brand-haze`.
- Right: button `Join InfluHunt`, `brand-orange` bg, `brand-navy` text, 17px weight 700, height 48px, padding 0 24px, pill. Links to `/login`.
- Below 768px: stack vertically, left-aligned, button below the text; logo mark above the heading.

### 6.6 Footer
- `brand-bg` background, padding ~28px 0 48px, content in the page container, space-between, vertically centred.
- Left: small logo (mark ~22px wide + wordmark 18px weight 800, same navy/orange split).
- Right: `Made in India for influencers everywhere.`, 14px weight 500, `brand-slate`.
- Below 640px: stack, left-aligned, 12px gap.

## 7. Responsive summary

| Width | Changes |
|---|---|
| ≥1024px | As the mockup |
| 768 to 1023px | Hero single column (cards under the buttons); H1 52px; categories 2 columns |
| <768px | Nav text links hidden; H1 40px (line-height 1.1); section headings 30px; how-it-works cards stacked; CTA band stacked |
| <480px | Hero buttons full width, stacked with 12px gap; categories 1 column |

## 8. Code structure

- Keep it in `src/pages/Landing.jsx`. Put small pieces in the same file as local components: `LogoMark`, `Logo`, `HeroCards`, `StepList`, `CategoryTile`. Keep the copy in small arrays at the top of the file (`STEPS_ESTABLISHED`, `STEPS_RISING`, `CATEGORIES`) so text is easy to edit.
- Use `<Link>` from React Router for internal links, and real `<a href="#how-it-works">` for the anchor (add `scroll-behavior: smooth` on `html` or scroll in an onClick).
- Semantic HTML: `<header>`, `<nav>`, `<main>` sections with `<h1>` once and `<h2>` for section headings, `<footer>`. Decorative cards get `aria-hidden` where they are not meaningful, but "View profile" stays focusable. Visible focus rings (2px `brand-orange` outline, 2px offset) on all links and buttons.

## 9. Done when

1. `npm run build` passes with no warnings about the landing page.
2. Running `npm run dev` logged out at `/`, a 1440px-wide screenshot looks the same as `Homepage.png`: same sections in the same order, same copy word for word, same colours, and the H1 breaks into the same three lines.
3. At 375px there is no horizontal scroll and nothing overlaps.
4. Signed-in users still get redirected away from `/`, and every other page looks exactly as before.

Tell me which values you had to estimate or adjust, if any.
