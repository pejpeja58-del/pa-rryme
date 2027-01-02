# data

Këtu do të jenë ndërprerjet e pastruara: një skedar JSON për çdo ditë, për shembull `data/2026/2026-12-18.json`. Arkivi i plotë ende nuk është publik; arsyeja është te [rregullat](../RREGULLAT.md).

Tani këtu janë:

- [`skema.json`](skema.json), që e ndal çdo skedar me fushë të gabuar
- [`shembuj/2026-12-18.json`](shembuj/2026-12-18.json), një ditë e vërtetë për të shtatë rajonet: 22 dalje dhe 23 ndërprerje, të shkruara me dorë
- [`ngjarjet.json`](ngjarjet.json), reduktimet e vitit 2026, me burime
- [`komunat.json`](komunat.json), 38 komunat me rajonin e KEDS-it, përafërsisht nga më e madhja te më e vogla
- [`vendet.json`](vendet.json), fshatrat dhe lagjet sipas komunave, me shkrimet e tjera që u takojnë
- [`vendet-sr.json`](vendet-sr.json), emrat serbisht të fshatrave
- [`lagjet.json`](lagjet.json), lagje të tjera të qyteteve
- [`rruget.json`](rruget.json), rrugët dhe lagjet që i kanë shumë qytete
- [`stacionet.json`](stacionet.json), komunat që i furnizon secili stacion
- [`kufijte.json`](kufijte.json), vija e secilës komunë për hartën e faqes, me [licencë tjetër](#kufijtë-e-komunave)

## Skedari i ditës

| Fusha | Çka mban |
| --- | --- |
| `data` | Dita e ndërprerjeve |
| `burimi` | Kush e publikoi, në cilën faqe dhe kur u lexua. `vonuar` i ka rajonet që nuk u përgjigjën në leximin e fundit |
| `rajonet` | Gjendja e secilit rajon: `njoftim`, `njoftim_bosh`, `pa_njoftim` ose `gabim` |
| `ne_kontroll` | Sa gjëra të asaj dite u ndalën dhe presin dikë t'i shohë |
| `nderprerjet` | Lista e ndërprerjeve |

`pa_njoftim` do të thotë që KEDS-i nuk ka publikuar asgjë për atë ditë, jo që pati rrymë gjithkund. `njoftim_bosh` do të thotë që e publikoi njoftimin pa tekst. `gabim` do të thotë që faqja nuk u përgjigj, prandaj dita duhet lexuar prapë.

## Një ndërprerje

| Fusha | Shembull | Çka mban |
| --- | --- | --- |
| `id` | `2026-12-18-15100010-0730` | Data, kodi i daljes dhe ora e fillimit |
| `rajoni` | `Prishtinë` | Një nga shtatë rajonet e KEDS-it |
| `lloji` | `siguria` | `siguria`, `investimi`, `pala_e_trete` ose `kostt` |
| `stacioni` | `TS 110/35/10(20) kV Fushë Kosova` | Stacioni që e furnizon daljen. Kur bie krejt një stacion, `daljet` mbeten bosh dhe këtu është stacioni që bie |
| `daljet` | `J07 Thertorja`, `15100010`, `10 kV` | Linjat që ndalen: emri, kodi me 8 shifra, tensioni |
| `shtrirja` | `dalja` | `dalja` kur ndalet krejt linja, `pjese` kur ndalen vetëm disa trafostacione |
| `trafostacionet` | `15100007152` | Vetëm kodet me 11 shifra |
| `oraret` | `07:30` deri `09:00` | Një ose më shumë orare |
| `vendet` | `Vragoli`, `Rr. Nënë Tereza` | Fshatra, lagje, rrugë dhe pika orientuese, secila me [një emër](#vendet-dhe-komunat) |
| `komunat` | `Fushë Kosovë` | Komunat e këtyre vendeve, së pari ajo me më shumë vende |
| `arsyeja` | `Rregullimi i kallove në dalje të kthesës` | Arsyeja ashtu si e shkruan njoftimi |
| `shenimet` | `pa_kod` | Çka mungon ose duket e dyshimtë |
| `gjendja` | `planifikuar` | `hequr` kur KEDS-i e hoqi nga njoftimi para se të kalonte dita |
| `ndryshimet` | bosh | Çka ndryshoi KEDS-i, kur u pa, vlera e vjetër dhe e reja |

Fusha që mungon në njoftim mbetet `null` ose listë bosh. Asgjë nuk plotësohet me hamendje.

Faqja i jep të njëjtat ndërprerje edhe si [tabelë për Excel dhe CSV](../site/README.md#merri-të-dhënat), me një rresht për secilën.

## Vendet dhe komunat

KEDS-i të njëjtin vend e shkruan në shumë mënyra: `Vragoli`, `Vragolli`, `Vragolia`, `Fsh. Vragoli`. Fjalori e zgjedh një emër për secilin. Te njoftimet e vitit 2026 kështu nga rreth 7.200 emra të ndryshëm mbetën rreth 4.900.

**Emri.** Mbaresat, `ç` e `q`, `-oc` e `-ovc`, `i Ulët` e `i Poshtëm` i barazon vetë rregulla. Te `vendet.json` shkruhen vetëm shkrimet që rregulla nuk i njeh, si `"Llapllasellë": ["Laplje Selo"]`. Edhe lagjja e qytetit shkruhet njësoj, kur dihet komuna: `Lagjja Ortakolli` në Prizren bëhet `Ortakoll`.

**Komuna.** I njëjti emër gjendet në disa komuna. `Drenoc` ka në gjashtë. Prandaj `komunat` gjenden me këtë radhë:

1. Vlejnë vetëm komunat që i furnizon stacioni.
2. Nga ato, ajo ku janë fshatrat e tjerë të së njëjtës ndërprerje.
3. Kur ka vetëm rrugë ose lagje të qytetit ku është stacioni, ai qytet. Kur bie krejt stacioni, të gjitha komunat e tij.
4. Kur asgjë nuk e tregon, lista mbetet bosh. Më mirë pa komunë se me komunë të gabuar.

Komuna dihet për 94% të ndërprerjeve të vitit 2026. Gjysma e të tjerave nuk kanë asnjë vend të shkruar.

**Burimet.** Komunat dhe zonat kadastrale janë nga shtojca 1 e [Ligjit nr. 03/L-041 për kufijtë administrativë të komunave](https://vushtrri.rks-gov.net/wp-content/uploads/2019/02/Ligji-per-Kufijte-Administrativ.pdf) (Gazeta Zyrtare nr. 26/2008). Lagjet dhe fshatrat që ligji nuk i ka janë shtuar nga njoftimet, sipas stacionit dhe fshatrave përreth. Shkabaj është Orlloviqi i ligjit, dhe [Prishtina e ka ndër lagjet e veta](https://prishtinaonline.com/uploads/draft_rregullorja_per_bashkesi_lokale.pdf). Për disa vende komuna ende nuk është e qartë, si Albana e Madhe, prandaj ato nuk janë te fjalori.

**Emrat serbisht.** `vendet-sr.json` i ka emrat serbisht të 1.291 fshatrave, sipas komunave. Janë nga shtojca 1 e [të njëjtit ligj në serbisht](https://mapl.rks-gov.net/wp-content/uploads/2017/10/Zakon-o-Administrativnim-Granicama-Opstina.pdf). Gabimet e shtypit u ndreqën sipas listës së zonave kadastrale dhe drejtshkrimit, dhe nga çifti `Gornje Dobrevo` e `Donje Dobrevo` del edhe emri i atij që ligji nuk e ka. Emri që shkruhet njësoj në të dyja gjuhët nuk përsëritet. Këta emra i përdorin vetëm faqja serbisht dhe kërkimi, jo skripti.

**Lagjet e qyteteve.** `Dardania` është në dhjetë komuna, prandaj emri i saj vetë nuk e tregon komunën e një ndërprerjeje; atë e thotë stacioni. Për lagjet e tilla është `lagjet.json`: me të gjendet lagjja te kërkimi, edhe kur KEDS-i nuk e përmend, dhe me të skripti e di se `Kurila 2` nga një stacion i Prizrenit është në Prizren. Emrat janë nga njoftimet dhe nga dokumentet e komunave: [Prishtina](https://prishtinaonline.com/uploads/draft_rregullorja_per_bashkesi_lokale.pdf), [Gjakova](https://gjakova.rks-gov.net/wp-content/uploads/2025/01/Investimet-Kapitale-2026.pdf), [Ferizaji](https://ferizaj.rks-gov.net/wp-content/uploads/2024/08/Procesverbali-i-pergjithshem-per-mbajtjen-e-9-degjimeve-buxhetore-per-buxhetin-e-vitit-2025.docx), [Mitrovica](https://mitroviceejugut.rks-gov.net/wp-content/uploads/2024/11/NJOFTIM-PER-VOTUESIT-E-LAGJES-BAIR.pdf), [Vushtrria](https://vushtrri.rks-gov.net/wp-content/uploads/2022/03/Draft-RREGULLORE-PER-ORGANIZIMIN-FUNKSIONIMIN-DHE-BASHKEPUNIMIN-E-KOMUNES-ME-FSHATRAT-VENDBANIMET-DHE-LAGJET-URBANE.pdf). Për [Prizrenin](https://ecmandryshe.org/repository/docs/170209170458_08_12_2016_RBASHA_Analiza_5_Planifikimi_Urban_per_Qytetare_Final.pdf) dhe [Pejën](https://www.ecmandryshe.org/repository/docs/a4_hapesirat_publike_gjelberuese_ne_peje.pdf) edhe nga analizat e EC Ma Ndryshe. Lista nuk është e plotë: kush nuk e gjen lagjen e vet, [le ta shtojë](../CONTRIBUTING.md#pa-kod).

**Kontrolli.** `npm run listat` i lexon të gjitha listat dhe e thotë rreshtin ku mungon një presje, ku një shkrim është te dy fshatra, ose ku emri i komunës nuk ekziston. Te GitHub niset vetë për çdo ndryshim. Radha e emrave nuk ka rëndësi.

**Stacionet.** `qyteti` është qyteti ku gjendet stacioni, `tjera` janë komunat e tjera që furnizon. `kodi` janë shifrat e para të daljeve të tij, kur njoftimet ndonjëherë ia shkruajnë emrin gabim. Tabela vjen nga njoftimet e vitit 2026 dhe mund të jetë e mangët. Kur tri vende të një ndërprerjeje janë vetëm në një komunë tjetër, vlejnë vendet.

## Kufijtë e komunave

Vijat te `kufijte.json` janë nga [geoBoundaries](https://github.com/wmgeolab/geoBoundaries/tree/main/releaseData/gbOpen/XKX/ADM2), që i merr nga [OpenStreetMap](https://www.openstreetmap.org/copyright). Janë thjeshtuar për një hartë të vogël, prandaj nuk vlejnë si kufi zyrtar. Secila komunë ka vijën e vet për SVG dhe pikën ku shkruhet emri.

**Licenca** e këtij skedari është [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Kush e përdor shkruan „© kontribuesit e OpenStreetMap“, dhe kur e ndryshon e ndan me të njëjtën licencë.

Skedari u përgatit kështu:

```sh
npx mapshaper geoBoundaries-XKX-ADM2.geojson -proj '+proj=tmerc +lat_0=42.55 +lon_0=20.9 +ellps=WGS84' -simplify interval=400 keep-shapes -clean -o precision=1 kufijte.geojson
node script/kufijte.js kufijte.geojson
```

## Kur është një ndërprerje e kur janë dy

- **Orar i njëjtë, disa dalje:** një rekord, me disa `daljet`.
- **Orare të ndryshme për dalje të ndryshme:** një rekord për secilin orar. E njëjta vlen për trafostacionet e një liste.
- **E njëjta dalje ndalet dy herë në ditë:** një rekord, me dy `oraret`.
- **Krejt dalja për pak kohë, pastaj vetëm një pjesë:** dy rekorde, i dyti me `"shtrirja": "pjese"`.
- **I njëjti njoftim në shqip dhe në anglisht:** një rekord, nga teksti shqip. Kur një ndërprerje del vetëm në anglisht, merret prej aty.
- **E njëjta ndërprerje e shkruar dy herë**, edhe nën dy rajone ose me arsye tjetër: një rekord, me vendet e të dyjave.

Sa herë që `shtrirja` është `pjese`, ID-ja mbaron me `-pjese`. Kur nuk ka kod, ID-ja e ka rajonin, si `2026-12-18-pakod-peje-0900`, dhe kur dy rekorde do ta kishin ID-në njësoj, i dyti merr `-2`.

## Ndryshimet

KEDS-i mund ta ndryshojë njoftimin pasi e publikon. Rekordi e mban ID-në e parë, edhe kur ndryshon ora:

```json
"id": "2027-01-31-11112222-0900",
"oraret": [{ "nga": "10:00", "deri": "12:00" }],
"ndryshimet": [
  {
    "lexuar": "2027-01-30T09:17:00Z",
    "fusha": "oraret",
    "para": [{ "nga": "09:00", "deri": "12:00" }],
    "pas": [{ "nga": "10:00", "deri": "12:00" }]
  }
]
```

Kur ndërprerja zhduket nga njoftimi, rekordi mbetet me `"gjendja": "hequr"`. Nëse kthehet, gjendja bëhet prapë `planifikuar`.

Orët nuk mblidhen rekord për rekord: e njëjta dalje mund të ketë një ndalje të shkurtër për krejt linjën dhe një të gjatë për një pjesë të saj, në të njëjtën kohë.

## Kodi që mungon

Tetë shifrat e para të kodit të trafostacionit janë kodi i daljes: `15100007152` i takon daljes `15100007`. Në njoftimet e vitit 2026 kjo doli e saktë për rreth 98% të kodeve. Prandaj, kur njoftimi nuk e jep kodin e daljes, e marrim nga trafostacioni dhe e shënojmë me `kod_nga_trafostacioni`.

## Shënimet

| Shënimi | Kur vihet |
| --- | --- |
| `kod_nga_trafostacioni` | Kodi i daljes u nxor nga trafostacioni |
| `pa_kod` | Nuk ka asnjë kod |
| `kod_i_dyshimte` | Kodi nuk ka 8 ose 11 shifra |
| `pa_orar` | Njoftimi nuk e thotë orën |
| `orar_i_dyshimte` | Ora e mbarimit nuk është pas fillimit, si `14:45` deri `5:00` ose `10:30` deri `10:30` |
| `pa_vende` | Nuk ka listë vendesh |
| `pa_lloj` | Njoftimi nuk ka titull me llojin e punimeve |
| `emra_te_panjohur` | Skripti nuk i njohu disa emra si vende, prandaj ata nuk janë te lista dhe ajo mund të mos jetë e plotë |
| `lista_e_palexuar` | Njoftimi ka listë vendesh, por skripti nuk nxori asnjë. Rekordi ndalet |
| `rajon_tjeter` | Shifra e parë e kodit tregon një rajon tjetër nga ai ku KEDS-i e publikoi njoftimin |

Shifra e parë e kodit: 1 Prishtinë, 3 Prizren, 4 Ferizaj, 5 Pejë, 6 Gjilan, 7 Mitrovicë, 8 Gjakovë.

## Çka ndalet

Një rekord nuk hyn te lista kur:

- nuk ka orar, ose ora e mbarimit nuk është pas fillimit
- njoftimi ka listë vendesh, por skripti nuk nxori asnjë
- nuk ka as vend, as kod, dhe nuk është rënie e krejt një stacioni
- te ndonjë fushë del telefon, shifër konsumatori ose numër tjetër i gjatë që nuk është kod rrjeti
- te `vendet` del firmë, hyrje, kat, lokal ose tekst i prishur
- nuk i përgjigjet skemës

Në kontroll shkojnë edhe njoftimi pa tekst, dhe kodi që është te njoftimi por nuk doli te asnjë rekord. Asgjë nuk korrigjohet me hamendje: i ndaluari pret derisa ta shohë dikush, kurse `ne_kontroll` tregon sa janë.

Ndonjëherë gabimi është te vetë njoftimi, për shembull `10:30` deri `10:30`. Atëherë ai që e shikon mund ta pranojë rekordin pa orar. Rekordi hyn me `oraret` bosh dhe me shënimin `orar_i_dyshimte`. Telefonat dhe shifrat nuk kalojnë as me vendim.

## Ngjarjet

Te [`ngjarjet.json`](ngjarjet.json) shkruhen ndërprerjet që nuk dalin te njoftimet e përditshme. Tani janë tri reduktime të vitit 2026: 14 dhe 20 janar, dhe 10–11 dhjetor. Ato shkruhen me dorë, nga së paku dy burime.

| Fusha | Çka mban |
| --- | --- |
| `id` | Data e fillimit dhe lloji |
| `lloji` | `reduktime` |
| `nga`, `deri` | Data dhe ora. `null` kur burimet nuk e thonë |
| `kerkuar_nga` | Kush e kërkoi |
| `rajonet` | Ku ndodhi, ose `null` kur burimet nuk e thonë |
| `pershkrimi` | Çka ndodhi dhe çka nuk dihet |
| `burimet` | Emri, lidhja dhe data e secilit burim |

Këto nuk janë orë pa rrymë për secilin: gjatë reduktimeve rryma ndalej me radhë, sipas zonave.

## Çka ndryshon nga njoftimi

- Emrat e trafostacioneve, të dhënat personale dhe numrat e shtëpive nuk kalojnë këtu.
- Te `vendet` hyjnë vetëm vende. Shënimet si `TS e KEDS-it` hiqen.
- Hyrja, kati, lokali dhe emri i ndërtesës hiqen: `Rr. Filan Fisteku obj. 1-Lok-4` bëhet `Rr. Filan Fisteku`.
- Kur pas fshatit vjen një emër tjetër, mbetet vetëm fshati. Lagjet mbeten, si `Muzhevin Arifaj`.
- `Dardania 1, 2 dhe 3` shkruhen si tri vende.
- Emri që skripti nuk e njeh me siguri nuk hyn te `vendet` derisa ta miratojë dikush, as kur ka vetëm inicial, si `F. Fisteku`. Te `arsyeja` dhe te emri i daljes në vend të tij del `[…]`.
- Te lista e bizneseve mbeten vetëm rrugët, fshatrat, lagjet dhe ndërtesat publike.
- Ndërtesa te një lagje me numër shkruhet si lagjja: `Mati 1 Filani` bëhet `Mati 1`.
- Numri para emrit të rrugës hiqet (`156. Rr. Sali Nivica` bëhet `Rr. Sali Nivica`), por datat që janë emra rrugësh mbeten: `12 Maji`, `2 Korriku`.
- Vendi që përsëritet, edhe me shkrim tjetër, shkruhet një herë. Dy fshatra pa presje mes tyre, si `Graçanicë Preoc`, ndahen.
- Rrugët shkruhen me `Rr.`, pa numrin që ua ka vënë komuna: `Rr.487 UÇK-së` bëhet `Rr. UÇK`.
- Stacioni shkruhet gjithmonë njësoj: `TS TS 35/10 KV Shtime` bëhet `TS 35/10 kV Shtime`.
- Pika në fund të arsyes hiqet, përveç kur i takon një shkurtese, si `T.M.`
