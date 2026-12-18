# getanim : récupérer une animation web et l'intégrer à ton projet

Skill pour [Claude Code](https://claude.com/claude-code). Tu lui donnes l'URL d'une page et, si tu veux, l'animation qui t'intéresse. Il analyse la page (GSAP / ScrollTrigger, curseur, Lenis, Webflow, Framer, particules WebGL…), écrit un prompt détaillé avec les valeurs mesurées dans `prompt-animation/`, puis te propose de l'intégrer directement à ton projet.

```
/getanim https://exemple.com
/getanim https://exemple.com le curseur magnétique du hero
/getanim https://exemple.com la section cartes qui se retournent au scroll
```

Le skill recrée le **comportement et le style** à partir de mesures. Il ne copie ni le code, ni les textes, ni les images, ni la marque du site analysé.

## Ce qu'il fait

1. **Capture** la page dans un navigateur piloté par Claude et lance le script `analyse-page.js`.
2. **Lit le comportement réel** : déclencheurs ScrollTrigger, tweens, lissage du curseur, interactions Webflow, ressorts Framer, réglages des particules.
3. **Écrit le prompt** dans `prompt-animation/<site>-<effet>.md` (le dossier est créé s'il n'existe pas, et un fichier existant n'est jamais écrasé : `-v2`, `-v3`…).
4. **Te pose trois questions** : intégrer maintenant ? à quel endroit du projet (emplacements réels proposés) ? avec quels images, textes ou couleurs ?
5. **Intègre** l'animation, installe les dépendances manquantes, lance build et lint, et note dans le fichier prompt où elle a été placée.

## Prérequis

- Claude Code.
- Un outil navigateur accessible à Claude : [Claude in Chrome](https://claude.com/chrome), le navigateur intégré de l'app Claude, ou un serveur MCP Playwright. Sans navigateur, le skill te demandera de coller toi-même le résultat du script dans la console de ton navigateur.

## Installation

### Option 1 : en plugin (une commande)

Dans Claude Code :

```
/plugin marketplace add EtrozTaCapte/getanim-skill
/plugin install getanim@getanim-skill
```

Redémarre Claude Code si besoin. Le skill s'appelle alors `/getanim:getanim` (les skills de plugin portent le nom du plugin en préfixe). Claude le déclenche aussi tout seul quand tu lui demandes de récupérer une animation depuis une URL.

Mise à jour : `/plugin marketplace update getanim-skill`.

### Option 2 : installation manuelle (commande `/getanim`)

Copie le dossier `skills/getanim/` dans tes skills personnels :

```bash
git clone https://github.com/EtrozTaCapte/getanim-skill.git
mkdir -p ~/.claude/skills
cp -r getanim-skill/skills/getanim ~/.claude/skills/
```

Tu dois obtenir :

```
~/.claude/skills/getanim/
├── SKILL.md
└── analyse-page.js
```

Pour l'installer dans un seul projet, copie le dossier dans `.claude/skills/getanim/` à la racine du projet.

### Option 3 : dans l'app Claude (claude.ai / desktop)

Zippe le dossier `skills/getanim/` puis importe le zip dans les réglages de Claude, section **Skills**. Le zip doit contenir le dossier `getanim/` avec `SKILL.md` et `analyse-page.js` dedans.

## Contenu du dépôt

```
.claude-plugin/
├── plugin.json        # manifeste du plugin
└── marketplace.json   # permet /plugin marketplace add EtrozTaCapte/getanim-skill
skills/getanim/
├── SKILL.md           # instructions du skill
└── analyse-page.js    # script d'analyse injecté dans la page
```

## Utiliser le script seul

`analyse-page.js` marche aussi sans Claude. Colle-le dans la console DevTools de la page à analyser (après chargement complet) puis lance :

```js
await analysePage()                         // analyse générale (scroll + souris)
await analysePage({ scrollProbe: false })   // section plein écran sans scroll
await analyseParticles()                    // canvas / WebGL / particules
```

Le résultat est un objet JSON, copié dans le presse-papier quand c'est possible.
