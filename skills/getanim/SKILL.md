---
name: getanim
description: Récupère une animation ou le style d'une page web (/getanim suivi de l'URL et d'une précision facultative), l'écrit en prompt dans prompt-animation/, puis propose de l'intégrer au projet.
---

# /getanim : URL → prompt d'animation → intégration

Usage : `/getanim <url> [précision sur l'animation voulue]`
Exemples : `/getanim https://exemple.com` · `/getanim https://exemple.com le curseur magnétique du hero` · `/getanim https://exemple.com la section cartes qui se retournent au scroll`

Règle de fond : on recrée le **comportement et le style** avec des valeurs mesurées. On ne copie jamais le code minifié, les textes, les images, les logos ni la marque du site source. Le prompt décrit les formules avec des mots et des chiffres.

## Étape 0 : lire l'appel

- Extraire l'URL (obligatoire) et la précision (optionnelle). Sans URL, demander l'URL et s'arrêter.
- Si la précision est absente, l'analyse couvre la page entière puis on demande à l'utilisateur quelle animation garder (étape 3).

## Étape 1 : capturer la page

1. Ouvrir l'URL dans l'outil navigateur disponible (Claude in Chrome, navigateur intégré, Playwright…). Sans navigateur, le dire en une ligne et proposer à l'utilisateur de coller lui-même le résultat du script dans la console.
2. Attendre la fin de l'intro (2 à 4 s), faire une capture de l'état initial.
3. Charger le script `analyse-page.js` (chercher dans cet ordre : le dossier de ce skill, à côté de ce `SKILL.md` ; puis `~/.claude/skills/getanim/analyse-page.js` ; puis `./analyse-page.js` du projet). S'il est introuvable, demander à l'utilisateur de le fournir. Injecter son contenu dans la page puis lancer :
   - `await analysePage()` en général ;
   - `await analysePage({ scrollProbe: false })` pour une section plein écran sans scroll ;
   - `await analyseParticles()` en plus si `libs.canvas` montre un canvas plein écran (WebGL, particules).
   Avant de renvoyer le JSON, retirer `scripts` et toute URL avec paramètres (les sorties de l'outil navigateur peuvent être bloquées sinon).
4. Si une précision est donnée, se concentrer sur la section qui correspond (texte visible, sélecteur, position) : scroller jusqu'à elle, et refaire les mesures dessus.

## Étape 2 : lire le comportement réel

Suivre la grille de la méthode :

- **GSAP global** → `scrollTriggers` (start/end, scrub, pin, snap, cibles, props) et `gsapTweens` donnent les valeurs exactes.
- **GSAP en bundle (Next/Vite)** → chercher un texte visible unique de la section dans les chunks JS (`fetch` des `script[src]`, `indexOf`), lire les constantes, easings et formules pour les décrire.
- **Curseur** : `jsKeywordHits.pointermove/mousemove > 0` + `mouseReactive` non vide = effet souris. `smoothed: true` = lerp/inertie (`x += (cible − x) * k`, k 0,05–0,25) ou `gsap.quickTo`. Élément fixe `pointer-events:none` < 100 px, souvent `mix-blend-mode: difference` = curseur custom. Confirmer avec la vraie souris (hover de l'outil) : repos, pendant, 1 s après.
- **Webflow** (`libs.webflowIX`) → `Webflow.require('ix2').store.getState().ixData` (events + actionLists). « While scrolling » = timeline durée 100 + ScrollTrigger scrub (lissage 80 % ≈ `scrub: 0.8`). Easings : inOutQuad/Cubic/Quart, outCubic = power2.inOut / power3.inOut / power4.inOut / power3.out.
- **Framer** (`libs.framerSite`) → JSON `#__framer__appearAnimationsContent` pour l'intro (initial/animate/transition, ressorts). Reveals au scroll : relever `opacity:0; translateY` avant, échantillonner toutes les 50 ms pendant. Ressort 500/60/1 ≈ 60 % du chemin restant par 50 ms. `matrix3d` → rotateX + perspective (−1/m34). Tickers = WAAPI linéaires.
- **Particules / WebGL** → `analyseParticles()` : `tunables` (panneau de réglages interne) en priorité, taille de buffer `Float32Array`, rayon (gaussienne σ), force, retour (ressort ou lissage exponentiel), rendu `gl_PointSize`.
- **Lenis** : classe `lenis` sur `<html>` (lire `window.lenis.options` si dispo, sinon `lerp: 0.1`). `animation-timeline` en CSS = scroll-driven natif.
- Captures : état initial, pendant l'interaction, après.

## Étape 3 : choisir l'animation

Si aucune précision n'a été donnée et que la page contient plusieurs effets notables, lister 2 à 5 effets trouvés (une ligne chacun) et demander lequel récupérer (ou « tous », un prompt par effet). Avec une précision, passer directement à l'étape 4.

## Étape 4 : écrire le prompt dans `prompt-animation/`

1. À la racine du projet courant, créer le dossier `prompt-animation/` s'il n'existe pas.
2. Nom de fichier précis, en kebab-case : `<domaine-sans-tld>-<effet>.md`, ex. `stelladomo-hero-parallax.md`, `ennisz-particules-curseur.md`. Si le fichier existe déjà, ajouter `-v2`, `-v3`… sans écraser.
3. Contenu du fichier :

```
# Prompt animation : <effet en une phrase>

> Analysé depuis <domaine> le <date>. Décrit le comportement et le style avec des valeurs mesurées ;
> ne reprend ni le code, ni les textes, ni les images de la source.

## Ce qu'on a trouvé
<libs, section ciblée, mécanismes repérés, 5 à 10 puces>

## Prompt à coller dans Claude Code

Crée un composant React client `<Nom>` (adapter au framework du projet) : <effet côté utilisateur>.
Respecte les conventions du projet (Tailwind si présent, dossiers, alias).
Librairies : <GSAP / ScrollTrigger / Lenis / Framer Motion / rAF maison> — <rôle de chacune>.

## Données / props
## Layout            (dimensions, grilles, espacements en px, breakpoints mesurés)
## Animations au scroll   (par trigger : élément, start/end, scrub/pin, from→to, ease, durée)
## Interactions curseur   (événements, lerp, rayon/force, falloff, curseur custom, aimant, parallax)
## Intro / états     (timeline : t, cible, from→to, durée, ease, stagger)
## Style             (polices rôle + graisse + tailles, couleurs hex, radius, ombres, flou, dégradés)
## Accessibilité / perfs  (prefers-reduced-motion, pas de setState par frame, cleanup listeners/rAF/ScrollTrigger, gsap.context()/useGSAP, tactile)

## Valeurs brutes relevées
<extrait trié du JSON utile pour vérifier, sans URL ni code source copié>
```

Toutes les sections vides sont retirées. Chaque valeur est un chiffre mesuré, pas un adjectif.

## Étape 5 : proposer l'intégration (questions à l'utilisateur)

Avant de poser les questions, inspecter rapidement le projet : `package.json` (framework, GSAP, Framer Motion, Lenis, Tailwind déjà installés ?), dossier des composants, pages/routes existantes, sections de la page d'accueil.

Poser les questions une par une (outil de question à choix si disponible), en s'appuyant sur cette structure :

1. **Intégrer maintenant ?** « Le prompt est dans `prompt-animation/<fichier>.md`. Tu veux que je l'intègre directement au projet ? » Options : Oui / Non, garder juste le prompt. Si Non : s'arrêter en donnant le chemin du fichier.
2. **Où ?** Proposer des emplacements réels trouvés dans le projet, ex. « Remplacer le hero de `app/page.tsx` », « Nouvelle section après `<Features />` », « Nouvelle page `/demo/<nom>` », « Autre (préciser) ». Signaler les dépendances à installer.
3. **Contenus ?** « As-tu des images, textes ou couleurs précis à utiliser ? Indique-les dans Autre et envoie tes images. » Options : Utiliser des placeholders / Reprendre les contenus existants de la section / Autre (textes, couleurs, images). Les images envoyées sont copiées dans le dossier d'assets du projet (`public/` ou équivalent) avec des noms propres.

## Étape 6 : intégrer

1. Installer les dépendances manquantes avec le gestionnaire du projet (npm/pnpm/yarn/bun selon le lockfile).
2. Créer le composant en suivant le prompt du fichier et les conventions du projet, avec les contenus donnés (jamais ceux du site source).
3. Le brancher à l'emplacement choisi.
4. Lancer build + lint (et le serveur de dev si possible pour une capture). Corriger les erreurs.
5. Ajouter en bas du fichier prompt une ligne `Intégré le <date> dans <chemin du composant> (<emplacement>)`.
6. Résumer : fichier prompt, composant créé, emplacement, dépendances ajoutées, ce qui reste approximatif (valeurs estimées et pourquoi).
