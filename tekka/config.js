// ─────────────────────────────────────────────────────────────
//  TEKKA WINTER : tout ce que tu peux changer est ici.
// ─────────────────────────────────────────────────────────────
window.TEKKA = {
  // CONTACT : laisse "" pour cacher une ligne.
  instagram: "",   // sans le @, ex : "tekkawinter"
  whatsapp: "",    // format international sans +, ex : "33612345678"
  email: "",       // ex : "contact@tekkawinter.fr"

  // PAIEMENT : ton lien paypal.me sans le début, ex : "tekkawinter".
  // Le bouton PayPal apparaît avec le bon montant dès que c'est rempli.
  paypal: "",

  // MONDIAL RELAY : "BDTEST  " (avec les 2 espaces) est le code de test.
  // Remplace-le par ton code enseigne quand tu as ton compte pro.
  mondialRelay: "BDTEST  ",

  // LIVRAISON (prix en euros, par commande)
  livraisons: [
    { id: "relay",   nom: "Mondial Relay",             prix: 4.99, relais: true },
    { id: "romilly", nom: "Main propre à Romilly",     prix: 0 },
    { id: "troyes",  nom: "Main propre à Troyes",      prix: 0 }
  ],

  // MAILLOTS : copie un bloc { … } pour en ajouter un.
  // Les photos vont dans le dossier img/. La 1re est celle de la boutique,
  // la 2e s'affiche au survol. Taille épuisée : ajoute-la dans "epuise".
  produits: [
    {
      id: "mexico-jersey",
      nom: "Mexico Jersey 🇲🇽",
      prix: 28.99,
      description: "Un maillot inspiré du Mexique, entre football et streetwear.",
      details: [
        "Imprimé camouflage vert, noir et sable, mêlé à des motifs graphiques",
        "Logo Tekka Winter en grand sur le devant",
        "Écusson Tekka vert, blanc, rouge sur la poitrine",
        "Col rond à liseré tricolore"
      ],
      mannequins: "Les mannequins font 1m70 et 1m66 et portent du M.",
      tailles: ["S", "M", "L", "XL"],
      epuise: [],
      photos: [
        { src: "img/look-2.jpg", alt: "Mexico Jersey porté sous un zip gris ouvert, devant une voiture rouge" },
        { src: "img/detail.jpg", alt: "Gros plan sur le logo Tekka Winter et l'écusson du Mexico Jersey" },
        { src: "img/look-3.jpg", alt: "Mexico Jersey porté avec un jean clair dans une station-service" },
        { src: "img/look-1.jpg", alt: "Mexico Jersey porté, silhouette entière avec bottes camel" }
      ]
    }
  ],

  // LOOKBOOK : toutes les photos de shooting, dans l'ordre.
  lookbook: [
    { src: "img/look-1.jpg", alt: "Mexico Jersey, silhouette entière devant une voiture rouge, de nuit" },
    { src: "img/look-2.jpg", alt: "Mexico Jersey, pose main au visage sous les néons de la station" },
    { src: "img/look-3.jpg", alt: "Mexico Jersey et zip gris, regard caméra" }
  ]
};
