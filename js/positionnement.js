// Test de niveau : tirage des questions et calcul du niveau de départ.
// Module de calcul pur (pas de navigateur), testé par tests/positionnement.test.js.
//
// Principe : on monte niveau par niveau. À chaque niveau, quelques questions
// à choix multiple, la moitié à l'oreille, la moitié à la lecture. Le niveau est
// « acquis » à partir de 80 % de bonnes réponses ; le test s'arrête au premier
// niveau non acquis, qui devient le niveau de départ.
//
// Limite : ce test mesure la compréhension de phrases courantes, pas la
// grammaire ni l'expression orale. C'est une estimation, pas une certification.

export const QUESTIONS_PAR_NIVEAU = 8;
export const SEUIL = 0.8;

// Mélange une copie du tableau. « alea » renvoie un nombre entre 0 et 1 (Math.random par défaut).
export function melanger(tableau, alea = Math.random) {
  const t = tableau.slice();
  for (let i = t.length - 1; i > 0; i--) {
    const j = Math.floor(alea() * (i + 1));
    [t[i], t[j]] = [t[j], t[i]];
  }
  return t;
}

// Tire « n » questions parmi les éléments d'un niveau.
// Chaque question : { element, mode: 'ecoute' | 'lecture', choix: [4 traductions], bonne: indice }.
export function tirerQuestions(elements, n = QUESTIONS_PAR_NIVEAU, alea = Math.random) {
  const choisis = melanger(elements, alea).slice(0, n);
  return choisis.map((element, i) => {
    const autres = [];
    for (const x of melanger(elements, alea)) {
      if (x.id !== element.id && x.fr !== element.fr && !autres.includes(x.fr)) autres.push(x.fr);
      if (autres.length === 3) break;
    }
    const choix = melanger([element.fr, ...autres], alea);
    return { element, mode: i % 2 === 0 ? 'ecoute' : 'lecture', choix, bonne: choix.indexOf(element.fr) };
  });
}

export function niveauAcquis(bons, total) {
  return total > 0 && bons / total >= SEUIL;
}

// resultats : { A1: { bons, total }, A2: … } pour les niveaux passés, dans l'ordre.
// Renvoie le premier niveau non acquis ; si tous sont acquis, le dernier niveau.
export function niveauDeDepart(niveaux, resultats) {
  for (const n of niveaux) {
    const r = resultats[n];
    if (!r || !niveauAcquis(r.bons, r.total)) return n;
  }
  return niveaux[niveaux.length - 1];
}
