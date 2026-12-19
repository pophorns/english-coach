// Écran du test de niveau.
import { chargerContenu } from './contenu.js';
import { tirerQuestions, niveauAcquis, niveauDeDepart, QUESTIONS_PAR_NIVEAU } from './positionnement.js';
import { enregistrerPositionnement } from './parcours.js';
import { dire, arreter } from './voix.js';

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

export async function afficherTestNiveau(vue) {
  const contenu = await chargerContenu();
  const niveaux = contenu.niveaux;
  const resultats = {};
  let rang = 0;
  let questions = [];
  let numero = 0;

  function intro() {
    const c = el('section', 'carte fiche');
    c.append(
      el('h1', '', 'Test de niveau'),
      el('p', '', 'Il sert à ne pas vous faire revoir ce que vous savez déjà.'),
      el('p', 'aide', `Jusqu'à ${niveaux.length * QUESTIONS_PAR_NIVEAU} questions, de plus en plus difficiles. Une fois sur deux vous entendez la phrase, une fois sur deux vous la lisez. Choisissez sa traduction. Le test s'arrête quand cela devient trop difficile : environ 5 à 10 minutes.`),
      el('p', 'aide', 'Si vous ne savez pas, touchez « Je ne sais pas » plutôt que de deviner : le résultat sera plus juste.'),
      bouton('Commencer le test', 'principal large', () => demarrerNiveau())
    );
    vue.append(c);
  }

  function demarrerNiveau() {
    const duNiveau = contenu.elements.filter((e) => e.niveau === niveaux[rang]);
    questions = tirerQuestions(duNiveau);
    numero = 0;
    resultats[niveaux[rang]] = { bons: 0, total: questions.length };
    poser();
  }

  function poser() {
    arreter();
    vue.innerHTML = '';
    const q = questions[numero];
    const c = el('section', 'carte fiche');
    c.append(el('div', 'etiquette', `Niveau ${niveaux[rang]} · question ${numero + 1} / ${questions.length}`));
    if (q.mode === 'ecoute') {
      c.append(el('p', 'consigne', 'Écoutez, puis choisissez le sens.'));
      const ligne = el('div', 'actions');
      ligne.append(bouton('Réécouter', '', () => dire(q.element.en)), bouton('Lent', '', () => dire(q.element.en, { lent: true })));
      c.append(ligne);
    } else {
      c.append(el('p', 'consigne', 'Lisez, puis choisissez le sens.'), el('div', 'anglais', q.element.en));
    }
    const liste = el('div', 'choix');
    q.choix.forEach((texte, i) => liste.append(bouton(texte, 'choix-bouton', () => repondre(i === q.bonne))));
    liste.append(bouton('Je ne sais pas', 'choix-bouton discret', () => repondre(false)));
    c.append(liste);
    vue.append(c);
    window.scrollTo(0, 0);
    if (q.mode === 'ecoute') dire(q.element.en);
  }

  function repondre(juste) {
    const r = resultats[niveaux[rang]];
    if (juste) r.bons++;
    numero++;
    if (numero < questions.length) return poser();
    // Fin du niveau : on monte seulement si le niveau est acquis.
    if (niveauAcquis(r.bons, r.total) && rang < niveaux.length - 1) {
      rang++;
      return demarrerNiveau();
    }
    terminer();
  }

  async function terminer() {
    arreter();
    const dernier = niveaux[niveaux.length - 1];
    const niveau = niveauDeDepart(niveaux, resultats);
    const toutAcquis = !!resultats[dernier] && niveauAcquis(resultats[dernier].bons, resultats[dernier].total);
    await enregistrerPositionnement({ date: Date.now(), niveau, resultats, toutAcquis }, contenu);

    vue.innerHTML = '';
    const c = el('section', 'carte fiche');
    c.append(el('h1', '', 'Votre niveau de départ : ' + niveau));
    const liste = el('ul', 'bilan');
    for (const n of niveaux) {
      const r = resultats[n];
      if (!r) continue;
      liste.append(el('li', '', `${n} : ${r.bons} / ${r.total} ${niveauAcquis(r.bons, r.total) ? '— acquis' : '— à travailler'}`));
    }
    c.append(liste);
    c.append(
      el(
        'p',
        '',
        toutAcquis
          ? `Vous avez réussi tous les niveaux disponibles. Les séances partiront du niveau ${niveau}, le plus élevé pour l'instant.`
          : `Les séances commenceront au niveau ${niveau}. Les niveaux inférieurs ne vous seront pas proposés.`
      )
    );
    c.append(el('p', 'aide', 'Ce test mesure la compréhension de phrases courantes, pas la grammaire ni l\'expression orale. C\'est une estimation. Vous pourrez le refaire depuis l\'accueil.'));
    const retour = el('a', 'bouton principal large', 'Aller à la séance du jour');
    retour.href = '#/';
    c.append(retour);
    vue.append(c);
    window.scrollTo(0, 0);
  }

  intro();
}
