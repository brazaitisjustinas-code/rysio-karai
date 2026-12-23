# „Ryšio karai: telekomų magnatai“ – diegimas ir naudojimas

Oligopolinės konkurencijos simuliacija: komandos po 4–5 mokinius valdo telekomunikacijų bendroves 1988–2030 m. Signalijos rinkoje.

- **Mokiniams:** https://brazaitisjustinas-code.github.io/rysio-karai/ (trumpa nuoroda, rodoma šalia QR kodo: https://tinyurl.com/ryskarai, keičiama faile `config.js`, `TRUMPA_NUORODA`)
- **Mokytojui:** https://brazaitisjustinas-code.github.io/rysio-karai/?mokytojas
- **Projektoriui:** https://brazaitisjustinas-code.github.io/rysio-karai/?ekranas (atsidaro iš mokytojo skydo mygtuku „Ekranas“)

Kol `config.js` tuščias, žaidimas veikia **peržiūros režimu**: serveris veikia vienoje naršyklėje (galima atsidaryti kelis skirtukus ir išbandyti), mokytojo PIN – `1234`.

## Svetainės įjungimas (vieną kartą)

Repozitorija sukurta privati. GitHub: **Settings → General → Danger Zone → Change visibility → Public**, tada **Settings → Pages → Source: Deploy from a branch → main / (root) → Save**. Po 1–2 min. svetainė veiks aukščiau nurodytu adresu.

## Serverio įdiegimas (vieną kartą, ~10 min.)

Serveris – atskira Google lentelė su Apps Script (kaip ir kituose žaidimuose; **kitų žaidimų Code.gs nenaudoti**).

1. Sukurk naują Google lentelę, pvz., „Ryšio karai – serveris“.
2. Meniu **Plėtiniai → Apps Script**. Ištrink visą esamą kodą ir įklijuok failo **Code.gs** turinį (projekto failuose: `zaidimai/rysio-karai/Code.gs`; PIN jau įrašytas).
3. **Išsaugok**, tada **Diegti → Naujas diegimas** (Deploy → New deployment) → tipas **Žiniatinklio programa** (Web app):
   - Vykdyti kaip: **Aš**;
   - Prieigą turi: **Visi** (Anyone).
4. Leisk prieigą (Google paprašys patvirtinti teises lentelei ir talpyklai).
5. Nukopijuok adresą, kuris baigiasi `/exec`, ir įrašyk jį į `config.js`:
   ```js
   window.ZAIDIMO_API = 'https://script.google.com/macros/s/…/exec';
   ```
   (Arba atsiųsk adresą – įrašysiu.)
6. Patikrink: atsidarius `/exec` adresą naršyklėje turi būti žinutė „Žaidimo „Ryšio karai“ serveris veikia“.

Pakeitus Code.gs vėliau: **Diegti → Tvarkyti diegimus → redaguoti → Versija: nauja**. Tada adresas nesikeičia. Jei darai „Naujas diegimas“, gausi naują `/exec` adresą ir jį reikės atnaujinti `config.js`.

Code.gs generuojamas iš `duomenys.js + variklis.js + serveris.js`: `node irankiai/sukurti-code-gs.js PIN kelias/Code.gs`. Code.gs su PIN repozitorijoje nelaikomas.

## Pamokos eiga (90 min.)

| Laikas | Kas vyksta |
|---|---|
| 0–10 min. | Įžanga. Mokiniai jungiasi (QR arba kodas), kuria personažą, renkasi komandą ir pareigas, balsuoja už įmonės pavadinimą, kuria logotipą. |
| 10–70 min. | 8 raundai (metai) po 6 min. + ~1,5 min. aptarimas po kiekvieno. Galima rinktis 6 arba 7 raundus. |
| 70–90 min. | Galutiniai rezultatai, įmonių istorijos, asmeninės ataskaitos, refleksijos klausimai, aptarimas. |

Kiekvienas raundas: pirmos ~4 min. – analizė, pokalbiai su kitomis įmonėmis ir pasiūlymai; paskutinės 2 min. – generalinis direktorius tvirtina pasiūlymus. Nepatvirtinti pasiūlymai raundo pabaigoje nebegalioja.

**Vaidmenys:** generalinis direktorius (tvirtina, skirsto biudžetą, strategija), rinkodaros (žinomumas, kampanijos, segmentai), pardavimų (kainos, planai, parduotuvės), technologijų (tinklas, aprėptis, kartos, aukcionai), finansų (paskolos, prognozės, sąnaudos). Jei komandoje 4 nariai, finansų darbus atlieka generalinis direktorius.

## Mokytojo skydas

- **Laukiamasis:** didelis kodas ir QR, komandų sąrašas, žaidėjų perkėlimas, pareigų paskyrimas, automatinis paskirstymas, nustatymai (įmonių 2–8, raundų 6–8, raundo trukmė, sudėtingumas, mechanikos).
- **Raundo metu:** laikmatis, sustabdyti / tęsti, +1 min., baigti raundą, praleisti raundą, paskelbti įvykį, komandų aktyvumas, gyvas pasiūlymų srautas, slapti karteliai (mokiniai nemato, kad mokytojas mato).
- **Po raundo:** rinkos dalys, HHI, CR2/CR3, įmonių finansai, mokytojo asistentas (analizė, 2–3 aptarimo klausimai, pasireiškusios ir dar nepasireiškusios sąvokos).
- **Pabaigoje:** nugalėtojas (didžiausia rinkos dalis) ir geriausiai valdoma įmonė (subalansuotas balas), baigiamojo aptarimo klausimai, CSV eksportas.

## Apribojimai

- Google Apps Script vienu metu apdoroja ribotą užklausų skaičių. Žaidimas tam pritaikytas (mokiniai tikrina būseną kas 3 s, greitas atsakymas iš talpyklos), išbandytas su 20+ žaidėjų imitacija. Jei tinklas lėtas, laikmatis vis tiek eina teisingai, o veiksmai įrašomi su keliasekundžiu vėlavimu.
- Naujas žaidimas ištrina ankstesnio žaidimo duomenis (vienu metu vienas žaidimas vienam serveriui).

## Failai

| Failas | Paskirtis |
|---|---|
| `duomenys.js` | Visa konfigūracija: epochos, segmentai, regionai, veiksmai, įvykiai, žodynas, pasiekimai. Skaičius keisti čia. |
| `variklis.js` | Ekonominis variklis (logit klientų pasirinkimo modelis, finansai, Konkurencijos taryba). |
| `serveris.js` | Sesijų logika ir API (tas pats kodas naršyklėje ir Apps Script). |
| `index.html`, `stilius.css`, `grafika.js`, `programa.js`, `mokinys.js`, `mokytojas.js` | Sąsaja. |
| `sim/` | Balansavimo simuliacijos (`node sim/balansas.js 1000`), serverio testas. Žr. `BALANSAVIMAS.md`. |
| `irankiai/` | Code.gs generatorius. |
