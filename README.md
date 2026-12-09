# Art Fadist

Reconstruction du site de Rémi Aldeguer, en conservant le logo, la couleur verte, les œuvres et le contenu anglais du site actuel.

## Direction visuelle

Direction du 9 décembre 2026, tirée du travail de Rémi et de l’esprit dessin animé cosmique de la série *The Midnight Gospel* (sans en reprendre d’éléments).

- **Fond** : le noir des toiles. **Couleurs** : les bleus, le turquoise et les verts mousse des créatures, le rose vif de *Giraffe X Psylocibin*, l’ocre et le violet des pièces numériques, le blanc os des dessins au trait.
- **Contours** : tout est cerné d’un trait d’encre épais avec une ombre décalée en aplat, comme un vitrail ou un autocollant.
- **Fond animé** (`src/site.js`) : un shader WebGL dessine des éclats de vitrail aux couleurs des toiles, séparés par des plombs noirs qui « bouillonnent » comme un dessin animé fait main, avec des étoiles dans les éclats sombres. Il suit le pointeur.
- **Lettrage** : Syne pour les titres, DM Sans pour le texte, et une gothique (Grenze Gotisch) pour les mots d’accent, en écho à l’affiche « Fadist in Wonderland ». Aucun italique, aucun tiret long dans les textes.
- **Motifs** : des yeux en amande à l’iris vert qui suivent le curseur, une spirale, des rangées de points, un cœur rouge et des étoiles, repris des toiles et des dessins.

L’accueil enchaîne le hero, deux bandeaux défilants avec les titres des œuvres, le manifeste entouré d’yeux, une sélection d’œuvres en cartes inclinables, un kaléidoscope animé à partir de *Mind maze*, l’éventail des tirages encadrés et la présentation de l’artiste.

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

Mise à jour du **9 décembre 2026** depuis le compte Instagram de l’artiste (@art_fadist) : 15 œuvres ajoutées, soit 39 au total. Titres, techniques et dimensions viennent des légendes des publications ; les images sont celles des publications, sauf Beasts, tirée du fichier de l’artiste. Ces fiches portent `source: "instagram"` et le lien de la publication, sans prix ni lien de boutique. Les peintures numériques ont le type `Digital painting` et figurent dans la collection, pas dans les tirages encadrés.

Les textes de remplissage des anciennes fiches ont été retirés ; la description incohérente de Beating dots a été omise. Les dimensions de neuf toiles proviennent des fichiers de l’artiste ou d’une description publique vérifiée. Les tirages indiquent uniquement la dimension du cadre vérifiée (30 × 40 cm).

Les formulaires ouvrent un brouillon dans l’application e-mail du visiteur : ils n’envoient ni ne stockent de messages sur un serveur. Le libellé et les instructions rendent ce comportement explicite.

## Mise en ligne et passage sur art-fadist.com

Version Cloudflare (9 décembre 2026) : le site est publié comme Worker à fichiers statiques nommé `art-fadist`, sur https://art-fadist.aldeguer-remi.workers.dev. La configuration est dans `wrangler.jsonc` (dossier `dist/`, page 404 personnalisée, barre oblique finale automatique). Pour republier après `npm run build`, avec Node 22 ou plus récent et Wrangler connecté au compte : `npx wrangler deploy`. Le domaine art-fadist.com n’est pas encore raccordé à cette version : la procédure est dans `cloudflare/BASCULE.md`, avec la zone DNS à importer.

La galerie est hébergée via Sites avec un accès public, sans connexion requise. Le manifeste `.openai/hosting.json` identifie cette version. Les domaines `art-fadist.com` et `www.art-fadist.com` sont raccordés côté DNS chez OVH. Le domaine principal utilise les adresses A fournies par Sites et `www` le CNAME `custom-domains.chatgpt.site.`. Les certificats HTTPS sont gérés par l’hébergement. Les enregistrements de messagerie (MX, SPF, DKIM et découverte automatique) et les serveurs DNS OVH sont conservés. L’ancien hébergement WordPress n’a pas été supprimé.

Le choix retenu est une galerie avec prise de contact uniquement. Les liens panier, compte et paiement ont été retirés. Les fiches publient des métadonnées VisualArtwork sans offre commerciale et ouvrent une demande par e-mail avec le nom de l’œuvre. Le raccordement du domaine au nouveau site ne nécessite donc pas de conserver WooCommerce dans le parcours public. Les tests vérifient qu’aucun lien de navigation ne renvoie vers l’ancienne boutique.

Les anciens chemins produits et catégories sont conservés. Les anciens chemins About, Blog et Custom Portrait redirigent vers leurs équivalents. Le sitemap et les URL canoniques sont préparés pour `art-fadist.com` ; ils devront être adaptés si l’adresse finale change.

Les visuels, œuvres et textes restent la propriété de Rémi Aldeguer.
