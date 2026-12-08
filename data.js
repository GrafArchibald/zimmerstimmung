// ==========================================================================
// ZIMMERSTIMMUNG — Artwork, Texts & Instagram Data (No invented prices)
// Artist: Pauline Huettner · München
// ==========================================================================

window.ZIMMER_DATA = {
  // Salted SHA-256 hash of Admin PIN (change immediately in admin.html -> Veröffentlichen -> Sicherheit)
  adminPinHash: "sha256:70d15bd284b6bbb8ea9571ceff629fbe:465cdbc9023a013b1a963f6a0df14e8adbe416d9f28193e4bc85b6d68c6dbf56",
  cmsApiUrl: "https://zimmerstimmung-cms.netlify.app/api/cms",

  artist: {
    name: "Pauline Huettner",
    monogram: "PH",
    brand: "zimmerstimmung.",
    email: "zimmerstimmung@gmail.com",
    phone: "+49 179 455 73 37",
    address: "Wilhelmstraße 3, 80801 München",
    instagramHandle: "@zimmerstimmung",
    instagramUrl: "https://www.instagram.com/zimmerstimmung/",
    portrait: "assets/img/portrait-pauline.jpg"
  },

  texts: {
    heroSubline: "Pauline Huettner · Ölmalerei · München",
    exhibitionNote: "Ausstellung 08.–12.12.26 · Werkstatt Galerie",
    manifestoQuote: "„Ich male Menschen, die mir nah sind. Freunde, Begegnungen und Momente, die mir etwas bedeuten.“",
    manifestoParagraphs: [
      "Es sind Szenen aus meinem Leben, die ich festhalten möchte – nicht unbedingt, weil sie außergewöhnlich sind, sondern weil sie für mich besonders sind.",
      "Meine Ölbilder entstehen meist auf Grundlage von Fotografien. Doch das Foto ist für mich nur der Ausgangspunkt. Auf der Leinwand entwickle ich daraus meine eigene Interpretation.",
      "Meine Bilder sind für mich eine Art visuelles Tagebuch. Ein Tagebuch aus Freundschaften, gemeinsamen Erlebnissen und Erinnerungen. So wird jedes Bild zu mehr als einem Porträt."
    ],
    impressumExtra: "Alle Werke sind urheberrechtlich geschützte Originale von Pauline Huettner. Werk-Anfragen über diese Website sind unverbindlich."
  },

  exhibition: {
    title: "PICTURES & CARPETS",
    subtitle: "ZIMMERSTIMMUNG × MONEL",
    partnerHandle: "@monelrugs",
    partnerUrl: "https://www.instagram.com/monelrugs/",
    dates: "08. – 12. Dezember 2026",
    hours: "Täglich 13:00 – 18:30 Uhr · Eintritt frei",
    vernissageText: "Vernissage · 09.12. · 17:00 – 21:00 Uhr",
    finissageText: "Finissage · 12.12. · 09:00 – 12:00 Uhr",
    venue: "Werkstatt Galerie · Zentnerstraße 3, 80798 München",
    extraNote: "DJs & Getränke inklusive — komm gerne vorbei!",
    poster: "assets/img/plakat-ausstellung.jpg",
    vernissageIso: "2026-12-09T17:00:00+01:00",
    endIso: "2026-12-12T23:59:59+01:00"
  },

  // 15 Original Works — exact cm dimensions, no invented prices
  artworks: [
    {
      id: "abhaengen",
      num: "01",
      title: "Abhängen",
      medium: "Öl auf Leinwand",
      category: "oel",
      widthCm: 110,
      heightCm: 70,
      dimLabel: "110 × 70 cm",
      image: "assets/img/abhaengen.jpg",
      description: "",
      price: null,
      allowBuy: true,
      sold: false
    },
    {
      id: "champagnerlaune",
      num: "02",
      title: "Champagnerlaune",
      medium: "Öl auf Leinwand",
      category: "oel",
      widthCm: 80,
      heightCm: 100,
      dimLabel: "80 × 100 cm",
      image: "assets/img/champagnerlaune.jpg",
      description: "",
      price: null,
      allowBuy: true,
      sold: false
    },
    {
      id: "weissbierlover",
      num: "03",
      title: "Weißbierlover",
      medium: "Öl auf Leinwand",
      category: "oel",
      widthCm: 80,
      heightCm: 100,
      dimLabel: "80 × 100 cm",
      image: "assets/img/weissbierlover.jpg",
      description: "",
      price: null,
      allowBuy: true,
      sold: false
    },
    {
      id: "die-eigentliche-party",
      num: "04",
      title: "Die eigentliche Party",
      medium: "Öl auf Leinwand",
      category: "oel",
      widthCm: 70,
      heightCm: 50,
      dimLabel: "70 × 50 cm",
      image: "assets/img/die-eigentliche-party.jpg",
      description: "",
      price: null,
      allowBuy: true,
      sold: false
    },
    {
      id: "erste-zigarette",
      num: "05",
      title: "Erste Zigarette",
      medium: "Öl auf Leinwand",
      category: "oel",
      widthCm: 90,
      heightCm: 65,
      dimLabel: "90 × 65 cm",
      image: "assets/img/erste-zigarette.jpg",
      description: "",
      price: null,
      allowBuy: true,
      sold: false
    },
    {
      id: "rauchen",
      num: "06",
      title: "Rauchen",
      medium: "Öl auf Leinwand",
      category: "oel",
      widthCm: 70,
      heightCm: 50,
      dimLabel: "70 × 50 cm",
      image: "assets/img/rauchen.jpg",
      description: "",
      price: null,
      allowBuy: true,
      sold: false
    },
    {
      id: "frau-mit-zigarette",
      num: "07",
      title: "Frau mit Zigarette",
      medium: "Acryl auf Leinwand",
      category: "acryl",
      widthCm: 60,
      heightCm: 80,
      dimLabel: "60 × 80 cm",
      image: "assets/img/frau-mit-zigarette.jpg",
      description: "",
      price: null,
      allowBuy: true,
      sold: false
    },
    {
      id: "leni",
      num: "08",
      title: "Leni verkatert in München 25.08.26",
      medium: "Öl auf Leinwand",
      category: "oel",
      widthCm: 55,
      heightCm: 75,
      dimLabel: "55 × 75 cm",
      image: "assets/img/leni.jpg",
      description: "",
      price: null,
      allowBuy: true,
      sold: false
    },
    {
      id: "elena",
      num: "09",
      title: "Elena",
      medium: "Öl auf Leinwand",
      category: "oel",
      widthCm: 60,
      heightCm: 90,
      dimLabel: "60 × 90 cm",
      image: "assets/img/elena.jpg",
      description: "",
      price: null,
      allowBuy: true,
      sold: false
    },
    {
      id: "oskar",
      num: "10",
      title: "Oskar",
      medium: "Öl auf Leinwand",
      category: "oel",
      widthCm: 60,
      heightCm: 80,
      dimLabel: "60 × 80 cm",
      image: "assets/img/oskar.jpg",
      description: "",
      price: null,
      allowBuy: true,
      sold: false
    },
    {
      id: "julie",
      num: "11",
      title: "Julie",
      medium: "Öl auf Leinwand",
      category: "oel",
      widthCm: 60,
      heightCm: 80,
      dimLabel: "60 × 80 cm",
      image: "assets/img/julie.jpg",
      description: "",
      price: null,
      allowBuy: true,
      sold: false
    },
    {
      id: "dorothee",
      num: "12",
      title: "Dorothee",
      medium: "Acryl auf Leinwand",
      category: "acryl",
      widthCm: 50,
      heightCm: 70,
      dimLabel: "50 × 70 cm",
      image: "assets/img/dorothee.jpg",
      description: "",
      price: null,
      allowBuy: true,
      sold: false
    },
    {
      id: "ralf",
      num: "13",
      title: "Ralf",
      medium: "Öl auf Leinwand",
      category: "oel",
      widthCm: 50,
      heightCm: 70,
      dimLabel: "50 × 70 cm",
      image: "assets/img/ralf.jpg",
      description: "",
      price: null,
      allowBuy: true,
      sold: false
    },
    {
      id: "pauline-und-ralf",
      num: "14",
      title: "Pauline und Ralf",
      medium: "Kohle auf Papier",
      category: "kohle",
      widthCm: 44,
      heightCm: 63,
      dimLabel: "44 × 63 cm",
      image: "assets/img/pauline-und-ralf.jpg",
      description: "",
      price: null,
      allowBuy: true,
      sold: false
    },
    {
      id: "blick-nach-links",
      num: "15",
      title: "Blick nach links",
      medium: "Acryl auf Leinwand",
      category: "acryl",
      widthCm: 30,
      heightCm: 40,
      dimLabel: "30 × 40 cm",
      image: "assets/img/blick-nach-links.jpg",
      description: "",
      price: null,
      allowBuy: true,
      sold: false
    }
  ],

  instagramItems: [
    {
      code: "DgksUdvtIoR",
      type: "reel",
      title: "Vernissage 09.12",
      date: "05.12.26",
      caption: "Vernissage am 09.12 ab 17:00!! #zimmerstimmung",
      cover: "assets/img/abhaengen.jpg",
      relatedArtworkId: "abhaengen",
      url: "https://www.instagram.com/zimmerstimmung/reel/DgksUdvtIoR/"
    },
    {
      code: "Df5LN0gNCTW",
      type: "reel",
      title: "Atelier · 93 'Til Infinity",
      date: "18.11.26",
      caption: "#zimmerstimmung",
      cover: "assets/img/champagnerlaune.jpg",
      relatedArtworkId: "champagnerlaune",
      url: "https://www.instagram.com/zimmerstimmung/reel/Df5LN0gNCTW/"
    },
    {
      code: "DdeL5EQt0RP",
      type: "reel",
      title: "Die eigentliche Party",
      date: "19.09.26",
      caption: "Die eigentliche Party #zimmerstimmung",
      cover: "assets/img/die-eigentliche-party.jpg",
      relatedArtworkId: "die-eigentliche-party",
      url: "https://www.instagram.com/zimmerstimmung/reel/DdeL5EQt0RP/"
    },
    {
      code: "DbEInf5MDfL",
      type: "reel",
      title: "Atelier Prozess",
      date: "21.07.26",
      caption: "#zimmerstimmung",
      cover: "assets/img/erste-zigarette.jpg",
      relatedArtworkId: "erste-zigarette",
      url: "https://www.instagram.com/zimmerstimmung/reel/DbEInf5MDfL/"
    },
    {
      code: "DRSNWnADCRb",
      type: "reel",
      title: "Kleiner Ausschnitt",
      date: "20.11.25",
      caption: "Kleiner Ausschnitt #zimmerstimmung",
      cover: "assets/img/elena.jpg",
      relatedArtworkId: "elena",
      url: "https://www.instagram.com/zimmerstimmung/reel/DRSNWnADCRb/"
    },
    {
      code: "DQSHuU0Da-7",
      type: "reel",
      title: "Von Minga → Vienna",
      date: "26.10.25",
      caption: "Von Minga —> Vienna #zimmerstimmung",
      cover: "assets/img/oskar.jpg",
      relatedArtworkId: "oskar",
      url: "https://www.instagram.com/zimmerstimmung/reel/DQSHuU0Da-7/"
    },
    {
      code: "DfvNlFitR3z",
      type: "post",
      title: "Pictures & Carpets · Ausstellung",
      date: "14.11.26",
      caption: "08.12–12.12 · Werkstatt Galerie, Zentnerstraße 3, München",
      cover: "assets/img/abhaengen.jpg",
      relatedArtworkId: "abhaengen",
      url: "https://www.instagram.com/zimmerstimmung/p/DfvNlFitR3z/"
    },
    {
      code: "DeY7CF5jL7i",
      type: "post",
      title: "Leni verkatert in München",
      date: "12.10.26",
      caption: "Leni verkatert in München 25.08.26 #zimmerstimmung",
      cover: "assets/img/leni.jpg",
      relatedArtworkId: "leni",
      url: "https://www.instagram.com/zimmerstimmung/p/DeY7CF5jL7i/"
    },
    {
      code: "DdeNLZHMkU0",
      type: "post",
      title: "Die eigentliche Party",
      date: "19.09.26",
      caption: "Die eigentliche Party #zimmerstimmung",
      cover: "assets/img/die-eigentliche-party.jpg",
      relatedArtworkId: "die-eigentliche-party",
      url: "https://www.instagram.com/zimmerstimmung/p/DdeNLZHMkU0/"
    },
    {
      code: "DaLSxrPs5IH",
      type: "post",
      title: "Macho oder Sexist",
      date: "29.06.26",
      caption: "MACHO ODER SEXIST #zimmerstimmung",
      cover: "assets/img/rauchen.jpg",
      relatedArtworkId: "rauchen",
      url: "https://www.instagram.com/zimmerstimmung/p/DaLSxrPs5IH/"
    },
    {
      code: "DSdEU-rjLDJ",
      type: "post",
      title: "Champagnerlaune",
      date: "19.12.25",
      caption: "Champagnerlaune #zimmerstimmung",
      cover: "assets/img/champagnerlaune.jpg",
      relatedArtworkId: "champagnerlaune",
      url: "https://www.instagram.com/zimmerstimmung/p/DSdEU-rjLDJ/"
    },
    {
      code: "DPcFbneDDLk",
      type: "post",
      title: "Weißbierlover",
      date: "05.10.25",
      caption: "WEISSBIER LOVER - Einweihungsgeschenk #zimmerstimmung",
      cover: "assets/img/weissbierlover.jpg",
      relatedArtworkId: "weissbierlover",
      url: "https://www.instagram.com/zimmerstimmung/p/DPcFbneDDLk/"
    }
  ],

  galleryPhotos: []
};
