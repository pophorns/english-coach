// Chargement du contenu pédagogique (fichiers JSON du dossier content/).

let cache = null;

// Renvoie { themes: [{id, niveau, titre, elements}], elements: [tous, dans l'ordre], parId: Map }.
export async function chargerContenu() {
  if (cache) return cache;
  const index = await (await fetch('content/index.json')).json();
  const themes = [];
  for (const t of index.themes) {
    const donnees = await (await fetch(t.fichier)).json();
    const elements = donnees.elements.map((e) => ({ ...e, theme: t.id }));
    themes.push({ id: t.id, niveau: t.niveau, titre: t.titre, elements });
  }
  const elements = themes.flatMap((t) => t.elements);
  cache = { themes, elements, parId: new Map(elements.map((e) => [e.id, e])) };
  return cache;
}
