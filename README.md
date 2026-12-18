# Documentation API Shippingbo

Le site statique bilingue se trouve entièrement dans `docs/`. Le navigateur charge `docs/api.json` depuis la version déployée et en déduit les opérations, paramètres, corps, réponses, schémas, exemples, catégories, compteurs et résultats de recherche. `docs/OAuth.json` décrit les deux opérations du service d’authentification distinct. `Shippingbo-old.yaml` et `toc.json` sont conservés à la racine pour l’historique.

## Développer en local

Depuis la racine du dépôt, lancez un serveur statique, puis ouvrez [la documentation locale](http://127.0.0.1:8080/).

```sh
python3 -m http.server 8080 --bind 127.0.0.1 --directory docs
```

Le site utilise des chemins relatifs. Le même dossier se sert à la racine d’un domaine ou sous `/shippingbo-api-doc/`, sans étape de compilation.

## Tester

Utilisez Node.js 24 et npm. La suite navigateur démarre son propre serveur sur un port local disponible et sert le site sous `/shippingbo-api-doc/`. Elle bloque les requêtes vers l’extérieur.

```sh
npm ci --ignore-scripts
npm test
npx playwright install chromium
npm run test:browser
```

`npm test` vérifie la structure et les références OpenAPI, les liens, les ressources et le rendu de toutes les pages en français et en anglais. Le test de rendu modifie un catalogue en mémoire pour vérifier l’ajout, la modification et la suppression d’opérations. Playwright couvre Chromium sur ordinateur et mobile, dont les catégories, badges, tutoriels, images, tableaux de quotas, exemples, copie, recherche clavier, préférences et téléchargement. Une opération fictive permet de vérifier le titre et la catégorie d’une ressource nouvellement ajoutée.

### Anomalies OpenAPI déjà présentes

- [tests/known-issues.json](tests/known-issues.json) répertorie les **16 anomalies de l’archive**. Neuf entrées de brouillon ont une méthode inconnue, cinq opérations ont un objet de réponses vide et deux chemins contiennent une accolade fermante supplémentaire.
- [tests/known-schema-issues.json](tests/known-schema-issues.json) répertorie **14 emplacements supplémentaires** détectés par la validation stricte. La spécification principale comporte sept listes de paramètres dupliqués, cinq paramètres sans nom et un code de réponse vide. OAuth comporte un nom de composant de sécurité avec espaces.

Ces entrées donnent lieu à un avertissement. Une nouvelle anomalie entraîne un échec. Lors d’une correction approuvée du contrat, retirez les entrées résolues dans la même pull request.

## Maintenir la documentation

### Ajouter, modifier ou supprimer une opération

Éditez `paths` dans `docs/api.json` pour l’API Shippingbo ou `docs/OAuth.json` pour le service OAuth. Indiquez la méthode, un résumé explicite, les paramètres, les réponses et, selon le cas, le corps et ses exemples. Réutilisez les composants via des références locales `#/components/…`. Le site prend en compte les changements au déploiement. Si un tutoriel contient un lien vers une opération supprimée, mettez aussi ce tutoriel à jour dans les deux langues.

### Classer une ressource

Dans `docs/app.js`, ajoutez une règle dans `groups` avant la règle finale, avec les noms français et anglais et une icône existante. Chaque premier segment de chemin forme une sous-catégorie. Ajoutez ses libellés métier à `resourceLabels` et, si nécessaire, sa position dans `priority`. Les ressources sans règle apparaissent dans **Autres ressources**. Leur libellé est dérivé du chemin en l’absence de traduction métier.

### Traduire une opération ou l’interface

Renseignez le résumé et les descriptions de référence dans le fichier OpenAPI. Dans `docs/api-fr.json`, ajoutez le texte anglais exact comme clé et le texte français comme valeur. Le site affiche le texte OpenAPI d’origine lorsqu’une traduction manque. Les libellés d’interface sont définis dans `docs/app.js`.

### Ajouter un tutoriel

Ajoutez la même clé dans `docs/fr.json` et `docs/guides.json` (anglais), avec le titre, le HTML, la catégorie, les exemples et le sommaire. Pour l’afficher dans un parcours, ajoutez sa clé à `tracks` dans `docs/app.js`. Utilisez `#doc/identifiant` pour lier un tutoriel et `#get/orders` pour lier une opération. Les images se placent dans `docs/assets/images/` et s’utilisent avec des chemins relatifs. Les tableaux de quotas proviennent du tutoriel `throttling`. Utilisez des données fictives et des identifiants de substitution dans les exemples et les captures.

## Contrôler les droits et les paramètres d’une opération

Pour l’API v1, vérifier le couple contrôleur/action dans les routes Rails puis dans
`RequestableRoutesByApiV1`. Une action autorisée par cette liste ne garantit pas
qu’une application dispose du droit de l’appeler.

Comparer les scopes activés par Doorkeeper dans le serveur OAuth aux rôles attribués
par `OauthApplicationUserActivator` et aux actions de `AccessAuthorizationFactory`
dans OMS. Le rôle de base `Api` est attribué automatiquement. Certaines options,
la propriété de la ressource et les politiques du compte peuvent encore limiter l’accès.

- Déclarer les scopes publics dans le flux `ShippingboAuth`. Chaque objet du tableau
  `security` est une possibilité distincte. Garder les deux en-têtes communs dans
  chaque possibilité. Les scopes réunis dans un même tableau sont cumulatifs.
- Pour un accès de base, utiliser `x-scope-status` avec `base-access`.
  En l’absence de correspondance vérifiée, utiliser `unverified-scope` ou
  `unverified-route`. Ces deux états indiquent une incertitude documentaire.
  L’authentification globale continue de s’appliquer.
- Pour la création d’un webhook, `x-object-scopes` indique les alternatives à
  ajouter à `web_hook` selon `object_class`. Vérifier les règles de
  `UpdateHookConstants` et les contrôles du contrôleur.
- Comparer les paramètres autorisés aux validations du modèle, aux valeurs par défaut,
  aux transformations avant validation et aux tests de contrôleur. Vérifier les filtres
  imposés par `MandatorySearchParamsForIndex`. Séparer les schémas de création,
  de modification et de lecture lorsque les champs autorisés diffèrent.
- Traduire chaque description dans `docs/api-fr.json`. Vérifier les variantes
  de paramètres avec `npm test` puis le rendu avec `npm run test:browser`.

## Explorer les schémas OpenAPI

Lancez `python3 -m http.server 8787 --directory docs` et ouvrez
[POST /orders](http://localhost:8787/#post/orders). Le navigateur charge les modules ES
et la spécification depuis la même origine. Le site fonctionne aussi sous un préfixe
d’URL et ne nécessite aucune compilation.

- Recherchez un nom ou une description pour ouvrir les branches correspondantes.
  Les compteurs décrivent chaque niveau du schéma. Le caractère obligatoire du corps
  est indépendant des propriétés exigées lorsque ce corps est fourni.
- Activez une ligne pour consulter ses contraintes et retrouver sa valeur JSON.
  Le chevron ouvre les enfants. Un clic sur une clé JSON retrouve le champ par son
  chemin, par exemple `order_items_attributes[].quantity`.
- **Minimal** conserve les propriétés obligatoires, **Complet** inclut les optionnelles
  et **Exemples** présente les données documentées lorsqu’elles existent. Les exemples
  générés sont indicatifs. Vérifiez les avertissements et les contraintes métier
  avant toute utilisation. Copier et télécharger ne lancent aucune requête API.
- Sélectionnez un statut HTTP pour consulter les formats et en-têtes associés.
  Une réponse sans corps ne donne pas lieu à un exemple JSON fictif.

### Maintenance du lecteur

`docs/components/endpoint.js` organise paramètres, corps, réponses et exemples de code.
`schema-table.js` et `json-viewer.js` partagent les chemins et l’état de sélection.
`ui.js` gère le rendu du texte et du sous-ensemble Markdown. Échappez toute valeur
issue du contrat et fournissez les libellés dans les deux langues.
`docs/utils/schema.js` résout les références locales et les compositions.
`docs/utils/examples.js` génère les valeurs selon le sens requête ou réponse.
`docs/styles/schema.css` utilise les couleurs du thème et adapte les lignes en fiches.
Aucun champ métier ne doit être ajouté aux composants pour décrire une nouvelle route.
N’intégrez jamais de secrets dans les exemples, le contrat reste téléchargeable tel quel.

Après `npm ci` et `npx playwright install chromium`, lancez `npm test` puis
`npm run test:browser`. Ajoutez les cas de résolution et de génération dans
`tests/schema.test.mjs` et les interactions dans `tests/browser.mjs`.
Les tests utilisent les fichiers locaux. Les contrôles GitHub Actions restent
indépendants de la publication Cloudflare.

## Déployer sur Cloudflare Pages

Dans **Workers & Pages**, créez ou configurez un projet Pages relié au dépôt GitHub `Facilecomm/shippingbo-api-doc`. Renseignez ces paramètres de build. [Guide Cloudflare pour un site HTML statique](https://developers.cloudflare.com/pages/framework-guides/deploy-anything/)

| Paramètre | Valeur |
| --- | --- |
| Branche de production | `main` |
| Répertoire racine | Racine du dépôt |
| Préréglage | Aucun |
| Commande de build | `exit 0` |
| Répertoire de sortie | `docs` |

Cloudflare déploie la production depuis `main`. Les aperçus des autres branches se règlent dans **Branch control**. Pour un domaine personnalisé, utilisez **Custom domains** dans le projet Pages. [Gestion des branches](https://developers.cloudflare.com/pages/configuration/branch-build-controls/) · [Domaines personnalisés](https://developers.cloudflare.com/pages/configuration/custom-domains/)

Le workflow GitHub Actions **Documentation Shippingbo** exécute les tests à chaque pull request, push sur `main` et déclenchement manuel. Cloudflare déclenche son déploiement indépendamment de ce workflow. Pour garantir une validation avant publication, protégez `main` contre les pushes directs et rendez obligatoire le check **OpenAPI, guides et navigateur** avant la fusion.

## Page 404 sur Cloudflare Workers

Le projet Workers Builds `shippingbo-api-doc` doit utiliser la racine du dépôt
comme répertoire de travail. La commande `npx wrangler deploy` lit
`wrangler.jsonc`, qui publie uniquement `docs/`. Le réglage
`assets.not_found_handling` vaut `404-page` pour servir `docs/404.html`
avec le statut HTTP 404 en conservant le chemin demandé.

Pour tester avant publication, lancer `npx wrangler dev --local` depuis la racine
et ouvrir `/test` puis `/test/a/b` sur le serveur indiqué. Vérifier le statut 404,
le contenu HTML et les liens de retour. Les fragments commençant par `#`
restent gérés dans le navigateur.

## Prévisualisation de la Label API

Servez `docs/` à la racine du serveur local, puis ouvrez `/label/` ou choisissez **Label API** dans le sélecteur. L’OMS reste à la racine et ses liens existants conservent leur destination.

- Le catalogue dans `docs/components/api-switch.js` associe un nom à un dossier relatif. Chaque API possède sa propre entrée HTML et son propre contrat. Pour ajouter une API, déclarez son dossier dans le catalogue et chargez le sélecteur et sa feuille de style depuis son entrée.
- `docs/label/api.json` provient de Label API 2.0. Les liens Stoplight ont été adaptés à la navigation locale. Ne fusionnez pas ce fichier avec `docs/api.json`.
- `docs/components/api-docs.js` construit la navigation, la recherche par titre et route, et les exemples HTTP. Le composant partagé `endpointView` affiche les paramètres, corps et réponses. Les appels HMAC sont destinés au transporteur. Le suivi utilise les en-têtes de l’API TMS.
- Les guides sont des fragments HTML statiques de confiance sous `docs/label/fr/` et `docs/label/en/`. Ajoutez les deux versions dans une balise `<template>` et déclarez leur identifiant dans `guides`. Relisez le HTML avant intégration. Les descriptions de schémas sans traduction restent en anglais.
- Lancez `npm test` puis `npm run test:browser`. Lors de l’ajout de guides ou d’opérations, vérifiez les nombres attendus dans les tests Label et les règles de sélection du serveur et des en-têtes.

La route de retour utilise les références de l’aller dans le contrat fourni. Vérifiez ce point avec le responsable de l’API avant de remplacer les références par les modèles de retour.

### Autres API

| Dossier | Usage | Opérations | Guides FR/EN |
| --- | --- | --- | --- |
| `docs/tms/` | Consommer le TMS Shippingbo | 5 | 3 |
| `docs/marketplace/` | Exposer un connecteur marketplace | 5 | 2 |
| `docs/label-provider/` | Gérer les abonnements et partenariats | 8 | 1 |

Chaque dossier contient une entrée `index.html`, un contrat `api.json` et un module `config.js`. Celui-ci déclare les guides, les titres traduits, le sens des appels et les en-têtes d’exemple. Utilisez `overrides` pour les exceptions par chemin. Le rendu et les styles sont communs dans `components/api-docs.js` et `styles/api-docs.css`.

Les contrats TMS et Label Provider ont été convertis de YAML en JSON. Les versions anglaises des guides reprennent les archives avec des liens locaux et des exemples adaptés. Le guide TMS de génération remplace un brouillon vide. Les versions françaises sont des synthèses. Pour ajouter une documentation, reprenez cette structure, inscrivez le dossier dans le sélecteur et complétez les contrôles de navigation et de références.
