/*
 * Handtekening-parser: haalt contactgegevens uit de platte tekst van een e-mail.
 * Werkt zowel in de browser (window.HandtekeningParser) als in Node (module.exports).
 */
(function (root) {
  "use strict";

  // Regels waarmee de geciteerde mailgeschiedenis begint: alles daaronder hoort bij iemand anders.
  var QUOTE_START = /^\s*(van|from|verzonden|sent|aan|to|onderwerp|subject)\s*:|^\s*(op|on)\s.+(schreef|wrote).*:\s*$|^-{2,}\s*(original message|oorspronkelijk bericht)/i;
  // Afsluitende groet waarna de handtekening begint.
  var GROET = /(met\s+vriendelijke\s+groet(en)?|vriendelijke\s+groet(en)?|met\s+groet|^\s*groet(en|jes)?[,!.]?\s*$|^\s*gr(\.|oet)?\s*$|^\s*mvg[,.]?\s*$|kind\s+regards|best\s+regards|^\s*regards[,.]?\s*$|mit\s+freundlichen\s+gr(ü|u)(ß|ss)en)/i;
  var TITEL_VOOR_NAAM = /^(ing\.?|ir\.?|ingr\.?|drs\.?|dr\.?|mr\.?|ds\.?|bc\.?|bsc\.?|msc\.?|ba\.?|ma\.?|prof\.?)\s+/i;
  var RECHTSVORM = /\s*,?\s*\b(b\.?\s?v\.?|n\.?\s?v\.?|v\.?o\.?f\.?|holding|international)\s*$/i;
  var TUSSENVOEGSELS = ["van", "de", "der", "den", "het", "ter", "ten", "te", "in", "'t", "op", "la", "le", "du", "da", "di", "von", "vande", "vd"];

  function schoon(s) {
    return (s || "").replace(/[​‌‍⁠﻿ ]/g, " ").replace(/[ \t]+/g, " ").trim();
  }

  /** Alleen het bovenste bericht, zonder geciteerde geschiedenis. */
  function bovensteBericht(tekst) {
    var regels = (tekst || "").replace(/\r/g, "").split("\n");
    var uit = [];
    for (var i = 0; i < regels.length; i++) {
      if (QUOTE_START.test(regels[i]) && i > 0) break;
      if (/^\s*>/.test(regels[i])) continue;
      uit.push(schoon(regels[i]));
    }
    return uit;
  }

  /** Telefoonnummer -> alleen cijfers in nationaal formaat (0xxxxxxxxx), of "" als geen NL-nummer. */
  function normaliseerNummer(raw) {
    var heeftPlus = /^\s*\+/.test(raw);
    var d = (raw || "").replace(/\(0\)/g, "").replace(/\D/g, "");
    if (d.indexOf("0031") === 0) d = "0" + d.slice(4);
    else if (heeftPlus && d.indexOf("31") === 0) d = "0" + d.slice(2);
    else if (!heeftPlus && d.indexOf("31") === 0 && d.length === 11) d = "0" + d.slice(2);
    if (d.indexOf("00") === 0) d = d.slice(1);        // "+31 06 ..." -> "006..." -> "06..."
    if (d.length === 11 && d.indexOf("0") === 0 && d.charAt(1) === "0") d = d.slice(1);
    return /^0\d{9}$/.test(d) ? d : "";
  }

  var NETNUMMERS_3 = ["010", "013", "015", "020", "023", "024", "026", "030", "033", "035", "036", "038", "040", "043", "045", "046", "050", "053", "055", "058", "070", "071", "072", "073", "074", "075", "076", "077", "078", "079", "085", "088", "084", "087", "091", "097"];

  /** Opmaak zoals in de iPhone van de gebruiker: (06) 12 34 56 78 / (010) 737 09 69 / (0165) 54 25 03 */
  function formatNummer(d) {
    if (!d) return "";
    if (d.indexOf("06") === 0) return "(06) " + d.slice(2, 4) + " " + d.slice(4, 6) + " " + d.slice(6, 8) + " " + d.slice(8, 10);
    if (NETNUMMERS_3.indexOf(d.slice(0, 3)) >= 0) return "(" + d.slice(0, 3) + ") " + d.slice(3, 6) + " " + d.slice(6, 8) + " " + d.slice(8, 10);
    return "(" + d.slice(0, 4) + ") " + d.slice(4, 6) + " " + d.slice(6, 8) + " " + d.slice(8, 10);
  }

  var TEL_RE = /(\+|00)?\s?\(?\d[\d\s\-\.\(\)\/]{7,}\d/g;

  function vindNummers(regels) {
    var mobiel = "", vast = "";
    regels.forEach(function (regel, idx) {
      if (/@|www\.|https?:|kvk|btw|iban|postbus|\b\d{4}\s?[a-z]{2}\b/i.test(regel) && !/^(t|tel|m|mob|mobiel|telefoon|phone|gsm)\b/i.test(regel)) return;
      var label = regel.match(/^(t|tel|telefoon|phone|m|mob|mobiel|mobile|gsm|direct|d)\b\.?\s*[:.]?/i);
      // label kan ook op de vorige regel staan (handtekeningen in tabellen)
      var vorig = idx > 0 ? regels[idx - 1] : "";
      var losLabel = /^(m|mob|mobiel|mobile|gsm)\.?:?$/i.test(vorig) ? "m" : (/^(t|tel|telefoon|phone)\.?:?$/i.test(vorig) ? "t" : "");
      var m;
      TEL_RE.lastIndex = 0;
      while ((m = TEL_RE.exec(regel)) !== null) {
        var d = normaliseerNummer(m[0]);
        if (!d) continue;
        var isMob = d.indexOf("06") === 0 && !/^(06)(800|900|909)/.test(d);
        var lab = label ? label[1].toLowerCase() : losLabel;
        if (isMob && !mobiel) mobiel = d;
        else if (!isMob && !vast && lab !== "m") vast = d;
      }
    });
    return { mobiel: mobiel, vast: vast };
  }

  function splitsNaam(volledig) {
    var n = schoon(volledig).replace(TITEL_VOOR_NAAM, "").replace(/\s*\(.*?\)\s*/g, " ").trim();
    if (n.indexOf(",") > 0) { // "Isik, Andreas"
      var p = n.split(",");
      return { voornaam: schoon(p[1]), achternaam: schoon(p[0]) };
    }
    var delen = n.split(" ").filter(Boolean);
    if (delen.length <= 1) return { voornaam: delen[0] || "", achternaam: "" };
    return { voornaam: delen[0], achternaam: delen.slice(1).join(" ") };
  }

  /** "Stan Zwanenburg | Compact" -> {naam:"Stan Zwanenburg", bedrijf:"Compact"} */
  function splitsWeergavenaam(weergave) {
    var w = schoon(weergave).replace(/^["']|["']$/g, "");
    var m = w.match(/^(.*?)\s*(\||#|–|—| - |\/)\s*(.+)$/);
    if (m) return { naam: m[1], bedrijf: m[3] };
    return { naam: w, bedrijf: "" };
  }

  function bedrijfUitDomein(email) {
    var dom = ((email || "").split("@")[1] || "").toLowerCase();
    if (!dom || /(gmail|hotmail|outlook|live|icloud|ziggo|kpnmail|home|planet|xs4all|yahoo)\./.test(dom)) return "";
    var basis = dom.split(".").slice(-2, -1)[0] || "";
    return basis.split(/[-_]/).map(function (s) { return s.charAt(0).toUpperCase() + s.slice(1); }).join(" ");
  }

  function korteBedrijfsnaam(b) {
    return schoon(b).replace(RECHTSVORM, "").replace(/\s*\(.*?\)\s*$/, "").trim();
  }

  function lijktNaam(regel, voornaam) {
    var r = regel.replace(TITEL_VOOR_NAAM, "");
    if (voornaam && r.toLowerCase().indexOf(voornaam.toLowerCase()) === 0) return true;
    return false;
  }

  function isRuis(regel) {
    return !regel ||
      /@|www\.|https?:|\d{4}\s?[a-z]{2}\b|postbus|straat|weg\b|laan\b|plein\b|kade\b|kvk|btw|iban|disclaimer|privacy|verstuurd vanaf|sent from|denk aan het milieu|consider the environment|een onderneming van|afwezig|^\W+$/i.test(regel) ||
      /\d{3,}/.test(regel) || regel.length > 70;
  }

  /**
   * @param {string} tekst  platte tekst van de mail
   * @param {{naam:string,email:string}} afzender
   */
  function parse(tekst, afzender) {
    afzender = afzender || {};
    var regels = bovensteBericht(tekst);
    var wn = splitsWeergavenaam(afzender.naam || "");
    var naam = splitsNaam(wn.naam);

    // handtekening = alles na de laatste groet in het bovenste bericht
    var start = -1;
    for (var i = 0; i < regels.length; i++) if (GROET.test(regels[i])) start = i;
    var sig = (start >= 0 ? regels.slice(start + 1) : regels.slice(-20)).filter(function (r) { return r !== ""; });

    // naamregel in de handtekening zoeken (ook om titels als "Ing." en tussenvoegsels goed te krijgen)
    var naamIdx = -1;
    for (var j = 0; j < Math.min(sig.length, 8); j++) {
      if (lijktNaam(sig[j], naam.voornaam) && !/\d|@/.test(sig[j]) && sig[j].split(" ").length <= 6) { naamIdx = j; break; }
    }
    if (naamIdx >= 0) {
      var uitSig = splitsNaam(sig[naamIdx].replace(/\s*[|,–-]\s*.*$/, ""));
      if (uitSig.achternaam) naam = uitSig;
    }

    // functie: eerste "gewone" regel direct onder de naam
    var functie = "", bedrijf = "";
    if (naamIdx >= 0) {
      for (var k = naamIdx + 1; k < Math.min(sig.length, naamIdx + 4); k++) {
        var r = sig[k];
        if (isRuis(r) || /^(t|m|tel|mob|e|w)\b\.?\s*[:.]?\s*$/i.test(r)) continue;
        if (RECHTSVORM.test(r) || /\b(groep|group|bouw|installatie|techniek|brandpreventie|prefab|aluminium)\b/i.test(r) && k > naamIdx + 1) { if (!bedrijf) bedrijf = r; continue; }
        if (!functie) { functie = r; continue; }
      }
    }
    // bedrijf: regel met rechtsvorm in de handtekening, anders weergavenaam, anders domein
    if (!bedrijf) {
      for (var b = 0; b < sig.length; b++) if (RECHTSVORM.test(sig[b]) && sig[b].length < 60 && !/@/.test(sig[b])) { bedrijf = sig[b]; break; }
    }
    if (!bedrijf) bedrijf = wn.bedrijf;
    if (!bedrijf) bedrijf = bedrijfUitDomein(afzender.email);
    // regel die eigenlijk de bedrijfsnaam is ("BouwPartner Doorisol" bij domein bouwpartnerdoorisol.nl)
    var domein = ((afzender.email || "").split("@")[1] || "").toLowerCase().replace(/\.[a-z]+$/, "").replace(/[^a-z0-9]/g, "");
    if (functie && domein) {
      var f = korteBedrijfsnaam(functie).toLowerCase().replace(/[^a-z0-9]/g, "");
      if (f.length > 3 && (domein.indexOf(f) >= 0 || f.indexOf(domein) >= 0)) {
        if (!wn.bedrijf || bedrijf === bedrijfUitDomein(afzender.email)) bedrijf = functie;
        functie = "";
      }
    }
    if (functie && bedrijf && korteBedrijfsnaam(functie).toLowerCase() === korteBedrijfsnaam(bedrijf).toLowerCase()) functie = "";

    var nrs = vindNummers(sig.length ? sig : regels);

    return {
      voornaam: naam.voornaam,
      achternaam: naam.achternaam,
      bedrijf: korteBedrijfsnaam(bedrijf),
      functie: functie,
      mobiel: formatNummer(nrs.mobiel),
      vast: formatNummer(nrs.vast),
      email: (afzender.email || "").toLowerCase(),
      _handtekening: sig.join("\n")
    };
  }

  var api = { parse: parse, formatNummer: formatNummer, normaliseerNummer: normaliseerNummer, splitsNaam: splitsNaam, TUSSENVOEGSELS: TUSSENVOEGSELS };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.HandtekeningParser = api;
})(this);
