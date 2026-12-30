# LC-Talli Kauppias

Kauppias tekee kampanjan sivulla `/kauppias/`, ylläpitäjä hyväksyy sen Google-taulukossa ja peli hakee hyväksytyt kampanjat. Kaikki toimii maksuttomalla Google-tilillä: Google Sheets on rekisteri ja Apps Script palvelin. Ilman palvelinta sivu toimii esittelytilassa.

## Käyttöönotto (noin 10 minuuttia)

1. Luo uusi Google-taulukko, esimerkiksi `LC-Talli Kauppias`. Älä jaa sitä muille.
2. Avaa **Laajennukset > Apps Script**, korvaa sisältö tiedostolla `Kauppias.gs` ja tallenna.
3. Aja funktio `alusta` ja hyväksy käyttöoikeudet (taulukko ja sähköpostin lähetys). Välilehdet syntyvät itsestään.
4. **Projektin asetukset > Skriptin ominaisuudet**: lisää `PORTAALI`, arvona Kauppias-sivun koko osoite kauttaviivaan asti.
5. **Ota käyttöön > Uusi käyttöönotto > Verkkosovellus**. Suorita nimellä: *Minä*. Käyttöoikeus: *Kaikki*.
6. Tallenna verkkosovelluksen osoite GitHubiin: **Settings > Secrets and variables > Actions**, nimi `KAUPPIASPALVELIN`. Aja sitten **Julkaise Pages**. Osoite menee sivulle koodattuna.

Kun koodi muuttuu: **Hallinnoi käyttöönottoja > Muokkaa > Uusi versio**, jolloin osoite säilyy.

## Arki taulukossa

- **Kauppiaat:** yksi rivi kauppiasta kohti.
  - `email`: kirjautumisosoite.
  - `nimi`: näkyy mainoksissa.
  - `kaupat`: pelin kauppojen nimet pilkuilla, esimerkiksi `Lidl Herttoniemi, S-market Laajasalo`. Myös `ketju:lidl` ja `kioskit` käyvät.
  - `maksettu_asti`: muodossa `2027-01-31`. Kampanjat poistuvat pelistä, kun päivä menee ohi.
- **Kampanjat:** valitse rivit ja käytä valikkoa **LC-Talli > Hyväksy valitut kampanjat**. Sarake `viesti` näkyy kauppiaalle. Muokattu kampanja palaa aina tilaan `odottaa`.
- Muita välilehtiä ei tarvitse muokata.

## Rajapinta

`GET` palauttaa julkiset kampanjat: `{ ok, campaigns: [{ id, sponsor, title, text, emoji, scope, deal: { type, value }, from, to, max }] }`. Vastaus on välimuistissa 5 minuuttia. Muut kutsut ovat `POST`, sisältötyyppi `text/plain` ja runko JSON. Virhe tulee kentässä `error`.

| action | kentät | tekee |
| --- | --- | --- |
| `login` | `email` | lähettää kirjautumislinkin, jos osoite on rekisterissä. Vastaus on aina sama. |
| `enter` | `token` | vaihtaa linkin avaimen istuntoon (12 h) |
| `me` | `session` | kauppiaan tiedot, kampanjat ja luvut |
| `save` | `session, campaign` | uusi kampanja, tai muutos kun `campaign.id` on mukana |
| `remove` | `session, id` | poistaa kampanjan pelistä |
| `redeem` | `session, codes` | merkitsee kupongin käytetyksi, kaverikupongissa kaksi koodia |
| `claim` | `campaign, device` | antaa pelaajalle kertakäyttöisen koodin |
| `count` | `seen` | lisää plakaatin katselukerrat summaan |
| `logout` | `session` | päättää istunnon |

Muu kassa- tai markkinointijärjestelmä voi käyttää samoja kutsuja kauppiaan istunnolla. Pysyviä API-avaimia ei vielä ole.

`scope` on `kauppa:<nimi>`, `ketju:<tunnus>` tai `kioskit`. `deal.type` on `prosentti`, `euro`, `puolikas` tai `tieto`.

## Turvallisuus ja lapset

- Kirjautumisavaimista, istunnoista, kuponkikoodeista ja laitetunnisteista tallennetaan vain tiivisteet.
- Pelaajasta ei lähetetä nimeä, sijaintia eikä pelitunnusta. Laitetunniste on satunnainen ja eri tiiviste joka kampanjassa.
- Kauppiaiden mainokset ovat pelissä oletuksena pois. Aikuinen kytkee ne valikosta **Uutiset ja tarjoukset**. Syntymävuosi on kevyt este, ei henkilöllisyyden varmistus.
- Mainoksessa lukee aina MAINOS. Linkit, puhelinnumerot, suorat ostokehotukset ja kielletyt tuoteryhmät hylätään automaattisesti, ja ihminen hyväksyy loput.
- Ennen maksullista käyttöä: varmista lapsiin kohdistuvan markkinoinnin säännöt (KKV), kaupan nimen ja tunnusten käyttölupa sekä tietosuojaseloste.

## Maksuttoman tilin rajat

Tavallinen Google-tili lähettää 100 sähköpostia vuorokaudessa, ja palvelin rajaa kirjautumislinkit noin 60:een. Yksi kampanja jakaa enintään 500 kuponkia. Ratkaisu sopii kymmenille kauppiaille. Sen jälkeen saman rajapinnan taakse voi vaihtaa tietokannan.
