# Javni istorijski profil

Profil `public_profile_at_2025-06-01_14d.csv` sadrži javne istorijske podatke za
Austriju (`AT`) za period **1–14. jun 2025.**, u lokalnom vremenu
`Europe/Vienna` (CEST, UTC+02:00). Originalni podaci su sa ENTSO-E Transparency
Platform; preuzeti su putem javnog Energy-Charts API-ja Fraunhofer ISE, koji za
austrijsku javnu neto proizvodnju navodi ENTSO-E kao originalni izvor.

## Izvori i reproducibilnost

- Proizvodnja: <https://api.energy-charts.info/public_power?country=at&start=2025-06-01&end=2025-06-14>
- Day-ahead cena: <https://api.energy-charts.info/price?bzn=AT&start=2025-06-01&end=2025-06-14>
- Primarni izvor: <https://transparency.entsoe.eu/>
- Preuzeto: 2026-09-11
- Redova: 1.344 (`14 × 96`), bez praznina; prvi red je `2025-06-01 00:00:00`, a
  poslednji `2025-06-14 23:45:00`.
- SHA-256 CSV datoteke: `2983a9c0bf7956244f21757bc2af89e677634b8601f918333dd742f03b1cd560`
- Licenca koju vraća API za cenu: CC BY 4.0, uz atribuciju Bundesnetzagentur / SMARD.de.

Proizvodnja vetra i sunca je stvarna javna neto proizvodnja na 15 minuta. Cena
je istorijska day-ahead cena u EUR/MWh i bila je satna u izabranom periodu; svaka
izvorna satna vrednost doslovno je ponovljena na četiri 15-minutna reda. Nema
interpolacije ni menjanja vrednosti cene.

## Kolone

Ugrađeni CSV čuva javne vrednosti potrebne simulatoru:

- `price_eur_mwh`: austrijska day-ahead cena, EUR/MWh
- `solar_generation_mw`: stvarna austrijska solarna proizvodnja, MW
- `wind_onshore_generation_mw`: stvarna austrijska proizvodnja vetra na kopnu, MW

Simulator javne energetske serije prevodi u internu šemu na sledeći način:

- Cena se koristi direktno.
- Proizvodnja sunca i vetra normalizuje se maksimalnom vrednošću u izabranom
  javnom periodu i skalira na `renewable_capacity_kw`. Time se zadržava izmereni
  vremenski oblik, uz prilagođavanje sistemskih MW vrednosti hipotetičkom GPU
  klasteru.
- `grid_limit_kw` i `grid_event` generišu se iz `SimulationConfig`. Javni limit
  priključka data-centra nije dostupan u skupu, pa je namerno zadržan kao
  dokumentovana pretpostavka simulacije.
- Korak simulacije veći od 15 minuta koristi proseke intervala. Manji korak
  koristi vremensku interpolaciju zato što je izvorna rezolucija 15 minuta.
