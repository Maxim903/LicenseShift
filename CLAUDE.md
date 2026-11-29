# CLAUDE.md — LicenseShift (AI & Software Licensing Tracker)

## Le projet
Site statique public qui suit les changements de licensing des éditeurs logiciels et en estime l'impact. Deux trackers, **AI Licensing (mis en avant)** et **Software Licensing**, et deux simulateurs de coûts, **AI (mis en avant)** et **Software**, qui s'appuient sur les mêmes données sourcées. Le cahier des charges complet est dans `SPEC.md` : le relire avant toute tâche importante.

## Langues
- Échanges avec l'auteur, résumés et comptes rendus : **français**.
- Contenu public du site (pages, données YAML, commits, README) : **anglais (en-US)**.

## Règles sur les données (impératives)
- Toute entrée `changes`, `offers` ou `glossary` a au moins une source `https://`. Privilégier la source officielle de l'éditeur.
- **Ne jamais inventer** un prix, une date ou une règle. Si ce n'est pas confirmé : `null` et `needs_verification: true`.
- Ouvrir réellement chaque source avant de s'appuyer dessus. Un extrait de résultat de recherche ne suffit pas.
- Prix publics uniquement. Aucune donnée confidentielle, aucun prix négocié, aucun nom de client.
- Ton neutre : décrire le changement, puis son impact pour l'acheteur. Pas de jugement sur l'éditeur.
- Ne pas recopier de longs passages des sources : reformuler, avec au plus une citation courte (moins de 15 mots) par source.
- Pas de logos d'éditeurs.
- Les **métriques** (`src/content/metrics/`) sont la notion centrale : chaque prix est rattaché à une métrique, et chaque règle de comptage chiffrée (minimum, facteur, taille de pack) doit venir de la documentation officielle de l'éditeur. Sinon `value: null` et `needs_verification: true`.
- Les unités IA (crédits, tokens, assists, AI units) sont des métriques de la famille `ai-consumption`, pas des entrées de glossaire.
- Dates au format ISO `YYYY-MM-DD`. Mettre `verified_on` à jour à chaque vérification.

## Règles sur les simulateurs (impératives)
- Toutes les formules vivent dans `src/lib/simulator/` sous forme de fonctions pures et typées. Les composants d'interface n'effectuent aucun calcul.
- Toute formule nouvelle ou modifiée est accompagnée de tests Vitest avec des résultats calculés à la main. `npm test` doit passer avant tout commit.
- Les valeurs par défaut viennent uniquement de `src/content/pricing_rules/`, avec leur source et leur date. Aucun chiffre en dur dans le code.
- Un prix non public reste `null` : l'utilisateur doit le saisir avant d'obtenir un résultat.
- Les résultats sont toujours présentés comme des estimations indicatives, avec les hypothèses visibles.
- Aucune donnée saisie par l'utilisateur ne quitte le navigateur.

## Commandes
- `npm run dev` : serveur local
- `npm run build` : build et index de recherche
- `npm run validate` : à lancer après **toute** modification de données
- `STRICT=1 npm run build` : refuse les entrées non vérifiées (utilisé en CI sur `main`)
- `npm run new:change` : crée un changement à partir du template
- `npm run check:links` : vérifie les sources
- `npm test` : tests du moteur de calcul des simulateurs

## Façon de travailler
- Travailler phase par phase (section 10 de `SPEC.md`). À la fin de chaque phase : s'arrêter, résumer en français et attendre la validation.
- Les nouvelles données issues de la veille vont sur une branche `veille/YYYY-MM-DD`, jamais directement sur `main`.
- Commits courts et explicites en anglais (`data: add Salesforce Flex Credits change`, `feat: AI units comparator`).
- Garder le site léger : pas de dépendance lourde sans raison, pas de tracking, pas de cookies.
- Les réglages modifiables par l'auteur (nom du site, slogan, liens) restent dans `src/config.ts`.
