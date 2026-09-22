export type OibSeedQuestion = {
  type: 'SINGLE_CHOICE' | 'MULTIPLE_CHOICE' | 'SHORT_TEXT' | 'LONG_TEXT';
  prompt: string;
  topic: string;
  difficulty: 1 | 2 | 3;
  points: number;
  helperText?: string;
  options?: Array<{ id: string; text: string; correct?: boolean }>;
  rubric?: { criteria: Array<{ id: string; label: string; points: number; guidance: string }> };
};

export const oibSeedQuestions: OibSeedQuestion[] = [
  {
    type: 'SINGLE_CHOICE', topic: 'Osnovni pojmovi', difficulty: 1, points: 2,
    prompt: 'Koja tri cilja čine CIA model informacione bezbednosti?',
    options: [
      { id: 'a', text: 'Poverljivost, integritet i dostupnost', correct: true },
      { id: 'b', text: 'Identitet, autorizacija i revizija' },
      { id: 'c', text: 'Prevencija, detekcija i oporavak' },
      { id: 'd', text: 'Lozinka, token i biometrija' },
    ],
  },
  {
    type: 'SINGLE_CHOICE', topic: 'CIA model', difficulty: 1, points: 2,
    prompt: 'Koji cilj bezbednosti je prvenstveno narušen ako neovlašćeno lice pročita poverljiv dokument?',
    options: [
      { id: 'a', text: 'Poverljivost', correct: true },
      { id: 'b', text: 'Dostupnost' },
      { id: 'c', text: 'Integritet' },
      { id: 'd', text: 'Neporecivost' },
    ],
  },
  {
    type: 'SINGLE_CHOICE', topic: 'CIA model', difficulty: 1, points: 2,
    prompt: 'Koji cilj bezbednosti je prvenstveno narušen kada napadač neovlašćeno izmeni podatke u bazi?',
    options: [
      { id: 'a', text: 'Integritet', correct: true },
      { id: 'b', text: 'Poverljivost' },
      { id: 'c', text: 'Dostupnost' },
      { id: 'd', text: 'Anonimnost' },
    ],
  },
  {
    type: 'SINGLE_CHOICE', topic: 'CIA model', difficulty: 1, points: 2,
    prompt: 'Koja mera najdirektnije doprinosi dostupnosti poslovnog servisa?',
    options: [
      { id: 'a', text: 'Redundantni sistemi i proveren plan oporavka', correct: true },
      { id: 'b', text: 'Samo duža lozinka administratora' },
      { id: 'c', text: 'Sakrivanje naziva servera' },
      { id: 'd', text: 'Isključivanje svih logova' },
    ],
  },
  {
    type: 'SINGLE_CHOICE', topic: 'Klasifikacija podataka', difficulty: 1, points: 2,
    prompt: 'Koji je osnovni cilj klasifikacije podataka?',
    options: [
      { id: 'a', text: 'Da se zaštitne mere usklade sa osetljivošću i značajem podataka', correct: true },
      { id: 'b', text: 'Da svi podaci dobiju isti nivo zaštite' },
      { id: 'c', text: 'Da se podaci obavezno čuvaju samo lokalno' },
      { id: 'd', text: 'Da se ukine potreba za kontrolom pristupa' },
    ],
  },
  {
    type: 'MULTIPLE_CHOICE', topic: 'Životni ciklus podataka', difficulty: 2, points: 3,
    prompt: 'Koje faze tipično pripadaju životnom ciklusu podataka?',
    options: [
      { id: 'a', text: 'Nastanak ili prikupljanje', correct: true },
      { id: 'b', text: 'Korišćenje i deljenje', correct: true },
      { id: 'c', text: 'Čuvanje i arhiviranje', correct: true },
      { id: 'd', text: 'Bezbedno brisanje ili uništavanje', correct: true },
      { id: 'e', text: 'Obavezno javno objavljivanje' },
    ],
  },
  {
    type: 'SINGLE_CHOICE', topic: 'Autentikacija', difficulty: 1, points: 2,
    prompt: 'Šta je autentikacija?',
    options: [
      { id: 'a', text: 'Postupak potvrđivanja identiteta korisnika ili sistema', correct: true },
      { id: 'b', text: 'Određivanje resursa kojima potvrđeni korisnik sme da pristupi' },
      { id: 'c', text: 'Šifrovanje podataka u mirovanju' },
      { id: 'd', text: 'Arhiviranje bezbednosnih logova' },
    ],
  },
  {
    type: 'SINGLE_CHOICE', topic: 'Autorizacija i RBAC', difficulty: 1, points: 2,
    prompt: 'Šta je autorizacija?',
    options: [
      { id: 'a', text: 'Određivanje koje akcije i resurse potvrđeni identitet sme da koristi', correct: true },
      { id: 'b', text: 'Provera da li je lozinka dovoljno dugačka' },
      { id: 'c', text: 'Potvrđivanje fizičkog identiteta dokumentom' },
      { id: 'd', text: 'Pravljenje rezervne kopije baze' },
    ],
  },
  {
    type: 'MULTIPLE_CHOICE', topic: 'Lozinke i MFA', difficulty: 2, points: 3,
    prompt: 'Koji parovi predstavljaju različite faktore autentikacije?',
    options: [
      { id: 'a', text: 'Lozinka i jednokratni kod iz autentikator aplikacije', correct: true },
      { id: 'b', text: 'Lozinka i PIN koji korisnik pamti' },
      { id: 'c', text: 'Pametna kartica i otisak prsta', correct: true },
      { id: 'd', text: 'Dve različite lozinke' },
    ],
  },
  {
    type: 'SINGLE_CHOICE', topic: 'Lozinke i MFA', difficulty: 2, points: 2,
    prompt: 'Zašto višefaktorska autentikacija smanjuje rizik kompromitovanja naloga?',
    options: [
      { id: 'a', text: 'Kompromitovanje jednog faktora samo po sebi obično nije dovoljno za prijavu', correct: true },
      { id: 'b', text: 'Zato što uklanja potrebu za kontrolom pristupa' },
      { id: 'c', text: 'Zato što svaki korisnik dobija administratorska prava' },
      { id: 'd', text: 'Zato što sprečava svaki oblik socijalnog inženjeringa' },
    ],
  },
  {
    type: 'SINGLE_CHOICE', topic: 'Autorizacija i RBAC', difficulty: 1, points: 2,
    prompt: 'Šta najbolje opisuje princip najmanjih privilegija?',
    options: [
      { id: 'a', text: 'Korisnik dobija samo prava potrebna za konkretne zadatke', correct: true },
      { id: 'b', text: 'Svi zaposleni dobijaju isti skup prava' },
      { id: 'c', text: 'Administratorski nalog se koristi za svakodnevni rad' },
      { id: 'd', text: 'Prava se dodeljuju trajno da se izbegnu budući zahtevi' },
    ],
  },
  {
    type: 'SINGLE_CHOICE', topic: 'Autorizacija i RBAC', difficulty: 2, points: 2,
    prompt: 'U RBAC modelu prava pristupa se prvenstveno dodeljuju:',
    options: [
      { id: 'a', text: 'Ulogama, a korisnici se povezuju sa odgovarajućim ulogama', correct: true },
      { id: 'b', text: 'IP adresama bez obzira na korisnika' },
      { id: 'c', text: 'Svim korisnicima pojedinačno bez ikakvih uloga' },
      { id: 'd', text: 'Samo vlasniku informacionog sistema' },
    ],
  },
  {
    type: 'MULTIPLE_CHOICE', topic: 'Autorizacija i RBAC', difficulty: 2, points: 3,
    prompt: 'Koje tvrdnje opisuju dobru praksu upravljanja privilegovanim nalozima?',
    options: [
      { id: 'a', text: 'Odvajanje administratorskog od svakodnevnog korisničkog naloga', correct: true },
      { id: 'b', text: 'Periodična revizija dodeljenih privilegija', correct: true },
      { id: 'c', text: 'Korišćenje jednog deljenog administratorskog naloga za ceo tim' },
      { id: 'd', text: 'Evidentiranje privilegovanih aktivnosti', correct: true },
    ],
  },
  {
    type: 'SINGLE_CHOICE', topic: 'Autorizacija i RBAC', difficulty: 2, points: 2,
    prompt: 'Koja je svrha principa razdvajanja dužnosti (separation of duties)?',
    options: [
      { id: 'a', text: 'Da jedna osoba ne može samostalno da izvrši sve korake kritičnog procesa', correct: true },
      { id: 'b', text: 'Da svaki zaposleni ima administratorska prava' },
      { id: 'c', text: 'Da se sve aktivnosti izvršavaju na jednom serveru' },
      { id: 'd', text: 'Da se ukine potreba za evidencijom događaja' },
    ],
  },
  {
    type: 'SINGLE_CHOICE', topic: 'Autorizacija i RBAC', difficulty: 2, points: 2,
    prompt: 'Šta znači princip need-to-know?',
    options: [
      { id: 'a', text: 'Pristup informaciji dobija samo lice kome je ona potrebna za posao', correct: true },
      { id: 'b', text: 'Svaki član organizacije može da vidi sve interne podatke' },
      { id: 'c', text: 'Poverljivi podaci se nikada ne dele ni sa ovlašćenim licima' },
      { id: 'd', text: 'Pristup zavisi samo od lokacije korisnika' },
    ],
  },
  {
    type: 'SINGLE_CHOICE', topic: 'Servisni identiteti', difficulty: 2, points: 2,
    prompt: 'Koja praksa je najprimerenija za servisni nalog aplikacije?',
    options: [
      { id: 'a', text: 'Dodeliti mu samo privilegije potrebne servisu i zabraniti interaktivnu prijavu kada nije potrebna', correct: true },
      { id: 'b', text: 'Dodeliti administratorska prava da ne bi dolazilo do grešaka dozvola' },
      { id: 'c', text: 'Koristiti isti nalog kao i svi administratori' },
      { id: 'd', text: 'Nikada ne menjati njegove akreditive' },
    ],
  },
  {
    type: 'MULTIPLE_CHOICE', topic: 'Lozinke i MFA', difficulty: 2, points: 3,
    prompt: 'Koje mere poboljšavaju bezbednost lozinki?',
    options: [
      { id: 'a', text: 'Dugačke i jedinstvene lozinke ili pristupne fraze', correct: true },
      { id: 'b', text: 'Menadžer lozinki', correct: true },
      { id: 'c', text: 'Ponovna upotreba iste lozinke na više servisa' },
      { id: 'd', text: 'MFA na važnim nalozima', correct: true },
    ],
  },
  {
    type: 'SINGLE_CHOICE', topic: 'Evidencija i audit', difficulty: 1, points: 2,
    prompt: 'Šta predstavlja audit trail?',
    options: [
      { id: 'a', text: 'Hronološki trag relevantnih aktivnosti i događaja koji omogućava naknadnu proveru', correct: true },
      { id: 'b', text: 'Spisak svih lozinki korisnika' },
      { id: 'c', text: 'Rezervnu kopiju operativnog sistema' },
      { id: 'd', text: 'Automatsku dodelu administratorskih prava' },
    ],
  },
  {
    type: 'MULTIPLE_CHOICE', topic: 'Evidencija i audit', difficulty: 2, points: 3,
    prompt: 'Koje osobine treba da ima kvalitetna bezbednosna evidencija događaja?',
    options: [
      { id: 'a', text: 'Pouzdanu vremensku oznaku', correct: true },
      { id: 'b', text: 'Identitet ili kontekst izvora događaja', correct: true },
      { id: 'c', text: 'Zaštitu od neovlašćenog menjanja', correct: true },
      { id: 'd', text: 'Čuvanje lozinke korisnika u otvorenom tekstu' },
    ],
  },
  {
    type: 'SINGLE_CHOICE', topic: 'Bezbednosne kontrole', difficulty: 1, points: 2,
    prompt: 'Koji je primer preventivne bezbednosne kontrole?',
    options: [
      { id: 'a', text: 'MFA pre pristupa administratorskom panelu', correct: true },
      { id: 'b', text: 'Analiza logova posle incidenta' },
      { id: 'c', text: 'Forenzička analiza kompromitovanog diska' },
      { id: 'd', text: 'Izveštaj o već nastaloj šteti' },
    ],
  },
  {
    type: 'SINGLE_CHOICE', topic: 'Bezbednosne kontrole', difficulty: 2, points: 2,
    prompt: 'Koji je primer detektivne kontrole?',
    options: [
      { id: 'a', text: 'SIEM upozorenje na neuobičajeni niz neuspelih prijava', correct: true },
      { id: 'b', text: 'Zaključavanje serverske sobe' },
      { id: 'c', text: 'Politika minimalnih privilegija' },
      { id: 'd', text: 'Rezervna kopija podataka' },
    ],
  },
  {
    type: 'SINGLE_CHOICE', topic: 'Bezbednosne kontrole', difficulty: 2, points: 2,
    prompt: 'Koji je primer korektivne kontrole?',
    options: [
      { id: 'a', text: 'Vraćanje podataka iz proverene rezervne kopije nakon incidenta', correct: true },
      { id: 'b', text: 'Zahtev za MFA pri prijavi' },
      { id: 'c', text: 'Video-nadzor ulaza' },
      { id: 'd', text: 'Segmentacija mreže pre incidenta' },
    ],
  },
  {
    type: 'SINGLE_CHOICE', topic: 'Upravljanje rizikom', difficulty: 1, points: 2,
    prompt: 'Rizik se u najjednostavnijem modelu procenjuje na osnovu:',
    options: [
      { id: 'a', text: 'Verovatnoće događaja i njegovog uticaja', correct: true },
      { id: 'b', text: 'Samo cene zaštitne mere' },
      { id: 'c', text: 'Isključivo broja zaposlenih' },
      { id: 'd', text: 'Samo starosti informacionog sistema' },
    ],
  },
  {
    type: 'MULTIPLE_CHOICE', topic: 'Upravljanje rizikom', difficulty: 2, points: 3,
    prompt: 'Koji su uobičajeni načini postupanja sa rizikom?',
    options: [
      { id: 'a', text: 'Smanjenje rizika', correct: true },
      { id: 'b', text: 'Izbegavanje rizika', correct: true },
      { id: 'c', text: 'Prenos ili deljenje rizika', correct: true },
      { id: 'd', text: 'Prihvatanje rizika uz odgovarajuće odobrenje', correct: true },
      { id: 'e', text: 'Ignorisanje rizika bez odluke i evidencije' },
    ],
  },
  {
    type: 'SINGLE_CHOICE', topic: 'Upravljanje rizikom', difficulty: 2, points: 2,
    prompt: 'Šta je rezidualni rizik?',
    options: [
      { id: 'a', text: 'Rizik koji ostaje nakon primene izabranih kontrola', correct: true },
      { id: 'b', text: 'Rizik koji nije nikada procenjen' },
      { id: 'c', text: 'Rizik koji uvek ima nultu verovatnoću' },
      { id: 'd', text: 'Isključivo finansijski rizik' },
    ],
  },
  {
    type: 'SINGLE_CHOICE', topic: 'Incidenti', difficulty: 1, points: 2,
    prompt: 'Koji je prvi razuman korak zaposlenog koji prepozna sumnjiv bezbednosni događaj?',
    options: [
      { id: 'a', text: 'Prijaviti događaj kroz definisan kanal za incidente i sačuvati relevantne informacije', correct: true },
      { id: 'b', text: 'Obrisati sve logove pre prijave' },
      { id: 'c', text: 'Samostalno objaviti detalje na društvenim mrežama' },
      { id: 'd', text: 'Ignorisati događaj dok ne nastane veća šteta' },
    ],
  },
  {
    type: 'MULTIPLE_CHOICE', topic: 'Incidenti', difficulty: 2, points: 3,
    prompt: 'Koje aktivnosti pripadaju odgovoru na incident?',
    options: [
      { id: 'a', text: 'Identifikacija i analiza događaja', correct: true },
      { id: 'b', text: 'Ograničavanje širenja incidenta', correct: true },
      { id: 'c', text: 'Uklanjanje uzroka i oporavak', correct: true },
      { id: 'd', text: 'Naknadna analiza i unapređenje kontrola', correct: true },
      { id: 'e', text: 'Automatsko brisanje svih dokaza' },
    ],
  },
  {
    type: 'SINGLE_CHOICE', topic: 'Backup i oporavak', difficulty: 2, points: 2,
    prompt: 'Zašto nije dovoljno samo praviti rezervne kopije bez periodičnog testa vraćanja?',
    options: [
      { id: 'a', text: 'Zato što se tek testom potvrđuje da je kopija upotrebljiva i da postupak oporavka funkcioniše', correct: true },
      { id: 'b', text: 'Zato što rezervna kopija mora biti javno dostupna' },
      { id: 'c', text: 'Zato što test vraćanja zamenjuje kontrolu pristupa' },
      { id: 'd', text: 'Zato što rezervna kopija ne sme biti šifrovana' },
    ],
  },
  {
    type: 'SINGLE_CHOICE', topic: 'Socijalni inženjering', difficulty: 1, points: 2,
    prompt: 'Koji signal najviše ukazuje na mogući phishing imejl?',
    options: [
      { id: 'a', text: 'Neočekivan zahtev za hitno unošenje lozinke preko linka', correct: true },
      { id: 'b', text: 'Poruka poslata sa poznate interne adrese sa očekivanim sadržajem' },
      { id: 'c', text: 'Redovno obaveštenje koje ne traži nikakvu akciju' },
      { id: 'd', text: 'Automatska potvrda već izvršene interne radnje' },
    ],
  },
  {
    type: 'MULTIPLE_CHOICE', topic: 'Socijalni inženjering', difficulty: 2, points: 3,
    prompt: 'Koje mere smanjuju rizik od phishing napada?',
    options: [
      { id: 'a', text: 'Obuka korisnika da proveravaju izvor i odredište linka', correct: true },
      { id: 'b', text: 'MFA', correct: true },
      { id: 'c', text: 'Tehničko filtriranje sumnjivih poruka', correct: true },
      { id: 'd', text: 'Deljenje službene lozinke sa kolegama radi provere' },
    ],
  },
  {
    type: 'SINGLE_CHOICE', topic: 'Mrežna bezbednost', difficulty: 1, points: 2,
    prompt: 'Koja je osnovna svrha segmentacije mreže?',
    options: [
      { id: 'a', text: 'Ograničavanje komunikacije i posledica kompromitovanja jednog segmenta', correct: true },
      { id: 'b', text: 'Omogućavanje svakom uređaju da pristupa svim servisima' },
      { id: 'c', text: 'Uklanjanje potrebe za autentikacijom' },
      { id: 'd', text: 'Sakrivanje svih IP adresa od administratora' },
    ],
  },
  {
    type: 'SINGLE_CHOICE', topic: 'Mrežna bezbednost', difficulty: 2, points: 2,
    prompt: 'Koja je uloga zaštitnog zida (firewall) u mreži?',
    options: [
      { id: 'a', text: 'Primena pravila koja dozvoljavaju ili odbijaju mrežni saobraćaj između zona ili sistema', correct: true },
      { id: 'b', text: 'Automatsko pravljenje rezervnih kopija svih podataka' },
      { id: 'c', text: 'Zamena svih mehanizama autentikacije' },
      { id: 'd', text: 'Garantovanje da u mreži ne postoji malver' },
    ],
  },
  {
    type: 'MULTIPLE_CHOICE', topic: 'Malver', difficulty: 1, points: 3,
    prompt: 'Koje tvrdnje o ransomware napadu su tačne?',
    options: [
      { id: 'a', text: 'Može da šifruje podatke i zahteva otkup za njihov povratak', correct: true },
      { id: 'b', text: 'Dobre rezervne kopije mogu značajno da olakšaju oporavak', correct: true },
      { id: 'c', text: 'Plaćanje otkupa garantuje potpuni oporavak' },
      { id: 'd', text: 'Segmentacija može da ograniči širenje posledica', correct: true },
    ],
  },
  {
    type: 'SINGLE_CHOICE', topic: 'Zaštita podataka', difficulty: 2, points: 2,
    prompt: 'Koja je osnovna svrha DLP (Data Loss Prevention) kontrola?',
    options: [
      { id: 'a', text: 'Otkrivanje i sprečavanje nepoželjnog iznošenja ili deljenja osetljivih podataka', correct: true },
      { id: 'b', text: 'Automatska dodela administratorskih privilegija' },
      { id: 'c', text: 'Ubrzavanje procesora na radnim stanicama' },
      { id: 'd', text: 'Zamena rezervnih kopija podataka' },
    ],
  },
  {
    type: 'SINGLE_CHOICE', topic: 'Zaštita podataka', difficulty: 2, points: 2,
    prompt: 'Koja mera najbolje štiti poverljivost podataka na izgubljenom službenom laptopu?',
    options: [
      { id: 'a', text: 'Šifrovanje celog diska uz odgovarajuću autentikaciju', correct: true },
      { id: 'b', text: 'Promena pozadine radne površine' },
      { id: 'c', text: 'Čuvanje lozinke u tekstualnoj datoteci na desktopu' },
      { id: 'd', text: 'Isključivanje bezbednosnih ažuriranja' },
    ],
  },
  {
    type: 'SINGLE_CHOICE', topic: 'Politike i procedure', difficulty: 1, points: 2,
    prompt: 'Koja je razlika između bezbednosne politike i procedure?',
    options: [
      { id: 'a', text: 'Politika definiše očekivanja i pravila, a procedura opisuje konkretne korake za njihovo sprovođenje', correct: true },
      { id: 'b', text: 'Ne postoji razlika; to su potpuno isti dokumenti' },
      { id: 'c', text: 'Procedura je uvek viši dokument od politike' },
      { id: 'd', text: 'Politika važi samo za tehničko osoblje' },
    ],
  },
  {
    type: 'SINGLE_CHOICE', topic: 'Bezbednosne kontrole', difficulty: 3, points: 2,
    prompt: 'Kontrola postoji u dokumentaciji, ali se u praksi ne primenjuje. Šta je najtačniji zaključak?',
    options: [
      { id: 'a', text: 'Dizajn kontrole može biti dobar, ali njena operativna efektivnost nije potvrđena', correct: true },
      { id: 'b', text: 'Kontrola je efektivna čim je dokumentovana' },
      { id: 'c', text: 'Nije potrebno proveravati rad kontrole' },
      { id: 'd', text: 'Kontrola automatski uklanja sav rizik' },
    ],
  },
  {
    type: 'MULTIPLE_CHOICE', topic: 'Bezbednosne kontrole', difficulty: 3, points: 3,
    prompt: 'Koji dokazi mogu pomoći pri proveri operativne efektivnosti kontrole pristupa?',
    options: [
      { id: 'a', text: 'Uzorak zahteva i odobrenja za dodelu pristupa', correct: true },
      { id: 'b', text: 'Izveštaj periodične revizije korisničkih prava', correct: true },
      { id: 'c', text: 'Logovi stvarnih pristupa i promena privilegija', correct: true },
      { id: 'd', text: 'Samo naziv kontrole u katalogu, bez dodatnih dokaza' },
    ],
  },
  {
    type: 'SHORT_TEXT', topic: 'Autentikacija', difficulty: 1, points: 4,
    prompt: 'U dve do tri rečenice objasnite razliku između autentikacije i autorizacije.',
    rubric: { criteria: [
      { id: 'autentikacija', label: 'Autentikacija', points: 2, guidance: 'Navodi da autentikacija potvrđuje identitet korisnika ili sistema.' },
      { id: 'autorizacija', label: 'Autorizacija', points: 2, guidance: 'Navodi da autorizacija određuje dozvoljene akcije i resurse nakon potvrde identiteta.' },
    ] },
  },
  {
    type: 'SHORT_TEXT', topic: 'Autorizacija i RBAC', difficulty: 2, points: 4,
    prompt: 'Navedite primer primene principa najmanjih privilegija na fakultetskom informacionom sistemu.',
    rubric: { criteria: [
      { id: 'primer', label: 'Konkretan primer', points: 2, guidance: 'Daje realan primer korisnika ili servisa sa ograničenim skupom prava.' },
      { id: 'veza', label: 'Veza sa principom', points: 2, guidance: 'Objašnjava da se dodeljuju samo prava potrebna za konkretan posao.' },
    ] },
  },
  {
    type: 'SHORT_TEXT', topic: 'Evidencija i audit', difficulty: 2, points: 4,
    prompt: 'Šta je audit trail i zašto je važan pri istrazi bezbednosnog incidenta?',
    rubric: { criteria: [
      { id: 'definicija', label: 'Definicija', points: 2, guidance: 'Opisuje hronološki trag relevantnih aktivnosti i događaja.' },
      { id: 'svrha', label: 'Svrha', points: 2, guidance: 'Povezuje trag sa rekonstrukcijom događaja, odgovornošću ili utvrđivanjem uzroka.' },
    ] },
  },
  {
    type: 'SHORT_TEXT', topic: 'Upravljanje rizikom', difficulty: 2, points: 4,
    prompt: 'Objasnite šta je rezidualni rizik i ko treba da donese odluku o njegovom prihvatanju.',
    rubric: { criteria: [
      { id: 'rizik', label: 'Rezidualni rizik', points: 2, guidance: 'Navodi da je to rizik koji ostaje nakon primene kontrola.' },
      { id: 'odluka', label: 'Prihvatanje', points: 2, guidance: 'Navodi odgovornu poslovnu/vlasničku ulogu sa ovlašćenjem za prihvatanje rizika, a ne proizvoljno tehničko lice.' },
    ] },
  },
  {
    type: 'SHORT_TEXT', topic: 'Socijalni inženjering', difficulty: 1, points: 4,
    prompt: 'Navedite dve mere koje smanjuju rizik od phishing napada i kratko objasnite kako pomažu.',
    rubric: { criteria: [
      { id: 'mere', label: 'Dve odgovarajuće mere', points: 2, guidance: 'Na primer obuka, MFA, filtriranje poruka, provera linkova ili nezavisna potvrda osetljivog zahteva.' },
      { id: 'objasnjenje', label: 'Objašnjenje efekta', points: 2, guidance: 'Povezuje svaku meru sa sprečavanjem kompromitovanja ili smanjenjem posledica.' },
    ] },
  },
  {
    type: 'SHORT_TEXT', topic: 'Backup i oporavak', difficulty: 2, points: 4,
    prompt: 'Zašto organizacija treba periodično da testira vraćanje rezervnih kopija?',
    rubric: { criteria: [
      { id: 'upotrebljivost', label: 'Upotrebljivost kopije', points: 2, guidance: 'Navodi proveru da podaci zaista mogu da se pročitaju i vrate.' },
      { id: 'proces', label: 'Provera procesa', points: 2, guidance: 'Navodi proveru vremena, koraka, odgovornosti ili ciljeva oporavka.' },
    ] },
  },
  {
    type: 'LONG_TEXT', topic: 'Incidenti', difficulty: 3, points: 6,
    prompt: 'Dobijate prijavu da je korisnik otvorio sumnjiv prilog i računar je počeo neuobičajeno da se ponaša. Opišite prioritetne korake odgovora na incident.',
    helperText: 'Odgovor strukturirajte od prijave i ograničavanja incidenta do oporavka i naknadne analize.',
    rubric: { criteria: [
      { id: 'identifikacija', label: 'Identifikacija i očuvanje informacija', points: 2, guidance: 'Navodi prijavu, beleženje činjenica i očuvanje relevantnih dokaza/logova.' },
      { id: 'containment', label: 'Ograničavanje i uklanjanje uzroka', points: 2, guidance: 'Navodi razumno izolovanje sistema i uklanjanje uzroka bez nekontrolisanog uništavanja dokaza.' },
      { id: 'recovery', label: 'Oporavak i naučene lekcije', points: 2, guidance: 'Navodi bezbedan povratak u rad, praćenje i naknadnu analizu/unapređenje kontrola.' },
    ] },
  },
  {
    type: 'LONG_TEXT', topic: 'Autorizacija i RBAC', difficulty: 3, points: 6,
    prompt: 'Organizacija koristi jedan zajednički administratorski nalog za pet članova tima. Objasnite najmanje tri bezbednosna problema takvog rešenja i predložite poboljšanje.',
    rubric: { criteria: [
      { id: 'odgovornost', label: 'Odgovornost i audit', points: 2, guidance: 'Prepoznaje nemogućnost pouzdanog pripisivanja aktivnosti pojedincu.' },
      { id: 'akreditivi', label: 'Rizik deljenih akreditiva', points: 2, guidance: 'Prepoznaje problem deljenja, rotacije, odlaska zaposlenih ili širenja tajne.' },
      { id: 'resenje', label: 'Predlog poboljšanja', points: 2, guidance: 'Predlaže individualne privilegovane naloge, MFA, minimalne privilegije i evidenciju aktivnosti.' },
    ] },
  },
  {
    type: 'LONG_TEXT', topic: 'Klasifikacija podataka', difficulty: 3, points: 6,
    prompt: 'Predložite jednostavan model klasifikacije podataka za fakultetski sistem i navedite po jedan primer podatka i odgovarajuće zaštitne mere za svaki nivo.',
    rubric: { criteria: [
      { id: 'nivoi', label: 'Smisleni nivoi klasifikacije', points: 2, guidance: 'Predlaže razumne nivoe, na primer javno, interno, poverljivo.' },
      { id: 'primeri', label: 'Primeri podataka', points: 2, guidance: 'Navodi realne primere kao javni raspored, interne procedure, ocene ili lične podatke.' },
      { id: 'kontrole', label: 'Kontrole po nivou', points: 2, guidance: 'Povezuje klasifikaciju sa pristupom, šifrovanjem, deljenjem, čuvanjem ili brisanjem.' },
    ] },
  },
  {
    type: 'LONG_TEXT', topic: 'Upravljanje rizikom', difficulty: 3, points: 6,
    prompt: 'Servis koji studenti koriste za prijavu ispita povremeno ostaje nedostupan u periodu velikog opterećenja. Opišite kako biste procenili rizik i koje opcije tretmana biste razmotrili.',
    rubric: { criteria: [
      { id: 'procena', label: 'Procena rizika', points: 2, guidance: 'Razmatra verovatnoću, uticaj i poslovni značaj dostupnosti servisa.' },
      { id: 'kontrole', label: 'Mere smanjenja', points: 2, guidance: 'Predlaže odgovarajuće tehničke/organizacione mere poput kapaciteta, redundanse, praćenja ili planiranja.' },
      { id: 'odluka', label: 'Tretman i rezidualni rizik', points: 2, guidance: 'Razmatra smanjenje, prihvatanje ili druge opcije i rezidualni rizik.' },
    ] },
  },
  {
    type: 'LONG_TEXT', topic: 'Mrežna bezbednost', difficulty: 3, points: 6,
    prompt: 'Objasnite kako segmentacija mreže može da smanji posledice kompromitovanja jednog računara u organizaciji.',
    rubric: { criteria: [
      { id: 'granice', label: 'Bezbednosne granice', points: 2, guidance: 'Objašnjava odvajanje sistema/zona prema funkciji ili nivou poverenja.' },
      { id: 'lateralno', label: 'Ograničenje lateralnog kretanja', points: 2, guidance: 'Objašnjava kako pravila komunikacije otežavaju širenje napada.' },
      { id: 'kontrole', label: 'Primer kontrola', points: 2, guidance: 'Navodi VLAN/firewall/ACL ili drugi primer kontrole komunikacije između segmenata.' },
    ] },
  },
  {
    type: 'LONG_TEXT', topic: 'Politike i procedure', difficulty: 3, points: 6,
    prompt: 'Objasnite zašto sama bezbednosna politika nije dovoljna da bi se smatralo da je kontrola efektivna. Navedite koje dodatne dokaze biste tražili.',
    rubric: { criteria: [
      { id: 'razlika', label: 'Dizajn naspram primene', points: 2, guidance: 'Razlikuje dokumentovan zahtev od stvarnog sprovođenja kontrole.' },
      { id: 'dokazi', label: 'Dokazi primene', points: 2, guidance: 'Navodi zapise, konfiguraciju, uzorke odobrenja, logove, izveštaje ili druge konkretne dokaze.' },
      { id: 'period', label: 'Kontinuitet efektivnosti', points: 2, guidance: 'Navodi proveru da kontrola funkcioniše tokom relevantnog perioda, ne samo u jednom trenutku.' },
    ] },
  },
];
