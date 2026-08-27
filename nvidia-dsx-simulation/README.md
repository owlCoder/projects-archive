# DSX Flex Simulator

DSX Flex Simulator je interaktivni simulacioni model fleksibilne potrosnje AI data centra. Aplikacija poredi tri rezima rada nad istim workload-om i energetskim profilima:

- Baseline
- Workload Flex
- Full Flex

Full Flex kombinuje pomeranje fleksibilnih AI poslova, reakciju na cenu elektricne energije, raspolozive obnovljive izvore, mrezni limit i GPU power capping.

Model je inspirisan konceptima NVIDIA DSX Flex, ali ne predstavlja implementaciju NVIDIA internog softvera niti produkcioni kontroler za stvarni data centar.

## Funkcionalnosti

- individualni AI poslovi sa dolaskom, brojem GPU, trajanjem, prioritetom, rokom i fleksibilnoscu
- vremenski korak od 5, 10, 15, 30 ili 60 minuta
- Time-of-use, synthetic market i konstantni cenovni profil
- solarni, vetro i kombinovani profil obnovljivih izvora
- programabilni grid dogadjaj sa redukcijom dozvoljene snage
- workload shifting
- GPU power capping sa modelom uticaja na trajanje izvrsavanja
- Baseline, Workload Flex i Full Flex poredjenje
- KPI: trosak, energija, peak, obnovljivi udeo, kasnjenje, usporavanje, prekrseni rokovi, grid uskladjenost i zavrsenost poslova
- CSV ulaz za spoljne vremenske serije, uz test primer `data/example_timeseries_7d.csv`
- CSV uvoz spoljnog energetskog profila za cenu, OIE snagu, limit mreže i grid događaje
- četiri predefinisana scenarija za balansiran rad, grid događaj, visoku cenu i visok udeo OIE
- fokusirani prikazi za pregled rezultata, poređenje režima, AI poslove i metodologiju
- kompaktan workflow interfejs: početni Eksperiment i automatski Rezultati
- pregled ulaznog skupa u tabelarnom dijalogu, ugrađeni referentni CSV i učitavanje sopstvenog CSV-a
- poseban prikaz za stampu sa automatskim uklanjanjem kontrola pri Print operaciji
- custom CSS tema sa jacim kontrastom, vecim kontrolama i rasporedom prilagodjenim radu na desktop monitoru
- GitHub Actions provera kompilacije, testova i validacionih scenarija

## Pokretanje

Potrebni su Python 3.12 i pip.

```bash
python -m venv .venv
```

Windows:

```bash
.venv\Scripts\activate
```

Linux i macOS:

```bash
source .venv/bin/activate
```

Instalacija:

```bash
pip install -r requirements.txt
```

Pokretanje:

```bash
streamlit run app.py
```

Na Windows racunaru moze da se pokrene i dvoklikom na `start_windows.bat`. Prvi start automatski pravi `.venv` i instalira zavisnosti.

Aplikacija je zatim dostupna na `http://localhost:8501`.

## Docker

```bash
docker build -t dsx-flex-simulator .
docker run --rm -p 8501:8501 dsx-flex-simulator
```

## Testovi i validacija

```bash
pip install -r requirements-dev.txt
pytest
python validate.py
```

`validate.py` pokrece sve predefinisane scenarije i proverava granice GPU kapaciteta, power cap, numericke rezultate i grid uskladjenost. Poslednji rezultat validacije je sacuvan u `VALIDATION.txt`.


## Struktura projekta

```text
app.py
ui.py
dashboard/
  inspector.py
assets/
  styles.css
simulator/
  config.py
  models.py
  profiles.py
  schedulers.py
  engine.py
  metrics.py
  scenarios.py
  io.py
tests/
data/
.streamlit/
Dockerfile
validate.py
```

`app.py` sadrži stranice, kontrole i orkestraciju. Početni prikaz je Eksperiment, a nakon pokretanja aplikacija automatski prelazi na Rezultate sa povratkom na Eksperiment. Na stranici Eksperiment nalaze se četiri široka profil-tabulatora, parametri, izbor ulaznog skupa i pokretanje simulacije. Rezultati objedinjuju metrike, grafikone i AI poslove. `ui.py` sadrži UI pomoćne funkcije, a `assets/styles.css` modernu blur navigaciju i responsivnu temu. Simulaciona logika je izdvojena u `simulator` paket, pa može da se testira i koristi bez Streamlit interfejsa.

## Podrazumevani balansirani scenario

- 7 dana
- korak od 15 minuta
- 128 GPU uredjaja
- 700 W maksimalne i 80 W idle snage po GPU
- PUE 1.20
- 45 AI poslova dnevno
- 50% fleksibilnih poslova
- maksimalno odlaganje 6 sati
- solarni kapacitet 35 kW
- grid dogadjaj od 17h u trajanju od 2 sata
- redukcija grid limita 25%
- peak shaving cilj 78% osnovnog limita
- minimalni GPU power cap 60%

## CSV format

Aplikacija prihvata CSV sa spoljnim energetskim profilom. Obavezne kolone su:

```text
price_eur_mwh,renewable_kw,grid_limit_kw
```

Opcione kolone su:

```text
timestamp,grid_event
```

Broj redova mora da bude najmanje jednak broju koraka simulacije.

Za referentni scenario koristi se primer `data/example_timeseries_7d.csv` (7 dana, 15 minuta po redu), koji se može pregledati i učitati na stranici Eksperiment izborom izvora `Referentni CSV`.

## Model snage

Za aktivni GPU koristi se idle komponenta i dinamicka komponenta ogranicena power cap odnosom. IT snaga se mnozi PUE faktorom. Obnovljiva energija prvo pokriva potrosnju data centra, a ostatak se povlaci iz mreze.

GPU power cap smanjuje efektivnu brzinu izvrsavanja preko nelinearne funkcije. Time se u rezultatima vide i energetska korist i uticaj na performanse.

## Scheduler

Baseline pokrece dostupne poslove bez energetskog upravljanja.

Workload Flex koristi prioritet, rok, cenu, obnovljive izvore i stanje mreze za izbor poslova, ali ne menja GPU power cap.

Full Flex koristi isti scheduler i dodatno prilagodjava GPU power cap kada je potrebno da se smanji povlacenje snage iz mreze.

## Reference koncepta

NVIDIA DSX dokumentacija opisuje DSX Flex kao sloj za orkestraciju utility, on-site renewable i storage signala, sa prijemom grid signala kao sto su load shedding, demand response i pricing events, nakon cega se AI workload dinamicki prilagodjava.

- https://docs.nvidia.com/dsx
- https://docs.nvidia.com/dsx-exchange/architecture
- https://docs.nvidia.com/datacenter/dps/versions/latest/guides/concepts/nvgrid/index.html

## Napomena

Ovaj projekat je simulacioni alat za akademsku analizu. Nije namenjen upravljanju realnom elektroenergetskom opremom, GPU klasterom ili produkcionim data centrom.

## Autor

owlCoder
