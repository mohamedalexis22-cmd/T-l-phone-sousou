// =====================================================================
//  TEKKA WINTER — réglages du tournoi (à modifier ici, rien d'autre)
//  Après une modif : clic droit sur la source OBS > "Actualiser".
// =====================================================================
window.TEKKA = {
  nom: 'TEKKA WINTER',
  twitch: 'twitch.tv/teekkaa_',
  matchsParEquipe: 4,          // chaque équipe joue 4 matchs en poule unique
  qualifies: 8,                // les 8 premiers vont en quarts
  dureeAffiche: 60,            // secondes par équipe dans la scène "affiches"

  villes: {
    romilly: {
      nom: 'ROMILLY',
      couleur: '#9D2BFF',
      poule: 'sam. 26 déc.',
      finale: 'dim. 27 déc.',
      // NOMS PROVISOIRES : remplace par les vraies équipes.
      // code = drapeau (code pays à 2 lettres, ou gb-eng, gb-sct...). Laisse '' si pas de drapeau.
      equipes: [
        { nom: 'Brésil', code: 'br' },
        { nom: 'Maroc', code: 'ma' },
        { nom: 'Corée', code: 'kr' },
        { nom: 'Chine', code: 'cn' },
        { nom: 'Japon', code: 'jp' },
        { nom: 'Sénégal', code: 'sn' },
        { nom: 'Algérie', code: 'dz' },
        { nom: 'Portugal', code: 'pt' },
        { nom: 'Argentine', code: 'ar' },
      ],
    },
    troyes: {
      nom: 'TROYES',
      couleur: '#22D3EE',
      poule: 'sam. 2 janv.',
      finale: 'dim. 3 janv.',
      equipes: [
        { nom: 'France', code: 'fr' },
        { nom: 'Espagne', code: 'es' },
        { nom: 'Italie', code: 'it' },
        { nom: 'Allemagne', code: 'de' },
        { nom: 'Angleterre', code: 'gb-eng' },
        { nom: 'Belgique', code: 'be' },
        { nom: 'Pays-Bas', code: 'nl' },
        { nom: "Côte d'Ivoire", code: 'ci' },
        { nom: 'Cameroun', code: 'cm' },
        { nom: 'Tunisie', code: 'tn' },
        { nom: 'Mexique', code: 'mx' },
      ],
    },
  },

  grandeFinale: {
    date: '10 janvier',
    lieu: 'ROMILLY',
    dotation: 1000,
    leverDeRideau: 'Match pour la 3e place',
    programme: ['Entrée des joueurs', 'Speaker', 'DJ', 'Défis à la mi-temps', 'Remise du chèque'],
  },
};
