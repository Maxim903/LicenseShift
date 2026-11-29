# Cahier des charges — LicenseShift (AI & Software Licensing Tracker + Simulateur)

> Document destiné à être exécuté par **Claude Code**. Le placer à la racine d'un dépôt vide avec `CLAUDE.md`, puis lancer Claude Code et lui demander : *« Lis SPEC.md et CLAUDE.md, puis exécute la phase 0. »*

---

## 1. Vision

Un site web public, gratuit et en anglais, qui suit **les modèles de licensing des grands éditeurs** et **chaque changement daté et sourcé**.

Deux trackers et deux simulateurs, sur un seul site :

| Module | Rôle | Mise en avant |
|---|---|---|
| **AI Licensing Tracker** | Copilot, agents, crédits, tokens, AI units, accès des agents IA | **Principal** : page d'accueil, premier menu, couleur d'accent |
| **AI Cost Simulator** | Estimer et comparer le coût d'un déploiement IA (par utilisateur, crédits, pay-as-you-go) | **Principal** : appel à l'action dans le hero de l'accueil |
| **Software Licensing Tracker** | Licensing « classique » : Microsoft, Oracle, SAP, IBM, Broadcom/VMware… | Secondaire, mais complet |
| **Software Cost Simulator** | Renouvellements et hausses, changement de métrique, licences par cœur, récupération des licences inutilisées | Secondaire, mais complet |

Les trackers disent **ce qui change**, et les simulateurs disent **combien ça coûte**. Ils partagent les mêmes données sourcées : un prix affiché dans le tracker est la valeur par défaut du simulateur.

Objectif : devenir **la référence publique** qu'acheteurs, SAM, FinOps et juristes consultent et citent. L'auteur (Software Contract Manager) s'en sert comme vitrine de son expertise.

**Promesse** : *« Every licensing change that affects your software and AI spend — dated, sourced, explained for buyers. And what it will cost you. »*

---

## 2. Principes non négociables

1. **Chaque fait a une source.** Toute entrée (prix, changement, définition d'unité) porte au moins une URL, en privilégiant les sources officielles de l'éditeur (pages de prix, blogs officiels, documentation de licensing, Message Center). La presse spécialisée est acceptée en complément.
2. **Aucune invention.** Si une information n'est pas trouvée ou pas confirmée, le champ reste `null` et `needs_verification: true`. Ne jamais estimer un prix.
3. **Daté.** Chaque entrée indique la date d'effet, la date d'annonce si elle est connue, et la date de dernière vérification (`verified_on`).
4. **Neutre.** Pas de dénigrement des éditeurs : on décrit, puis on explique l'impact pour l'acheteur.
5. **Aucune donnée confidentielle.** Uniquement des informations publiques : ni contrats réels, ni prix négociés, ni noms de clients.
6. **Pas de logos d'éditeurs** : les noms seulement, en texte, pour éviter les questions de marques.
7. **Données ouvertes.** Les données sont exportées en JSON sous licence CC BY 4.0 pour être réutilisées en citant le site.

---

## 3. Stack technique

| Élément | Choix | Raison |
|---|---|---|
| Framework | **Astro** (dernière version stable) | Site statique rapide, collections de contenu typées |
| Données | Fichiers **YAML** dans `src/content/` | Faciles à éditer à la main, versionnés dans Git |
| Validation | Schémas **Zod** des content collections d'Astro | La build échoue si une entrée est invalide ou sans source |
| Style | **Tailwind CSS** | Rapide, cohérent |
| Recherche | **Pagefind** | Recherche plein texte statique, sans serveur |
| Interactivité | Îlots **Preact** (filtres, tri, simulateurs) | Le site reste rapide : le JS ne se charge que là où il sert |
| Moteur de calcul | Module **TypeScript pur** dans `src/lib/simulator/`, sans dépendance à l'interface | Testable, réutilisable, auditable |
| Tests | **Vitest** pour le moteur de calcul | Un calcul faux détruit la crédibilité : chaque formule est testée |
| Graphiques | Bibliothèque légère (Chart.js ou uPlot) chargée seulement sur les pages simulateur | Visualiser les coûts sans alourdir le reste du site |
| Hébergement | **GitHub Pages** via GitHub Actions | Gratuit, déploiement automatique à chaque push sur `main` |
| Langue | Anglais (en-US) pour tout le contenu public | Visée internationale. Prévoir la structure i18n pour un `/fr` plus tard, sans l'implémenter |

Pas de base de données, pas de backend, pas de cookies, pas de tracking tiers. Si une mesure d'audience est souhaitée plus tard : Plausible ou équivalent sans cookies, désactivé par défaut.

---

## 4. Modèle de données

Toutes les dates sont au format ISO `YYYY-MM-DD`. Les montants sont des nombres, avec la devise à part.

### 4.1 `vendors/` — un fichier par éditeur

```yaml
# src/content/vendors/microsoft.yaml
id: microsoft
name: Microsoft
website: https://www.microsoft.com
tracks: [ai, software]          # dans quels trackers il apparaît
summary: >
  Short neutral description of the vendor's licensing landscape.
```

### 4.2 `offers/` — un fichier par offre ou produit suivi

```yaml
# src/content/offers/microsoft-365-copilot.yaml
id: microsoft-365-copilot
vendor: microsoft
name: Microsoft 365 Copilot
track: ai                         # ai | software
category: ai-assistant            # voir liste 4.5
licensing_models: [per-user, consumption]   # résumé, voir liste 4.5
metrics:                          # métriques précises utilisées par l'offre (voir 4.8)
  - metric: microsoft-per-user-subscription
    role: primary                 # primary | secondary | consumption | minimum
  - metric: microsoft-copilot-credit
    role: consumption
list_prices:                      # prix publics uniquement
  - label: Per user / month (annual)
    metric: microsoft-per-user-subscription   # chaque prix est rattaché à une métrique
    amount: 30
    currency: USD
    as_of: 2026-11-01
    source: https://...
key_terms:                        # points contractuels importants
  - Pay-as-you-go is the default for new licences from 2026-12-01 ...
buyer_risks:                      # ce qu'un acheteur doit surveiller
  - Credit consumption is hard to forecast for agent workloads ...
sources:
  - https://...
verified_on: 2026-11-29
needs_verification: false
```

### 4.3 `changes/` — un fichier par changement (le cœur du site)

Nom de fichier : `YYYY-MM-DD-vendor-slug.yaml`

```yaml
# src/content/changes/2026-12-01-microsoft-copilot-payg-default.yaml
id: 2026-12-01-microsoft-copilot-payg-default
title: Pay-as-you-go becomes the default for new Microsoft 365 Copilot Business licences
vendor: microsoft
offers: [microsoft-365-copilot]
track: ai                          # ai | software
type: billing-model-change         # voir liste 4.5
severity: high                     # low | medium | high (impact pour l'acheteur)
announced_on: 2026-09-25           # null si inconnu
effective_on: 2026-12-01
metric_change:                     # obligatoire si type = new-metric, facultatif sinon
  from: [microsoft-per-user-subscription]
  to: [microsoft-per-user-subscription, microsoft-copilot-credit]
summary: >
  2-3 neutral sentences describing what changed.
buyer_impact: >
  2-4 sentences: what it means for buyers, what to check in contracts,
  what to do before renewal.
sources:
  - https://...
verified_on: 2026-11-29
needs_verification: false
```

### 4.4 `glossary/` — les notions contractuelles et de licensing

Le glossaire couvre les **notions** (true-up, ELP, shelfware, BYOL, accès indirect, sous-capacité, droits de mobilité, Software Assurance, ULA, clause d'audit…). Les **unités de comptage et de facturation** (y compris les unités IA : Copilot Credit, Flex Credit, assist, AI Unit, token) sont des **métriques** et vont dans `metrics/` (section 4.8).

```yaml
# src/content/glossary/true-up.yaml
id: true-up
term: True-up
vendor: null                       # null pour une notion générique
track: software                    # ai | software | both
definition: >
  Plain-English definition.
why_it_matters: >
  What a buyer should watch.
related_metrics: [microsoft-per-core]
related_terms: [enterprise-agreement, elp]
sources:
  - https://...
verified_on: 2026-11-29
```

### 4.5 Listes contrôlées (enums Zod)

- `track` : `ai`, `software`
- `category` : `ai-assistant`, `ai-agents`, `ai-platform`, `ai-model-api`, `productivity-suite`, `database`, `erp`, `crm`, `itsm`, `virtualization`, `middleware`, `runtime`, `os-server`, `creative`, `other`
- `licensing_models` : `per-user`, `per-device`, `per-core`, `per-processor`, `per-employee`, `consumption`, `credits`, `tokens`, `subscription`, `perpetual`, `enterprise-agreement`, `hybrid`
- `metric_family` : `user` (nommé, concurrent, type d'utilisateur), `device`, `capacity` (processeur, cœur, vCPU, PVU, mémoire), `organization` (employé, ETP, chiffre d'affaires, citoyen…), `instance` (serveur, environnement, tenant, installation), `consumption` (transactions, documents, volumes de données, appels API), `ai-consumption` (crédits, tokens, actions, conversations, assists, AI units), `other`
- `track` d'une métrique : `ai`, `software`, `both`
- `type` (changes) : `price-increase`, `price-decrease`, `new-metric`, `billing-model-change`, `new-offer`, `bundling-change`, `end-of-sale`, `end-of-support`, `audit-policy`, `contract-terms`, `agent-access-policy`, `other`
- `severity` : `low`, `medium`, `high`

### 4.6 Règles de validation (la build doit échouer si…)

- `sources` est vide sur une entrée `changes`, `offers`, `glossary` ou `metrics`
- une URL de source n'est pas en `https://`
- `vendor`, `offers`, `metric` ou `related_metrics` référence un id inexistant
- un changement de type `new-metric` n'a pas de `metric_change`
- un `list_prices[]` n'est rattaché à aucune métrique
- une règle chiffrée d'une métrique (minimum, facteur, taille de pack) n'a pas de source
- `effective_on` ou `verified_on` est absent ou n'est pas une date valide
- un `list_prices[].amount` est renseigné sans `currency`, `as_of` ou `source`
- une entrée a `needs_verification: true` alors qu'on build en mode `STRICT=1` (utilisé en CI pour la branche `main` : les entrées non vérifiées restent sur des branches de travail)
- un `pricing_rules` renseigne une `value` sans `unit`, `as_of` ou `source`

### 4.7 `pricing_rules/` — les paramètres chiffrés des simulateurs

Chaque paramètre utilisé par défaut dans un simulateur est une donnée sourcée, comme le reste du site. Un fichier par offre.

```yaml
# src/content/pricing_rules/salesforce-agentforce.yaml
id: salesforce-agentforce
offer: salesforce-agentforce        # référence vers offers/
track: ai
simulator: ai                       # ai | software
currency: USD
parameters:
  - key: flex_credit_price_per_100k
    label: Flex Credits, price per 100,000 credits
    value: 500
    unit: USD per 100k credits
    as_of: 2026-11-01
    source: https://www.salesforce.com/agentforce/pricing/
    editable: true                   # l'utilisateur peut la modifier
  - key: credits_per_action
    label: Flex Credits consumed per action
    value: 20
    unit: credits per action
    as_of: 2026-11-01
    source: https://...
    editable: true
  - key: price_per_conversation
    label: Price per conversation (legacy model)
    value: 2
    unit: USD per conversation
    as_of: 2026-11-01
    source: https://...
    editable: true
  - key: unknown_example
    label: Parameter not published by the vendor
    value: null                      # non public : l'utilisateur doit saisir sa valeur
    unit: USD
    as_of: null
    source: null
    editable: true
    note: Not publicly disclosed. Enter the price from your own quote.
needs_verification: false
verified_on: 2026-11-29
```

Règle : une `value` à `null` est autorisée (prix non public). Le simulateur oblige alors l'utilisateur à saisir sa propre valeur avant d'afficher un résultat.

Chaque paramètre peut indiquer la métrique qu'il concerne (`metric: oracle-processor`), et les règles de comptage (minimums, facteurs) se lisent dans `metrics/` plutôt que d'être dupliquées.

### 4.8 `metrics/` — les métriques de licensing (notion centrale)

Une **métrique** est l'unité selon laquelle un droit d'usage est compté et facturé. C'est elle qui détermine le coût réel et le risque en audit : deux offres au même prix unitaire peuvent coûter du simple au décuple selon la métrique et ses règles de comptage. Le site traite donc les métriques comme une collection à part entière, reliée aux offres, aux changements, aux simulateurs et au glossaire.

```yaml
# src/content/metrics/oracle-named-user-plus.yaml
id: oracle-named-user-plus
name: Named User Plus (NUP)
vendor: oracle                     # null pour une métrique générique (ex : named-user)
track: software                    # ai | software | both
family: user                       # voir liste 4.5
generic_equivalent: named-user     # métrique générique la plus proche
definition: >
  Plain-English definition of what is counted.
what_is_counted: >
  Who or what must be licensed (humans, devices, non-human accounts…).
counting_rules:                    # règles de comptage, chacune sourcée
  - rule: Every individual authorised to use the programs is counted, whether active or not.
    source: https://...
minimums:                          # minimums contractuels (null si aucun)
  - rule: Minimum number of NUP per processor for certain editions.
    value: null                    # chiffre exact seulement si confirmé par la source
    source: https://...
virtualization_rules: >
  How virtual machines, containers, cloud and partitioning affect the count. null if not applicable.
multiplexing_indirect_access: >
  How users accessing through another system, portal or batch process are treated.
ai_and_agents: >
  How AI agents, bots and non-human accounts are counted under this metric, if the vendor says so.
  null if the vendor has published nothing.
measurement: >
  How the count is usually measured in practice (vendor scripts, tools, logs) and by whom.
audit_risks:                       # risques fréquents en audit
  - Counting dormant accounts and service accounts ...
common_pitfalls:                   # erreurs fréquentes des clients
  - Assuming only active users must be licensed ...
optimization_levers:               # leviers légitimes d'optimisation
  - Remove access rights rather than just deactivating accounts ...
related_metrics: [oracle-processor, named-user]
history:                           # évolutions de la métrique (liens vers changes/)
  - change: null
sources:
  - https://...
verified_on: 2026-11-29
needs_verification: true
```

#### Métriques à couvrir (seed)

Les règles chiffrées (minimums, facteurs, tailles de packs) ne sont saisies **qu'après vérification dans la documentation officielle** de l'éditeur (Product Terms, politiques de licensing, tables publiées). À défaut : `value: null` et `needs_verification: true`.

**Génériques** (pages pédagogiques de référence) : named user, concurrent user, device, processor, core, vCPU, instance / server, employee / FTE, revenue-based, transaction / document, API call, credit, token, action / conversation.

**IA** (priorité) :
- Microsoft : abonnement par utilisateur Copilot, Copilot Credit (et ce qui le consomme : agents, usages avancés), Security Compute Unit si pertinent
- Salesforce : Flex Credit, conversation (ancien modèle), licence utilisateur Agentforce
- ServiceNow : assist, niveaux AI-native
- SAP : AI Unit
- Google, Adobe (generative credit), Workday : unités IA publiées
- Cloud : tokens d'entrée et de sortie (Azure OpenAI, AWS Bedrock, Vertex AI), unités de débit provisionné

**Software** :
- Microsoft : par utilisateur et par appareil (USL / DSL), par cœur (Windows Server, SQL Server), Server + CAL
- Oracle : Named User Plus, Processor (avec table des facteurs de cœur), Employee (Java SE)
- IBM : PVU, VPC, RVU, règles de sous-capacité
- SAP : types d'utilisateurs S/4HANA, FUE, moteurs, Digital Access (documents)
- Broadcom/VMware : par cœur et minimums associés
- Salesforce, ServiceNow, Adobe, Atlassian : métriques utilisateur principales (ex : fulfiller et requester chez ServiceNow)

#### Utilisation des métriques sur le site

- Chaque offre liste ses métriques et chaque prix est rattaché à l'une d'elles
- Un changement de type `new-metric` affiche un encadré **« Avant / Après »** des deux métriques, avec leurs règles de comptage
- Le simulateur software (module *Metric change impact*) propose les métriques du catalogue en listes déroulantes et rappelle leurs règles de comptage à côté des champs
- Le module *Core-based licensing* lit les minimums et facteurs dans `metrics/` (via `pricing_rules/` pour les valeurs chiffrées)
- Le simulateur IA rappelle, pour l'unité choisie, ce qui la consomme et ses règles connues (péremption, fongibilité)

---

## 5. Pages et fonctionnalités

### 5.1 Navigation

`AI Licensing` (en premier, accent couleur) · `Simulators` (menu : *AI Cost Simulator* en premier, puis *Software Cost Simulator*) · `Software Licensing` · `Metrics` · `Timeline` · `Glossary` · `Data` · `About`

### 5.2 Accueil `/` — l'IA mise en avant

1. **Hero IA** : titre, promesse, compteur (« X AI licensing changes tracked since … »), deux boutons : « Explore AI licensing » et « Simulate your AI costs »
2. **Latest AI changes** : les 6 derniers changements `track: ai`, en cartes (date, éditeur, titre, badge de sévérité)
3. **AI units at a glance** : mini-tableau comparatif des unités (Copilot Credit, Flex Credit, assist ServiceNow, SAP AI Unit, token…)
4. **Simulators** : deux cartes, *AI Cost Simulator* (grande, accent IA) et *Software Cost Simulator* (plus petite)
5. **Software licensing** : bloc plus compact avec les 4 derniers changements `track: software` et un lien vers le tracker
6. **Pied de page** : abonnement (lien externe vers newsletter LinkedIn ou Substack, configurable), flux RSS, avertissement, auteur

### 5.3 AI Licensing `/ai`

- Introduction : pourquoi le licensing IA est différent (crédits, consommation, agents)
- **Tableau des offres IA** : éditeur, offre, modèle(s), unité de facturation, prix public, dernière vérification. Triable et filtrable par éditeur, catégorie et modèle
- **AI Units Comparator** : tableau côte à côte des métriques de la famille `ai-consumption` (ce que mesure l'unité, ce qui la consomme, prix public, péremption si connue, fongibilité si connue, comptage des agents, source)
- **Timeline IA** : changements `track: ai`, du plus récent au plus ancien
- **Encadré « What to check in your AI contracts »** : 8 à 10 points (définition des unités, dépassements, péremption, fongibilité, rapports de consommation, plafonds de hausse, données et entraînement, PI et indemnisation, accès des agents)

### 5.4 Software Licensing `/software`

Même structure que `/ai` sans le comparateur d'unités : tableau des offres, timeline `track: software`, encadré « What to check before a renewal ».

### 5.5 Timeline `/timeline`

- Tous les changements, avec filtres : track, éditeur, type, sévérité, année
- Filtres reflétés dans l'URL (`?track=ai&vendor=microsoft`) pour pouvoir partager une vue filtrée
- Chaque changement a sa page `/changes/[id]` avec : résumé, impact acheteur, dates, sources, offres liées, changements liés du même éditeur, et un bouton « Copy citation »

### 5.6 Pages éditeur `/vendors/[id]`

Résumé, offres suivies (IA puis software), timeline de l'éditeur.

### 5.7 Glossaire `/glossary`

Toutes les notions, groupées IA puis software, avec ancres partageables et liens vers les métriques associées.

### 5.7 bis Métriques `/metrics`

- **Catalogue** : toutes les métriques, filtrables par famille, éditeur et track. Les métriques IA sont présentées en premier
- **Métriques génériques** en tête, comme pages pédagogiques (« What is a per-core licence? »), chacune reliée à ses déclinaisons par éditeur (ex : *core* → Microsoft per core, Oracle Processor, Broadcom per core)
- **Page métrique** `/metrics/[id]` : définition, ce qui est compté, règles de comptage, minimums, virtualisation, accès indirect, comptage des agents IA, risques d'audit, erreurs fréquentes, leviers d'optimisation, offres qui l'utilisent, historique des changements, sources
- **Comparateur de métriques** : sélectionner 2 à 4 métriques et les voir côte à côte sur les mêmes rubriques
- Section mise en avant **« AI agents and licensing metrics »** : comment chaque éditeur compte (ou ne dit pas encore comment il compte) les agents et comptes non humains. C'est un sujet très recherché et encore peu documenté

### 5.8 Data `/data`

- Explication de la licence CC BY 4.0 et de la manière de citer
- Liens de téléchargement générés à la build : `/data/changes.json`, `/data/offers.json`, `/data/glossary.json`, `/data/metrics.json`, `/data/vendors.json`
- Date de dernière mise à jour

### 5.9 About `/about`

Méthodologie (sources, vérification, sévérité), avertissement (« Not legal or procurement advice. Public list prices only. Trademarks belong to their owners. »), présentation de l'auteur (texte et liens dans `src/config.ts`), comment signaler une erreur (lien vers une issue GitHub).

### 5.10 Simulateurs `/simulators`

#### 5.10.1 Principes communs aux deux simulateurs

- **Calcul 100 % dans le navigateur** : aucune donnée saisie n'est envoyée ni stockée côté serveur. Le dire clairement sur la page (« Your inputs never leave your browser »).
- **Valeurs par défaut sourcées** : chaque paramètre pré-rempli vient de `pricing_rules/`, avec un petit lien « source · as of YYYY-MM-DD » à côté du champ. L'utilisateur peut tout modifier, notamment pour saisir ses prix négociés.
- **Prix non publics** : si une valeur par défaut est `null`, le champ est mis en évidence et le résultat ne s'affiche pas tant qu'il n'est pas rempli.
- **Hypothèses visibles** : un panneau « Assumptions » liste toutes les hypothèses utilisées dans le calcul.
- **Scénarios partageables** : l'état complet est encodé dans l'URL (paramètres compressés). Bouton « Copy link ».
- **Exports** : « Copy summary » (texte prêt à coller dans un e-mail ou un ticket), export CSV des résultats, et une mise en page d'impression propre (Imprimer / PDF).
- **Préréglages** : des scénarios d'exemple chargeables en un clic (« Mid-size company, 2,000 users, 30% Copilot adoption »…).
- **Lien avec le tracker** : sous le résultat, les changements récents qui concernent l'offre simulée (« Recent changes that affect this estimate »).
- **Avertissement** systématique : *« Indicative estimate based on public list prices and your assumptions. Not a quote. Verify with your vendor or reseller. »*
- **Moteur séparé** : toutes les formules sont dans `src/lib/simulator/` (fonctions pures, typées, documentées), couvertes par des tests Vitest avec des cas calculés à la main. L'interface ne fait aucun calcul.
- **Page méthodologie** `/simulators/methodology` : chaque formule expliquée en clair.

#### 5.10.2 AI Cost Simulator `/simulators/ai` (mis en avant)

Objectif : répondre à *« Combien va nous coûter ce déploiement IA, et quel modèle de licence est le moins cher pour nous ? »*

**Entrées**
- Offre ou préréglage éditeur : Microsoft 365 Copilot, Salesforce Agentforce, ServiceNow AI, SAP AI Units, ou « Custom » (l'utilisateur définit son unité et son prix)
- Population : nombre d'utilisateurs éligibles, taux d'adoption (%), montée en charge sur 12 mois (linéaire ou par paliers)
- Profils d'usage : répartition léger / moyen / intensif, avec un volume d'actions ou de requêtes par mois pour chaque profil (valeurs par défaut modifiables)
- Agents : nombre d'agents, exécutions par mois, actions par exécution
- Modèle d'achat : licence par utilisateur, pool de crédits prépayés, pay-as-you-go, ou hybride (licences pour les gros utilisateurs et crédits pour le reste)
- Paramètres commerciaux : prix unitaire, remise (%), majoration du pay-as-you-go (%), péremption des crédits non consommés (oui ou non), plafond mensuel de consommation
- Durée : 12, 24 ou 36 mois, avec hausse annuelle de prix optionnelle (%)

**Résultats**
- Coût mensuel et coût total sur la durée, pour chaque modèle d'achat, côte à côte
- **Point d'équilibre** : à partir de combien d'actions par utilisateur et par mois la licence par utilisateur devient moins chère que les crédits
- Graphique du coût mensuel dans le temps (montée en charge)
- **Crédits perdus** estimés si le pool prépayé est surdimensionné et que les crédits expirent
- **Sensibilité** : coût si l'adoption ou l'usage est 50 % plus bas ou plus haut
- **Signaux d'alerte** automatiques, par exemple : « Your prepaid pool covers only 70% of projected usage: expect overage at PAYG rates », « More than 40% of credits would expire unused »
- **Questions à poser à l'éditeur** générées selon le scénario (définition de l'unité, report des crédits, plafonds, rapports de consommation)

**Comparaison entre éditeurs** : possible seulement en mode « même cas d'usage, hypothèses explicites », avec un avertissement rappelant que les unités ne sont pas strictement équivalentes.

#### 5.10.3 Software Cost Simulator `/simulators/software`

Quatre modules accessibles par onglets, chacun avec ses préréglages.

**1. Renewal & price increase** (renouvellement et hausse de prix)
- Entrées : quantité actuelle, prix unitaire actuel, hausse annoncée (% ou nouveau prix, pré-rempli depuis un changement du tracker si on vient de sa page), variation de volume prévue, remise, durée d'engagement (1 à 5 ans), indexation annuelle
- Résultats : coût actuel et coût après renouvellement, surcoût sur la durée, comparaison « renouveler à l'identique » ou « redimensionner d'abord », gain d'un engagement pluriannuel avec plafond de hausse

**2. Metric change impact** (changement de métrique)
- Cas type : passage d'une métrique à une autre (par utilisateur nommé vers par employé, par processeur vers par cœur, perpétuel avec maintenance vers abonnement). Les métriques « avant » et « après » se choisissent dans le catalogue `metrics/`, dont les règles de comptage et minimums s'affichent à côté des champs
- Entrées : quantité et prix sur l'ancienne métrique ; quantité et prix sur la nouvelle (par exemple nombre total d'employés au lieu du nombre d'utilisateurs) ; pour le passage à l'abonnement, coût de maintenance actuel et horizon de comparaison
- Résultats : coût annuel avant et après, écart en valeur et en %, coût cumulé sur 3 et 5 ans, année de bascule (perpétuel vers abonnement)

**3. Core-based licensing** (licences par cœur et virtualisation)
- Entrées : nombre de serveurs ou d'hôtes, processeurs et cœurs par serveur, licensing physique ou virtuel, nombre de machines virtuelles et de vCPU
- Règles paramétrables issues de `pricing_rules/` : minimum de cœurs par processeur et par serveur, taille des packs, facteur de cœur s'il existe, prix par pack. Si une règle n'est pas confirmée par une source, l'utilisateur doit la saisir
- Résultats : nombre de licences nécessaires selon chaque option (licensing de l'hôte entier ou VM par VM), coût de chaque option, option la moins chère

**4. Harvesting & right-sizing** (licences inutilisées)
- Entrées : licences détenues, licences attribuées, utilisateurs inactifs depuis 30, 60 ou 90 jours (nombre ou %), prix unitaire, délai de réattribution, part récupérable (%)
- Résultats : licences récupérables, économie annuelle, économie au prochain renouvellement, coût de l'inaction sur 3 ans

#### 5.10.4 Pages

- `/simulators` : accueil des simulateurs, avec l'IA en premier (grande carte), puis le software
- `/simulators/ai`
- `/simulators/software` (avec les onglets `#renewal`, `#metric-change`, `#cores`, `#harvesting`)
- `/simulators/methodology`
- Sur chaque page `/changes/[id]` de type `price-increase`, `new-metric` ou `billing-model-change` : un bouton « Simulate the impact » qui ouvre le bon simulateur pré-rempli

### 5.11 Transverse

- **RSS** : `/rss.xml` (tous les changements) et `/rss-ai.xml` (IA seulement)
- **Recherche** Pagefind dans l'en-tête
- **SEO** : balises meta, OpenGraph et Twitter par page, `sitemap.xml`, `robots.txt`, données structurées JSON-LD (`Article` pour chaque changement, `Dataset` pour `/data`)
- **Image OpenGraph** générée par changement (titre, éditeur, date) pour des partages LinkedIn soignés
- **Accessibilité** WCAG 2.1 AA : contrastes, navigation clavier, tableaux avec en-têtes
- **Responsive** : les tableaux deviennent des cartes sur mobile
- **Mode sombre** selon la préférence système
- **Badge « Needs verification »** visible si une entrée non vérifiée est affichée (hors mode strict)

---

## 6. Design

- Sobre et professionnel, type outil de référence : beaucoup de blanc, typographie lisible (Inter ou police système)
- **Couleur d'accent IA** (violet ou indigo) réservée au tracker et au simulateur IA, **couleur neutre** (bleu-gris) pour le software : on identifie le track d'un coup d'œil
- Simulateurs : entrées à gauche et résultats à droite sur grand écran, l'un sous l'autre sur mobile. Résultats mis à jour en direct, chiffres clés en gros. Montants formatés selon la devise choisie (USD par défaut, EUR disponible, sans conversion automatique : l'utilisateur saisit ses prix dans sa devise)
- Badges de sévérité : `high` rouge, `medium` orange, `low` gris
- Le nom du site, le slogan, les liens auteur, newsletter et LinkedIn sont dans **`src/config.ts`**. Nom officiel : `LicenseShift` (modifiable dans `src/config.ts`)

---

## 7. Arborescence attendue

```
.
├── CLAUDE.md
├── SPEC.md
├── README.md                 # pour les visiteurs GitHub : but, contribution, licence
├── LICENSE                   # MIT pour le code
├── DATA_LICENSE              # CC BY 4.0 pour les données
├── astro.config.mjs
├── package.json
├── .github/workflows/deploy.yml
├── .claude/commands/
│   ├── veille.md             # commande /veille (section 9)
│   └── add-change.md         # commande /add-change (section 9)
├── scripts/
│   ├── new-change.mjs        # crée un fichier change pré-rempli (npm run new:change)
│   └── check-links.mjs       # vérifie que les URLs de sources répondent (npm run check:links)
├── templates/
│   ├── change.yaml
│   ├── offer.yaml
│   ├── glossary.yaml
│   └── metric.yaml
└── src/
    ├── config.ts
    ├── content/
    │   ├── config.ts         # schémas Zod
    │   ├── vendors/
    │   ├── offers/
    │   ├── changes/
    │   ├── glossary/
    │   ├── metrics/
    │   └── pricing_rules/
    ├── lib/
    │   └── simulator/
    │       ├── ai.ts             # formules du simulateur IA (fonctions pures)
    │       ├── software/         # renewal.ts, metric-change.ts, cores.ts, harvesting.ts
    │       ├── url-state.ts      # encodage/décodage du scénario dans l'URL
    │       └── __tests__/        # tests Vitest
    ├── components/
    │   └── simulator/            # îlots Preact (formulaires, résultats, graphiques)
    ├── layouts/
    └── pages/
        └── simulators/
```

### Scripts npm attendus

| Commande | Effet |
|---|---|
| `npm run dev` | Serveur local |
| `npm run build` | Build et index Pagefind |
| `npm run validate` | Vérifie toutes les données (schémas et références) sans build complète |
| `npm run new:change` | Pose quelques questions (éditeur, titre, date d'effet, track) et crée le fichier YAML |
| `npm run check:links` | Signale les sources mortes (sans faire échouer la build) |
| `npm test` | Lance les tests Vitest du moteur de calcul (exécutés aussi en CI : un test en échec bloque le déploiement) |

---

## 8. Données initiales (seed)

### 8.1 Périmètre éditeurs

**AI Licensing (prioritaire)** : Microsoft (M365 Copilot, Copilot Credits, Copilot Studio, Agent 365, Security Copilot), Salesforce (Agentforce), ServiceNow (Now Assist et niveaux AI-native), SAP (Business AI, AI Units), Google (Gemini for Workspace et Google Cloud), Adobe (generative credits), Workday, offres cloud (Azure OpenAI, AWS Bedrock, Google Vertex AI).

**Software Licensing** : Microsoft (M365 suites, Windows Server, SQL Server), Oracle (Database, Java SE), SAP (RISE, licences utilisateurs S/4HANA, maintenance), IBM (sous-capacité, passages en abonnement), Broadcom/VMware (passage à l'abonnement), Salesforce (éditions), ServiceNow (packaging), Adobe (Creative Cloud), Atlassian (fin des offres Server/Data Center si applicable).

### 8.2 Pistes déjà identifiées (À VÉRIFIER avant publication)

Ces éléments viennent d'une recherche préliminaire. Claude Code doit **ouvrir chaque source, confirmer les chiffres et les dates**, privilégier la source officielle de l'éditeur quand elle existe, et ne créer l'entrée qu'après confirmation.

| Éditeur | Changement | Date | Source de départ |
|---|---|---|---|
| Microsoft | Hausse des prix commerciaux M365 de 5 % à 43 % selon les suites ; Copilot Chat intégré à l'offre de base | effet 2026-07-01 (annonce 2025-12-04) | https://microsoft.com/en-us/microsoft-365/blog/2025/12/04/advancing-microsoft-365-new-capabilities-and-pricing-update · https://letsdatascience.com/news/microsoft-raises-microsoft-365-prices-while-bundling-copilot-42dc3b9a |
| Microsoft | Lancement de Microsoft 365 E7 à 99 USD/utilisateur/mois | 2026-05-01 | https://www.directionsonmicrosoft.com/m365-e7-to-launch-may-1-for-99-per-user-per-month/ |
| Microsoft | Séparation « everyday AI » (abonnement) et « advanced AI » (Copilot Credits) | annonce 2026-09-25 | https://futurumgroup.com/insights/microsoft-splits-the-copilot-pricing-model-into-everyday-and-advanced-ai/ · https://mc.merill.net/message/MC1479276 |
| Microsoft | Pay-as-you-go par défaut pour les nouvelles licences Copilot, limite de 4 000 crédits/utilisateur/mois ; offres Copilot achetables sans abonnement M365 de base | 2026-12-01 | https://fourweekmba.com/ai-microsoft-unbundles-copilot-from-365-same-price-dec-1/ · https://www.alphabold.com/guide-to-microsoft-copilot-pricing-licensing/ |
| Salesforce | Agentforce passe du prix par conversation (2 USD) aux Flex Credits (500 USD les 100 000), facturation à l'action ; Flex Agreement pour convertir licences et crédits | à dater | https://www.salesforce.com/blog/flex-credits/ · https://www.salesforce.com/agentforce/pricing/ |
| ServiceNow | Remplacement des 5 anciens niveaux par 3 niveaux AI-native (Foundation, Advanced, Prime), pool d'assists au niveau du tenant ; fin de vente des anciens niveaux | 2026-04-09 ; fin de vente 2026-07-01 | https://www.servicenow.com/community/upgrades-and-patching-forum/servicenow-ai-native-licensing-in-2026-a-practical-guide-to/m-p/3565858 |
| ServiceNow | Action Fabric : couche obligatoire pour l'accès des agents IA externes (type `agent-access-policy`) | Knowledge 2026 (mai) | https://www.uctoday.com/?p=637325 |
| SAP | AI Units : pool de crédits partagé pour l'IA premium | à dater | https://learning.sap.com/courses/exploring-sap-cloud-erp/understanding-subscription-licensing_b664e32d-b9fb-487f-8f64-5f19894d3d9f |

Pour le software (Oracle Java, Broadcom/VMware, IBM, SAP maintenance…), Claude Code recherche lui-même les changements 2025-2026 à partir des sources officielles et du guide SHI 2026 (https://blog.shi.com/business-of-it/software-licensing-landscape/) comme point de départ.

### 8.3 Volume visé pour la mise en ligne v1

- IA : au moins **8 éditeurs**, **12 offres**, **15 changements**, **12 métriques** (dont toutes les unités IA des éditeurs suivis), **6 notions de glossaire**
- Software : au moins **6 éditeurs**, **10 offres**, **10 changements**, **15 métriques** (plus les 14 métriques génériques), **10 notions de glossaire**
- Simulateurs : `pricing_rules` pour au moins **4 offres IA** (Microsoft 365 Copilot, Salesforce Agentforce, ServiceNow AI, SAP AI Units) et **4 offres software** (une par module du simulateur software), plus au moins **3 préréglages** par simulateur
- 100 % des entrées publiées avec `needs_verification: false` (les `value: null` assumées pour les prix non publics sont acceptées)

---

## 9. Veille assistée par Claude Code

Créer deux commandes personnalisées dans `.claude/commands/`.

### `/veille` (`.claude/commands/veille.md`)

Instructions de la commande :
1. Lire la liste des éditeurs dans `src/content/vendors/` et la date du changement le plus récent pour chacun.
2. Pour chaque éditeur, rechercher sur le web les annonces de licensing et de prix depuis cette date : blogs officiels, pages de prix, Message Center, documentation de licensing, puis presse spécialisée.
3. Pour chaque nouveau changement trouvé, créer un fichier dans `src/content/changes/` avec `needs_verification: true` et toutes les sources.
4. Ne jamais modifier un changement existant sans le signaler.
5. Créer une branche `veille/YYYY-MM-DD`, faire un commit, et produire un **résumé en français** pour l'auteur : liste des changements proposés, sévérité suggérée, niveau de confiance, points à vérifier à la main.
6. Ne rien pousser sur `main`.

### `/add-change` (`.claude/commands/add-change.md`)

L'auteur colle une URL ou un texte d'annonce. Claude Code :
1. Lit la source.
2. Remplit un fichier `changes/` conforme au schéma (résumé neutre en anglais, impact acheteur, sévérité proposée).
3. Lance `npm run validate`.
4. Affiche le résultat en français pour relecture.

---

## 10. Phases et critères d'acceptation

### Phase 0 — Initialisation
- Projet Astro, Tailwind, structure de dossiers, `src/config.ts`, licences, README
- **OK si** `npm run dev` affiche une page d'accueil vide aux couleurs prévues

### Phase 1 — Modèle de données
- Schémas Zod complets (section 4), templates, `npm run validate`, `npm run new:change`
- 2 entrées d'exemple par collection (dont `metrics/`), marquées `needs_verification: true`
- **OK si** une entrée sans source, avec un id d'éditeur ou de métrique inconnu, ou un changement `new-metric` sans `metric_change` fait échouer `npm run validate`

### Phase 2 — Pages
- Toutes les pages de la section 5 sauf les simulateurs (5.10, traités en phase 4), filtres de la timeline, comparateur d'unités IA. Prévoir dès maintenant les emplacements des simulateurs dans la navigation et sur l'accueil
- **OK si** la navigation fonctionne, les filtres se reflètent dans l'URL, et le rendu mobile est propre

### Phase 3 — Données réelles
- Recherche et saisie du seed de la section 8 et des métriques de la section 4.8, chaque source ouverte et vérifiée. Les métriques passent en premier, car offres, prix et changements s'y rattachent
- **OK si** les volumes de 8.3 sont atteints, `STRICT=1 npm run build` passe et `npm run check:links` ne signale aucune source morte

### Phase 4 — Simulateurs
- **4a. Moteur de calcul** : formules IA et software dans `src/lib/simulator/`, avec tests Vitest. Pour chaque module, au moins 5 cas de test calculés à la main, dont des cas limites (adoption à 0 %, prix `null`, pool de crédits vide, volume nul)
- **4b. AI Cost Simulator** : interface complète (section 5.10.2), préréglages, état dans l'URL, exports
- **4c. Software Cost Simulator** : les 4 modules (section 5.10.3), préréglages, état dans l'URL, exports
- **4d. Intégration** : boutons « Simulate the impact » sur les pages de changement, cartes sur l'accueil, page méthodologie
- **OK si** `npm test` passe, un scénario partagé par URL se recharge à l'identique, chaque valeur par défaut affiche sa source, et aucun résultat ne s'affiche tant qu'un prix `null` n'est pas saisi
- Arrêt après 4a pour faire valider les formules par l'auteur avant de construire les interfaces

### Phase 5 — Finition et mise en ligne
- SEO, JSON-LD, images OpenGraph, RSS, export JSON, Pagefind, accessibilité, workflow GitHub Pages (avec `npm test` et `STRICT=1 npm run build`)
- **OK si** Lighthouse ≥ 95 en performance, accessibilité, bonnes pratiques et SEO sur l'accueil, une page de changement et la page du simulateur IA, et si le site est en ligne

### Phase 6 — Veille
- Commandes `/veille` et `/add-change`
- **OK si** `/veille` produit une branche avec au moins une proposition sourcée et un résumé en français

À la fin de chaque phase, Claude Code s'arrête, résume ce qui a été fait en français et attend la validation de l'auteur avant de continuer.

---

## 11. Hors périmètre (v1)

- Comptes utilisateurs, commentaires, back-office
- Sauvegarde de scénarios dans un compte (le lien partageable suffit)
- Conversion automatique de devises
- Simulateurs pour d'autres modules que ceux des sections 5.10.2 et 5.10.3 (à ajouter en v2 selon les retours)
- Version française du site (structure prévue, contenu plus tard)
- Alertes e-mail (le RSS et la newsletter externe suffisent)
