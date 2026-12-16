/* 阅读 — le lecteur.
   Tout tient dans ce fichier : chargement des textes, découpage affiché,
   bulle d'un mot, progression. Aucune dépendance. */
(function () {
  'use strict';

  var CLE = 'hanzi-lecture-v1';
  var DONNEES = null;          // { textes: [...], mots: {...} }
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
    bulleNiveau: document.getElementById('bulle-niveau')
  };

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* ---------------- la progression (localStorage) ---------------- */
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
  }
  function sauver() {
    try { localStorage.setItem(CLE, JSON.stringify(etat)); } catch (e) { /* privé */ }
  }

  function numeroNiveau(n) {
    if (typeof n === 'number' && n) { return n; }
    var m = /(\d)/.exec(String(n || ''));
    return m ? +m[1] : 0;
  }

  /* ---------------- écran 1 : la liste des textes ---------------- */
  function peindreListe() {
    el.textes.innerHTML = '';
    DONNEES.textes.forEach(function (t, i) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'carte-texte';
      b.dataset.index = i;
      b.innerHTML =
        '<h3>' + esc(t.titre) + '</h3>' +
        '<span class="badge">' + esc(t.niveau) + '</span>' +
        '<p class="cf">' + esc(t.titreFr || '') + '</p>' +
        '<p class="cfr">' + t.phrases.length + ' phrases' +
          (etat.dernier === t.id ? ' · reprendre' : '') + '</p>';
      el.textes.appendChild(b);
    });
  }

  /* ---------------- écran 2 : le lecteur ---------------- */
  function peindreTexte(t) {
    texteCourant = t;
    el.titreZh.textContent = t.titre;
    el.titreFr.textContent = t.titreFr || '';
    el.badge.textContent = t.niveau;
    var niveauTexte = numeroNiveau(t.niveau);
    var defMots = DONNEES.mots || {};

    el.texte.innerHTML = '';
    t.phrases.forEach(function (ph, ip) {
      var p = document.createElement('p');
      p.className = 'phrase';
      p.dataset.index = ip;

      var span = document.createElement('span');
      span.className = 'mots';
      ph.mots.forEach(function (m) {
        var d = defMots[m] || {};
        /* la ponctuation reste dans la phrase, mais sans ruby et sans bulle */
        if (!/[\u3400-\u9fff]/.test(m)) {
          var ponct = document.createElement('span');
          ponct.className = 'ponct';
          ponct.textContent = m;
          span.appendChild(ponct);
          return;
        }
        var mot = document.createElement('span');
        mot.className = 'mot' + (d.hsk && niveauTexte && d.hsk > niveauTexte ? ' neuf' : '');
        if (!d.hsk && niveauTexte) { mot.className += ' neuf'; }
        mot.dataset.mot = m;
        mot.innerHTML = '<ruby>' + esc(m) + '<rt>' + esc(d.pinyin || '') + '</rt></ruby>';
        span.appendChild(mot);
      });
      p.appendChild(span);

      var fr = document.createElement('span');
      fr.className = 'fr';
      fr.hidden = !etat.fr;
      fr.textContent = ph.fr;
      p.appendChild(fr);

      el.texte.appendChild(p);
    });

    appliquerPinyin();
    el.progression.textContent =
      (t.phrases.length + ' phrases · ' + t.niveau + ' · appui sur un mot pour son sens');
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
    var d = (DONNEES.mots || {})[mot] || {};
    el.bulleZh.textContent = mot;
    el.bullePinyin.textContent = d.pinyin || '';
    el.bulleFr.textContent = d.fr || '(pas de traduction)';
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
    window.addEventListener('scroll', memoriserPosition, { passive: true });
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
    var b = e.target.closest ? e.target.closest('.carte-texte') : null;
    if (!b) { return; }
    var t = DONNEES.textes[+b.dataset.index];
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

  /* ---------------- démarrage ---------------- */
  charger();
  fetch('data/texts.json', { cache: 'no-store' })
    .then(function (r) { return r.json(); })
    .then(function (d) {
      DONNEES = { textes: [], mots: {} };
      DONNEES.textes = d.textes.map(function (t, i) {
        t.id = t.id || ('texte-' + (i + 1));
        return t;
      });
      /* les phrases portent des mots : on les regroupe en phrases lisibles */
      DONNEES.textes.forEach(function (t) {
        t.phrases = t.phrases.map(function (p) {
          if (typeof p === 'string') { return { zh: p, fr: '', mots: [p] }; }
          return { zh: p.zh, fr: p.fr || '', mots: p.mots || [p.zh] };
        });
      });
      DONNEES.mots = d.mots || {};
      peindreListe();
    })
    .catch(function (e) {
      el.textes.innerHTML = '<p class="cf">Impossible de charger les textes : ' +
        esc(e && e.message ? e.message : 'erreur') + '</p>';
    });
})();
