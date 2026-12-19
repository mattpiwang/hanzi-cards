/* 阅读 — le lecteur.
   Tout tient dans ce fichier : chargement des textes, découpage affiché,
   bulle d'un mot, import d'un texte collé ou d'un fichier, progression.
   Aucune dépendance. */
(function () {
  'use strict';

  var CLE = 'hanzi-lecture-v1';          // progression
  var CLE_TEXTES = 'hanzi-lecture-textes'; // textes importés par l'utilisateur
  var DONNEES = null;          // { textes: [...], mots: {...} }
  var DICO = null;             // { mot: "pinyin|hsk" } — pinyin et niveau
  var GLOSSAIRE = null;        // { mot: "sens français" } — pour tous les mots
  var IMPORTS = [];            // textes ajoutés par l'utilisateur
  var texteCourant = null;
  var etat = { dernier: null, positions: {}, pinyin: true, fr: false };

  var el = {
    liste: document.getElementById('liste'),
    lecteur: document.getElementById('lecteur'),
    textes: document.getElementById('textes'),
    titreZh: document.getElementById('titre-zh'),
    titreFr: document.getElementById('titre-fr'),
    badge: document.getElementById('badge-niveau'),
    retour: document.getElementById('retour'),
    basculePinyin: document.getElementById('bascule-pinyin'),
    basculeFr: document.getElementById('bascule-fr'),
    texte: document.getElementById('texte'),
    progression: document.getElementById('progression'),
    bulle: document.getElementById('bulle'),
    bulleZh: document.getElementById('bulle-zh'),
    bullePinyin: document.getElementById('bulle-pinyin'),
    bulleFr: document.getElementById('bulle-fr'),
    bulleNiveau: document.getElementById('bulle-niveau'),
    ouvrirAjout: document.getElementById('ouvrir-ajout'),
    ajout: document.getElementById('ajout'),
    ajoutTitre: document.getElementById('ajout-titre'),
    ajoutTexte: document.getElementById('ajout-texte'),
    ajoutValider: document.getElementById('ajout-valider'),
    ajoutFichier: document.getElementById('ajout-fichier'),
    ajoutAnnuler: document.getElementById('ajout-annuler'),
    ajoutNote: document.getElementById('ajout-note')
  };

  var CJK = /[\u3400-\u9fff]/;

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* ---------------- progression et imports ---------------- */
  function charger() {
    try {
      var o = JSON.parse(localStorage.getItem(CLE));
      if (o && typeof o === 'object') {
        etat.dernier = o.dernier || null;
        etat.positions = o.positions || {};
        etat.pinyin = o.pinyin !== false;
        etat.fr = !!o.fr;
      }
    } catch (e) { /* privé */ }
    try {
      var t = JSON.parse(localStorage.getItem(CLE_TEXTES));
      if (Array.isArray(t)) { IMPORTS = t; }
    } catch (e) { IMPORTS = []; }
  }
  function sauver() {
    try { localStorage.setItem(CLE, JSON.stringify(etat)); } catch (e) { /* privé */ }
  }
  function sauverImports() {
    try { localStorage.setItem(CLE_TEXTES, JSON.stringify(IMPORTS)); }
    catch (e) { /* trop lourd ou privé */ }
  }

  function numeroNiveau(n) {
    if (typeof n === 'number' && n) { return n; }
    var m = /(\d)/.exec(String(n || ''));
    return m ? +m[1] : 0;
  }

  /* ---------------- le découpage d'un texte inconnu ---------------- */
  /* Coupe en phrases (ponctuation chinoise et retours à la ligne), en gardant
     la ponctuation dans la phrase. */
  function decouperEnPhrases(texte) {
    var out = [], tampon = '';
    for (var i = 0; i < texte.length; i++) {
      var ch = texte[i];
      if (ch === '\n' || ch === '\r') {
        if (tampon.trim()) { out.push(tampon.trim()); }
        tampon = '';
        continue;
      }
      tampon += ch;
      if ('。！？!?…'.indexOf(ch) !== -1) {
        while (i + 1 < texte.length && '”"』」）)'.indexOf(texte[i + 1]) !== -1) {
          i++; tampon += texte[i];
        }
        if (tampon.trim()) { out.push(tampon.trim()); }
        tampon = '';
      }
    }
    if (tampon.trim()) { out.push(tampon.trim()); }
    return out;
  }

  /* Coupe une phrase en mots : le plus long mot du dictionnaire d'abord,
     sinon un caractère ; la ponctuation et les espaces restent des jetons. */
  function decouperMots(phrase) {
    var mots = [], i = 0, n = phrase.length;
    while (i < n) {
      var ch = phrase[i];
      if (ch === ' ' || ch === '\t') { i++; continue; }
      if (CJK.test(ch)) {
        var trouve = null;
        for (var L = Math.min(6, n - i); L >= 1; L--) {
          var essai = phrase.substr(i, L);
          if ((DICO && DICO[essai] !== undefined) ||
              (DONNEES && DONNEES.mots && DONNEES.mots[essai])) {
            trouve = essai; break;
          }
        }
        if (trouve) { mots.push(trouve); i += trouve.length; continue; }
      }
      mots.push(ch);
      i++;
    }
    return mots;
  }

  /* Le pinyin, le sens et le niveau d'un mot : le lexique du texte d'abord
     (il a le français), le dictionnaire ensuite (pinyin et niveau seulement). */
  function infoMot(m) {
    var d = (DONNEES && DONNEES.mots) ? DONNEES.mots[m] : null;
    if (d && d.fr) { return d; }
    var c = DICO ? DICO[m] : null;
    var fr = (GLOSSAIRE && GLOSSAIRE[m]) || (d && d.fr) || '';
    if (c) {
      var p = c.split('|');
      return { pinyin: p[0], fr: fr, hsk: parseInt(p[1], 10) || 0 };
    }
    if (d) { return d; }
    return fr ? { pinyin: '', fr: fr, hsk: 0 } : {};
  }

  /* ---------------- écran 1 : la liste des textes ---------------- */
  function tousLesTextes() {
    var tous = DONNEES.textes.slice();
    IMPORTS.forEach(function (t) { t._importe = true; tous.push(t); });
    return tous;
  }

  function peindreListe() {
    el.textes.innerHTML = '';
    tousLesTextes().forEach(function (t, i) {
      var carte = document.createElement('div');
      carte.className = 'carte-texte';
      carte.dataset.index = i;
      carte.setAttribute('role', 'button');
      carte.tabIndex = 0;
      carte.innerHTML =
        '<h3>' + esc(t.titre) + '</h3>' +
        '<span class="badge">' + esc(t.niveau) + '</span>' +
        '<p class="cf">' + esc(t.titreFr || '') + '</p>' +
        '<p class="cfr">' + t.phrases.length + ' phrases' +
          (etat.dernier === t.id ? ' · reprendre' : '') + '</p>' +
        (t._importe ? '<button class="suppr" type="button" data-suppr="' + esc(t.id) +
          '" aria-label="Supprimer ce texte">×</button>' : '');
      el.textes.appendChild(carte);
    });
  }

  /* ---------------- écran 2 : le lecteur ---------------- */
  function appliquerMots(t) {
    t.phrases = t.phrases.map(function (p) {
      if (typeof p === 'string') { p = { zh: p, fr: '' }; }
      if (!p.mots) { p.mots = decouperMots(p.zh); }
      if (!p.fr) { p.fr = ''; }
      return p;
    });
    return t;
  }

  function peindreTexte(t) {
    texteCourant = t;
    el.titreZh.textContent = t.titre;
    el.titreFr.textContent = t.titreFr || '';
    el.badge.textContent = t.niveau;
    var niveauTexte = numeroNiveau(t.niveau);
    var importe = !!t._importe;

    el.texte.innerHTML = '';
    t.phrases.forEach(function (ph, ip) {
      var p = document.createElement('p');
      p.className = 'phrase';
      p.dataset.index = ip;

      var span = document.createElement('span');
      span.className = 'mots';
      ph.mots.forEach(function (m) {
        if (!CJK.test(m)) {
          var ponct = document.createElement('span');
          ponct.className = 'ponct';
          ponct.textContent = m === ' ' ? ' ' : m;
          span.appendChild(ponct);
          return;
        }
        var d = infoMot(m);
        var mot = document.createElement('span');
        mot.className = 'mot';
        if (importe) {
          if (!d.fr) { mot.className += ' neuf'; }
        } else {
          if (d.hsk && niveauTexte && d.hsk > niveauTexte) { mot.className += ' neuf'; }
          else if (!d.hsk && niveauTexte) { mot.className += ' neuf'; }
        }
        mot.dataset.mot = m;
        mot.innerHTML = '<ruby>' + esc(m) + '<rt>' + esc(d.pinyin || '') + '</rt></ruby>';
        span.appendChild(mot);
      });
      p.appendChild(span);

      if (ph.fr) {
        var fr = document.createElement('span');
        fr.className = 'fr';
        fr.hidden = !etat.fr;
        fr.textContent = ph.fr;
        p.appendChild(fr);
      }

      el.texte.appendChild(p);
    });

    appliquerPinyin();
    el.progression.textContent =
      (t.phrases.length + ' phrases · ' + t.niveau +
       (importe ? ' · texte importé (sans traduction des phrases)' : '') +
       ' · appui sur un mot pour son sens');
  }

  function appliquerPinyin() {
    el.texte.classList.toggle('sans-pinyin', !etat.pinyin);
    el.basculePinyin.setAttribute('aria-pressed', etat.pinyin ? 'true' : 'false');
    el.basculeFr.setAttribute('aria-pressed', etat.fr ? 'true' : 'false');
    var frs = el.texte.querySelectorAll('.fr');
    for (var i = 0; i < frs.length; i++) { frs[i].hidden = !etat.fr; }
  }

  /* ---------------- la bulle ---------------- */
  function ouvrirBulle(mot) {
    var d = infoMot(mot);
    el.bulleZh.textContent = mot;
    el.bullePinyin.textContent = d.pinyin || '';
    el.bulleFr.textContent = d.fr || '(pas de traduction en français)';
    if (d.hsk) { el.bulleNiveau.textContent = 'HSK ' + d.hsk; }
    else { el.bulleNiveau.textContent = 'hors liste HSK'; }
    el.bulle.hidden = false;
  }
  function fermerBulle() { el.bulle.hidden = true; }

  /* ---------------- navigation ---------------- */
  function ouvrirTexte(t) {
    fermerBulle();
    texteCourant = t;
    etat.dernier = t.id;
    sauver();
    peindreTexte(t);
    el.liste.hidden = true;
    el.lecteur.hidden = false;
    window.scrollTo(0, etat.positions[t.id] || 0);
  }
  function memoriserPosition() {
    if (!texteCourant) { return; }
    etat.positions[texteCourant.id] = window.scrollY;
    sauver();
  }
  function retourListe() {
    if (texteCourant) { etat.positions[texteCourant.id] = window.scrollY; sauver(); }
    fermerBulle();
    el.lecteur.hidden = true;
    el.liste.hidden = false;
    peindreListe();
  }

  /* ---------------- les appuis ---------------- */
  el.textes.addEventListener('click', function (e) {
    var suppr = e.target.closest ? e.target.closest('[data-suppr]') : null;
    if (suppr) {
      var id = suppr.getAttribute('data-suppr');
      IMPORTS = IMPORTS.filter(function (t) { return t.id !== id; });
      sauverImports();
      peindreListe();
      return;
    }
    var b = e.target.closest ? e.target.closest('.carte-texte') : null;
    if (!b) { return; }
    var t = tousLesTextes()[+b.dataset.index];
    if (t) { ouvrirTexte(t); }
  });

  el.retour.addEventListener('click', retourListe);

  el.texte.addEventListener('click', function (e) {
    var motEl = e.target.closest ? e.target.closest('.mot') : null;
    if (motEl) {
      ouvrirBulle(motEl.dataset.mot);
      return;
    }
    if (!el.bulle.hidden && !(e.target.closest && e.target.closest('#bulle'))) {
      fermerBulle();
    }
  });

  document.addEventListener('click', function (e) {
    if (el.bulle.hidden) { return; }
    var dedans = (e.target === el.bulle) || (e.target.closest && e.target.closest('#bulle'));
    var unMot = e.target.closest && e.target.closest('.mot');
    if (!dedans && !unMot) { fermerBulle(); }
  }, true);

  el.basculePinyin.addEventListener('click', function () {
    etat.pinyin = !etat.pinyin; sauver(); appliquerPinyin();
  });
  el.basculeFr.addEventListener('click', function () {
    etat.fr = !etat.fr; sauver(); appliquerPinyin();
  });

  /* ---------------- ajouter un texte ---------------- */
  function dire(t) { if (el.ajoutNote) { el.ajoutNote.textContent = t; } }

  function ajouterTexte(brut, titre) {
    var texte = String(brut || '').replace(/\r\n?/g, '\n').trim();
    if (!texte) { dire('Le texte est vide.'); return; }
    if (!CJK.test(texte)) { dire('Ce texte ne contient pas de chinois.'); return; }
    if (texte.length > 60000) { dire('Texte trop long (60000 caractères au plus).'); return; }
    var phrases = decouperEnPhrases(texte).map(function (zh) {
      return { zh: zh, fr: '', mots: decouperMots(zh) };
    });
    if (!phrases.length) { dire('Aucune phrase trouvée.'); return; }
    var nom = String(titre || '').trim() ||
      ('Texte importé ' + (IMPORTS.length + 1));
    var id = 'import-' + Date.now().toString(36);
    var t = { id: id, titre: nom, titreFr: '', niveau: 'Import', phrases: phrases, _importe: true };
    IMPORTS.push({ id: id, titre: nom, titreFr: '', niveau: 'Import',
                   phrases: phrases.map(function (p) { return { zh: p.zh, fr: '' }; }) });
    sauverImports();
    fermerAjout();
    peindreListe();
    ouvrirTexte(t);
  }

  function fermerAjout() {
    if (el.ajout) { el.ajout.hidden = true; }
    if (el.ajoutTexte) { el.ajoutTexte.value = ''; }
    if (el.ajoutTitre) { el.ajoutTitre.value = ''; }
    if (el.ajoutFichier) { el.ajoutFichier.value = ''; }
    dire('Les mots déjà connus ont leur sens français ; les autres, leur pinyin et leur niveau HSK. La traduction des phrases n\'est pas disponible pour un texte importé.');
  }

  if (el.ouvrirAjout) {
    el.ouvrirAjout.addEventListener('click', function () {
      if (!el.ajout) { return; }
      el.ajout.hidden = !el.ajout.hidden;
      if (!el.ajout.hidden && el.ajoutTexte) { el.ajoutTexte.focus(); }
    });
  }
  if (el.ajoutValider) {
    el.ajoutValider.addEventListener('click', function () {
      ajouterTexte(el.ajoutTexte ? el.ajoutTexte.value : '',
                   el.ajoutTitre ? el.ajoutTitre.value : '');
    });
  }
  if (el.ajoutAnnuler) { el.ajoutAnnuler.addEventListener('click', fermerAjout); }
  if (el.ajoutFichier) {
    el.ajoutFichier.addEventListener('change', function () {
      var f = el.ajoutFichier.files && el.ajoutFichier.files[0];
      if (!f) { return; }
      if (!/\.(txt|text|md|srt|vtt)$/i.test(f.name) && f.type && f.type.indexOf('text') !== 0) {
        dire('Format non pris en charge. Dépose un fichier .txt (ou colle le texte).');
        return;
      }
      var lecteur = new FileReader();
      lecteur.onload = function () {
        if (el.ajoutTexte) { el.ajoutTexte.value = String(lecteur.result || ''); }
        if (el.ajoutTitre && !el.ajoutTitre.value) {
          el.ajoutTitre.value = f.name.replace(/\.[^.]+$/, '');
        }
        dire('Fichier chargé : vérifie le titre, puis « Lire ce texte ».');
      };
      lecteur.onerror = function () { dire('Ce fichier n\'a pas pu être lu.'); };
      lecteur.readAsText(f, 'utf-8');
    });
  }

  /* ---------------- démarrage ---------------- */
  charger();
  window.addEventListener('scroll', memoriserPosition, { passive: true });

  Promise.all([
    fetch('data/texts.json', { cache: 'no-store' }).then(function (r) { return r.json(); }),
    fetch('data/dico.json', { cache: 'no-store' }).then(function (r) { return r.json(); })
      .catch(function () { return {}; }),
    fetch('data/glossaire.json', { cache: 'no-store' }).then(function (r) { return r.json(); })
      .catch(function () { return {}; })
  ]).then(function (res) {
    var d = res[0];
    DICO = res[1] || {};
    GLOSSAIRE = res[2] || {};
    DONNEES = { textes: [], mots: {} };
    DONNEES.textes = d.textes.map(function (t, i) {
      t.id = t.id || ('texte-' + (i + 1));
      return appliquerMots(t);
    });
    DONNEES.mots = d.mots || {};
    /* les textes importés gardent leur découpage d'origine ; on le refait au
       chargement (le stockage ne garde que le chinois) */
    IMPORTS.forEach(function (t) {
      t.phrases = (t.phrases || []).map(function (p) {
        if (typeof p === 'string') { p = { zh: p, fr: '' }; }
        return { zh: p.zh, fr: p.fr || '', mots: decouperMots(p.zh) };
      });
      t._importe = true;
    });
    peindreListe();
  }).catch(function (e) {
    el.textes.innerHTML = '<p class="cf">Impossible de charger les textes : ' +
      esc(e && e.message ? e.message : 'erreur') + '</p>';
  });
})();
