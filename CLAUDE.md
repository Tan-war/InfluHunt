# InfluHunt — Applicant App

InfluHunt is a job search app for creator and artistic roles (YouTube, Instagram, editing, design).
Applicants browse opportunities posted by creators and brands, view details, and apply.
This is the APPLICANT side only.

## Tech stack

- React, Vite, Tailwind CSS, React Router, Lucide icons (JavaScript, not TypeScript).
- No backend yet; data comes from local mock files (`src/data/`) and browser localStorage.
- All localStorage access goes through `src/lib/storage.js` (try/catch wrapped). Signed in = session flag set; creating a profile also signs in. Sign out clears only the session.

## Design rules

- Font: system font stack (-apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", Roboto, sans-serif).
- Page background #F5F5F7. Cards white. Main text #1D1D1F. Secondary text #6E6E73. Borders #D2D2D7.
- Accent colour #0071E3, used only for primary buttons and links.
- Cards have 16px rounded corners, inputs 12px, buttons fully rounded (pill shape).
- Content in a centred column, max width 960px, with at least 24px side padding. Exception: the top bar spans the full page width (24px side padding).
- One primary action per screen.
- Transitions 200ms ease. No bounce, no flashing.
- Works at 375px width with no horizontal scrolling.
- Friendly empty-state sentence whenever a list is empty.

Tailwind tokens for these live in `tailwind.config.js`: `bg-page`, `text-ink`, `text-muted`, `border-line`, `bg-accent`/`text-accent`, `rounded-card`, `rounded-input`, `max-w-content`.

Exception, the brand look: the landing page (`/`), the sign-in page (`/login`, full screen with no nav), the Find opportunities page (`/find`), the job details page (`/jobs/:id`), the applicant profile page (`/profile`), the recruiter public page (`/recruiters/:id`), the recruiter profile form (`/recruiter/onboarding`, `/recruiter/profile`), My job listings (`/recruiter/jobs`, with drafts from the `job_drafts` table), View applicants (`/recruiter/jobs/:id/applicants`), Post an opportunity / Edit job (`/recruiter/jobs/new`, `/recruiter/jobs/:id/edit`) Find talent (`/recruiter/talent`, with bookmarks in the `saved_candidates` table), the applicant profile for recruiters (`/recruiter/candidates/:userId`), Messages (`/chat`) and Notifications (`/notifications`) use a navy/orange brand style instead of the rules above: Plus Jakarta Sans (`font-brand`), the `brand-*` colour tokens, and a full-width layout with a 1184px content container. Shared pieces live in `src/components/brand/` (`brandStyles.js`, `Logo.jsx`, `BrandNav.jsx`, `BrandAvatar.jsx`); brand form styles (inputs, pills, fields, sections) are in `src/components/brand/brandForm.jsx`. All other pages still use the system font and the Apple-style tokens above.

## Screen sizes (brand pages)

- Phones (below 768px): 56px top bar, a labelled tab bar at the bottom (`brand/TabBar.jsx`), 16px side padding, 44px touch targets. Pages one level down get a back bar instead of the logo (`brand/BackBar.jsx`). Pop-ups and filters are sheets from the bottom (`Modal.jsx`, `BottomSheet.jsx`). Logged-out visitors get a menu button (`BrandNav.jsx`).
- Tablets (768 to 1199px, `md:`): text links in the top bar, 24px side padding, two-column cards, centred pop-ups.
- Web (1200px and up, `web:`): the original layout. Changes for phones and tablets must leave it as it is.
- Long text: names and job titles wrap in full; tags stay on one line and end in "…" at the card's edge (`max-w-full` on the tag, `truncate` on its text). Check new screens at 320px wide.
- Pop-ups use `Modal.jsx` with `modalText`, `modalButtons`, `modalOutline` and `modalNavy` from `brandStyles.js`.

## Working rule

Build only the screen asked for in each step. Do not add features that were not asked for.
