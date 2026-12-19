// Chargement du contenu pédagogique (fichiers JSON du dossier content/).

let cache = null;

// Ordre d'apprentissage : niveau par niveau, et à l'intérieur d'un niveau on
// alterne les thèmes (un élément de chaque à tour de rôle) pour varier les séances.
export function ordonner(themes, niveaux) {
  const sortie = [];
  for (const niveau of niveaux) {
    const duNiveau = themes.filter((t) => t.niveau === niveau);
    const plusLong = Math.max(0, ...duNiveau.map((t) => t.elements.length));
    for (let i = 0; i < plusLong; i++) {
      for (const t of duNiveau) if (t.elements[i]) sortie.push(t.elements[i]);
    }
  }
  return sortie;
}

// Renvoie { niveaux, themes: [{id, niveau, titre, elements}], elements: [tous, dans l'ordre], parId: Map }.
export async function chargerContenu() {
  if (cache) return cache;
  const index = await (await fetch('content/index.json')).json();
  const themes = [];
  for (const t of index.themes) {
    const donnees = await (await fetch(t.fichier)).json();
    const elements = donnees.elements.map((e) => ({ ...e, theme: t.id, niveau: t.niveau }));
    themes.push({ id: t.id, niveau: t.niveau, titre: t.titre, elements });
  }
  const elements = ordonner(themes, index.niveaux);
  cache = { niveaux: index.niveaux, themes, elements, parId: new Map(elements.map((e) => [e.id, e])) };
  return cache;
}
