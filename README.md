# Art Fadist

Reconstruction du site de Rémi Aldeguer, en conservant le logo, la couleur verte, les œuvres et le contenu anglais du site actuel.

## Direction visuelle

Refonte psychédélique du 9 décembre 2026. La palette vient des toiles : fond noir, cobalt, turquoise, cyan, un accent cramoisi et le blanc os des contours. Un shader WebGL (`src/site.js`) peint en fond des aplats de couleur séparés par d’épais traits noirs, comme les créatures de Rémi, et réagit au pointeur. Typographies : Syne (titres), Instrument Serif italique (accents irisés), DM Sans (texte).

L’accueil enchaîne un hero avec un œil qui suit le curseur, deux bandeaux défilants avec les titres des œuvres, un manifeste, une sélection d’œuvres en cartes holographiques inclinables, un kaléidoscope animé à partir de *Mind maze*, l’éventail des tirages encadrés et la présentation de l’artiste.

Les œuvres ne sont jamais recadrées. Les apparitions au défilement utilisent `animation-timeline: view()` et ne masquent aucun contenu sur les navigateurs qui ne la gèrent pas. Avec `prefers-reduced-motion`, le shader rend une seule image et les animations sont coupées. Sans WebGL, un dégradé CSS prend le relais.

## Lancer et modifier

Node.js 20 ou plus récent, sans dépendance externe.

```sh
npm run build
npm run check
npm run dev
```

Ouvrir `http://127.0.0.1:4173/`. Le dossier `dist/` peut être hébergé comme un site statique.

- `src/home.html` : modèle de l’accueil, en-tête et pied de page partagés.
- `src/styles.css` : identité et mise en page responsive.
- `src/site.js` : menu mobile et préparation des e-mails.
- `data/catalogue.json` : catalogue vérifié, prix, disponibilité et liens d’achat.
- `scripts/build.mjs` : génération des pages du catalogue, des fiches et des pages éditoriales.
- `dist/assets/` : images optimisées appartenant à l’artiste.

## Contenus repris

Catalogue importé le **7 octobre 2026** depuis l’API publique du site : 24 œuvres, dont 4 tirages. Les données historiques de prix et de stock restent dans le fichier source ; les prix, offres d’achat et liens WooCommerce ne sont plus affichés. Les visiteurs contactent directement l’artiste à propos d’une œuvre. Aucun compte client, commande ou donnée privée n’a été importé.

Les textes de remplissage des anciennes fiches ont été retirés ; la description incohérente de Beating dots a été omise. Les dimensions de neuf toiles proviennent des fichiers de l’artiste ou d’une description publique vérifiée. Les tirages indiquent uniquement la dimension du cadre vérifiée (30 × 40 cm).

Les formulaires ouvrent un brouillon dans l’application e-mail du visiteur : ils n’envoient ni ne stockent de messages sur un serveur. Le libellé et les instructions rendent ce comportement explicite.

## Mise en ligne et passage sur art-fadist.com

Version Cloudflare (9 décembre 2026) : le site est publié comme Worker à fichiers statiques nommé `art-fadist`, sur https://art-fadist.aldeguer-remi.workers.dev. La configuration est dans `wrangler.jsonc` (dossier `dist/`, page 404 personnalisée, barre oblique finale automatique). Pour republier après `npm run build`, avec Node 22 ou plus récent et Wrangler connecté au compte : `npx wrangler deploy`. Le domaine art-fadist.com n’est pas encore raccordé à cette version : la procédure est dans `cloudflare/BASCULE.md`, avec la zone DNS à importer.

La galerie est hébergée via Sites avec un accès public, sans connexion requise. Le manifeste `.openai/hosting.json` identifie cette version. Les domaines `art-fadist.com` et `www.art-fadist.com` sont raccordés côté DNS chez OVH. Le domaine principal utilise les adresses A fournies par Sites et `www` le CNAME `custom-domains.chatgpt.site.`. Les certificats HTTPS sont gérés par l’hébergement. Les enregistrements de messagerie (MX, SPF, DKIM et découverte automatique) et les serveurs DNS OVH sont conservés. L’ancien hébergement WordPress n’a pas été supprimé.

Le choix retenu est une galerie avec prise de contact uniquement. Les liens panier, compte et paiement ont été retirés. Les fiches publient des métadonnées VisualArtwork sans offre commerciale et ouvrent une demande par e-mail avec le nom de l’œuvre. Le raccordement du domaine au nouveau site ne nécessite donc pas de conserver WooCommerce dans le parcours public. Les tests vérifient qu’aucun lien de navigation ne renvoie vers l’ancienne boutique.

Les anciens chemins produits et catégories sont conservés. Les anciens chemins About, Blog et Custom Portrait redirigent vers leurs équivalents. Le sitemap et les URL canoniques sont préparés pour `art-fadist.com` ; ils devront être adaptés si l’adresse finale change.

Les visuels, œuvres et textes restent la propriété de Rémi Aldeguer.
