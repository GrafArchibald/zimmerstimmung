# Hosting- & Domain-Anleitung: `zimmerstimmung.de`

> **Stand der Live-Prüfung:** Geprüft direkt über DENIC WHOIS (`whois.denic.de`), DENIC RDAP & DNS.  
> **Ziel:** Die neue *Zimmerstimmung*-Website dauerhaft für **ca. 4–6 € pro Jahr** (statt teurem Baukasten-Abo) live schalten — komplett kostenlos gehostet auf **GitHub Pages**, mit eigenem verstecktem Admin-Bereich (`admin.html`).

---

## 1. Live-Verfügbarkeitscheck: `zimmerstimmung.de` vs. `zimmerstimmung.com`

| Domain | Aktueller Status | Detail-Ergebnis der Live-Prüfung |
| :--- | :--- | :--- |
| **`zimmerstimmung.de`** | **FREI (sofort registrierbar)** | Offizielle DENIC-WHOIS-Abfrage liefert `Status: free`; DENIC RDAP meldet `404 Not Found`; keine DNS- oder Nameserver-Einträge vorhanden. |
| **`zimmerstimmung.com`** | **Bereits registriert (eure Wix-Seite)** | Zeigt aktuell auf Wix-Server (`185.230.63.107 / .171 / .186`), Titel: *„Zimmerstimmung moderne Portraitmalerei Öl“*. |

**Großer Vorteil für den Umstieg:**  
Ihr könnt `zimmerstimmung.de` sofort sichern und die neue Website in Ruhe live aufbauen und am Handy testen, **während `zimmerstimmung.com` ohne Unterbrechung weiterläuft**. Sobald alles perfekt ist, könnt ihr `.com` einfach auf `.de` weiterleiten (siehe Schritt 1b).

---

## 2. Echte Preise für `.de`-Domains (2026)

Für GitHub Pages braucht ihr **kein Webhosting-Paket**, sondern **nur eine reine Domain** mit sauberer DNS-Verwaltung. Viele große Hoster locken im 1. Jahr mit 1-€-Angeboten, werden ab dem 2. Jahr aber 3× so teuer.

| Anbieter (Registrar) | 1. Jahr | Verlängerung (ab 2. Jahr) | Bewertung für GitHub Pages |
| :--- | :--- | :--- | :--- |
| **INWX** *(Empfehlung DE)* | **~5,97 €** *(5,02 € netto)* | **~4,65 € / Jahr** *(3,91 € netto)* | **Top-Wahl:** Deutscher Anbieter (Berlin), keine Lockpreise, extrem sauberes DNS-Menü, ordentliche Rechnung mit deutscher MwSt. |
| **Porkbun** *(Preis-Leistung)* | **~2,90 USD** *(ca. 2,70 €)* | **~4,07 USD / Jahr** *(ca. 3,80 €)* | **Sehr günstig & transparent:** Moderne Oberfläche, faire Dauerpreise. Abrechnung in US-Dollar (Kreditkarte / PayPal). |
| **Namecheap** | **~5,98 USD** | **~9,88 USD / Jahr** | Solide DNS-Verwaltung, aber teurer als INWX/Porkbun. **Wichtig bei `.de`:** Auto-Renew unbedingt anlassen (Namecheap verlangt Verlängerung mind. 5 Tage vor Ablauf, sonst drohen hohe Wiederherstellungsgebühren). |
| **IONOS** | oft **~1,00 €** *(Aktionspreis)* | **~12,00–16,00 € / Jahr** | Funktioniert mit GitHub Pages, wird ab Jahr 2 aber deutlich teurer als INWX/Porkbun. |
| **Strato** | oft **~0,60 €** *(Aktionspreis)* | **~12,00–15,60 € / Jahr** | Ähnliches Lockpreis-Modell wie IONOS; für reine Domains ab Jahr 2 unnötig teuer. |
| **Cloudflare Registrar** | **Nicht möglich** | **Nicht möglich** | **Wichtig:** Cloudflare Registrar unterstützt `.de`-Domains aktuell **nicht** (weder Kauf noch Transfer). *(Man kann Cloudflare später kostenlos nur als DNS nutzen, das ist für GitHub Pages aber gar nicht nötig.)* |

**Gesamtkosten pro Jahr (mit INWX oder Porkbun + GitHub Pages):**  
- Domain `zimmerstimmung.de`: **ca. 4–5 € / Jahr**  
- Hosting + SSL-Zertifikat (HTTPS) über GitHub Pages: **0,00 € / Jahr**  
- **Gesamt: unter 50 Cent pro Monat.**

---

## 3. Schritt-für-Schritt-Anleitung: Website kostenlos live schalten

### Schritt 1: `zimmerstimmung.de` registrieren
1. Bei **[inwx.de](https://www.inwx.de)** (deutschsprachig) oder **[porkbun.com](https://porkbun.com)** ein kostenloses Konto anlegen.
2. Nach `zimmerstimmung.de` suchen und **nur die Domain** (ohne Webhosting-Paket, ohne Baukasten) in den Warenkorb legen und kaufen.
3. Im Kundenkonto sicherstellen, dass die **automatische Verlängerung (Auto-Renew)** aktiviert ist, damit die Domain nie versehentlich abläuft.

#### Schritt 1b (Optional): Bestehende `zimmerstimmung.com` verbinden
Bei GitHub Pages kann ein Repository immer nur **eine Hauptdomain** direkt tragen (z. B. `zimmerstimmung.de`). Wenn Besucher weiterhin `zimmerstimmung.com` eintippen:
- **Einfachster Weg (301-Weiterleitung):** Beim aktuellen Anbieter von `zimmerstimmung.com` (z. B. Wix Domains) eine **Domain-Weiterleitung (301 Redirect)** auf `https://zimmerstimmung.de` einrichten.
- **Wenn das Wix-Abo gekündigt werden soll:** Vor der Kündigung bei Wix den **Transfer-Code (Auth-Code / EPP-Code)** für `zimmerstimmung.com` anfordern und die `.com`-Domain ebenfalls zu INWX oder Porkbun umziehen (~10–12 €/Jahr). Dort lässt sich die 301-Weiterleitung auf `https://zimmerstimmung.de` kostenlos mit 2 Klicks setzen.

---

### Schritt 2: Website kostenlos auf GitHub Pages hochladen
1. Auf **[github.com](https://github.com)** einen kostenlosen Account anlegen (z. B. Benutzername `zimmerstimmung` oder dein eigener GitHub-Account).
2. Oben rechts auf **„+“ → „New repository“** klicken:
   - **Repository name:** z. B. `zimmerstimmung-web`
   - **Sichtbarkeit:** **Public** auswählen *(wichtig: GitHub Pages ist im kostenlosen Tarif für öffentliche Repositories gratis — in den Dateien stehen ohnehin nur öffentliche Website-Inhalte, niemals Passwörter oder Tokens!)*.
   - Auf **„Create repository“** klicken.
3. Alle Dateien aus dem Projektordner `zimmerstimmung-prototype` hochladen:
   - Entweder direkt im Browser über **„uploading an existing file“** / **„Add file → Upload files“** (am einfachsten alle Dateien plus den kompletten Ordner `assets/` hineinziehen) oder per **GitHub Desktop**.
   - Folgende Dateien/Ordner müssen im obersten Verzeichnis (Root) des Repositories liegen:
     - `index.html`, `styles.css`, `app.js`, `data.js`
     - `admin.html`, `admin.css`, `admin.js`
     - Ordner `assets/` (mit allen Gemälden und dem Portrait)
   - Unten auf **„Commit changes“** klicken.
4. GitHub Pages einschalten:
   - Im Repository oben auf **Settings** → links auf **Pages**.
   - Unter **Build and deployment → Source:** `Deploy from a branch` auswählen.
   - Unter **Branch:** `main` und `/ (root)` wählen → **Save**.
   - Nach ca. 1–2 Minuten ist die Seite unter `https://<dein-username>.github.io/zimmerstimmung-web/` erreichbar.
5. Custom Domain in GitHub eintragen:
   - Auf derselben Seite (**Settings → Pages**) unter **Custom domain** exakt `zimmerstimmung.de` eintragen und **Save** klicken.
   - GitHub legt dadurch automatisch eine Datei namens `CNAME` im Repository an (Inhalt: eine einzige Zeile `zimmerstimmung.de`).

---

### Schritt 3: Exakte DNS-Einträge beim Domain-Anbieter (Registrar)

Öffne bei INWX / Porkbun die **DNS-Verwaltung (Nameserver-Einträge)** von `zimmerstimmung.de`.  
Lösche eventuell vorangelegte Standard-Parkseiten-Einträge (`A`, `AAAA` oder `CNAME` für `@` und `www`) und trage **exakt diese offiziellen GitHub-Pages-Einträge** ein:

#### A) Hauptdomain `zimmerstimmung.de` — 4× `A`-Records (IPv4, Pflicht)

| Typ | Host / Name | Wert / Ziel (IP-Adresse) |
| :--- | :--- | :--- |
| `A` | `@` *(oder leer lassen)* | `185.199.108.153` |
| `A` | `@` *(oder leer lassen)* | `185.199.109.153` |
| `A` | `@` *(oder leer lassen)* | `185.199.110.153` |
| `A` | `@` *(oder leer lassen)* | `185.199.111.153` |

#### B) Hauptdomain `zimmerstimmung.de` — 4× `AAAA`-Records (IPv6, optional aber empfohlen)

| Typ | Host / Name | Wert / Ziel (IPv6-Adresse) |
| :--- | :--- | :--- |
| `AAAA` | `@` *(oder leer lassen)* | `2606:50c0:8000::153` |
| `AAAA` | `@` *(oder leer lassen)* | `2606:50c0:8001::153` |
| `AAAA` | `@` *(oder leer lassen)* | `2606:50c0:8002::153` |
| `AAAA` | `@` *(oder leer lassen)* | `2606:50c0:8003::153` |

#### C) Subdomain `www.zimmerstimmung.de` — 1× `CNAME`-Record (Pflicht)

| Typ | Host / Name | Wert / Ziel |
| :--- | :--- | :--- |
| `CNAME` | `www` | `<dein-github-username>.github.io` |

*(Wichtig: Beim CNAME-Ziel **kein** `https://` und **kein** `/zimmerstimmung-web` anhängen — nur `<dein-github-username>.github.io`. Manche Anbieter wie INWX setzen automatisch einen Punkt ans Ende, das ist normal.)*

#### D) Kostenloses HTTPS (SSL-Schloss) aktivieren
1. Nach dem Speichern der DNS-Einträge ca. **15–60 Minuten** warten (weltweite DNS-Verteilung kann im Extremfall bis zu 24 Std. dauern).
2. In GitHub unter **Settings → Pages** erscheint bei der Custom Domain ein grüner Haken (**„DNS check successful“**).
3. Sobald der Haken grün ist, die Checkbox **„Enforce HTTPS“** aktivieren.
4. Fertig! Sowohl `https://zimmerstimmung.de` als auch `https://www.zimmerstimmung.de` sind jetzt verschlüsselt und live.

---

## 4. Inhalte später selbst ändern (Versteckter Admin-Bereich `admin.html`)

Die Website hat ein eingebautes, für normale Besucher unsichtbares Redaktionssystem — du brauchst dafür keinen Code anfassen.

### Admin-Bereich öffnen
- **Direkt per URL:** `https://zimmerstimmung.de/admin.html`
- **Geheimer Shortcut auf der Website:** Ganz unten im Footer **3× schnell auf `©2026 zimmerstimmung` klicken**.
- **Standard-PIN:** `2026` *(kann in `admin.html` in den Einstellungen geändert werden)*.

> **Kurz erklärt zur Sicherheit:** Da GitHub Pages eine statische Website ohne eigenen Server ist, ist der PIN ein praktischer Sichtschutz gegen Zufallsbesucher. **Niemand kann ohne deinen GitHub-Zugang (bzw. dein GitHub Token) die Live-Website für andere verändern!**

### Was du in `admin.html` pflegen kannst
- **Werke:** Neue Gemälde inkl. Foto-Upload (Bilder werden automatisch fürs Web verkleinert/komprimiert), Titel, Beschreibung, Maße (cm), Kategorie, Reihenfolge, Preis (€ oder leer = *„Preis auf Anfrage“*) sowie die Schalter **Bieten erlaubt**, **Kaufanfrage erlaubt** und **Verkauft**.
- **Texte & Kontakt:** Untertitel, Manifest-Texte, Auktions-Text, E-Mail, Instagram und Impressum-Adresse.
- **Explore:** Neue Instagram-Reels oder Posts per Link hinzufügen oder entfernen.

### Änderungen live veröffentlichen (2 einfache Wege)
Ein Klick auf **„Speichern (Live-Vorschau)“** speichert Änderungen sofort in deinem eigenen Browser (`localStorage`), damit du sie über *„Website ansehen“* direkt prüfen kannst. Damit **alle Besucher weltweit** die neue Version sehen, muss die aktualisierte `data.js` ins GitHub-Repository:

#### Weg A — Ohne Einrichtung (10 Sekunden per Drag & Drop)
1. In `admin.html` auf **„data.js herunterladen“** klicken.
2. Auf GitHub dein Repository öffnen → **„Add file → Upload files“**.
3. Die heruntergeladene `data.js` ins Browserfenster ziehen *(überschreibt die alte `data.js`)* → **„Commit changes“**.
4. Nach ca. 30–60 Sekunden ist die Live-Website aktualisiert.

#### Weg B — 1-Klick Auto-Publish direkt aus `admin.html` (einmalig eingerichtet)
Wenn Pauline oder du neue Bilder mit **einem Klick** direkt aus `admin.html` live schalten wollt:
1. Auf GitHub rechts oben aufs Profilbild → **Settings** → ganz unten links **Developer settings** → **Personal access tokens → Fine-grained tokens → Generate new token**.
2. Einstellungen für das Token:
   - **Token name:** z. B. `zimmerstimmung-admin`
   - **Repository access:** **Only select repositories** → nur `zimmerstimmung-web` auswählen!
   - **Permissions → Repository permissions → Contents:** auf **Read and write** stellen *(alle anderen Rechte auf „No access“ lassen)*.
   - Token generieren und kopieren.
3. In `admin.html` im Tab **Veröffentlichen / Publish** folgende 4 Felder eintragen:
   - **GitHub Owner:** `<dein-github-username>`
   - **Repository:** `zimmerstimmung-web`
   - **Branch:** `main`
   - **GitHub Token:** das kopierte Token einfügen
4. Ab jetzt reicht ein Klick auf **„Direkt auf GitHub veröffentlichen“** — `admin.html` lädt die neue `data.js` automatisch per GitHub-API hoch und GitHub Pages aktualisiert die Seite in unter einer Minute.
   - *(Hinweis: Das Token wird nur lokal in deinem Browser gespeichert und niemals öffentlich hochgeladen. Deshalb nur auf dem eigenen Privatgerät speichern.)*

---

## 5. Optional: Direktes Anfrage-Formular ohne E-Mail-App

Aktuell öffnen Gebots- und Kaufanfragen direkt das E-Mail-Programm des Besuchers (`mailto:`) mit vorausgefülltem Betreff und Werk-Nummer. Das funktioniert zuverlässig ganz ohne Drittanbieter.

Falls Besucher künftig **direkt im Browser absenden** sollen (ohne dass sich Mail/Outlook öffnet), lassen sich diese beiden kostenlosen Dienste in 5 Minuten in GitHub Pages einbauen:

| Dienst | Kostenloses Kontingent (Free Tier) | Besonderheiten |
| :--- | :--- | :--- |
| **[Web3Forms](https://web3forms.com)** *(Empfehlung)* | **250 Anfragen / Monat** | Unbegrenzte Formulare & Domains, 90 Tage Verlauf, kostenloser Spam-Schutz (Honeypot & hCaptcha), funktioniert direkt über einen Access Key per E-Mail (kein kompliziertes Setup). |
| **[Formspree](https://formspree.io)** | **50 Anfragen / Monat** | Unbegrenzte Formulare, 30 Tage Verlauf, Formshield Spam-Schutz, übersichtliches Dashboard (bis zu 2 Empfänger-E-Mails im Free-Tarif). |

**Datenschutz-Hinweis (DSGVO):** Sobald ihr einen externen Formular-Dienst wie Web3Forms oder Formspree einbindet, sollte der Name des Dienstes kurz im Datenschutz-Modal der Website erwähnt werden. Solange ihr beim aktuellen `mailto:`-Link bleibt, werden keinerlei Formulardaten über Dritte geleitet.
