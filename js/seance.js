// Écran de séance : fait défiler les cartes à réviser puis les nouveautés,
// enregistre chaque réponse et replanifie la carte.
import { tout, poser, lire, ecrire } from './db.js';
import { chargerContenu } from './contenu.js';
import { composerSeance, creerCartes, noter, debutDuJour, JOUR } from './planif.js';
import { dire, arreter } from './voix.js';
import { elementsAApprendre, ecarter, lireEcartes, noterThemeChoisi } from './parcours.js';

const NOTES = [
  { note: 1, texte: 'À revoir', classe: 'n1' },
  { note: 2, texte: 'Difficile', classe: 'n2' },
  { note: 3, texte: 'Bien', classe: 'n3' },
  { note: 4, texte: 'Facile', classe: 'n4' },
];

const cleJour = (ms) => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

// Nombre d'éléments déjà découverts aujourd'hui.
export async function nouveauxDuJour() {
  const v = await lire('kv', 'nouveauxDuJour');
  return v && v.jour === cleJour(Date.now()) ? v.n : 0;
}

async function compterNouveau() {
  const n = (await nouveauxDuJour()) + 1;
  await ecrire('kv', 'nouveauxDuJour', { jour: cleJour(Date.now()), n });
}

// Texte court du délai avant la prochaine révision (« 5 min », « 3 j », « 2 mois »).
function delaiLisible(echeance, maintenant) {
  const ms = echeance - maintenant;
  if (ms < 3600 * 1000) return Math.max(1, Math.round(ms / 60000)) + ' min';
  const jours = Math.max(1, Math.round((echeance - debutDuJour(maintenant)) / JOUR));
  if (jours < 60) return jours + ' j';
  return Math.round(jours / 30) + ' mois';
}

// Petit utilitaire pour fabriquer un élément HTML.
function el(balise, classe, texte) {
  const e = document.createElement(balise);
  if (classe) e.className = classe;
  if (texte !== undefined) e.textContent = texte;
  return e;
}

function bouton(texte, classe, action) {
  const b = el('button', classe, texte);
  b.addEventListener('click', action);
  return b;
}

// supplement : nombre de nouveautés en plus du quota du jour (bouton « en apprendre plus »).
// theme : identifiant d'un thème choisi sur l'accueil. La séance ne porte alors que sur
// ce thème, quel que soit son niveau, et ne touche pas au quota de nouveautés du jour.
export async function afficherSeance(vue, { supplement = 0, theme = null } = {}) {
  const contenu = await chargerContenu();
  const leTheme = theme ? contenu.themes.find((t) => t.id === theme) : null;
  if (theme && !leTheme) throw new Error('Thème inconnu : ' + theme);
  let cartes = await tout('cartes');
  let proposables;
  if (leTheme) {
    await noterThemeChoisi(theme);
    const ecartes = await lireEcartes();
    cartes = cartes.filter((c) => c.theme === theme);
    proposables = leTheme.elements.filter((e) => !ecartes.has(e.id));
  } else {
    proposables = await elementsAApprendre(contenu);
  }
  const dejaFaits = supplement || leTheme ? 0 : await nouveauxDuJour();
  const { revues, nouveaux } = composerSeance({
    cartes,
    elements: proposables,
    maintenant: Date.now(),
    nouveauxParJour: supplement || undefined,
    nouveauxDejaFaits: dejaFaits,
  });

  // File d'attente de la séance.
  const file = [
    ...revues.map((c) => ({ genre: 'carte', carte: c })),
    ...nouveaux.map((e) => ({ genre: 'decouverte', element: e })),
  ];
  // Réserve : nouveautés suivantes, pour remplacer celles marquées « Je connais déjà ».
  const dejaConnus = new Set(cartes.map((c) => c.element));
  const prevus = new Set(nouveaux.map((e) => e.id));
  const reserve = proposables.filter((e) => !dejaConnus.has(e.id) && !prevus.has(e.id));
  const stats = { reponses: 0, reussies: 0, decouvertes: 0, ecartes: 0, debut: Date.now() };
  let faits = 0;

  const audioDe = (e, exemple) => ({ fichier: exemple ? e.audio_ex || null : e.audio || null });
  const ecouter = (e, opts = {}) => dire(opts.exemple ? e.ex_en : e.en, { lent: !!opts.lent, ...audioDe(e, opts.exemple) });

  function entete() {
    const haut = el('div', 'seance-haut');
    const barre = el('div', 'barre');
    const rempli = el('div', 'barre-rempli');
    const total = faits + file.length;
    rempli.style.width = (total ? Math.round((faits / total) * 100) : 100) + '%';
    barre.append(rempli);
    const stop = el('a', 'lien-discret', 'Arrêter');
    stop.href = '#/';
    haut.append(barre, stop);
    return haut;
  }

  // Renvoie le bloc d'exemple, ou rien si l'élément n'a pas d'exemple (phrase complète).
  function blocExemple(e) {
    if (!e.ex_en) return '';
    const bloc = el('div', 'exemple');
    bloc.append(el('div', 'ex-en', e.ex_en), el('div', 'ex-fr', e.ex_fr));
    bloc.append(bouton('Écouter l\'exemple', 'petit', () => ecouter(e, { exemple: true })));
    return bloc;
  }

  function boutonsEcoute(e) {
    const ligne = el('div', 'actions');
    ligne.append(bouton('Écouter', '', () => ecouter(e)), bouton('Lent', '', () => ecouter(e, { lent: true })));
    return ligne;
  }

  function suivant() {
    arreter();
    vue.innerHTML = '';
    if (!file.length) return afficherFin();
    const etape = file.shift();
    vue.append(entete());
    if (etape.genre === 'decouverte') afficherDecouverte(etape.element);
    else afficherCarte(etape.carte);
    window.scrollTo(0, 0);
  }

  // --- Découverte d'un nouvel élément ---
  function afficherDecouverte(e) {
    const c = el('section', 'carte fiche');
    c.append(el('div', 'etiquette', leTheme ? `Nouveau · ${leTheme.titre} · ${e.niveau}` : `Nouveau · ${e.niveau}`), el('div', 'anglais', e.en), el('div', 'francais', e.fr), boutonsEcoute(e), blocExemple(e));
    c.append(
      bouton('Continuer', 'principal large', async () => {
        const [ecoute, prod] = creerCartes(e, Date.now());
        await poser('cartes', [ecoute, prod]);
        if (!leTheme) await compterNouveau();
        stats.decouvertes++;
        faits++;
        // La carte d'écoute revient un peu plus loin dans la même séance.
        file.splice(Math.min(3, file.length), 0, { genre: 'carte', carte: ecoute });
        suivant();
      })
    );
    c.append(
      bouton('Je connais déjà', 'large', async () => {
        // Écarté pour de bon : jamais proposé, remplacé par la nouveauté suivante.
        await ecarter(e.id);
        stats.ecartes++;
        const suivante = reserve.shift();
        if (suivante) file.push({ genre: 'decouverte', element: suivante });
        suivant();
      })
    );
    vue.append(c);
    ecouter(e);
  }

  // --- Carte de révision ---
  function afficherCarte(carte) {
    const e = contenu.parId.get(carte.element);
    if (!e) return suivant(); // élément retiré du contenu : on passe
    const debutCarte = Date.now();
    const c = el('section', 'carte fiche');
    const ecoute = carte.type === 'ecoute';

    if (ecoute) {
      c.append(el('div', 'etiquette', 'Écoute'), el('p', 'consigne', 'Écoutez. Que comprenez-vous ?'), boutonsEcoute(e));
    } else {
      c.append(el('div', 'etiquette', 'À vous'), el('p', 'consigne', 'Dites-le en anglais, à voix haute :'), el('div', 'francais grand', e.fr));
    }
    const voir = bouton('Voir la réponse', 'principal large', () => {
      voir.remove();
      afficherReponse(c, carte, e, debutCarte);
    });
    c.append(voir);
    vue.append(c);
    if (ecoute) ecouter(e);
  }

  function afficherReponse(c, carte, e, debutCarte) {
    const ecoute = carte.type === 'ecoute';
    c.append(el('div', 'anglais', e.en));
    if (ecoute) c.append(el('div', 'francais', e.fr));
    else c.append(boutonsEcoute(e));
    c.append(blocExemple(e));
    c.append(el('p', 'consigne', ecoute ? 'Aviez-vous compris ?' : 'L\'aviez-vous bien dit ?'));

    const grille = el('div', 'notes');
    const maintenant = Date.now();
    for (const n of NOTES) {
      const b = el('button', 'note ' + n.classe);
      b.append(el('span', 'note-texte', n.texte), el('span', 'note-delai', delaiLisible(noter(carte, n.note, maintenant).echeance, maintenant)));
      b.addEventListener('click', () => enregistrer(carte, n.note, debutCarte));
      grille.append(b);
    }
    c.append(grille);
    if (!ecoute) ecouter(e); // en production, on entend le modèle au moment de la réponse
  }

  async function enregistrer(carte, note, debutCarte) {
    const maintenant = Date.now();
    const maj = noter(carte, note, maintenant);
    await poser('cartes', maj);
    await poser('journal', { date: maintenant, carte: carte.id, element: carte.element, theme: carte.theme, type: carte.type, note, duree: maintenant - debutCarte });
    stats.reponses++;
    if (note > 1) {
      stats.reussies++;
      faits++;
    } else {
      // Carte ratée : elle revient quelques cartes plus loin.
      file.splice(Math.min(4, file.length), 0, { genre: 'carte', carte: maj });
    }
    suivant();
  }

  // --- Fin de séance ---
  async function afficherFin() {
    const minutes = Math.max(1, Math.round((Date.now() - stats.debut) / 60000));
    const c = el('section', 'carte fiche');
    if (!stats.reponses && !stats.decouvertes && !stats.ecartes) {
      if (leTheme) c.append(el('h1', '', leTheme.titre), el('p', 'aide', 'Vous avez vu toutes les phrases de ce thème. Elles reviendront dans vos révisions.'));
      else c.append(el('h1', '', 'Rien à réviser pour l\'instant'), el('p', 'aide', 'Toutes vos révisions du jour sont faites. Revenez demain.'));
    } else {
      const taux = stats.reponses ? Math.round((stats.reussies / stats.reponses) * 100) : 100;
      const finDemain = debutDuJour(Date.now()) + 2 * JOUR;
      const demain = (await tout('cartes')).filter((x) => x.echeance < finDemain).length;
      c.append(el('h1', '', 'Séance terminée'));
      const liste = el('ul', 'bilan');
      liste.append(
        el('li', '', `${stats.decouvertes} nouveauté${stats.decouvertes > 1 ? 's' : ''}` + (stats.ecartes ? `, ${stats.ecartes} déjà connue${stats.ecartes > 1 ? 's' : ''}` : '')),
        el('li', '', `${stats.reponses} réponse${stats.reponses > 1 ? 's' : ''}, ${taux} % réussies`),
        el('li', '', `${minutes} minute${minutes > 1 ? 's' : ''}`),
        el('li', '', `Demain : ${demain} carte${demain > 1 ? 's' : ''} à réviser`)
      );
      c.append(liste);
      // Thème choisi : on peut enchaîner tout de suite sur les phrases suivantes.
      if (leTheme && reserve.length) c.append(bouton('Continuer ce thème', 'large', () => afficherSeance(vue, { theme })));
    }
    const retour = el('a', 'bouton principal large', 'Retour à l\'accueil');
    retour.href = '#/';
    c.append(retour);
    vue.append(c);
  }

  suivant();
}
