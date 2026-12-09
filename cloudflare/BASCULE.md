# Bascule d’art-fadist.com vers Cloudflare

État relevé le 9 décembre 2026 :

- Bureau d’enregistrement et DNS : OVH (`dns108.ovh.net`, `ns108.ovh.net`). Le domaine expire le 15 octobre 2027.
- **DNSSEC activé** chez OVH (DS 15587, durée de cache 24 h).
- Site actuel : Sites (A `162.159.143.30` et `172.66.3.26`, `www` vers `custom-domains.chatgpt.site`).
- Messagerie OVH : MX, SPF, deux clés DKIM, autodiscover, autoconfig, IMAP et SMTP (SRV).
- Nouvelle version : Worker `art-fadist`, en ligne sur https://art-fadist.aldeguer-remi.workers.dev.

Un Worker ne peut répondre sur art-fadist.com que si le domaine est géré par Cloudflare. Il faut donc confier les DNS à Cloudflare. Le domaine reste enregistré chez OVH et la messagerie reste chez OVH.

L’ordre ci-dessous évite toute coupure : on déplace d’abord les DNS à l’identique, puis on branche le Worker.

## 1. Désactiver DNSSEC chez OVH (J-1)

OVH > Noms de domaine > art-fadist.com > DNSSEC > Désactiver.

Attendre **24 h** : sans ce délai, le domaine entier (site **et e-mails**) cesserait de répondre au changement de serveurs DNS. Vérifier que la réponse est vide :

```sh
dig +short DS art-fadist.com @a.gtld-servers.net
```

## 2. Ajouter le domaine dans Cloudflare

Cloudflare > Add a domain > `art-fadist.com` > offre **Free**. Choisir l’import manuel, puis **DNS > Records > Import and Export** avec le fichier [art-fadist.com.zone](art-fadist.com.zone).

**Décocher** « Proxy imported DNS records ». Contrôler ensuite qu’on retrouve bien 3 MX, le SPF, les 2 DKIM, les 3 SRV, autoconfig et autodiscover, tous en « DNS only ». Supprimer tout enregistrement ajouté automatiquement par Cloudflare qui ne figure pas dans le fichier.

Cloudflare affiche alors deux serveurs DNS du type `xxx.ns.cloudflare.com`.

**Fait le 9 décembre 2026 vers 19 h 30.** Zone ajoutée sur l’offre Free, fichier importé. L’import avait activé le proxy sur les A et CNAME (DKIM compris) : tous repassés en « DNS only ». Les 19 enregistrements répondent sur Cloudflare exactement comme chez OVH. Serveurs attribués : `kenneth.ns.cloudflare.com` et `mimi.ns.cloudflare.com`.

## 3. Changer les serveurs DNS chez OVH

Prévu le 10 décembre 2026 vers 18 h 30 (fin du cache DNSSEC de 24 h). **Fait le 9 décembre 2026 vers 19 h 35**, à la demande de l’artiste, en acceptant le petit risque lié au cache DNSSEC : Google et Cloudflare n’avaient déjà plus l’ancienne clé, OVH signait encore sa zone.

OVH > art-fadist.com > Serveurs DNS > Modifier : remplacer `dns108.ovh.net` et `ns108.ovh.net` par `kenneth.ns.cloudflare.com` et `mimi.ns.cloudflare.com`.

À ce stade, rien ne change pour les visiteurs ni pour les e-mails : Cloudflare sert exactement les mêmes enregistrements. Attendre que Cloudflare indique le domaine **Active** (de quelques minutes à 24 h), puis vérifier. Registre .com à jour et zone **Active** dès 19 h 40 le 9 décembre ; site et MX résolus normalement par Google et Cloudflare :

```sh
dig +short NS art-fadist.com
dig +short MX art-fadist.com
```

## 4. Redonner à Wrangler les droits sur les domaines

La connexion actuelle de Wrangler ne peut pas gérer les domaines (il manque `zone:read` et `workers_routes:write`). Depuis le dossier `la-clinique-retro-main`, avec Node 22 ou plus récent :

```sh
npx wrangler login
```

## 5. Brancher le Worker sur art-fadist.com et www

**Fait le 9 décembre 2026 à 19 h 45.** Wrangler reconnecté, A et `www` de l’ancien site supprimés, `routes` activé, Worker déployé : le nouveau site répond sur art-fadist.com et www (certificats émis). Ajouts dans Cloudflare : « Always Use HTTPS » (SSL/TLS > Edge Certificates) et la règle de redirection « Redirect from WWW to root » (301 de www vers art-fadist.com, chemin et paramètres conservés).

1. Dans Cloudflare > DNS, supprimer les deux enregistrements A de `art-fadist.com` et le CNAME `www`. Le site est alors injoignable pendant une minute environ.
2. Dans [wrangler.jsonc](../wrangler.jsonc), décommenter le bloc `routes`.
3. Depuis `art-fadist/`, lancer `npm run build` puis `npx wrangler deploy`.

Cloudflare crée les enregistrements et les certificats HTTPS pour les deux adresses.

## 6. Vérifier

```sh
curl -sI https://art-fadist.com/ | head -1
curl -sI https://www.art-fadist.com/ | head -1
dig +short MX art-fadist.com
```

Puis envoyer et recevoir un e-mail de test sur l’adresse du domaine.

## 7. Finir

- Réactiver DNSSEC dans Cloudflare (DNS > Settings > Enable DNSSEC), puis coller l’enregistrement DS fourni dans OVH > DNSSEC.
- Quand tout fonctionne, supprimer les TXT `_openai-site-verification` et `_cf-custom-hostname` (et leurs versions `www`), puis retirer le domaine dans Sites.


**Fait le 9 décembre 2026 vers 20 h.** DNSSEC activé dans Cloudflare (clé KSK 2371, algorithme 13) et déclaré chez OVH (Key Tag 2371, Flag 257, Algorithme 13, clé publique). Les quatre TXT de l’ancien hébergeur (`_openai-site-verification`, `_cf-custom-hostname`, avec leurs variantes `www`) sont supprimés. art-fadist.com est vérifié dans Resend : expéditeur `website@art-fadist.com`, destinataire `contact.thefadist@gmail.com` (secret `CONTACT_TO`). Reste à résilier l’ancien hébergement Sites côté OVH ou ChatGPT.

## Retour arrière

Jusqu’à l’étape 5, il suffit de remettre `dns108.ovh.net` et `ns108.ovh.net` chez OVH. La zone OVH n’a pas été modifiée.

Après l’étape 5, il faut recommenter `routes`, redéployer, puis recréer dans Cloudflare les deux A et le CNAME `www` du fichier de zone.
