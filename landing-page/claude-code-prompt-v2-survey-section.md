# Claude Code prompt: landing page v2 (survey section and copy changes)

Copy everything below the line into Claude Code, run from the InfluHunt project folder.

---

Update the logged-out landing page in `src/pages/Landing.jsx` to match the revised design. Keep everything not listed here exactly as it is now (nav, hero, CTA band, footer, fonts, `brand-` colour tokens, responsive behaviour). Do not touch other pages. Measurements are at 1440px wide.

## 1. Hero talent card (skip any part that is already done)

- Delete the decorative peach circle behind the white talent card (the absolutely positioned `bg-brand-peach` element that peeks past the card's right edge). The card must have a clean right edge.
- "View profile" is no longer a link: render it as a `<span>`, not focusable, no hover or pointer cursor. Keep its colour (`brand-rust`), 14px size, weight 700 and underline, so it looks like the mockup.

## 2. "How InfluHunt works" cards

- Left (navy) card eyebrow: change `FOR ESTABLISHED INFLUENCERS` to **`FOR THE OGS`**.
- Right (peach) card eyebrow: change `FOR RISING INFLUENCERS` to **`FOR THE ROOKIES`**.
- Make the step descriptions on the navy card readable: change the `brand-dim` token in `tailwind.config.js` from `#5B5775` to **`#C9C3E6`** (same as `brand-haze`). Nothing else changes in these cards.

## 3. Replace "Find help for every part of your channel"

Remove the whole categories section (the heading, the 8 tiles, the `CATEGORIES` array, the `CategoryTile` component, and the `ArrowRight` import if nothing else uses it). In its place, same position (between "How InfluHunt works" and the dark CTA band, ~80px top margin), add a new section:

### 3.1 Heading block
- `<h2>` **`What creators told us`**: same style as the other section headings (38px, weight 800, letter-spacing -0.025em, `brand-navy`).
- 12px gap, subtitle: **`Insights from our survey of influencers and creative talent across India.`** 17px, weight 500, `brand-slate`.
- 32px gap to the stat cards.

### 3.2 Three stat cards
Three equal cards in a row, 16px gap, all the same height. Each card: white, 1px `brand-border`, radius 16px, a **4px `brand-orange` top border** (the orange strip follows the card's rounded top corners), padding 32px 28px 36px.

Inside each card, top to bottom:
- Big number: 56px, weight 800, letter-spacing -0.03em, line-height 1, `brand-navy`.
- 20px gap, title: 19px, weight 700, `brand-navy`.
- 12px gap, description: 16px, line-height 26px, weight 500, `brand-slate`.

Copy, verbatim (keep the capital R in "Rookies"):

| Number | Title | Description |
|---|---|---|
| `69%` | `see real value in InfluHunt` | `of respondents rated the platform 4 or 5 out of 5 for usefulness.` |
| `55%` | `can't find the right help` | `of growing creators have never sought help, simply because they didn't know where to look.` |
| `58%` | `of Rookies are held back` | `by low pay or not knowing where creator roles are posted.` |

Keep this copy in a `SURVEY_STATS` array at the top of the file.

### 3.3 Survey call-out bar
- 24px below the cards. Full container width, background `brand-lilac` (#F1EDFF), radius 16px, padding 16px 20px 16px 22px, flex row, space-between, vertically centred. No border.
- Left text: **`Are you a creator, or aspiring to be one? Add your voice to our survey.`** 16px, weight 500, `brand-navy`.
- Right button: **`Fill out the form`**, `brand-navy` background, white text, 16px weight 700, height 44px, padding 0 22px, pill, hover opacity 90%.
- The button is an external link to the survey form: `<a href={SURVEY_URL} target="_blank" rel="noopener noreferrer">`. Define `const SURVEY_URL = 'https://example.com/survey' // TODO: replace with the real survey form link` at the top of the file.

### 3.4 Source line
- 28px below the bar: **`Source: InfluHunt creator survey, November to December 2026.`** 13px, weight 500, `brand-slate`.

Keep the existing ~72px gap between this section and the dark CTA band.

### 3.5 Responsive
- 768px and up: 3 cards in a row.
- Below 768px: cards stack in one column (16px gap); big number 48px.
- Below 640px: the call-out bar stacks: text on top, button below it (left-aligned, 12px gap), padding 20px.
- No horizontal scroll at 375px.

## 4. Done when

1. A 1440px screenshot of `/` (logged out) shows, in order: nav, hero, "How InfluHunt works" (with "FOR THE OGS" / "FOR THE ROOKIES" and light step text on the navy card), "What creators told us" with three orange-topped stat cards, the lilac survey bar, the source line, the dark CTA band, and the footer.
2. No orange shape shows behind the hero's white card, and "View profile" is not clickable.
3. "Fill out the form" opens `SURVEY_URL` in a new tab.
4. `npm run build` passes, and the page works at 375px.

Tell me which values you had to estimate.
