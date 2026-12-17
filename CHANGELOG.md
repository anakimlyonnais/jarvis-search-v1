# Changelog — JARVIS Search

## 1.0.0 — 2026-12-16
- Moteur universel à fournisseurs : chaque module enregistre ce qu’il sait chercher, avec ses propres droits.
- Portée « Tout JARVIS » / « Documents uniquement » (proposée seulement si Documents et une autre source existent).
- Délai et erreur par fournisseur : une source lente ou refusée n’empêche jamais les autres; son état est affiché.
- Recherche sans accents, résultats classés, filtres par source, navigation au clavier.
- Panneau générique (`web/search-ui.js`), fournisseur HTTP pour JARVIS Documents, raccordement JARVIS V5.
