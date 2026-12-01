/*
 * Instellingen van de knop. Geen wachtwoorden, geen app-registratie nodig.
 */
window.CONTACT_KNOP_CONFIG = {
  // Functie in de notitie zetten (zoals je bestaande iPhone-contacten) i.p.v. in het veld Functie.
  functieInNotitie: true,

  // Tussenvoegsels met hoofdletter, zoals op je iPhone: "Van Herk" i.p.v. "van Herk".
  tussenvoegselMetHoofdletter: true,

  // E-mailadres meenemen in het contact (je huidige iPhone-contacten hebben er geen).
  emailOpslaan: false,

  // Vaste korte bedrijfsnamen per e-maildomein (zoals op je iPhone).
  korteNamen: {
    "compactbrandpreventie.nl": "Compact",
    "bit-klimaat.nl": "Bit",
    "elkorgroep.nl": "Elkor",
    "vebo.nl": "Vebo",
    "itw-nl.nl": "Spit",
    "kooijdekker.nl": "Kooij en Dekker",
    "vandenhondel.nl": "Van Den Hondel",
    "bouwpartnerdoorisol.nl": "Doorisol",
    "dekraan.nl": "De Kraan",
    "bmn.nl": "Bmn"
  },

  // Eigen domein: bij mails van collega's krijg je een melding.
  eigenDomein: "bvrgroep.nl"
};
