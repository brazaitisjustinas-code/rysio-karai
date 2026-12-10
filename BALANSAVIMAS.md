# Balansavimo ataskaita

Paleista: `node sim/balansas.js 1000` (1000 žaidimų po 8 raundus, kiekviename 4–5 virtualios įmonės su atsitiktinai parinktomis strategijomis) ir `node sim/veiksmu-graza.js` (kiekvieno veiksmo ribinė grąža). Simuliacijos deterministinės (sėkla), todėl rezultatai atkartojami.

## Rezultatai

```
Žaidimų: 1000, raundų: 8
strategija      žaidim. vid.dalis laim.(dalis) laim.(balans.) vid.pelnas(8m) vid.kapitalas bankrotai kred.linija balans.
balanced           510    28.3 %      74.7 %        74.9 %     82,9 mln. €   97,9 mln. €     0.0 %      0.0 %    88.7
youth              528    26.0 %      45.3 %        43.4 %     81,4 mln. €   96,4 mln. €     0.0 %      0.0 %    85.6
lowprice           469    25.1 %      37.3 %        30.1 %     54,1 mln. €   69,1 mln. €     0.0 %      0.4 %    83.8
premium            471    24.0 %      20.6 %        25.9 %     73,8 mln. €   88,8 mln. €     0.0 %      0.0 %    85.5
tech               528    22.6 %      10.0 %        18.2 %     81,5 mln. €   96,5 mln. €     0.0 %      0.0 %    84.5
marketing          493    21.5 %       7.5 %         3.4 %     56,6 mln. €   71,6 mln. €     0.0 %      0.0 %    74.4
geo                508    20.6 %       3.0 %         3.9 %     39,2 mln. €   54,2 mln. €     0.0 %      0.0 %    72.5
random             507    15.2 %       1.6 %         0.2 %     16,4 mln. €   32,2 mln. €     4.9 %     11.2 %    56.6
conservative       456    10.3 %       0.4 %         0.7 %     44,0 mln. €   59,0 mln. €     0.0 %      0.0 %    57.5
costcut            470     7.1 %       0.0 %         0.0 %     26,7 mln. €   41,7 mln. €     0.0 %      0.0 %    50.2
Patikrinimai: {"shareSum":0,"equityMismatch":0,"negCash":0,"unjustFines":0,"nan":0}
Atsigavimas (paskutinis po 3 raundų → pirmoje pusėje pabaigoje): 12.1 %
Atsilikusi įmonė (3 raundai be sprendimų, paskui aktyvi) pabaigoje tarp 2 geriausių iš 5: 11.0 %
Kainų karų raundų vidutiniškai žaidime: 0.72
Vid. HHI pabaigoje: 2381 ; vid. aktyvių klientų dalis: 63.1 % ; žaidimų, kur lyderis >60 %: 0
```

Strategijos: `balanced` – subalansuoti sprendimai visose srityse; `youth` – jaunimo ir duomenų segmentas; `lowprice` – žemos kainos; `premium` – kokybė ir aukšta kaina; `tech` – technologijų lyderis; `marketing` – daug reklamos; `geo` – aprėptis regionuose; `random` – atsitiktiniai sprendimai; `conservative` – beveik nieko nedaro; `costcut` – taupo visur.

## Ekonomikos taisyklių patikrinimai (visi 0)

- rinkos dalių suma kiekviename raunde = 100 %;
- nuosavo kapitalo pokytis = grynasis pelnas (apskaita be „skylių“);
- pinigai niekada neigiami (trūkstant įjungiama skubi kredito linija 14 %);
- baudos skiriamos tik tiems, kurie dalyvavo kartelyje (pranešusieji pirmi atleidžiami – atlaidumo programa);
- nėra NaN ar begalinių reikšmių.

## Išvados

1. **Nėra vienos laiminčios strategijos.** Laimi 6 skirtingos strategijos, o subalansuoti sprendimai laimi dažniausiai – tai ir yra pamokos mintis: oligopolijoje svarbu derinti kainą, kokybę, aprėptį ir finansus.
2. **Vien reklama ar vien taupymas nelaimi.** Marketingas turi mažėjančią ribinę grąžą, sąnaudų mažinimas blogina kokybę ir pasitenkinimą.
3. **Kainų karas brangus.** Kainos mažinimas duoda daugiausia rinkos dalies (+4–5 p. p.), bet kainuoja ~10 mln. € pelno – kai kainas sumažina ir konkurentai, nauda dingsta (kalinio dilema).
4. **Bankrotų beveik nėra** (tik atsitiktinių sprendimų strategija ~5 %), todėl mokiniai neiškrenta iš žaidimo per anksti; restruktūrizavimas leidžia tęsti.
5. **Rinka lieka oligopolija:** vidutinis HHI pabaigoje ~2400, nė viename žaidime lyderis neturėjo >60 %.

## Kas buvo pakeista balansuojant

- Pradinė versija buvo per pelninga (~42 % marža) – padidintos personalo ir tinklo sąnaudos.
- Marketingas dominavo – sumažintas žinomumo prieaugis, įvesta mažėjanti grąža nuo bendros rinkodaros sumos, tikslinės kampanijos duoda mažiau bendro žinomumo.
- Planai buvo per stiprūs – sumažintas bonusas, padidintos fiksuotos išlaikymo sąnaudos, sudėtingumo bauda nuo 4 planų.
- Pionieriai neturėjo pranašumo – naujos kartos tinklą galima diegti viena epocha anksčiau, aukcionai susieti su kartomis.
- Sąnaudų mažinimas buvo per daug baudžiantis – sušvelnintas.

## Žinomi apribojimai

- Atsigavimas po blogos pradžios vyksta ~12 % žaidimų – vėlyvos klaidos atsiperka sunkiai, kaip ir tikroje oligopolijoje (masto ekonomija, klientų inercija). Jei norisi daugiau „sugrįžimų“, galima didinti `churnBase` (klientų kaita) faile `duomenys.js`.
- Botų strategijos yra paprastos; tikri mokiniai reaguoja į konkurentus, todėl rezultatų sklaida klasėje bus didesnė.

## Veiksmų ribinė grąža (3 raundas, vienas veiksmas prie bazinio scenarijaus)

```
Raundas 3. Bazinė dalis 27.3 %
s_price        +4.67 p. p. pelnas   −10,3 mln. € kapitalas   −10,3 mln. €
s_contracts    +3.26 p. p. pelnas   −1,50 mln. € kapitalas   −1,50 mln. €
s_prepaid      +2.47 p. p. pelnas    1,00 mln. € kapitalas    1,00 mln. €
s_student      +1.95 p. p. pelnas    2,24 mln. € kapitalas    2,24 mln. €
m_loyalty      +1.82 p. p. pelnas    2,50 mln. € kapitalas    2,50 mln. €
m_rebrand      +1.34 p. p. pelnas    6,69 mln. € kapitalas    6,69 mln. €
s_family       +1.06 p. p. pelnas    3,43 mln. € kapitalas    3,43 mln. €
s_business     +0.98 p. p. pelnas    6,32 mln. € kapitalas    6,32 mln. €
t_tower        +0.83 p. p. pelnas    5,20 mln. € kapitalas    5,20 mln. €
t_modern       +0.81 p. p. pelnas    2,06 mln. € kapitalas    2,06 mln. €
s_stores       +0.75 p. p. pelnas    2,21 mln. € kapitalas    2,21 mln. €
m_tv           +0.62 p. p. pelnas    3,12 mln. € kapitalas    3,12 mln. €
s_service      +0.51 p. p. pelnas   195 tūkst. € kapitalas   195 tūkst. €
m_sponsor      +0.37 p. p. pelnas    1,76 mln. € kapitalas    1,76 mln. €
t_inclusion    +0.25 p. p. pelnas   575 tūkst. € kapitalas   575 tūkst. €
m_radio        +0.22 p. p. pelnas    1,03 mln. € kapitalas    1,03 mln. €
m_outdoor      +0.22 p. p. pelnas    1,05 mln. € kapitalas    1,05 mln. €
t_rnd          +0.21 p. p. pelnas   484 tūkst. € kapitalas   484 tūkst. €
s_discount     +0.16 p. p. pelnas   774 tūkst. € kapitalas   774 tūkst. €
m_events       +0.14 p. p. pelnas   666 tūkst. € kapitalas   666 tūkst. €
m_repair       +0.13 p. p. pelnas   483 tūkst. € kapitalas   483 tūkst. €
m_press        +0.13 p. p. pelnas   624 tūkst. € kapitalas   624 tūkst. €
t_green        +0.10 p. p. pelnas  −403 tūkst. € kapitalas  −403 tūkst. €
t_cyber        +0.00 p. p. pelnas  −340 tūkst. € kapitalas  −340 tūkst. €
f_costcut      -0.61 p. p. pelnas  −524 tūkst. € kapitalas  −524 tūkst. €
```
