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

Ouvrir `http://127.0.0.1:4173/`. Ce serveur ne sert que les fichiers statiques : les formulaires y retombent sur un brouillon d’e-mail. Pour tester l’envoi, lancer le Worker en local avec `npx wrangler dev` (Node 22 ou plus récent).

`npm run check` valide les pages, le référencement de base, les expositions, les redirections, puis le Worker des formulaires avec un faux Resend (aucun e-mail envoyé).

- `src/home.html` : modèle de l’accueil, en-tête et pied de page partagés.
- `src/styles.css` : identité et mise en page responsive.
- `src/site.js` : menu mobile, effets, envoi des formulaires.
- `data/catalogue.json` : catalogue vérifié, prix, disponibilité et liens d’achat.
- `data/exhibitions.json` : expositions, relevées dans les publications Instagram de l’artiste. Le champ `press` liste les articles de presse vérifiés (lus à la source le 15 décembre 2026) : `namesArtist` vaut `true` quand l’article cite Rémi Aldeguer, `false` quand il parle seulement de l’évènement. Ne citer que des articles lus, sans reprendre leur texte. Sucy Info n°273 date l’accueil du public du 20 au 23 décembre 2022 ; le site garde les dates de l’artiste (19 au 24).
- `data/analytics.json` : mesure d’audience, éteinte tant que les valeurs sont vides. `googleAnalyticsId` (forme `G-…`) active le bandeau de consentement : Google Analytics n’est chargé par `src/site.js` qu’après un « Accept », le choix est gardé six mois et se change par « Cookie settings » en pied de page. `cloudflareBeaconToken` ajoute la balise Cloudflare Web Analytics, sans cookie ; le laisser vide tant que Cloudflare injecte la balise lui-même (réglage « Enable » de Web Analytics, en place depuis le 15 décembre 2026), sinon les visites seraient comptées deux fois. L’identifiant Google est celui de la propriété « Art-Fadist shop property », créée à l’époque du site WordPress. Ces deux valeurs sont publiques (elles figurent dans les pages), ce ne sont pas des secrets. Essai local du bandeau : `GA_ID=G-TEST000000 node scripts/build.mjs`, puis reconstruire sans la variable.
- `data/music.json` : sorties musicales de The Fadist (Spotify, plus un album sur Bandcamp) et titres plus anciens (SoundCloud).
- `worker/index.mjs` : Worker Cloudflare, seul code serveur : reçoit `/api/contact` et envoie l’e-mail via Resend. Tout le reste est servi en statique.
- `scripts/thumbs.sh` : vignettes 640 px des œuvres (macOS), à relancer après l’ajout d’une image.
- `scripts/build.mjs` : génération des pages du catalogue, des fiches et des pages éditoriales.
- `dist/assets/` : images optimisées appartenant à l’artiste.

## Contenus repris

Catalogue importé le **7 octobre 2026** depuis l’API publique du site : 24 œuvres, dont 4 tirages. Les données historiques de prix et de stock restent dans le fichier source ; les prix, offres d’achat et liens WooCommerce ne sont plus affichés. Les visiteurs contactent directement l’artiste à propos d’une œuvre. Aucun compte client, commande ou donnée privée n’a été importé.

Mise à jour du **9 décembre 2026** depuis le compte Instagram de l’artiste (@art_fadist) : 15 œuvres ajoutées, soit 39 au total. Titres, techniques et dimensions viennent des légendes des publications ; les images sont celles des publications, sauf Beasts, tirée du fichier de l’artiste. Ces fiches portent `source: "instagram"` et le lien de la publication, sans prix ni lien de boutique. Les peintures numériques ont le type `Digital painting` et figurent dans la collection, pas dans les tirages encadrés.

Les textes de remplissage des anciennes fiches ont été retirés ; la description incohérente de Beating dots a été omise. Les dimensions de neuf toiles proviennent des fichiers de l’artiste ou d’une description publique vérifiée. Les tirages indiquent uniquement la dimension du cadre vérifiée (30 × 40 cm).

## Formulaires de contact (Resend)

Les formulaires Contact et Custom portrait envoient le message à l’artiste via [Resend](https://resend.com), depuis le Worker (`worker/index.mjs`). Rien n’est stocké. L’e-mail arrive sur `CONTACT_TO` (secret du Worker) avec l’adresse du visiteur en « Répondre à » : répondre depuis la boîte de réception répond directement au visiteur.

Protections : origine vérifiée, JSON uniquement, taille limitée, champs validés, champ piège invisible et délai minimal de saisie contre les robots. Les journaux ne contiennent que le code d’erreur de Resend, jamais le message. Si l’envoi échoue ou n’est pas configuré, la page ouvre un brouillon d’e-mail, comme avant.

Mise en service :

1. Créer un compte Resend et une clé API (droit « Sending access »).
2. Enregistrer la clé comme secret du Worker, sans jamais l’écrire dans un fichier : `npx wrangler secret put RESEND_API_KEY`.
3. Enregistrer le destinataire comme secret : `npx wrangler secret put CONTACT_TO`. L’adresse reste hors du dépôt, qui est public.
4. `art-fadist.com` est vérifié dans Resend depuis le 9 décembre 2026 (région Irlande). Les enregistrements ajoutés dans Cloudflare : TXT `resend._domainkey` (DKIM), CNAME `send` et `rsend` (envoi), TXT `_dmarc` en `p=none`. Les MX OVH du domaine ne sont pas touchés. L’expéditeur est `website@art-fadist.com` (`CONTACT_FROM` dans `wrangler.jsonc`).

## Référencement (SEO et GEO)

- Chaque page a un titre et une description uniques, une URL canonique sur `https://art-fadist.com`, les balises Open Graph et Twitter (image de l’œuvre, dimensions réelles) et un seul `h1`.
- Données structurées schema.org en un graphe par page : l’artiste (`Person`, avec Instagram, Spotify et SoundCloud), le site (`WebSite`), la page (`ItemPage`, `CollectionPage`, `ProfilePage`, `ContactPage`), le fil d’Ariane, chaque œuvre (`VisualArtwork`, sans offre de vente), le portrait sur commande (`Service`) et chaque exposition (`ExhibitionEvent`).
- Chaque fiche d’œuvre porte un paragraphe factuel généré depuis le catalogue (technique, dimensions, collection), facile à citer pour un moteur ou un assistant.
- `llms.txt` résume le site pour les modèles de langage ; `robots.txt` accueille explicitement les robots d’IA (GPTBot, ClaudeBot, PerplexityBot, etc.) et ferme seulement `/api/`.
- `sitemap.xml` avec dates et images ; les anciennes adresses WordPress qui ont un équivalent redirigent en 301 (`dist/_redirects`, adresses exactes puis familles avec `*`), les autres (flux, panier, compte, pages de pièces jointes, images `wp-content`) répondent 404 volontairement ; cache d’une semaine sur les images et en-têtes de sécurité (`dist/_headers`).
- Performance : vignettes 640 px dans les grilles (environ 4 fois plus légères), dimensions d’image réelles, polices chargées en parallèle depuis le `<head>`.

## Expositions

La page `/exhibitions/` et l’encart de « Meet Fadist » viennent de `data/exhibitions.json`, relevé le 9 décembre 2026 dans les publications Instagram : La Gouttière (Paris, depuis le 14 mai 2026), Cercle des Artistes de Paris au Parc Floral (2024), La Boutique Éphémère à Sucy-en-Brie (2024), Fadist in Wonderland à la Galerie Azote (2023), Art & Jardin au 12 à Sucy-en-Brie (2023) et la première exposition du 12 (décembre 2022, année déduite de la chronologie du compte). Les images sont les affiches et photos publiées par l’artiste. Pour ajouter une exposition : une entrée dans le fichier, l’image dans `dist/assets/exhibitions/`, puis `npm run build`.

La page `/music/` vient de `data/music.json`, relevé le 9 décembre 2026 sur Spotify (Time, 2022 ; Inner Compass, 2021 ; Modern Shift, 2020), le 10 décembre sur Bandcamp (album Alice and the fading wonderland, 2021, absent de Spotify, écouté par le lecteur Bandcamp) et SoundCloud (titres de 2021). Sa direction artistique reprend celle des pochettes : vert sauge et papier clair d’Inner Compass, cœurs gravés à l’encre, grain, étiquettes à la machine à écrire, capitales fines très espacées. Les pochettes sont dans `dist/assets/music/`. Le lecteur Spotify n’est chargé qu’au clic sur « Play here ». En dessous, la section « On SoundCloud » liste les 24 titres du compte (relevés le 10 décembre 2026, clé `soundcloud` du fichier) ; un clic sur un titre charge le lecteur SoundCloud, un seul à la fois. Pour ajouter une sortie : une entrée dans le fichier, la pochette dans `dist/assets/music/`, puis `npm run build`.

Référencement du nom : la page « Meet Fadist » porte le titre « Rémi Aldeguer, painter and musician known as Fadist », une section de questions et réponses (« Who is Rémi Aldeguer? », etc.) reprise en données structurées `FAQPage` et dans `llms.txt`, et la fiche `Person` commune à toutes les pages (prénom, nom, alias Fadist, Art Fadist, The Fadist, métiers, profils Spotify, SoundCloud, Bandcamp, YouTube, Instagram). `/remi-aldeguer/` redirige vers `/about/`.

Moteurs de recherche : la propriété de domaine `art-fadist.com` est validée dans Google Search Console depuis le 10 décembre 2026 (compte Google personnel de l’artiste) par un enregistrement TXT `google-site-verification` à la racine de la zone Cloudflare, à ne pas supprimer. Le sitemap `https://art-fadist.com/sitemap.xml` y est envoyé. Le site est aussi validé dans Bing Webmaster Tools depuis le 10 décembre 2026 (connexion avec le même compte) par un enregistrement CNAME vers `verify.bing.com`, en DNS seul dans la zone Cloudflare, à ne pas supprimer non plus. Le même sitemap y est envoyé.

Expositions, points vérifiés le 10 décembre 2026 : l’article de l’ancien site WordPress sur la première exposition du 12 a été publié le 3 janvier 2023, l’exposition date donc bien de décembre 2022 ; l’affiche de Fadist in Wonderland ne nomme que Fadist. La mention « based in France » reprend la bio Instagram de l’artiste.

Formulaires de contact, test du 10 décembre 2026 sur le site en ligne : Resend refusait l’envoi (« API key is invalid »). Le secret `RESEND_API_KEY` du Worker a été remplacé le jour même par une nouvelle clé Resend nommée « art-fadist-site » (envoi seul, domaine art-fadist.com), saisie par l’artiste avec `npx wrangler secret put RESEND_API_KEY`, et le formulaire envoie de nouveau. Les e-mails reçus par l’artiste ont une version HTML aux couleurs du site (`emailHtml` dans `worker/index.mjs` : fond nuit, médaillon `dist/assets/email-orb.png`, message sur carte crème à liseré rose, bouton « Reply to … »), en plus de la version texte ; tout ce que saisit le visiteur y est échappé. En cas de refus, le Worker écrit dans ses journaux le motif donné par Resend, adresses masquées, jamais le message ni l’expéditeur.

Mobile : sous 1100 px, chaque titre de page est dimensionné pour que son mot le plus long tienne à l’écran (variable `--w` calculée par `scripts/build.mjs` à partir des largeurs de lettres de la police Syne). Sous 640 px, la collection passe sur deux colonnes, les filtres défilent horizontalement et les liens du menu et du pied de page ont une hauteur adaptée au pouce.

## Mise en ligne et passage sur art-fadist.com

Version Cloudflare (9 décembre 2026) : le site est publié comme Worker à fichiers statiques nommé `art-fadist`, sur https://art-fadist.aldeguer-remi.workers.dev. La configuration est dans `wrangler.jsonc` (dossier `dist/`, page 404 personnalisée, barre oblique finale automatique). Pour republier après `npm run build`, avec Node 22 ou plus récent et Wrangler connecté au compte : `npx wrangler deploy`. Le domaine art-fadist.com n’est pas encore raccordé à cette version : la procédure est dans `cloudflare/BASCULE.md`, avec la zone DNS à importer.

La galerie est hébergée via Sites avec un accès public, sans connexion requise. Le manifeste `.openai/hosting.json` identifie cette version. Les domaines `art-fadist.com` et `www.art-fadist.com` sont raccordés côté DNS chez OVH. Le domaine principal utilise les adresses A fournies par Sites et `www` le CNAME `custom-domains.chatgpt.site.`. Les certificats HTTPS sont gérés par l’hébergement. Les enregistrements de messagerie (MX, SPF, DKIM et découverte automatique) et les serveurs DNS OVH sont conservés. L’ancien hébergement WordPress n’a pas été supprimé.

Le choix retenu est une galerie avec prise de contact uniquement. Les liens panier, compte et paiement ont été retirés. Les fiches publient des métadonnées VisualArtwork sans offre commerciale et ouvrent une demande par e-mail avec le nom de l’œuvre. Le raccordement du domaine au nouveau site ne nécessite donc pas de conserver WooCommerce dans le parcours public. Les tests vérifient qu’aucun lien de navigation ne renvoie vers l’ancienne boutique.

Les anciens chemins produits et catégories sont conservés. Les anciens chemins About, Blog et Custom Portrait redirigent vers leurs équivalents. Le sitemap et les URL canoniques sont préparés pour `art-fadist.com` ; ils devront être adaptés si l’adresse finale change.

Les visuels, œuvres et textes restent la propriété de Rémi Aldeguer.
