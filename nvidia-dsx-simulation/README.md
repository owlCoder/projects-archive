# DSX-Flex simulacioni laboratorijum

DSX-Flex je istraživački simulacioni alat za analizu fleksibilne potrošnje GPU data centra. Model omogućava kontrolisano poređenje tri režima rada nad istim generisanim workload-om i istim energetskim vremenskim nizovima:

- **Baseline** — izvršavanje bez energetskog upravljanja;
- **Workload Flex** — vremensko pomeranje fleksibilnih poslova na osnovu prioriteta, rokova i energetskih uslova;
- **Full Flex** — Workload Flex uz dodatno ograničavanje GPU snage kada je potrebno smanjiti opterećenje mreže.

Aplikacija je namenjena akademskoj analizi i demonstraciji simulacionog modela. Ne predstavlja implementaciju NVIDIA internog softvera i nije kontroler za stvarni elektroenergetski ili GPU sistem.

## Istraživački cilj

Osnovni cilj modela je da se za istu realizaciju workload-a ispita kompromis između:

- troška električne energije;
- vršne snage preuzete iz mreže;
- korišćenja raspoložive obnovljive energije;
- kašnjenja i poštovanja rokova poslova;
- gubitka performansi usled GPU power capping-a;
- usklađenosti sa privremenim mrežnim ograničenjima.

Poređenje je determinističko za zadatu konfiguraciju i `seed`. Sva tri režima dobijaju isti skup poslova i isti spoljašnji energetski profil, tako da razlike u rezultatima potiču iz kontrolne politike.

## Model

Simulacija je diskretna u vremenu. Konfiguracija definiše horizont, vremenski korak, GPU klaster, workload distribucije, PUE, cenu energije, obnovljive izvore i mrežna ograničenja.

Za aktivni GPU koristi se idle komponenta i dinamička komponenta skalirana odnosom power cap-a. Snaga data centra dobija se primenom PUE faktora. Raspoloživa obnovljiva snaga najpre pokriva potrošnju data centra, a ostatak se preuzima iz mreže.

Power cap utiče na efektivnu brzinu izvršavanja nelinearnom funkcijom. Time se energetski efekat ne posmatra odvojeno od posledica po vreme završetka poslova.

## Workload

Svaki simulirani posao ima:

- vreme dolaska;
- zahtevani broj GPU uređaja;
- nominalno trajanje;
- prioritet;
- rok;
- oznaku fleksibilnosti;
- prosečnu GPU iskorišćenost.

Generator poslova koristi zasebne determinističke tokove slučajnih brojeva za osnovne karakteristike, fleksibilnost i dozvoljeno odlaganje.

## Energetski profili

Podržani su:

- vremenska tarifa (`Time-of-use`);
- sintetički tržišni profil;
- konstantna cena;
- solarni profil;
- vetro profil;
- kombinovani solarni i vetro profil;
- vremenski promenljiv mrežni limit;
- programski mrežni događaj sa redukcijom raspoložive snage.

Početni izvor je javni istorijski profil ENTSO-E za Austriju, za 1–14. jun 2025.
Proizvodnja je na 15 minuta, a day-ahead cena po tržišnom satu je preneta na
četiri odgovarajuća 15-minutna koraka. Profil može da se učita i kao ugrađeni
referentni CSV, generiše sintetički u aplikaciji ili dostavi kao sopstvena CSV
datoteka.

Javni profil sadrži istorijske austrijske day-ahead cene i stvarnu solarnu i
onshore wind proizvodnju. Proizvodnja je normalizovana i skalirana na veličinu
simuliranog GPU klastera. Mrežni limit i mrežni događaji ostaju parametri modela,
jer javni skup ne sadrži limit priključka konkretnog data-centra. Detaljno
poreklo i transformacije nalaze se u `data/public_profile_metadata.md`.

## CSV format

Obavezne kolone su:

```text
price_eur_mwh,renewable_kw,grid_limit_kw
```

Opcione kolone su:

```text
timestamp,grid_event
```

Ako je `timestamp` prisutan, razmak između redova mora odgovarati izabranom vremenskom koraku simulacije. Broj redova mora biti najmanje jednak broju simulacionih koraka.

Javni skup `data/public_profile_at_2025-06-01_14d.csv` pokriva četrnaest dana pri
rezoluciji od 15 minuta. Sintetički referentni skup `data/example_timeseries_7d.csv`
ostaje dostupan za kontrolisane eksperimente.

## Reproduktivnost

Interfejs uz svaki eksperiment prikazuje:

- scenario;
- izvor ulaznog profila;
- `seed`;
- vremenski korak;
- konfiguracioni ID izveden iz kompletne konfiguracije;
- broj generisanih poslova;
- trajanje izvršavanja.

Rezultati, vremenske serije i tabela poslova mogu se izvesti u CSV formatu. Konfiguracioni ID služi kao kratka oznaka za proveru da li dva izvršavanja koriste istu postavku.

## Korisnički interfejs

UI je organizovan kao istraživački radni tok sa dva koraka:

1. **Eksperiment** — izbor scenarija, izvora podataka i parametara modela;
2. **Rezultati** — sažetak, vremenske serije, workload analiza, konfiguracija, događaji kontrolera i izvoz podataka.

Vizuelni sloj koristi neutralan akademski stil bez dekorativnih dashboard efekata. Grafikoni su prilagođeni čitanju, izvozu u PNG i štampi.

## Struktura projekta

```text
app.py                  # ulazna tačka Streamlit aplikacije
ui.py                   # zajedničke prezentacione komponente i Plotly stil
assets/styles.css       # vizuelni sistem aplikacije

dashboard/
  common.py             # state, konfiguracija, formatiranje i orkestracija eksperimenta
  experiment.py         # postavka i pokretanje eksperimenta
  results.py            # analiza i izvoz rezultata
  router.py             # izbor glavnog prikaza
  sidebar.py            # kontekst toka rada

simulator/
  config.py             # konfiguracioni model i validacija
  models.py             # domenski modeli
  profiles.py           # workload i energetski profili
  schedulers.py         # kontrolne politike
  engine.py             # diskretna simulacija
  metrics.py            # agregirani pokazatelji
  scenarios.py          # predefinisani scenariji
  io.py                 # izlazne tabele

tests/                  # automatski testovi
data/                   # javni i referentni CSV skupovi + metadata
validate.py             # validacioni scenariji
```

Simulaciona logika je odvojena od Streamlit sloja i može se testirati ili pozivati bez pokretanja web interfejsa.

## Instalacija

Potrebni su Python 3.12 i `pip`.

```bash
python -m venv .venv
```

Windows:

```bash
.venv\Scripts\activate
```

Linux/macOS:

```bash
source .venv/bin/activate
```

Instalacija zavisnosti:

```bash
pip install -r requirements.txt
```

Pokretanje:

```bash
streamlit run app.py
```

Aplikacija je podrazumevano dostupna na `http://localhost:8501`.

## Testiranje i validacija

Razvojne zavisnosti i testovi:

```bash
pip install -r requirements-dev.txt
pytest
python validate.py
```

`validate.py` izvršava predefinisane scenarije i proverava granice GPU kapaciteta, power cap, numeričke rezultate i ponašanje pri mrežnim ograničenjima. GitHub Actions pokreće kompilaciju i testove pri promenama koda.

## Docker

```bash
docker build -t dsx-flex-simulator .
docker run --rm -p 8501:8501 dsx-flex-simulator
```

## Ograničenja modela

Rezultate treba tumačiti u okviru simulacionih pretpostavki. Model ne uključuje detaljnu termalnu dinamiku, mrežnu topologiju data centra, realni GPU DVFS kontroler, baterijsko skladište, kvarove hardvera niti empirijski kalibrisan model performansi konkretnog AI treninga. Sintetički cenovni, OIE i workload profili služe za kontrolisane eksperimente, a ne za prognozu stvarnog sistema.

## Konceptualne reference

Model je inspirisan javno dostupnim konceptima NVIDIA DSX/DSX Flex arhitekture i upravljanja energetskom fleksibilnošću data centra:

- NVIDIA DSX Documentation — https://docs.nvidia.com/dsx
- NVIDIA DSX Exchange Architecture — https://docs.nvidia.com/dsx-exchange/architecture
- NVIDIA Data Center Power and Sustainability — https://docs.nvidia.com/datacenter/dps/versions/latest/guides/concepts/nvgrid/index.html
- Open Power System Data — https://data.open-power-system-data.org/time_series/2020-10-06
- ENTSO-E Transparency Platform — https://www.entsoe.eu/data/transparency-platform/

## Namena

Projekat je simulacioni i istraživački alat. Nije namenjen upravljanju realnom elektroenergetskom opremom, produkcionim GPU klasterom ili data centrom.
