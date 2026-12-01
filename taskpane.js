/* Taakvenster "Contact uit handtekening" – zonder inloggen: contact via QR-code of .vcf naar de iPhone */
(function () {
  "use strict";
  var CFG = window.CONTACT_KNOP_CONFIG || {};
  var velden = ["voornaam", "achternaam", "bedrijf", "functie", "mobiel", "vast", "email"];

  function $(id) { return document.getElementById(id); }
  function status(tekst, soort) { var s = $("status"); s.textContent = tekst; s.className = soort || "info"; }
  function waarde(id) { return ($(id).value || "").trim(); }

  function achternaam() {
    var a = waarde("achternaam");
    if (!CFG.tussenvoegselMetHoofdletter) return a;
    return a.split(" ").map(function (w) { return w ? w.charAt(0).toUpperCase() + w.slice(1) : w; }).join(" ");
  }

  function esc(s) { return (s || "").replace(/\\/g, "\\\\").replace(/,/g, "\\,").replace(/;/g, "\\;").replace(/\n/g, " "); }

  /** vCard 3.0 in dezelfde stijl als de bestaande iPhone-contacten. */
  function vcard() {
    var vn = waarde("voornaam"), an = achternaam();
    var r = ["BEGIN:VCARD", "VERSION:3.0", "N:" + esc(an) + ";" + esc(vn) + ";;;", "FN:" + esc((vn + " " + an).trim())];
    if (waarde("bedrijf")) r.push("ORG:" + esc(waarde("bedrijf")) + ";");
    if (waarde("mobiel")) r.push("TEL;type=CELL;type=VOICE;type=pref:" + waarde("mobiel"));
    if (waarde("vast")) r.push((waarde("mobiel") ? "TEL;type=WORK;type=VOICE:" : "TEL;type=CELL;type=VOICE;type=pref:") + waarde("vast"));
    if (CFG.emailOpslaan && waarde("email")) r.push("EMAIL;type=INTERNET;type=WORK:" + waarde("email"));
    if (waarde("functie")) r.push(CFG.functieInNotitie ? "NOTE:" + esc(waarde("functie")) : "TITLE:" + esc(waarde("functie")));
    r.push("END:VCARD");
    return r.join("\r\n");
  }

  function tekenQR() {
    if (!waarde("voornaam")) { $("qrblok").style.display = "none"; return; }
    try {
      qrcode.stringToBytes = qrcode.stringToBytesFuncs["UTF-8"];
      var q = qrcode(0, "M");
      q.addData(vcard(), "Byte");
      q.make();
      $("qr").innerHTML = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
      $("qrblok").style.display = "block";
    } catch (e) {
      status("QR-code maken lukte niet: " + e.message, "fout");
    }
  }

  function download() {
    var naam = (waarde("voornaam") + " " + achternaam()).trim() || "contact";
    var blob = new Blob([vcard() + "\r\n"], { type: "text/vcard;charset=utf-8" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = naam + ".vcf";
    document.body.appendChild(a); a.click(); a.remove();
    status("Opgeslagen als \"" + naam + ".vcf\". Werkt downloaden niet in de Outlook-app? Gebruik dan de QR-code.", "ok");
  }

  function leesMail() {
    var item = Office.context.mailbox.item;
    $("status").className = "";
    if (!item || !item.from) { $("bron").textContent = "Selecteer een ontvangen mail."; $("qrblok").style.display = "none"; return; }

    var afzender = { naam: item.from.displayName, email: item.from.emailAddress };
    $("bron").textContent = "Afzender: " + afzender.naam + " <" + afzender.email + ">";
    if (CFG.eigenDomein && afzender.email.toLowerCase().slice(-CFG.eigenDomein.length - 1) === "@" + CFG.eigenDomein) {
      status("Dit is een collega van " + CFG.eigenDomein + ".", "info");
    }

    item.body.getAsync(Office.CoercionType.Text, function (res) {
      if (res.status !== Office.AsyncResultStatus.Succeeded) { status("Kon de mailtekst niet lezen: " + res.error.message, "fout"); return; }
      var c = HandtekeningParser.parse(res.value, afzender);
      var dom = (afzender.email.split("@")[1] || "").toLowerCase();
      if (CFG.korteNamen && CFG.korteNamen[dom]) c.bedrijf = CFG.korteNamen[dom];
      velden.forEach(function (v) { $(v).value = c[v] || ""; });
      $("handtekening").textContent = c._handtekening || "(geen handtekening herkend)";
      tekenQR();
    });
  }

  Office.onReady(function () {
    velden.forEach(function (v) { $(v).addEventListener("input", tekenQR); });
    $("formulier").addEventListener("submit", function (e) { e.preventDefault(); });
    $("download").addEventListener("click", download);
    // vastgezet taakvenster: opnieuw inlezen bij een andere mail
    if (Office.context.mailbox.addHandlerAsync) {
      Office.context.mailbox.addHandlerAsync(Office.EventType.ItemChanged, leesMail);
    }
    leesMail();
  });
})();
