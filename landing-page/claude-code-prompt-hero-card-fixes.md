# Claude Code prompt: hero card fixes on the landing page

Copy everything below the line into Claude Code, run from the InfluHunt project folder.

---

Make two small changes to the talent preview card (the white card in the hero's right column) in `src/pages/Landing.jsx`. Change nothing else on the page or in the app.

1. **Remove the orange sliver on the card's right edge.** A peach/orange decorative circle sits behind the white card and peeks out past its right edge. Delete that decorative element completely (the element itself and any classes, wrapper or positioning that exist only for it, such as `relative`/`overflow` added just for it). The white card must have a clean right edge with nothing showing behind it.

2. **Make "View profile" plain text, not a link.** Replace the `<Link>` (or `<a>`) around "View profile" with a `<span>`. Keep its position (right side of the bottom row, next to "Open to work"), its colour (`brand-rust`, #C2410C), size (14px) and weight (700). Remove the underline, the hover style, the focus ring and the pointer cursor, since it is no longer clickable. It should not be reachable with the Tab key.

Done when:
- At 1440px and 375px the white card shows no orange shape anywhere around it.
- Clicking "View profile" does nothing and the mouse cursor stays the default arrow.
- `npm run build` passes and the rest of the landing page looks exactly as before.
