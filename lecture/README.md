# 阅读 — Lecture

Une petite application pour **lire du chinois** : un appui sur un mot donne son
pinyin, son sens français et son niveau HSK. Sans compte, sans abonnement, sans
dépendance, utilisable hors ligne.

C'est le pendant de *Cartes* (les fiches) : là on travaille le mot, ici on
travaille le texte. Les deux projets sont **indépendants** — ni les données ni
le stockage ne sont partagés.

## Utiliser

Ouvrir `index.html` (ou l'adresse GitHub Pages, voir plus bas), choisir un texte.

| Geste | Effet |
|---|---|
| appui sur un **mot** | sa bulle : le mot, son pinyin, son sens, son niveau HSK |
| bouton **拼音** | montre ou cache le pinyin au-dessus des caractères |
| bouton **FR** | montre ou cache la traduction française de chaque phrase |
| **←** | retour au sommaire |

Les mots **au-dessus du niveau du texte** sont soulignés en pointillés (dans un
texte HSK 2, un mot HSK 4 est marqué). La position de lecture, le dernier texte
et les deux réglages sont retenus dans le navigateur (clé `hanzi-lecture-v1`).

## Les textes

`data/texts.json` contient tout :

```json
{
  "textes": [
    {
      "titre": "省钱机器人",
      "titreFr": "Le robot qui fait des économies",
      "niveau": "HSK 2",
      "phrases": [
        { "zh": "小明，你手里拿的是什么？",
          "fr": "Xiaoming, qu'est-ce que tu as dans les mains ?",
          "mots": ["小明", "你", "手里", "拿", "的", "是", "什么"] }
      ]
    }
  ],
  "mots": {
    "跑步机": { "pinyin": "pǎobùjī", "fr": "tapis de course", "hsk": 2 }
  }
}
```

- `mots` : la liste des mots de chaque phrase (découpage fait à la construction) ;
- `mots` (le second) : le lexique — pinyin, sens français, niveau HSK (0 = hors
  des listes).

Pour ajouter un texte : le découper (le plus long mot d'abord, avec CC-CEDICT),
lever le pinyin et le niveau HSK (listes officielles HSK 3.0), traduire les mots
et les phrases, puis écrire une entrée ici.

## Publier sur GitHub Pages (pour le téléphone)

1. Créer un dépôt public **`hanzi-lecture`** sur GitHub ;
2. y pousser ce dossier (`main`) ;
3. *Settings → Pages → Build and deployment* : **Source : Deploy from a branch**,
   **Branche : main**, **dossier : / (root)** → *Save* ;
4. au bout d'une minute : `https://<ton-compte>.github.io/hanzi-lecture/`.

Tous les chemins sont relatifs : l'application fonctionne aussi bien à la racine
d'un domaine que dans un sous-dossier (`/hanzi-lecture/`).

## Fichiers

```
index.html            sommaire + lecteur
assets/app.js         logique (chargement, bulle, réglages, progression)
assets/style.css      style (nuit et or)
data/texts.json       les textes et le lexique
service-worker.js     hors ligne (cache v2)
```

Aucune dépendance, aucun build : ce sont des fichiers statiques.
