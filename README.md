# getanim: capture a web animation and drop it into your project

A skill for [Claude Code](https://claude.com/claude-code). Give it a page URL and, optionally, the animation you are after. It analyses the page (GSAP / ScrollTrigger, cursor effects, Lenis, Webflow, Framer, WebGL particles…), writes a detailed prompt with measured values into `prompt-animation/`, then offers to integrate it straight into your project.

```
/getanim https://example.com
/getanim https://example.com the magnetic cursor in the hero
/getanim https://example.com the section where cards flip on scroll
```

The skill recreates the **behaviour and the style** from measurements. It never copies the analysed site's code, copy, images or brand.

## What it does

1. **Captures** the page in a browser driven by Claude and runs the `analyse-page.js` script.
2. **Reads the real behaviour**: ScrollTrigger triggers, tweens, cursor smoothing, Webflow interactions, Framer springs, particle settings.
3. **Writes the prompt** to `prompt-animation/<site>-<effect>.md` (the folder is created if needed, and existing files are never overwritten: `-v2`, `-v3`…).
4. **Asks you three questions**: integrate now? where in the project (real locations are suggested)? with which images, copy or colours?
5. **Integrates** the animation, installs missing dependencies, runs build and lint, and notes in the prompt file where it was placed.

## Requirements

- Claude Code.
- A browser tool Claude can use: [Claude in Chrome](https://claude.com/chrome), the Claude app's built-in browser, or a Playwright MCP server. Without a browser, the skill asks you to paste the script's output from your own browser console.

## Installation

### Option 1: as a plugin (one command)

In Claude Code:

```
/plugin marketplace add EtrozTaCapte/getanim-skill
/plugin install getanim@getanim-skill
```

Restart Claude Code if needed. The skill is then available as `/getanim:getanim` (plugin skills are prefixed with the plugin name). Claude also picks it up on its own when you ask it to capture an animation from a URL.

Update: `/plugin marketplace update getanim-skill`.

### Option 2: manual install (`/getanim` command)

Copy the `skills/getanim/` folder into your personal skills:

```bash
git clone https://github.com/EtrozTaCapte/getanim-skill.git
mkdir -p ~/.claude/skills
cp -r getanim-skill/skills/getanim ~/.claude/skills/
```

You should end up with:

```
~/.claude/skills/getanim/
├── SKILL.md
└── analyse-page.js
```

To install it for a single project, copy the folder to `.claude/skills/getanim/` at the project root.

### Option 3: in the Claude app (claude.ai / desktop)

Zip the `skills/getanim/` folder, then upload the zip in Claude's settings, under **Skills**. The zip must contain the `getanim/` folder with `SKILL.md` and `analyse-page.js` inside.

## Repository layout

```
.claude-plugin/
├── plugin.json        # plugin manifest
└── marketplace.json   # enables /plugin marketplace add EtrozTaCapte/getanim-skill
skills/getanim/
├── SKILL.md           # skill instructions
└── analyse-page.js    # analysis script injected into the page
```

## Using the script on its own

`analyse-page.js` also works without Claude. Paste it into the DevTools console of the page you want to analyse (once it has fully loaded), then run:

```js
await analysePage()                         // general analysis (scroll + mouse)
await analysePage({ scrollProbe: false })   // full-screen section with no scroll
await analyseParticles()                    // canvas / WebGL / particles
```

The result is a JSON object, copied to the clipboard when possible.

## License

[MIT](LICENSE)
