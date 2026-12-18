---
name: getanim
description: Captures an animation or the style of a web page (/getanim followed by the URL and an optional note on which effect), writes it up as a prompt in prompt-animation/, then offers to integrate it into the current project.
---

# /getanim: URL → animation prompt → integration

Usage: `/getanim <url> [note on the animation you want]`
Examples: `/getanim https://example.com` · `/getanim https://example.com the magnetic cursor in the hero` · `/getanim https://example.com the section where cards flip on scroll`

Ground rule: recreate the **behaviour and the style** from measured values. Never copy the source site's minified code, copy, images, logos or brand. The prompt describes formulas in words and numbers.

Talk to the user in their own language.

## Step 0: read the call

- Extract the URL (required) and the note (optional). Without a URL, ask for one and stop.
- Without a note, analyse the whole page, then ask the user which animation to keep (step 3).

## Step 1: capture the page

1. Open the URL with whatever browser tool is available (Claude in Chrome, the built-in browser, Playwright…). With no browser, say so in one line and offer the user to paste the script's output from their own console.
2. Wait for the intro to finish (2 to 4 s) and take a screenshot of the initial state.
3. Load the `analyse-page.js` script (look in this order: this skill's folder, next to this `SKILL.md`; then `~/.claude/skills/getanim/analyse-page.js`; then `./analyse-page.js` in the project). If it cannot be found, ask the user for it. Inject its content into the page, then run:
   - `await analysePage()` in general;
   - `await analysePage({ scrollProbe: false })` for a full-screen section with no scroll;
   - `await analyseParticles()` as well if `libs.canvas` shows a full-screen canvas (WebGL, particles).
   Before returning the JSON, strip `scripts` and any URL with query parameters (browser tool output can be blocked otherwise).
4. If a note was given, focus on the matching section (visible text, selector, position): scroll to it and measure it again.

## Step 2: read the real behaviour

Follow this grid:

- **Global GSAP** → `scrollTriggers` (start/end, scrub, pin, snap, targets, props) and `gsapTweens` give the exact values.
- **Bundled GSAP (Next/Vite)** → search the JS chunks for a unique visible text from the section (`fetch` the `script[src]` files, `indexOf`), read the constants, easings and formulas so you can describe them.
- **Cursor**: `jsKeywordHits.pointermove/mousemove > 0` + non-empty `mouseReactive` = mouse effect. `smoothed: true` = lerp/inertia (`x += (target − x) * k`, k 0.05–0.25) or `gsap.quickTo`. A fixed `pointer-events:none` element < 100 px, often with `mix-blend-mode: difference` = custom cursor. Confirm with the real mouse (the tool's hover): at rest, during, 1 s after.
- **Webflow** (`libs.webflowIX`) → `Webflow.require('ix2').store.getState().ixData` (events + actionLists). "While scrolling" = timeline of duration 100 + scrubbed ScrollTrigger (80 % smoothing ≈ `scrub: 0.8`). Easings: inOutQuad/Cubic/Quart, outCubic = power2.inOut / power3.inOut / power4.inOut / power3.out.
- **Framer** (`libs.framerSite`) → the `#__framer__appearAnimationsContent` JSON for the intro (initial/animate/transition, springs). Scroll reveals: record `opacity:0; translateY` before, sample every 50 ms during. Spring 500/60/1 ≈ 60 % of the remaining distance per 50 ms. `matrix3d` → rotateX + perspective (−1/m34). Tickers = linear WAAPI.
- **Particles / WebGL** → `analyseParticles()`: `tunables` (internal settings panel) first, `Float32Array` buffer size, radius (Gaussian σ), strength, return (spring or exponential smoothing), `gl_PointSize` rendering.
- **Lenis**: `lenis` class on `<html>` (read `window.lenis.options` if available, otherwise `lerp: 0.1`). `animation-timeline` in CSS = native scroll-driven animation.
- Screenshots: initial state, during the interaction, after.

## Step 3: choose the animation

If no note was given and the page has several notable effects, list 2 to 5 of them (one line each) and ask which one to capture (or "all", one prompt per effect). With a note, go straight to step 4.

## Step 4: write the prompt in `prompt-animation/`

1. At the root of the current project, create the `prompt-animation/` folder if it does not exist.
2. Precise kebab-case file name: `<domain-without-tld>-<effect>.md`, e.g. `stelladomo-hero-parallax.md`, `ennisz-cursor-particles.md`. If the file already exists, add `-v2`, `-v3`… and never overwrite.
3. File content:

```
# Animation prompt: <effect in one sentence>

> Analysed from <domain> on <date>. Describes the behaviour and style with measured values;
> reuses none of the source's code, copy or images.

## What we found
<libs, targeted section, mechanisms spotted, 5 to 10 bullets>

## Prompt to paste into Claude Code

Create a client React component `<Name>` (adapt to the project's framework): <effect from the user's point of view>.
Follow the project's conventions (Tailwind if present, folders, aliases).
Libraries: <GSAP / ScrollTrigger / Lenis / Framer Motion / custom rAF> — <role of each>.

## Data / props
## Layout              (dimensions, grids, spacing in px, measured breakpoints)
## Scroll animations   (per trigger: element, start/end, scrub/pin, from→to, ease, duration)
## Cursor interactions (events, lerp, radius/strength, falloff, custom cursor, magnet, parallax)
## Intro / states      (timeline: t, target, from→to, duration, ease, stagger)
## Style               (fonts role + weight + sizes, hex colours, radius, shadows, blur, gradients)
## Accessibility / performance  (prefers-reduced-motion, no setState per frame, cleanup of listeners/rAF/ScrollTrigger, gsap.context()/useGSAP, touch)

## Raw measured values
<sorted excerpt of the useful JSON for checking, with no URLs and no copied source code>
```

Remove every empty section. Every value is a measured number, not an adjective.

## Step 5: offer integration (questions for the user)

Before asking, take a quick look at the project: `package.json` (framework; GSAP, Framer Motion, Lenis, Tailwind already installed?), components folder, existing pages/routes, sections of the home page.

Ask the questions one at a time (with a multiple-choice question tool if available), following this structure:

1. **Integrate now?** "The prompt is in `prompt-animation/<file>.md`. Do you want me to integrate it into the project now?" Options: Yes / No, just keep the prompt. If No: stop and give the file path.
2. **Where?** Offer real locations found in the project, e.g. "Replace the hero in `app/page.tsx`", "New section after `<Features />`", "New page `/demo/<name>`", "Other (specify)". Mention any dependencies to install.
3. **Content?** "Do you have specific images, copy or colours to use? Put them in Other and send your images." Options: Use placeholders / Reuse the section's existing content / Other (copy, colours, images). Images the user sends are copied into the project's assets folder (`public/` or equivalent) with clean names.

## Step 6: integrate

1. Install missing dependencies with the project's package manager (npm/pnpm/yarn/bun according to the lockfile).
2. Create the component following the prompt file and the project's conventions, with the content the user provided (never the source site's).
3. Wire it in at the chosen location.
4. Run build + lint (and the dev server if possible for a screenshot). Fix any errors.
5. Append a line at the bottom of the prompt file: `Integrated on <date> in <component path> (<location>)`.
6. Summarise: prompt file, component created, location, dependencies added, what is still approximate (estimated values and why).
