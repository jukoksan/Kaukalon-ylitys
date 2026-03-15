# Changelog

Kaikki merkittävät muutokset tähän projektiin dokumentoidaan tässä tiedostossa.

Muoto perustuu [Keep a Changelog](https://keepachangelog.com/fi/1.0.0/) -standardiin
ja projekti noudattaa [Semantic Versioning](https://semver.org/lang/fi/) -versiointia.

## [Unreleased]

## [2.0.0] - 2026-03-15

### Muutettu
- **Pelimekaniikka kokonaan uusiksi**: kaistapohjainen eteneminen vasemmalta oikealle
- Pelaaja etenee painamalla SEURAAVA-nappia (askel kerrallaan kaistalta toiselle)
- TAKAISIN-nappi peruuttamiseen
- YLÖS/ALAS-napit väistelyyn pystysuunnassa
- 6 estekaistaa + aloitus- ja maalikaistat
- Esteet tulevat ylhäältä alas kaistoihin
- Kaukalo näkyy nyt sivusuunnassa (vasen→oikea ylitys)
- Ohjauspainikkeet: SEURAAVA, TAKAISIN, YLÖS, ALAS
- Kaistaindikaattori ohjaimien alla
- Näppäimistöohjaus: nuolinäppäimet/WASD (oikea=seuraava, vasen=takaisin)

## [1.1.0] - 2026-03-15

### Lisätty
- Jokerit-joukkue (Helsinki) lisätty peliin – nyt 15 joukkuetta
- CHANGELOG.md versionhallintaan
- `.github/copilot-instructions.md` – tekoälyohjeet kehittäjille

## [1.0.0] - 2026-03-15

### Lisätty
- Pelin ydinlogiikka (Canvas-pohjainen pelimoottori)
- 14 Liiga-joukkuetta valittavaksi (Ilves, Ässät, HIFK, Tappara, Kärpät, HPK, Pelicans, SaiPa, Lukko, TPS, JYP, KalPa, Sport, Jukurit)
- Joukkueen valintanäkymä (3-sarakkeen ruudukko)
- Jääkiekkokaukalon grafiikka (siniset viivat, punainen keskiviiva, aloitusympyrät, laidat)
- Progressiivinen kenttäjärjestelmä (vaikeutuu joka tasolla)
- 3 elämää ja suoja-aika törmäyksen jälkeen
- Pistelasku (kenttä × 100 pistettä)
- Ennätyksen tallennus (localStorage)
- Ääniefektit (Web Audio API) – liikkuminen, törmäys, kentän läpäisy, peli ohi
- Partikkeliefektit (kentän läpäisy ja törmäys)
- Ruudun tärinäefekti törmäyksessä
- Mobiiliohjaus (touchscreen-nuolipainikkeet)
- Näppäimistöohjaus (nuolinäppäimet + WASD)
- Responsiivinen layout (pystyasento, mobiilioptimoidtu)
- Päävalikko animoidulla logolla
- Game Over -näkymä tilastoilla ja uudelleenpeluumahdollisuudella
- README.md (asennus-, pelaamis- ja julkaisuohjeet)
- .gitignore

---

### Versiointi

- **MAJOR** (X.0.0) – suuret muutokset, uudet pelitilat, yhteensopimattomat muutokset
- **MINOR** (0.X.0) – uudet ominaisuudet, joukkueet, kentät, power-upit
- **PATCH** (0.0.X) – bugikorjaukset, pienet visuaaliset parannukset, tasapainotus
