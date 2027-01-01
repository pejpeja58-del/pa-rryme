# script

Programi që e mbush arkivin. Është në JavaScript dhe kërkon vetëm [Node.js](https://nodejs.org) 20 ose më të ri, pa asnjë paketë tjetër.

## Merr njoftimet

```sh
node script/merr.js --dosja ../pa-rryme-arkiv
```

Komanda e pyet faqen e KEDS-it për shtatë rajone dhe pesë ditë, nga sot e tutje, dhe i ruan përgjigjet origjinale te dosja që i jep. Dosja duhet të jetë jashtë kësaj repoje: origjinalet nuk bëhen publike, siç thonë [rregullat](../RREGULLAT.md).

| Opsioni | Çka bën |
| --- | --- |
| `--dosja` | Ku ruhen origjinalet. Është i detyrueshëm |
| `--nga` | Dita e parë, për shembull `2027-01-31`. Pa të merret dita e sotme |
| `--dite` | Sa ditë merren. Pa të merren pesë |
| `--faqja` | Adresë tjetër në vend të KEDS-it, vetëm për prova |

## Si sillet

- **Ngadalë:** mes dy kërkesave kalon së paku një sekondë.
- **Gabimi nuk është „pa njoftim“:** kur faqja nuk përgjigjet, kërkesa provohet edhe dy herë. Nëse prapë dështon, dita shënohet `gabim` dhe lexohet në kalimin tjetër.
- **Faqja e rënë nuk ngarkohet:** pas tri dështimeve radhazi skripti nuk pyet më.
- **Ditët e humbura kthehen:** çdo kalim i lexon edhe ditët e 30 ditëve të fundit që kanë mbetur pa u lexuar.
- **Ndryshimet ruhen:** kur një njoftim ndryshon ose hiqet, versioni i vjetër mbetet.
- **Viti kontrollohet:** kërkesa ka vetëm ditën dhe muajin, prandaj njoftimi i një viti tjetër nuk ruhet.

Te dosja dalin një skedar për çdo ditë, si `2027/2027-01-31.json`, dhe `kalimet/2027.jsonl`, me një rresht për çdo kalim.

## Ndarja në ndërprerje

[`ndarja.js`](ndarja.js) e merr tekstin e një njoftimi dhe e ndan në blloqe. Një bllok është një ndërprerje, nga stacioni te arsyeja, me llojin e punimeve nga titulli mbi të.

- **Fillimi:** „Nga TS“, „Në NS“, „Stabilimenti“ dhe format e tjera që i përdor KEDS-i. Lista e trafostacioneve nuk hap blloqe të reja.
- **Fundi:** „Arsyeja“. Kur ajo mungon, blloku mbyllet te stacioni tjetër.
- **Dalja pa stacion** e merr stacionin e bllokut para saj.
- **Përsëritja në anglisht** kapërcehet.

Fushat e çdo blloku, si kodi, orari dhe vendet, nxirren në fazën 8.

## Skedarët

| Skedari | Për çka është |
| --- | --- |
| [`merr.js`](merr.js) | Komanda dhe opsionet |
| [`kalimi.js`](kalimi.js) | Radha e kërkesave, pritjet dhe provat |
| [`keds.js`](keds.js) | Një kërkesë te KEDS-i dhe kontrolli i përgjigjes |
| [`arkivi.js`](arkivi.js) | Ruajtja dhe versionet |
| [`ndarja.js`](ndarja.js) | Nga teksti i njoftimit në blloqe |
| [`merr.test.js`](merr.test.js), [`ndarja.test.js`](ndarja.test.js) | Testet, me njoftime të shpikura |

Testet nisen me `npm test` dhe nuk e prekin faqen e KEDS-it.

## Çka vjen

Nxjerrja e fushave nga çdo bllok (faza 8) dhe nisja automatike (faza 11).
