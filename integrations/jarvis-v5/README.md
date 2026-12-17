# Raccordement JARVIS V5

- `search-engine.js` → `public/v5/search-v1-engine.js` (identique octet pour octet, vérifié par les tests JARVIS).
- `search-v1.js` + `search-v1.css` → `public/v5/` : dialogue de recherche globale (bouton loupe, Ctrl/⌘ + K),
  fournisseurs JARVIS (personnes chargées, annuaire CRM complet via `/api/crm?view=unified-search`, agenda,
  tâches, messages, opportunités, agents, automatisations, sections). Compatible `window.JARVIS_GLOBAL_SEARCH_V4`.
- Ordre de chargement dans `index.html` : `search-v1-engine.js` avant les scripts Documents, `search-v1.js` après.
Documents (s’il est installé) enregistre lui-même son fournisseur.
