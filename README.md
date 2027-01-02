# Pa Rrymë

[![Testet](https://github.com/pejpeja58-del/pa-rryme/actions/workflows/testet.yml/badge.svg?branch=main)](https://github.com/pejpeja58-del/pa-rryme/actions/workflows/testet.yml)

**Arkiv i hapur i ndërprerjeve të planifikuara të rrymës në Kosovë.** Kush mbeti pa rrymë, kur, sa orë dhe pse.

[Faqja e KEDS-it](https://www.keds-energy.com/shq/punime-ne-rrjet/njoftime-per-punime-ne-rrjet/) i shfaq njoftimet vetëm për pesë ditë. Pa Rrymë i ruan, që secili të mund ta shohë lagjen e vet ndër muaj dhe vite.

> **Gjendja:** në ndërtim, faza 25 nga 30. Këtu janë rregullat, modeli i të dhënave, një ditë e plotë si shembull, fjalori i vendeve me komunat e tyre, komandat që i marrin njoftimet dhe i kthejnë në JSON, dhe faqja: lista "Sot dhe nesër", kërkimi, faqja e secilit vend me sa herë, sa orë e pse ka mbetur pa rrymë, shpjegimi si numërohet, viti me numra e me hartën e komunave, dhe të dhënat për shkarkim si Excel, CSV dhe JSON. Faqja është në shqip, serbisht dhe anglisht. Arkivi e ka krejt vitin 2026, me 3.520 ndërprerje. Leximi automatik dy herë në ditë është në provë. Arkivi dhe faqja ende nuk janë publikë.

## Si do të punojë

1. Një skript i lexon njoftimet e KEDS-it dy herë në ditë.
2. Çdo ndërprerje bëhet një rekord JSON, pa të dhëna personale.
3. Faqja i tregon ndërprerjet sipas lagjes: sa herë, sa orë dhe pse.

## Rruga

- [x] **Themeli:** rregullat, modeli i të dhënave dhe shembujt e parë
- [ ] **Skripti:** njoftimi kthehet vetë në JSON
- [ ] **Automatizimi:** arkivi mbushet çdo ditë (në provë)
- [ ] **Faqja:** kërkim sipas lagjes
- [ ] **Shifrat:** statistika, hartë dhe shkarkim (jemi këtu)
- [ ] **Komuniteti:** udhëzues për kontribues dhe versioni 1.0

## Çka ka në këtë repo

| Vendi | Për çka është |
| --- | --- |
| [`data`](data) | Modeli i të dhënave, skema, fjalori i vendeve dhe rekordet e pastruara |
| [`script`](script) | Programi që i merr dhe i pastron njoftimet |
| [`site`](site) | Faqja publike |
| [`RREGULLAT.md`](RREGULLAT.md) | Çka marrim, çka heqim dhe kur bëhet publik arkivi |

## Çka duhet ta dish për të dhënat

- **Arkivi ende nuk është publik.** Del kur KEDS-i jep pëlqimin, ose kur një jurist konfirmon se pëlqimi nuk duhet.
- **Mbulon vetëm ndërprerjet e planifikuara.** Ndërprerjet e paplanifikuara ishin rreth 60% e orëve pa rrymë për konsumator në vitin 2025, sipas [raportit vjetor të ZRRE-së](https://www.ero-ks.org/zrre/sites/default/files/Publikimet/Raportet%20Vjetor/Raporti%20vjetor%202025.pdf) (f. 131), dhe ato nuk janë këtu.
- **Orët janë sipas njoftimit,** jo të matura në terren.
- **Veriu mungon.** Te njoftimet e vitit 2026 nuk ka asnjë ndërprerje për Leposaviqin, Zubin Potokun dhe Mitrovicën e Veriut, kurse nga Zveçani dalin vetëm disa fshatra. Kjo nuk do të thotë që atje rryma nuk u ndal.

## Kontribuo

Nuk duhet të dish kod. Hap një issue me pyetje, ide ose gabim që ke parë. Edhe [përkthimi serbisht](site/README.md#gjuhët) pret dikë që e ka gjuhë të nënës. Mos shkruaj aty shifra konsumatori, emra ose adresa, sepse issue-t i sheh kushdo.

## Licenca

Kodi ka licencën [MIT](LICENSE). Rekordet në `data` do të dalin me [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), kur arkivi të bëhet publik. Kufijtë e komunave te [`data/kufijte.json`](data/README.md#kufijtë-e-komunave) janë © kontribuesit e OpenStreetMap, me licencën [ODbL](https://opendatacommons.org/licenses/odbl/1-0/).

Projekti është i pavarur dhe nuk ka lidhje me KEDS-in, KESCO-n, KOSTT-in ose ZRRE-në.

## In English

Pa Rrymë ("without power" in Albanian) is an open archive of planned power outages in Kosovo. It collects the notices published by KEDS, the distribution operator, removes any personal data, and will let anyone look up their neighbourhood and download the records.

The project is at an early stage: the rules, the data model, one full example day, a dictionary of places with their municipalities, the commands that fetch the notices and turn them into JSON, and the site itself are here: the "today and tomorrow" list, the search, a page for each place showing how often, how long and why its power was cut, an explanation of how the numbers are counted, a page with the year in figures, including a map by municipality, and a download page with the records as Excel, CSV and JSON. The site is in Albanian, Serbian and English. The municipal boundaries are © OpenStreetMap contributors, ODbL. The archive and the live site are not public yet. Issues in Albanian, Serbian or English are welcome.

## Na srpskom

Pa Rrymë („bez struje“ na albanskom) je otvorena arhiva planiranih isključenja struje na Kosovu. Prikuplja obaveštenja KEDS-a, uklanja lične podatke i pokazuje za svako mesto koliko puta, koliko sati i zašto je ostalo bez struje. Stranica je na albanskom, srpskom i engleskom.

Projekat je u izradi, a arhiva i stranica još nisu javne. Srpski prevod još nije pregledao niko kome je to maternji jezik. Ako nađete grešku, otvorite issue na srpskom.
