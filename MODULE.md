# JARVIS Search V1

## Présentation
Recherche universelle : **un moteur** qui interroge les fournisseurs installés (personnes, annuaire CRM, agenda,
tâches, messages, opportunités, sections, documents…) et **un panneau** de recherche. Search ne dépend d’aucun
module : seul, il cherche dans les sources présentes; avec **JARVIS Documents**, il ajoute les documents (noms,
dossiers et contenu) et propose « Tout JARVIS » / « Documents uniquement ». Documents fonctionne aussi sans Search.

## Code source
- `src/search-engine.js` — moteur (script classique ou module Node) : `JARVIS_SEARCH.register(fournisseur)`,
  `query(texte, {scope})`, `scopes()`, `open(résultat)`. Un fournisseur : `{id, label, kind:'documents'|'jarvis'|'other',
  groups, search(q,{signal,limit}), available?(), open?(row)}`.
- `web/search-ui.js` + `web/search-ui.css` — panneau générique (champ, portée, filtres, résultats, clavier). DOM sûr.
- `web/providers/documents-http.js` — fournisseur pour l’API de JARVIS Documents (`op=search`).
- `integrations/jarvis-v5/` — recherche globale de JARVIS V5 (`search-v1.js`, dialogue Ctrl/⌘ + K) et ses fournisseurs.
- `examples/` — démonstration avec des données fictives.

## Compatibilité
Testé : Chromium bureau et mobile (JARVIS V5, page de démonstration), Node.js 24/26 (tests du moteur).
Potentiellement compatible : tout navigateur récent (ES2020), toute page web. Aucune dépendance.
Limitations : la qualité des résultats dépend de chaque fournisseur (ex. contenu des documents : selon l’index de Documents).

## Dépendances
Aucune bibliothèque. Optionnel : JARVIS Documents (fournisseur de documents). Chaque fournisseur utilise les
droits et les routes de son propre module.

## Installation
1. `./scripts/install.sh <dossier-statique>` copie `search-engine.js`, `search-ui.js`, `search-ui.css` et
   `providers/` dans le dossier servi par votre site (ex. `public/search`).
2. Dans la page : charger `search-engine.js` puis `search-ui.js`, enregistrer vos fournisseurs, puis
   `JARVIS_SEARCH_UI.mount(element)`. Exemple complet : `examples/`.
3. Avec JARVIS Documents : charger `providers/documents-http.js` et enregistrer
   `JARVIS_SEARCH_PROVIDERS.documentsHttp({base:'/api/documents'})` (ou `/api/v5/documents` dans JARVIS).
4. JARVIS V5 : voir `integrations/jarvis-v5/README.md`.
Mise à jour : relancer `install.sh` (remplace les fichiers). Désinstallation : `./scripts/uninstall.sh <dossier-statique>`.

## Questions essentielles
- Dans quel dossier statique votre site sert-il ses scripts ?
- Quelles sources doivent être cherchées (et avec quels droits) dans votre environnement ?

## Tests
Sur Linux avec Node.js 26.8.2 et npm 12.0.2, exécuter `npm test` dans le dossier du module.
Résultat attendu : Search seul, Documents seul et les deux ensemble répondent ; les erreurs et droits des fournisseurs sont isolés.
Résultat observé le 16 décembre 2026 sur la copie isolée du paquet : 7 tests réussis, 0 échec, 0 ignoré. Dans le JARVIS officiel au SHA `87f7fc81`, « Tout JARVIS » a rendu 15 résultats pour « financier » (14 documents WFG, 1 exemple fictif marqué), « Documents uniquement » 14 documents WFG et la recherche « Maxime » 25 personnes du CRM réel. Le correctif ciblé du libellé Dropbox ancien a passé 5/5 tests Search V5 en Chromium, dont un parcours à 390 px. Il a été déployé sous le SHA `756a5a09` : santé et export V5 alignés, fichier JS servi identique à la source qualifiée. La validation physique sur Samsung S25 demeure à effectuer.
`npm test` : sans fournisseur, Search seul, Documents seul, les deux (portées), fournisseur en erreur ou trop lent,
fournisseur non autorisé jamais appelé, ouverture déléguée. JARVIS V5 : tests navigateur des trois combinaisons.

## Sécurité
Aucune donnée stockée, aucune permission système requise et aucun appel réseau propre au moteur. Le fournisseur Documents HTTP utilise seulement l'API configurée par l'intégrateur. Les résultats sont affichés en texte (jamais en HTML).
Le moteur n’élargit aucun droit : il n’appelle que les fournisseurs enregistrés, qui gardent leurs propres contrôles
d’accès; un fournisseur indisponible pour l’utilisateur (`available()` faux) n’est pas appelé.
