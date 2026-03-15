# Copilot Instructions – Kaukalon Ylitys

## Projektin yleiskuvaus

Tämä on **"Kaukalon Ylitys"** – selainpohjainen HTML5 Canvas -jääkiekkopeli lapsille. Pelaaja valitsee suomalaisen jääkiekkojoukkueen logon ja ylittää kaukalon vasemmalta oikealle väistellen ylhäältä ja alhaalta tulevia vastustajien logoja. Peli muistuttaa "Frogger"/"Why did the chicken cross the road" -tyyppisiä pelejä.

## Tekninen arkkitehtuuri

### Teknologiat
- **Puhdas HTML5 + CSS3 + JavaScript (ES5+)** – ei frameworkeja, ei riippuvuuksia
- **HTML5 Canvas** – kaikki piirto tapahtuu yhdelle `<canvas>`-elementille
- **Web Audio API** – ääniefektit generoidaan ohjelmallisesti (ei äänitiedostoja)
- **localStorage** – ennätyksen tallennus

### Tiedostorakenne
```
├── index.html              # Pääsivu, lataa canvas + skriptit
├── css/style.css           # Fullscreen canvas, touch-optimointi
├── js/
│   └── game.js             # Koko pelilogiikka (IIFE-moduulissa, sisältää joukkuetiedot)
├── logos/                  # Joukkueiden logot (PNG-kuvat)
├── CHANGELOG.md            # Versionhallinta (Keep a Changelog)
├── README.md               # Dokumentaatio
└── .github/
    └── copilot-instructions.md  # Tämä tiedosto
```

### Pelitilat (STATE)
| Tila | Kuvaus |
|------|--------|
| `MENU` | Päävalikko – animoitu logo, PELAA-nappi |
| `SELECT` | Joukkueen valinta – 3-sarakkeen ruudukko |
| `PLAYING` | Aktiivinen pelitila – pelaaja liikkuu, esteet tulevat ylhäältä ja alhaalta |
| `LEVEL_COMPLETE` | Kenttä läpäisty – partikkeliefekti, 2s viive |
| `GAME_OVER` | Peli ohi – pisteet, ennätys, uudestaan/valikko-napit |

### Pelitilat – vaikeustason valinta
- **HELPPO**: SEURAAVA + TAKAISIN -napit – pelaaja voi peruuttaa
- **NORMAALI**: vain SEURAAVA-nappi – ei peruutusta

### Pelin ydinmekaniikka (Frogger-tyylinen)
- **Vaakakaukalo**: oikean jääkiekkokaukalon grafiikka landscape-suuntaisena, scrollaava (pyöristetyt kulmat, maaliviivat, crease, siniset viivat, keskiviiva, aloitusympyrät)
- **Sarakejärjestelmä**: aloitussarake (vasemmalla, step 0) + **16 estesaraketta** (step 1–16) + maalisarake (oikealla, step 17) → `TOTAL_STEPS = 18`
- **Pelaaja etenee** vasemmalta oikealle painamalla SEURAAVA-nappia (yksi sarake kerrallaan)
- **Kamera scrollaa** oikealle pelaajan edetessä – pelaaja pysyy ~30% vasemmasta reunasta
- **Esteet** ovat muiden joukkueiden logoja, liikkuvat **pystysuunnassa** sarakkeissaan (vuorotellen ylös/alas)
- **Per-sarake spawn-järjestelmä**: jokaisella sarakkeella oma ajastin, suunta ja `active`-lippu
- **Progressiivinen aktivointi**: kentässä 1 vain ~40% sarakkeista aktiivisia, +2 saraketta per kenttä (`initStepConfigs()`)
- **Turva-alueet**: inaktiiviset sarakkeet merkitty vihreällä raidalla + tähdellä (`drawSafeZones()`)
- Pelaajan **valitsema joukkue ei esiinny esteenä**
- **Kenttä läpäisty** kun pelaaja saavuttaa maalisarakkeen (step 17); kamera scrollaa ensin oikeaan reunaan (`levelCompletePhase: 'scroll' → 'show'`)
- Jokainen kenttä: esteet nopeampia + tiheämpi ilmestymistahti + enemmän aktiivisia sarakkeita
- **Elämät**: alussa 3, max 5; törmäyksen jälkeen 1.5s **suoja-aika** (vilkkuefekti)
- **Sydän-power-up**: liikkuu esteiden tapaan pystysuunnassa; kerääminen antaa +1 elämän (max 5); ei spawna jos elämät täynnä; 8% todennäköisyys per este-spawn
- **Törmäysefekti**: punainen välähdys pelialueen päällä, "TÖRMÄYS!"-teksti, ruudun tärinä
- **Pistelasku**: kenttä × 100 pistettä

### Canvas-piirtojärjestys (PLAYING-tilassa)
1. `drawRink()` – vaakakaukalo maailmakoordinaateissa (kamera-transform)
2. `drawSafeZones()` – vihreä raita + tähti inaktiivisissa sarakkeissa
3. `drawObstacles()` – vastustajien logot sarakkeissa (pystysuora liike)
4. `drawHearts()` – sydän-power-upit (pystysuora liike)
5. `drawPlayer()` – pelaajan logo sarakkeensa keskellä (vilkkuu suoja-aikana)
6. `drawParticles()` – partikkeliefektit (maailmakoordinaatit)
7. `drawHitFlash()` – punainen törmäysvälähdys (ruutukoordinaatit)
8. `drawHUD()` – yläpalkki (elämät ❤️ max 5, kenttä, pisteet)
9. `drawControls()` – SEURAAVA-nappi (+ TAKAISIN HELPPO-tilassa)

### Layout (portrait-optimoitu)
- **HUD** (yläpalkki): ~5.2% ruudun korkeudesta
- **Pelialue**: HUD:n ja ohjaimien välissä, kamera scrollaa vaakasuunnassa
- **Ohjaimet** (alapalkki): ~10% ruudun korkeudesta; HELPPO: kaksi nappia (30%/70%); NORMAALI: yksi täyslevyinen nappi

## Koodauskonventiot

### Yleistä
- Käytä **ES5-yhteensopivaa** JavaScriptiä (ei arrow functions, ei let/const pelilogiikassa)
- Pelilogiikka on kääritty **IIFE:hen** (`(function() { 'use strict'; ... })()`)
- Käytä **prototypepohjaista** perintää (ei ES6 class)
- Muuttujien nimet **englanniksi**, UI-tekstit ja kommentit **suomeksi**
- Värit määritelty vakioina tiedoston yläosassa

### Joukkuetiedot (game.js)
```javascript
{ id: 'tunniste', name: 'Nimi', logoFile: 'Logo.png' }
```
- `id` = joukkueen tunniste (pieni kirjain)
- `name` = joukkueen näyttönimi
- `logoFile` = logokuvan tiedostonimi `logos/`-kansiossa

### Uuden joukkueen lisääminen
1. Lisää logokuva `logos/`-kansioon (PNG, ~200×200px, läpinäkyvä tausta)
2. Lisää uusi rivi `TEAMS`-taulukkoon `js/game.js`-tiedostossa
3. Päivitä joukkuemäärä `README.md`-tiedostossa
4. Lisää merkintä `CHANGELOG.md`-tiedostoon

### Uuden ominaisuuden lisääminen
1. Lisää tarvittavat ominaisuusmuuttujat `Game`-konstruktoriin
2. Päivitä `update()`- tai tila-spesifinen Update-funktio
3. Päivitä vastaava `render()`-funktio
4. Lisää syötteiden käsittely tarvittaessa
5. Päivitä `CHANGELOG.md`

## Kohderyhmä ja suunnitteluperiaatteet

- **Ensisijainen kohderyhmä**: lapset (5–12 v.)
- **Alusta**: mobiili, pystyasento (portrait)
- Pidetään peli **yksinkertaisena ja hauskana**
- **Selkeät värit** ja **isot painikkeet**
- **Ei mainoksia, ei ostoja, ei tilinluontia**
- Ääniefektit pieniä ja ei-pelottavia
- Visuaaliset efektit iloisia (konfettityylisiä partikkeleita)

## Testaamisohjeet

- Avaa `index.html` suoraan selaimessa (ei tarvitse palvelinta)
- Testaa **mobiililaitteella** tai selaimen DevToolsin responsive-tilassa (portrait)
- Testaa kaikki pelitilat: valikko → valinta → pelaaminen → kenttä läpäisty → peli ohi → uudestaan
- Varmista ettei valittu joukkue esiinny esteenä
- Tarkista että ennätys tallentuu selaimen uudelleenkäynnistyksen yli

## Versionhallinta

- Käytä [Semantic Versioning](https://semver.org/) -versiointia
- Dokumentoi kaikki muutokset `CHANGELOG.md`-tiedostoon [Keep a Changelog](https://keepachangelog.com/) -formaatissa
- Commit-viestit suomeksi, kuvaavia
- Branch-strategia: `main` = tuotanto, feature-branchit tarvittaessa
