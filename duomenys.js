/* =========================================================
   „Ryšio karai: telekomų magnatai“ – konfigūruojami žaidimo duomenys.
   Čia laikomi visi ekonominiai parametrai, investicijų kainos, technologijų efektai,
   klientų elgsenos svoriai, įvykiai, žodynas ir pasiekimai.
   Tas pats failas naudojamas naršyklėje ir serveryje (Code.gs).
   ========================================================= */
var RK_DATA = {
  version: 1,
  title: 'Ryšio karai',
  subtitle: 'Telekomų magnatai',

  /* ---------- laikas ---------- */
  roundSec: 360,        // vieno raundo trukmė (6 min.)
  approvalSec: 120,     // paskutinės 2 min. – vadovo tvirtinimas
  warnSec: 60,          // įspėjimas likus 1 min.
  defaultRounds: 8,

  /* ---------- rinka ---------- */
  potential: 1000000,
  activeStart: 0.20,
  start: { cash: 10000000, infra: 5000000, price: 20, quality: 50, awareness: 25, satisfaction: 60,
           reputation: 60, service: 40, security: 20, sustain: 20, gen: 1, capacity: 72000 },
  taxRate: 0.15,
  interest: 0.07,          // paskolos palūkanos per metus
  emergencyInterest: 0.14, // automatinės kredito linijos palūkanos
  depositRate: 0.03,
  depreciation: 0.12,
  maintenance: 0.06,       // infrastruktūros priežiūra, % nuo bendros infrastruktūros vertės
  energy: 0.03,            // elektros energija, % nuo infrastruktūros vertės
  fixedStaff: 2500000,
  staffPerSub: 45,         // € per klientą per metus
  netCostPerSub: 8,      // € per klientą per mėnesį (tinklo sąnaudos, mažėja augant – masto ekonomija)
  scaleRef: 60000,
  scaleElasticity: 0.16,
  diseconomyRef: 380000,   // nuo kiek klientų sparčiai auga administravimo sąnaudos
  serviceCostPerPoint: 0.035, // € per klientą per mėnesį už kiekvieną aptarnavimo kokybės tašką
  churnBase: 0.13,
  exitShare: 0.18,
  inertia: 0.55,           // kiek rinkos paklausa pasislenka link tikslo per raundą
  utilityScale: 3.6,
  awarenessWeight: 0.6,
  loanLimitShare: 0.65,    // paskolų riba – dalis turto
  minLoanLimit: 6000000,

  /* ---------- technologinės epochos (raundai) ---------- */
  eras: [
    { id: 1, name: 'Telekomunikacijų pradžia', years: '1988–1991', gen: 1, pen: 0.24, ref: 22, sms: 0, data: 0,
      news: 'Rinkoje – fiksuotasis telefoninis ryšys ir pirmieji analoginiai mobilieji telefonai. Klientams svarbiausia, kad ryšys apskritai veiktų. Drąsiausi jau gali diegti brangų 2G.',
      need: 'Svarbiausia: ryšio aprėptis ir kaina.', w: { quality: 1.1, coverage: 1.5, tech: 0.4, brand: 1, satisfaction: 0.9, variety: 0.3, service: 0.7, reputation: 0.8 } },
    { id: 2, name: 'Skaitmeninio ryšio revoliucija', years: '1992–1995', gen: 2, pen: 0.34, ref: 21, sms: 2.2, data: 0,
      news: '2G (GSM) ir SMS žinutės tampa standartu. Kas dar neperėjo prie skaitmeninio ryšio, atsilieka.',
      need: 'Svarbiausia: aprėptis, kokybė, SMS.', w: { quality: 1.2, coverage: 1.4, tech: 0.7, brand: 1, satisfaction: 0.9, variety: 0.5, service: 0.8, reputation: 0.8 } },
    { id: 3, name: 'Masinis mobilusis ryšys', years: '1996–1999', gen: 2, pen: 0.50, ref: 18, sms: 3, data: 0,
      news: 'Mobilusis telefonas tampa kasdienybe. Populiarėja išankstinio mokėjimo kortelės ir pigesni planai. Pirmasis dažnių aukcionas: 3G licencijų mažiau nei įmonių!',
      need: 'Svarbiausia: kaina, aprėptis, paprasti planai.', w: { quality: 1.1, coverage: 1.3, tech: 0.7, brand: 1.1, satisfaction: 1, variety: 0.7, service: 0.9, reputation: 0.9 } },
    { id: 4, name: 'Internetas telefone ir 3G', years: '2000–2006', gen: 3, pen: 0.64, ref: 17, sms: 3, data: 2.5,
      news: 'Telefone atsiranda mobilusis internetas – 3G tampa standartu. Pionieriai 4G gali pradėti diegti jau dabar (4G dažnių aukcionas).',
      need: 'Svarbiausia: duomenys, kokybė, technologijos.', w: { quality: 1.2, coverage: 1.1, tech: 1, brand: 1.1, satisfaction: 1, variety: 0.9, service: 1, reputation: 0.9 } },
    { id: 5, name: 'Išmaniųjų telefonų ir 4G era', years: '2007–2013', gen: 4, pen: 0.76, ref: 17, sms: 1.8, data: 5,
      news: 'Išmanieji telefonai ir programėlės keičia viską. SMS pajamas ima graužti susirašinėjimo programėlės. 4G tampa standartu.',
      need: 'Svarbiausia: interneto greitis, duomenų kiekis, prekės ženklas.', w: { quality: 1.2, coverage: 1, tech: 1.25, brand: 1.15, satisfaction: 1, variety: 1.1, service: 1, reputation: 1 } },
    { id: 6, name: 'Skaitmeninių paslaugų plėtra', years: '2014–2018', gen: 4, pen: 0.84, ref: 16, sms: 0.9, data: 6.5,
      news: 'Klientai nori visko viename: televizijos, šviesolaidžio, mobiliojo ryšio paketų. 5G dažnių aukcionas pionieriams.',
      need: 'Svarbiausia: paketai, patikimumas, aptarnavimas.', w: { quality: 1.2, coverage: 0.95, tech: 1.2, brand: 1, satisfaction: 1.1, variety: 1.35, service: 1.15, reputation: 1 } },
    { id: 7, name: '5G ir daiktų internetas', years: '2019–2024', gen: 5, pen: 0.90, ref: 16, sms: 0.5, data: 7.5,
      news: '5G tampa standartu: naujos verslo paslaugos, daiktų internetas.',
      need: 'Svarbiausia: technologijos, verslo paslaugos, saugumas.', w: { quality: 1.2, coverage: 0.9, tech: 1.4, brand: 1, satisfaction: 1.1, variety: 1.4, service: 1.15, reputation: 1.05 } },
    { id: 8, name: 'Automatizacija ir ateitis', years: '2025–2030', gen: 5, pen: 0.94, ref: 16, sms: 0.3, data: 8.5,
      news: 'Dirbtinis intelektas, išmanieji miestai ir palydovinis ryšys. Laimi tie, kurie prisitaikė.',
      need: 'Svarbiausia: inovacijos, aptarnavimas, reputacija.', w: { quality: 1.2, coverage: 0.9, tech: 1.45, brand: 1, satisfaction: 1.15, variety: 1.45, service: 1.25, reputation: 1.15 } }
  ],
  // Kurios epochos naudojamos, kai raundų yra 6, 7 ar 8.
  eraSets: { 6: [1, 2, 4, 5, 7, 8], 7: [1, 2, 3, 4, 5, 7, 8], 8: [1, 2, 3, 4, 5, 6, 7, 8] },
  genNames: { 1: 'Analoginis', 2: '2G', 3: '3G', 4: '4G', 5: '5G' },

  /* ---------- klientų segmentai ---------- */
  // size – dalis potencialios rinkos, beta – jautrumas kainai, arpu – kiek daugiau ar mažiau moka nei bazinė kaina,
  // data – kiek naudoja mobiliojo interneto, mix – kur gyvena (miestai / regionai), w – kas svarbu.
  segments: [
    { id: 'taupus', name: 'Taupūs klientai', icon: 'piggy', size: 0.17, beta: 3.1, arpu: 0.82, data: 0.6, urban: 0.6,
      prio: 'Maža kaina', w: { quality: 0.6, coverage: 0.9, tech: 0.3, brand: 0.5, satisfaction: 0.7, variety: 0.3, service: 0.4, reputation: 0.4 } },
    { id: 'jaunimas', name: 'Jaunimas', icon: 'youth', size: 0.16, beta: 1.9, arpu: 0.9, data: 1.5, urban: 0.75,
      prio: 'Internetas, socialiniai tinklai, prekės ženklas', w: { quality: 0.8, coverage: 0.6, tech: 1.3, brand: 1.4, satisfaction: 0.7, variety: 1.1, service: 0.4, reputation: 0.6 } },
    { id: 'seimos', name: 'Šeimos', icon: 'family', size: 0.18, beta: 1.6, arpu: 1.25, data: 1, urban: 0.62,
      prio: 'Patikimumas, paketai, šeimos planai', w: { quality: 1, coverage: 1, tech: 0.6, brand: 0.7, satisfaction: 1, variety: 1.2, service: 0.9, reputation: 0.8 } },
    { id: 'verslas', name: 'Verslo klientai', icon: 'business', size: 0.10, beta: 0.8, arpu: 1.9, data: 1.2, urban: 0.8,
      prio: 'Patikimumas, saugumas, aptarnavimas', w: { quality: 1.4, coverage: 1, tech: 0.9, brand: 0.6, satisfaction: 0.9, variety: 0.9, service: 1.4, reputation: 1.1 } },
    { id: 'premium', name: 'Premium klientai', icon: 'premium', size: 0.08, beta: 0.55, arpu: 1.7, data: 1.4, urban: 0.85,
      prio: 'Naujausios technologijos, kokybė', w: { quality: 1.5, coverage: 0.8, tech: 1.5, brand: 1.1, satisfaction: 1, variety: 1, service: 1.1, reputation: 0.9 } },
    { id: 'senjorai', name: 'Vyresnio amžiaus', icon: 'senior', size: 0.12, beta: 1.4, arpu: 0.8, data: 0.3, urban: 0.55,
      prio: 'Paprastumas, patikimumas', w: { quality: 1.1, coverage: 1, tech: 0.2, brand: 0.6, satisfaction: 1.2, variety: 0.3, service: 1.3, reputation: 1.1 } },
    { id: 'regionai', name: 'Regionų gyventojai', icon: 'region', size: 0.13, beta: 1.6, arpu: 0.9, data: 0.8, urban: 0.1,
      prio: 'Geografinė ryšio aprėptis', w: { quality: 0.8, coverage: 2.0, tech: 0.4, brand: 0.5, satisfaction: 0.8, variety: 0.4, service: 0.7, reputation: 0.7 } },
    { id: 'entuziastai', name: 'Technologijų entuziastai', icon: 'tech', size: 0.06, beta: 0.9, arpu: 1.5, data: 1.8, urban: 0.8,
      prio: 'Inovacijos ir pažangiausios paslaugos', w: { quality: 1.1, coverage: 0.6, tech: 2.0, brand: 0.8, satisfaction: 0.7, variety: 1.4, service: 0.5, reputation: 0.5 } }
  ],

  /* ---------- fiktyvios šalies „Signalijos“ regionai ---------- */
  regions: [
    { id: 'sostine', name: 'Sostinė Aukštamiestis', type: 'Sostinė', pop: 0.27, urban: true, income: 1.2, cost: 1.0, startCov: 60, x: 52, y: 46 },
    { id: 'uostas', name: 'Uostamiestis', type: 'Didelis miestas', pop: 0.14, urban: true, income: 1.05, cost: 1.0, startCov: 50, x: 12, y: 40 },
    { id: 'pramone', name: 'Pramonės kraštas', type: 'Pramoninis regionas', pop: 0.12, urban: true, income: 1.0, cost: 1.1, startCov: 40, x: 70, y: 24 },
    { id: 'pajuris', name: 'Gintaro pajūris', type: 'Turistinis regionas', pop: 0.08, urban: false, income: 1.0, cost: 1.2, startCov: 30, x: 14, y: 70 },
    { id: 'miesteliai', name: 'Vidurio miesteliai', type: 'Mažesni miestai', pop: 0.16, urban: true, income: 0.9, cost: 1.15, startCov: 30, x: 36, y: 22 },
    { id: 'lygumos', name: 'Derlingosios lygumos', type: 'Kaimo vietovės', pop: 0.15, urban: false, income: 0.8, cost: 1.35, startCov: 15, x: 36, y: 70 },
    { id: 'giria', name: 'Girių kraštas', type: 'Sunkiai pasiekiama teritorija', pop: 0.08, urban: false, income: 0.75, cost: 2.0, startCov: 5, x: 78, y: 68 }
  ],

  /* ---------- vaidmenys ---------- */
  roles: [
    { id: 'ceo', name: 'Generalinis direktorius', short: 'CEO', room: 'Valdymo centras', icon: 'crown',
      about: 'Nustatai strategiją, tvirtini arba atmeti pasiūlymus, skirstai biudžetą, sprendi dėl krizių, įsigijimų ir finansavimo. Be tavo patvirtinimo niekas neįvyksta, bet tu negali patvirtinti išlaidų, kurioms nėra pinigų.' },
    { id: 'cmo', name: 'Marketingo vadovas', short: 'CMO', room: 'Kūrybinė agentūra', icon: 'mega',
      about: 'Kuri prekės ženklo žinomumą ir reputaciją. Renkiesi reklamos priemonę, auditoriją, žinutę ir sumą. Atmink: dvigubai daugiau pinigų nereiškia dvigubai daugiau klientų.' },
    { id: 'cso', name: 'Pardavimų vadovas', short: 'CSO', room: 'Pardavimų centras', icon: 'tag',
      about: 'Atsakai už kainas, planus, nuolaidas ir klientų išlaikymą. Mažesnė kaina pritraukia klientų, bet mažina pelną iš kiekvieno. Stebėk konkurentų kainas.' },
    { id: 'cto', name: 'Technologijų ir plėtros vadovas', short: 'CTO', room: 'Technologijų laboratorija', icon: 'tower',
      about: 'Stati bokštus, diegi 2G–5G, šviesolaidį, duomenų centrus, dalyvauji dažnių aukcionuose. Infrastruktūra atsiperka lėtai, bet be jos įmonė pasensta.' },
    { id: 'cfo', name: 'Finansų vadovas', short: 'CFO', room: 'Finansų terminalas', icon: 'chart',
      about: 'Matai visas finansines ataskaitas. Siūlai paskolas, rezervą, sąnaudų mažinimą, vertini kitų pasiūlymus ir perspėji vadovą apie pinigų trūkumą.' }
  ],

  strategies: [
    { id: 'kaina', name: 'Kainų lyderis', about: 'Pigiausias operatorius, daug klientų, maža marža.' },
    { id: 'premium', name: 'Premium kokybė', about: 'Aukšta kokybė ir aukštesnė kaina.' },
    { id: 'tech', name: 'Technologijų pionierius', about: 'Pirmi diegiame naujas technologijas.' },
    { id: 'regionai', name: 'Visos šalies ryšys', about: 'Plati aprėptis regionuose.' },
    { id: 'jaunimas', name: 'Jaunimo prekės ženklas', about: 'Stiprus prekės ženklas ir internetas.' },
    { id: 'balansas', name: 'Subalansuotas augimas', about: 'Po truputį visur, saugūs finansai.' }
  ],

  /* ---------- veiksmai (pasiūlymai) ----------
     kind: opex – sąnaudos šiais metais; capex – ilgalaikis turtas; fin – finansavimas; price – kaina; plan – nuolatinis planas.
     amount: [min, max, žingsnis, numatyta] – kai sumą pasirenka žaidėjas. cost – fiksuota kaina (dauginama iš techCost, jei tech: true).
     delay: 0 – veikia jau šiais metais, 1 – nuo kitų metų, 2 – po dvejų metų. */
  actions: [
    // ---------- Marketingas ----------
    { id: 'm_tv', role: 'cmo', era: 1, kind: 'opex', name: 'Televizijos reklama', amount: [200000, 3000000, 100000, 600000], delay: 0, ch: 'tv',
      problem: 'Mažas prekės ženklo žinomumas visoje šalyje.', risk: 'Brangu; jei visi reklamuojasi, efektas mažesnis.', concept: 'nekainine' },
    { id: 'm_radio', role: 'cmo', era: 1, kind: 'opex', name: 'Radijo reklama', amount: [100000, 1500000, 50000, 300000], delay: 0, ch: 'radio',
      problem: 'Reikia pasiekti vyresnius ir regionų klientus pigiau.', risk: 'Mažesnis poveikis jaunimui.', concept: 'ribine-graza' },
    { id: 'm_outdoor', role: 'cmo', era: 1, kind: 'opex', name: 'Lauko reklama', amount: [100000, 1500000, 50000, 300000], delay: 0, ch: 'outdoor',
      problem: 'Reikia matomumo miestuose.', risk: 'Beveik neveikia kaime.', concept: 'nekainine' },
    { id: 'm_press', role: 'cmo', era: 1, kind: 'opex', name: 'Reklama spaudoje', amount: [100000, 1000000, 50000, 200000], delay: 0, ch: 'press',
      problem: 'Verslo ir vyresnių klientų pasitikėjimas.', risk: 'Vėlesnėse epochose spauda praranda skaitytojus.', concept: 'nekainine' },
    { id: 'm_sponsor', role: 'cmo', era: 2, kind: 'opex', name: 'Sporto komandos rėmimas', amount: [300000, 2000000, 100000, 500000], delay: 0, ch: 'sponsor',
      problem: 'Silpnas prekės ženklo įvaizdis ir reputacija.', risk: 'Klientų atsiranda lėčiau nei iš tiesioginės reklamos.', concept: 'diferenciacija' },
    { id: 'm_events', role: 'cmo', era: 1, kind: 'opex', name: 'Renginių organizavimas', amount: [100000, 1000000, 50000, 250000], delay: 0, ch: 'events',
      problem: 'Reikia artimesnio ryšio su klientais.', risk: 'Mažas mastas.', concept: 'lojalumas' },
    { id: 'm_social', role: 'cmo', era: 5, kind: 'opex', name: 'Socialinių tinklų reklama', amount: [100000, 2000000, 50000, 400000], delay: 0, ch: 'social',
      problem: 'Jaunimas nežiūri televizijos.', risk: 'Mažesnis poveikis vyresniems.', concept: 'nekainine' },
    { id: 'm_influencer', role: 'cmo', era: 6, kind: 'opex', name: 'Nuomonės formuotojų kampanija', amount: [150000, 1500000, 50000, 400000], delay: 0, ch: 'influencer',
      problem: 'Reikia jaunimo dėmesio ir „mados“.', risk: 'Jei paslauga prasta, nusivylimas pasklinda greitai.', concept: 'nekainine' },
    { id: 'm_rebrand', role: 'cmo', era: 3, kind: 'opex', name: 'Prekės ženklo atnaujinimas', cost: 1200000, delay: 0, ch: 'rebrand', once: true,
      problem: 'Prekės ženklas atrodo pasenęs.', risk: 'Brangu, poveikis trunka kelerius metus.', concept: 'diferenciacija' },
    { id: 'm_loyalty', role: 'cmo', era: 3, kind: 'plan', name: 'Lojalumo programa', cost: 800000, delay: 0, flag: 'loyalty',
      problem: 'Per daug klientų pereina pas konkurentus.', risk: 'Kasmet kainuoja 2,5 € už klientą.', concept: 'lojalumas' },
    { id: 'm_repair', role: 'cmo', era: 1, kind: 'opex', name: 'Reputacijos atkūrimo kampanija', amount: [200000, 1500000, 100000, 400000], delay: 0, ch: 'repair',
      problem: 'Nukentėjo įmonės reputacija.', risk: 'Neveiks, jei problema (pvz., prasta kokybė) neišspręsta.', concept: 'reputacija' },
    { id: 'm_green', role: 'cmo', era: 5, kind: 'opex', name: 'Atsakingo verslo komunikacija', amount: [100000, 1000000, 50000, 300000], delay: 0, ch: 'green',
      problem: 'Klientai vertina atsakingas įmones.', risk: 'Jei tvarumo rodiklis žemas, tai bus „žaliasis smegenų plovimas“ ir reputacija kris.', concept: 'reputacija' },

    // ---------- Pardavimai ----------
    { id: 's_price', role: 'cso', era: 1, kind: 'price', name: 'Keisti bazinę kainą', delay: 0,
      problem: 'Kaina per didelė (klientai išeina) arba per maža (mažas pelnas).', risk: 'Konkurentai gali atsakyti tuo pačiu – kainų karas.', concept: 'elastingumas' },
    { id: 's_discount', role: 'cso', era: 1, kind: 'opex', name: 'Nuolaida naujiems klientams', pct: [5, 30, 5, 15], delay: 0,
      problem: 'Reikia greitai pritraukti naujų klientų.', risk: 'Naujieji klientai šiais metais moka mažiau.', concept: 'kainine' },
    { id: 's_contracts', role: 'cso', era: 2, kind: 'plan', name: 'Ilgalaikės sutartys (24 mėn.)', cost: 300000, delay: 0, flag: 'contracts',
      problem: 'Didelis klientų praradimas.', risk: 'Klientai moka truputį mažiau.', concept: 'barjerai' },
    { id: 's_student', role: 'cso', era: 1, kind: 'plan', name: 'Planas studentams ir jaunimui', cost: 400000, delay: 0, flag: 'student',
      problem: 'Jaunimas renkasi konkurentus.', risk: 'Mažesnės pajamos iš jaunimo.', concept: 'diferenciacija' },
    { id: 's_family', role: 'cso', era: 2, kind: 'plan', name: 'Šeimos planas', cost: 500000, delay: 0, flag: 'family',
      problem: 'Šeimos nori kelių numerių vienoje sutartyje.', risk: 'Reikia patikimo tinklo.', concept: 'diferenciacija' },
    { id: 's_business', role: 'cso', era: 1, kind: 'plan', name: 'Verslo klientų planas', cost: 600000, delay: 0, flag: 'business',
      problem: 'Verslas nori patikimumo ir aptarnavimo.', risk: 'Verslas reiklus kokybei.', concept: 'diferenciacija' },
    { id: 's_prepaid', role: 'cso', era: 3, kind: 'plan', name: 'Išankstinio mokėjimo kortelės', cost: 400000, delay: 0, flag: 'prepaid',
      problem: 'Taupūs ir vyresni klientai nenori sutarčių.', risk: 'Mažesnė vidutinė pajamų suma iš kliento.', concept: 'kainine' },
    { id: 's_premium', role: 'cso', era: 4, kind: 'plan', name: 'Premium paslaugos', cost: 700000, delay: 0, flag: 'premium',
      problem: 'Premium klientai nori daugiau ir sutinka mokėti.', risk: 'Be geros kokybės neveiks.', concept: 'diferenciacija' },
    { id: 's_trial', role: 'cso', era: 4, kind: 'opex', name: 'Nemokamas bandomasis mėnuo', cost: 500000, delay: 0,
      problem: 'Klientai bijo keisti operatorių.', risk: 'Kaina be garantijos.', concept: 'barjerai' },
    { id: 's_phone', role: 'cso', era: 5, kind: 'plan', name: 'Telefonai kartu su planu', cost: 900000, delay: 0, flag: 'phone',
      problem: 'Klientai nori išmaniojo telefono iškart.', risk: 'Įrenginių pardavimo marža maža.', concept: 'diferenciacija' },
    { id: 's_bundle', role: 'cso', era: 6, kind: 'plan', name: 'Paslaugų paketas (TV + internetas + mobilusis)', cost: 800000, delay: 0, flag: 'bundle', needs: ['fiber'],
      problem: 'Šeimos nori visko viename.', risk: 'Reikia šviesolaidžio.', concept: 'diferenciacija' },
    { id: 's_service', role: 'cso', era: 1, kind: 'opex', name: 'Investuoti į klientų aptarnavimą', amount: [100000, 2000000, 100000, 400000], delay: 0,
      problem: 'Klientai skundžiasi aptarnavimu.', risk: 'Kasmetinės sąnaudos auga.', concept: 'nekainine' },
    { id: 's_stores', role: 'cso', era: 1, kind: 'capex', name: 'Atidaryti salonų tinklą regione', cost: 600000, delay: 0, region: true,
      problem: 'Klientai neturi kur ateiti pasikonsultuoti.', risk: 'Fizinės parduotuvės brangios.', concept: 'nekainine' },
    { id: 's_ecom', role: 'cso', era: 5, kind: 'capex', name: 'Elektroninė parduotuvė ir savitarna', cost: 700000, delay: 0, flag: 'ecom', once: true,
      problem: 'Aptarnavimas brangus, jaunimas nori visko telefone.', risk: 'Vyresniems sunkiau.', concept: 'masto' },

    // ---------- Technologijos ----------
    { id: 't_tower', role: 'cto', era: 1, kind: 'capex', name: 'Statyti ryšio bokštus regione', cost: 1500000, delay: 0, region: true, tech: true,
      problem: 'Regione silpnas ryšys, trūksta tinklo pajėgumų.', risk: 'Atsiperka per kelerius metus.', concept: 'barjerai' },
    { id: 't_modern', role: 'cto', era: 1, kind: 'capex', name: 'Modernizuoti tinklą', cost: 2000000, delay: 0, tech: true,
      problem: 'Kokybė prastėja, tinklas perkrautas.', risk: 'Kasmet didėja priežiūros sąnaudos.', concept: 'ribine-graza' },
    { id: 't_rnd', role: 'cto', era: 1, kind: 'opex', name: 'Technologijų tyrimai', amount: [300000, 3000000, 100000, 800000], delay: 2,
      problem: 'Naujos technologijos brangios.', risk: 'Nauda tik po dvejų metų.', concept: 'alternatyvieji' },
    { id: 't_gen2', role: 'cto', era: 1, kind: 'capex', name: 'Diegti 2G (GSM) ir SMS', cost: 2600000, delay: 1, gen: 2, tech: true,
      problem: 'Analoginis ryšys pasenęs.', risk: 'Veiks tik nuo kitų metų.', concept: 'technologinis' },
    { id: 't_gen3', role: 'cto', era: 3, kind: 'capex', name: 'Diegti 3G ir mobilųjį internetą', cost: 4800000, delay: 1, gen: 3, tech: true, license: 3,
      problem: 'Klientai nori interneto telefone.', risk: 'Reikia 3G licencijos. Veiks nuo kitų metų.', concept: 'technologinis' },
    { id: 't_gen4', role: 'cto', era: 4, kind: 'capex', name: 'Diegti 4G spartųjį internetą', cost: 7000000, delay: 1, gen: 4, tech: true, license: 4,
      problem: 'Išmaniesiems telefonams reikia greito interneto.', risk: 'Reikia 4G licencijos. Veiks nuo kitų metų.', concept: 'technologinis' },
    { id: 't_gen5', role: 'cto', era: 6, kind: 'capex', name: 'Diegti 5G', cost: 10000000, delay: 1, gen: 5, tech: true, license: 5,
      problem: 'Verslas ir entuziastai nori 5G.', risk: 'Labai brangu. Reikia 5G licencijos.', concept: 'technologinis' },
    { id: 't_fiber', role: 'cto', era: 6, kind: 'capex', name: 'Šviesolaidinis internetas', cost: 6500000, delay: 1, tech: true, flag: 'fiber', once: true,
      problem: 'Šeimos ir verslas nori greito interneto namuose.', risk: 'Didelė investicija.', concept: 'masto' },
    { id: 't_dc', role: 'cto', era: 4, kind: 'capex', name: 'Duomenų centras', cost: 4000000, delay: 1, tech: true, flag: 'dc', once: true,
      problem: 'Verslo klientams reikia patikimų debesijos paslaugų.', risk: 'Atsiperka per verslo klientus.', concept: 'roi' },
    { id: 't_cyber', role: 'cto', era: 3, kind: 'opex', name: 'Kibernetinis saugumas', amount: [100000, 2000000, 100000, 400000], delay: 0,
      problem: 'Įsilaužimų ir duomenų nutekėjimo rizika.', risk: 'Nauda matoma tik tada, kai ataka neįvyksta.', concept: 'rizika' },
    { id: 't_smart', role: 'cto', era: 5, kind: 'capex', name: 'Išmaniosios paslaugos ir programėlės', cost: 2500000, delay: 1, tech: true, flag: 'smart', once: true,
      problem: 'Reikia naujų pajamų šaltinių.', risk: 'Pajamos ateina palaipsniui.', concept: 'diferenciacija' },
    { id: 't_iot', role: 'cto', era: 7, kind: 'capex', name: 'Daiktų interneto paslaugos verslui', cost: 3500000, delay: 1, tech: true, flag: 'iot', once: true, needsGen: 4,
      problem: 'Gamyklos ir miestai nori jungti įrenginius.', risk: 'Reikia bent 4G.', concept: 'diferenciacija' },
    { id: 't_ai', role: 'cto', era: 8, kind: 'capex', name: 'Dirbtinio intelekto automatizacija', cost: 4000000, delay: 0, tech: true, flag: 'ai', once: true,
      problem: 'Veiklos sąnaudos per didelės.', risk: 'Klientai gali nepasitikėti robotais.', concept: 'masto' },
    { id: 't_sat', role: 'cto', era: 8, kind: 'capex', name: 'Palydovinis ryšys', cost: 5000000, delay: 0, tech: true, flag: 'sat', once: true,
      problem: 'Sunkiai pasiekiamose vietose nėra ryšio.', risk: 'Brangu, klientų mažai.', concept: 'technologinis' },
    { id: 't_green', role: 'cto', era: 3, kind: 'capex', name: 'Energiją taupanti infrastruktūra ir atsinaujinanti energija', cost: 1500000, delay: 0,
      problem: 'Didelės elektros sąnaudos.', risk: 'Atsiperka per kelerius metus.', concept: 'roi' },
    { id: 't_inclusion', role: 'cto', era: 2, kind: 'opex', name: 'Skaitmeninės atskirties mažinimas', cost: 600000, delay: 0,
      problem: 'Vyresni ir regionų žmonės atsilieka.', risk: 'Tiesioginės pajamos mažos.', concept: 'reputacija' },
    { id: 't_ewaste', role: 'cto', era: 5, kind: 'opex', name: 'Elektronikos atliekų surinkimas', cost: 400000, delay: 0,
      problem: 'Senų telefonų kalnai kenkia aplinkai.', risk: 'Tiesioginės naudos maža.', concept: 'reputacija' },
    { id: 't_bid', role: 'cto', era: 3, kind: 'bid', name: 'Pasiūlymas dažnių aukcione', amount: [1000000, 15000000, 250000, 3000000], delay: 0,
      problem: 'Be licencijos negalėsime diegti naujos kartos ryšio.', risk: 'Uždaras aukcionas: per mažai – liksi be licencijos, per daug – permokėsi.', concept: 'alternatyvieji' },
    { id: 't_license', role: 'cto', era: 3, kind: 'capex', name: 'Pirkti papildomą dažnių bloką', delay: 0,
      problem: 'Pralaimėjome aukcioną, bet licencijos reikia.', risk: 'Kainuoja 1,5 karto daugiau nei mažiausias laimėjęs pasiūlymas.', concept: 'barjerai' },

    // ---------- Finansai ----------
    { id: 'f_loan', role: 'cfo', era: 1, kind: 'fin', name: 'Imti paskolą', amount: [1000000, 20000000, 500000, 3000000], delay: 0,
      problem: 'Trūksta pinigų investicijoms.', risk: 'Palūkanos mažina pelną, skolą reikės grąžinti.', concept: 'likvidumas' },
    { id: 'f_repay', role: 'cfo', era: 1, kind: 'fin', name: 'Grąžinti paskolą', amount: [500000, 20000000, 500000, 2000000], delay: 0,
      problem: 'Palūkanos mažina pelną.', risk: 'Sumažės pinigų rezervas.', concept: 'likvidumas' },
    { id: 'f_deposit', role: 'cfo', era: 1, kind: 'fin', name: 'Investuoti į mažos rizikos obligacijas', amount: [500000, 20000000, 500000, 2000000], delay: 0,
      problem: 'Laisvi pinigai neuždirba.', risk: 'Šie pinigai nebus naudojami verslui.', concept: 'alternatyvieji' },
    { id: 'f_withdraw', role: 'cfo', era: 1, kind: 'fin', name: 'Atsiimti investicijas', amount: [500000, 20000000, 500000, 2000000], delay: 0,
      problem: 'Reikia pinigų verslui.', risk: 'Neliks palūkanų pajamų.', concept: 'likvidumas' },
    { id: 'f_costcut', role: 'cfo', era: 1, kind: 'opex', name: 'Mažinti veiklos sąnaudas', pct: [5, 20, 5, 10], cost: 0, delay: 0,
      problem: 'Sąnaudos auga sparčiau nei pajamos.', risk: 'Nukentės aptarnavimas ir klientų pasitenkinimas.', concept: 'masto' },
    { id: 'f_sell', role: 'cfo', era: 2, kind: 'fin', name: 'Parduoti dalį infrastruktūros', pct: [10, 40, 10, 20], delay: 0,
      problem: 'Gresia pinigų trūkumas.', risk: 'Parduodama 70 % vertės, mažėja aprėptis ir pajėgumai.', concept: 'likvidumas' },

    // ---------- Vadovas ----------
    { id: 'c_mvno', role: 'ceo', era: 5, kind: 'fin', name: 'Tapti virtualiu operatoriumi (MVNO)', cost: 0, delay: 0, once: true,
      problem: 'Savas tinklas per brangus – galima nuomotis kito operatoriaus tinklą.', risk: 'Parduodama 80 % infrastruktūros (už 70 % vertės), tinklo savininkui mokama 30 % pajamų.', concept: 'barjerai' },
    { id: 'c_joint', role: 'ceo', era: 2, kind: 'capex', name: 'Bendras bokštų projektas Girių krašte (teisėtas)', cost: 1600000, delay: 0, partner: true,
      problem: 'Sunkiai pasiekiamame regione bokštą statyti vienam per brangu.', risk: 'Reikia partnerio sutikimo ir Konkurencijos tarybos peržiūros.', concept: 'teisetas' }
  ],

  /* ---------- reklamos kanalai: efektyvumas pagal epochą ir segmentus ---------- */
  channels: {
    tv:         { eff: [1, 1, 1.05, 1.05, 0.95, 0.85, 0.75, 0.7], seg: { taupus: 1, jaunimas: 0.7, seimos: 1.2, verslas: 0.6, premium: 0.8, senjorai: 1.3, regionai: 1, entuziastai: 0.5 } },
    radio:      { eff: [0.8, 0.8, 0.75, 0.7, 0.6, 0.55, 0.5, 0.45], seg: { taupus: 1, jaunimas: 0.5, seimos: 0.9, verslas: 0.7, premium: 0.5, senjorai: 1.4, regionai: 1.4, entuziastai: 0.3 } },
    outdoor:    { eff: [0.7, 0.75, 0.8, 0.8, 0.75, 0.7, 0.65, 0.6], seg: { taupus: 0.9, jaunimas: 1, seimos: 0.9, verslas: 0.8, premium: 0.9, senjorai: 0.8, regionai: 0.3, entuziastai: 0.8 } },
    press:      { eff: [0.8, 0.75, 0.7, 0.6, 0.45, 0.35, 0.3, 0.25], seg: { taupus: 0.7, jaunimas: 0.2, seimos: 0.8, verslas: 1.5, premium: 1, senjorai: 1.4, regionai: 0.9, entuziastai: 0.4 } },
    sponsor:    { eff: [0.7, 0.7, 0.75, 0.75, 0.75, 0.75, 0.75, 0.75], seg: { taupus: 0.6, jaunimas: 1.2, seimos: 1, verslas: 0.8, premium: 0.8, senjorai: 0.7, regionai: 0.9, entuziastai: 0.6 }, rep: 3 },
    events:     { eff: [0.6, 0.6, 0.6, 0.6, 0.6, 0.6, 0.6, 0.6], seg: { taupus: 0.6, jaunimas: 1.3, seimos: 1, verslas: 0.8, premium: 0.9, senjorai: 0.6, regionai: 1, entuziastai: 1.1 } },
    social:     { eff: [0, 0, 0, 0, 1.15, 1.25, 1.3, 1.3], seg: { taupus: 0.9, jaunimas: 1.6, seimos: 0.9, verslas: 0.6, premium: 0.9, senjorai: 0.3, regionai: 0.8, entuziastai: 1.5 } },
    influencer: { eff: [0, 0, 0, 0, 0, 1.3, 1.35, 1.3], seg: { taupus: 0.7, jaunimas: 1.9, seimos: 0.6, verslas: 0.2, premium: 0.9, senjorai: 0.1, regionai: 0.6, entuziastai: 1.3 } },
    rebrand:    { eff: [1, 1, 1, 1, 1, 1, 1, 1], seg: { taupus: 0.7, jaunimas: 1.4, seimos: 0.9, verslas: 0.9, premium: 1.2, senjorai: 0.6, regionai: 0.8, entuziastai: 1.2 } },
    repair:     { eff: [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5], seg: { taupus: 1, jaunimas: 1, seimos: 1, verslas: 1, premium: 1, senjorai: 1, regionai: 1, entuziastai: 1 } },
    green:      { eff: [0.4, 0.4, 0.4, 0.4, 0.5, 0.6, 0.7, 0.8], seg: { taupus: 0.6, jaunimas: 1.3, seimos: 1.1, verslas: 1.1, premium: 1.1, senjorai: 0.8, regionai: 0.9, entuziastai: 1 } }
  },
  messages: [
    { id: 'kaina', name: 'Mažos kainos' }, { id: 'kokybe', name: 'Aukšta kokybė' },
    { id: 'tech', name: 'Naujausios technologijos' }, { id: 'apreptis', name: 'Ryšys visur' }
  ],

  /* ---------- planų poveikis segmentams (papildomas naudingumas logit modelyje) ---------- */
  planBonus: {
    student:  { jaunimas: 0.55, entuziastai: 0.15 },
    family:   { seimos: 0.6 },
    business: { verslas: 0.65 },
    prepaid:  { taupus: 0.5, senjorai: 0.35, jaunimas: 0.15 },
    premium:  { premium: 0.6, entuziastai: 0.3 },
    phone:    { jaunimas: 0.35, premium: 0.3, entuziastai: 0.3, seimos: 0.1 },
    bundle:   { seimos: 0.55, senjorai: 0.15, verslas: 0.15 },
    loyalty:  { seimos: 0.1, senjorai: 0.1, verslas: 0.1 },
    contracts:{},
    ecom:     { jaunimas: 0.15, entuziastai: 0.15, senjorai: -0.05 },
    fiber:    { seimos: 0.3, verslas: 0.3, premium: 0.2 },
    dc:       { verslas: 0.35 },
    smart:    { jaunimas: 0.2, entuziastai: 0.3, premium: 0.15 },
    iot:      { verslas: 0.45, entuziastai: 0.2 },
    ai:       { verslas: 0.1, entuziastai: 0.2 },
    sat:      { regionai: 0.2 }
  },
  // Planų ARPU (vidutinių mėnesio pajamų iš kliento) pokytis segmentui
  planArpu: {
    student: { jaunimas: -0.12 }, family: { seimos: 0.05 }, business: { verslas: 0.1 }, prepaid: { taupus: -0.1, senjorai: -0.05 },
    premium: { premium: 0.22, entuziastai: 0.12 }, contracts: { all: -0.06 }
  },
  planUpkeep: 0.012,
  planUpkeepFixed: 350000, // kiekvienas veikiantis planas kasmet kainuoja
  planBonusScale: 0.3,
  networkEffect: 0.3,      // didesnis tinklas – vertingesnis (skambučiai savame tinkle)
  diseconomyCost: 4, // nuolatinio plano administravimas – 1,2 % pajamų per metus

  /* ---------- dažnių aukcionai ---------- */
  // raktas – ryšio karta; era – nuo kurios epochos vyksta aukcionas (pionieriai gali diegti anksčiau nei technologija tampa standartu)
  auctions: { 3: { era: 3, reserve: 1500000 }, 4: { era: 4, reserve: 2500000 }, 5: { era: 6, reserve: 4000000 } },

  /* ---------- atsitiktiniai rinkos įvykiai ---------- */
  events: [
    { id: 'krize', name: 'Ekonominė krizė', icon: 'down', era: [2, 8], p: 0.12, fx: { demand: 0.94, beta: 1.25, exit: 1.4 },
      text: 'Gyventojų pajamos mažėja. Klientai renkasi pigesnius planus, dalis atsisako paslaugų.' },
    { id: 'augimas', name: 'Ekonomikos augimas', icon: 'up', era: [1, 8], p: 0.13, fx: { demand: 1.04, beta: 0.85 },
      text: 'Algos auga – daugėja premium paslaugų paklausa, klientai mažiau jautrūs kainai.' },
    { id: 'infliacija', name: 'Infliacija', icon: 'fire', era: [2, 8], p: 0.10, fx: { cost: 1.08 },
      text: 'Kainos kyla visur: brangsta atlyginimai ir paslaugos. Veiklos sąnaudos auga 8 %.' },
    { id: 'palukanos', name: 'Palūkanų normų augimas', icon: 'bank', era: [2, 8], p: 0.10, fx: { interest: 0.04 },
      text: 'Centrinis bankas didina palūkanas – paskolos brangsta 4 procentiniais punktais.' },
    { id: 'energija', name: 'Energijos krizė', icon: 'bolt', era: [3, 8], p: 0.09, fx: { energy: 1.8 },
      text: 'Elektra brangsta beveik dvigubai. Bokštai ir duomenų centrai kainuoja daugiau.' },
    { id: 'sportas', name: 'Tarptautinis sporto renginys', icon: 'ball', era: [4, 8], p: 0.09, fx: { data: 1.2, segShift: { jaunimas: 1.04 } },
      text: 'Visa šalis žiūri varžybas telefonuose – auga mobiliojo interneto naudojimas.' },
    { id: 'programeles', name: 'Susirašinėjimo programėlių iškilimas', icon: 'chat', era: [5, 6], p: 0.55, fx: { sms: 0.5 },
      text: 'Žmonės rašo programėlėse, o ne SMS. SMS pajamos krenta perpus.' },
    { id: 'taisykles', name: 'Naujos vartotojų teisių taisyklės', icon: 'law', era: [3, 8], p: 0.09, fx: { switching: 1.35 },
      text: 'Pakeisti operatorių galima per vieną dieną išsaugant numerį. Klientai lengviau pereina pas konkurentus.' },
    { id: 'tiekimas', name: 'Tiekimo grandinės sutrikimai', icon: 'box', era: [4, 8], p: 0.09, fx: { techCost: 1.2 },
      text: 'Trūksta mikroschemų – technologinės investicijos šiais metais brangsta 20 %.' },
    { id: 'subsidija', name: 'Valstybės subsidija regionams', icon: 'gift', era: [2, 8], p: 0.11, fx: { regionSubsidy: 0.4 },
      text: 'Valstybė apmoka 40 % bokštų statybos kaimo vietovėse ir Girių krašte.' },
    { id: 'mvno', name: 'Naujas virtualus operatorius', icon: 'ghost', era: [5, 8], p: 0.10, fx: { betaSeg: { taupus: 1.35, jaunimas: 1.15 }, exit: 1.2 },
      text: 'Į rinką įžengė pigus virtualus operatorius. Taupūs klientai tampa dar jautresni kainai.' },
    { id: 'influenceriai', name: 'Nuomonės formuotojų tendencija', icon: 'star', era: [6, 8], p: 0.10, fx: { wSeg: { jaunimas: { brand: 1.3, tech: 1.2 } } },
      text: 'Jaunimui dar svarbiau tampa prekės ženklo „madingumas“ ir technologijos.' },
    { id: 'ai_proveris', name: 'Dirbtinio intelekto proveržis', icon: 'brain', era: [7, 8], p: 0.20, fx: { aiBoost: 1 },
      text: 'DI įrankiai pigsta. Automatizacija ir išmaniosios paslaugos duoda daugiau naudos.' },
    { id: 'smartphones', name: 'Išmaniųjų telefonų populiarėjimas', icon: 'phone', era: [5, 5], p: 0.6, fx: { data: 1.15, wAll: { tech: 1.1 } },
      text: 'Kiekvienas nori išmaniojo telefono – mobiliojo interneto paklausa šokteli.' }
  ],
  // Individualūs įmonių įvykiai: tikimybė priklauso nuo įmonės sprendimų.
  companyEvents: [
    { id: 'kiber', name: 'Kibernetinė ataka', era: 3, text: 'Įsilaužėliai sutrikdė tinklą. Nuostoliai ir reputacijos smūgis.' },
    { id: 'gedimas', name: 'Ryšio tinklo gedimas', era: 1, text: 'Perkrautas ir prastai prižiūrimas tinklas sugedo. Klientai nepatenkinti.' },
    { id: 'nutekejimas', name: 'Klientų duomenų nutekėjimas', era: 5, text: 'Nutekėjo klientų duomenys. Krenta reputacija.' },
    { id: 'audra', name: 'Stipri audra', era: 1, text: 'Audra išvartė bokštus regionuose.' }
  ],

  /* ---------- kartelių simuliacija (tik iš anksto apibrėžti edukaciniai scenarijai) ---------- */
  cartelTypes: [
    { id: 'kainos', name: 'Kainų koordinavimas', offer: 'Siūlome abiem įmonėms nemažinti kainos žemiau sutartos ribos.', fine: 0.10,
      effect: 'Abi įmonės laikosi aukštesnių kainų: trumpam daugiau pelno, vartotojai permoka.' },
    { id: 'pasidalijimas', name: 'Rinkos pasidalijimas', offer: 'Siūlome pasidalyti segmentus: vieni „nesitaiko“ į kitų klientus.', fine: 0.08,
      effect: 'Mažiau konkurencijos tarp šių įmonių, mažesnis klientų judėjimas.' },
    { id: 'investicijos', name: 'Investicijų ribojimas', offer: 'Siūlome šiais metais abiem nediegti naujos kartos technologijų.', fine: 0.07,
      effect: 'Lėtesnė technologinė pažanga, sutaupomi pinigai – bet klientai gauna prastesnę paslaugą.' },
    { id: 'informacija', name: 'Konfidencialios informacijos mainai', offer: 'Siūlome slapta apsikeisti būsimomis kainomis ir planais.', fine: 0.05,
      effect: 'Įmonės sužino viena kitos planus ir lengviau suderina kainas.' }
  ],

  /* ---------- žodynas ---------- */
  glossary: [
    { id: 'oligopolija', t: 'Oligopolija', d: 'Rinka, kurioje veikia kelios didelės įmonės. Kiekvienos sprendimas paveikia kitas – būtent tai ir yra šis žaidimas.' },
    { id: 'monopolija', t: 'Monopolija', d: 'Rinka, kurioje veikia tik viena įmonė. Ji gali kelti kainas, nes klientai neturi kur pereiti.' },
    { id: 'duopolija', t: 'Duopolija', d: 'Oligopolijos atvejis, kai rinkoje lieka tik dvi įmonės.' },
    { id: 'rinkos-dalis', t: 'Rinkos dalis', d: 'Įmonės klientų skaičius, padalytas iš visų rinkos klientų. Visų įmonių dalių suma – 100 %.' },
    { id: 'koncentracija', t: 'Rinkos koncentracija', d: 'Kiek rinkos kontroliuoja didžiausios įmonės. Matuojama CR2–CR4 ir HHI indeksu (dalių kvadratų suma: 4 po 25 % = 2500, monopolija = 10 000).' },
    { id: 'kartelis', t: 'Kartelis', d: 'Draudžiamas konkurentų susitarimas dėl kainų, rinkos pasidalijimo ar investicijų. Įmonėms naudingas trumpai, vartotojams – žalingas.' },
    { id: 'masto', t: 'Masto ekonomija', d: 'Kai įmonė auga, sąnaudos vienam klientui mažėja (tas pats tinklas aptarnauja daugiau žmonių). Bet per didelė įmonė ima brangiai koordinuotis.' },
    { id: 'kainu-karas', t: 'Kainų karas', d: 'Kai įmonės viena po kitos mažina kainas, kad atimtų klientų. Vartotojai laimi trumpai, įmonių pelnas krenta.' },
    { id: 'kainine', t: 'Kaininė konkurencija', d: 'Konkurencija mažinant kainas.' },
    { id: 'nekainine', t: 'Nekaininė konkurencija', d: 'Konkurencija kokybe, prekės ženklu, aptarnavimu, inovacijomis – ne kaina.' },
    { id: 'elastingumas', t: 'Paklausos elastingumas', d: 'Kiek pasikeičia perkamas kiekis, kai pasikeičia kaina. Taupūs klientai elastingi, premium – ne.' },
    { id: 'alternatyvieji', t: 'Alternatyvieji kaštai', d: 'Ko atsisakai rinkdamasis. Išleidus pinigus bokštams, jų nebelieka reklamai.' },
    { id: 'ribine-graza', t: 'Mažėjanti ribinė grąža', d: 'Kiekvienas papildomai investuotas euras duoda vis mažiau naudos. Dvigubai daugiau reklamos ≠ dvigubai daugiau klientų.' },
    { id: 'roi', t: 'Investicijų grąža (ROI)', d: 'Kiek uždirbai, palyginti su tuo, kiek investavai. ROI = (nauda − kaina) / kaina.' },
    { id: 'pelnas', t: 'Pelnas', d: 'Pajamos minus visos sąnaudos. Didelė apyvarta nereiškia didelio pelno.' },
    { id: 'pajamos', t: 'Pajamos', d: 'Visi pinigai, gauti iš klientų. Paskola nėra pajamos.' },
    { id: 'kapitalas', t: 'Nuosavas kapitalas', d: 'Turtas minus įsipareigojimai. Tai, kas iš tikrųjų priklauso įmonės savininkams.' },
    { id: 'likvidumas', t: 'Likvidumas', d: 'Ar įmonė turi pakankamai pinigų sąskaitoms apmokėti dabar. Pelninga įmonė gali neturėti pinigų!' },
    { id: 'bankrotas', t: 'Bankrotas', d: 'Kai įmonė nebegali vykdyti įsipareigojimų. Žaidime ji restruktūrizuojama ir tęsia veiklą.' },
    { id: 'zaidimu-teorija', t: 'Žaidimų teorija', d: 'Mokslas apie sprendimus, kai tavo rezultatas priklauso nuo kitų sprendimų.' },
    { id: 'kalinio', t: 'Kalinio dilema', d: 'Kiekvienam atskirai naudinga mažinti kainą, bet kai tai padaro visi, visi uždirba mažiau.' },
    { id: 'nash', t: 'Nash pusiausvyra', d: 'Situacija, kai niekam neapsimoka vienam pakeisti savo sprendimo, žinant ką daro kiti – net jei visiems kartu būtų geriau kitaip.' },
    { id: 'barjerai', t: 'Įėjimo į rinką barjerai', d: 'Kas trukdo naujiems konkurentams: brangi infrastruktūra, licencijos, klientų lojalumas, sutartys.' },
    { id: 'technologinis', t: 'Technologinis pranašumas', d: 'Kai įmonė pirma įdiegia naują technologiją ir laikinai pritraukia klientų. Bet pionieriai moka brangiau.' },
    { id: 'lojalumas', t: 'Vartotojų lojalumas', d: 'Klientų noras likti su ta pačia įmone. Mažina klientų praradimą.' },
    { id: 'diferenciacija', t: 'Produktų diferenciacija', d: 'Kai įmonė siūlo kitokią paslaugą (planas studentams, paketai), kad nereikėtų konkuruoti vien kaina.' },
    { id: 'kainu-lyderyste', t: 'Kainų lyderystė', d: 'Kai didžiausia įmonė keičia kainas, o kitos savarankiškai seka. Tai teisėta, jei nėra susitarimo.' },
    { id: 'reputacija', t: 'Reputacija', d: 'Ką visuomenė mano apie įmonę. Krenta po skandalų, baudų ir melagingos reklamos.' },
    { id: 'rizika', t: 'Rizikos valdymas', d: 'Investicijos, kurios sumažina blogų įvykių tikimybę ar žalą (pvz., kibernetinis saugumas).' },
    { id: 'teisetas', t: 'Teisėtas bendradarbiavimas', d: 'Konkurentai gali kartu statyti infrastruktūrą sunkiai pasiekiamose vietose, jei tai nemažina konkurencijos ir leidžia reguliuotojas.' },
    { id: 'atleidimas', t: 'Atleidimo nuo baudų programa', d: 'Pirmas kartelio dalyvis, pranešęs Konkurencijos tarybai, gali išvengti baudos. Todėl karteliai nestabilūs.' },
    { id: 'lauzta', t: 'Laužta paklausos kreivė', d: 'Jei pakelsi kainą vienas, konkurentai nekels ir prarasi daug klientų. Jei sumažinsi, jie sumažins irgi ir laimėsi mažai. Todėl oligopolijose kainos dažnai ilgai nesikeičia.' },
    { id: 'tinklo-efektas', t: 'Tinklo efektas', d: 'Paslauga vertingesnė, kai ja naudojasi daugiau žmonių (pvz., pigesni skambučiai savame tinkle). Dideliems operatoriams lengviau augti dar labiau.' },
    { id: 'keitimo-sanaudos', t: 'Paslaugos keitimo sąnaudos', d: 'Kiek kainuoja ar kiek nepatogu pereiti pas konkurentą (sutartis, numerio keitimas). Ilgalaikės sutartys jas didina.' },
    { id: 'nebylus', t: 'Nebylus koordinavimas', d: 'Kai įmonės be jokio susitarimo, tik stebėdamos viena kitą, pasirenka panašias kainas. Tai nėra kartelis ir savaime nedraudžiama.' },
    { id: 'simetrine', t: 'Simetrinė ir asimetrinė oligopolija', d: 'Simetrinėje įmonės panašaus dydžio, asimetrinėje viena ar kelios gerokai didesnės už kitas.' },
    { id: 'bertrand', t: 'Bertrand modelis', d: 'Kai įmonės parduoda labai panašią paslaugą ir konkuruoja tik kaina, kaina gali nukristi beveik iki sąnaudų. Todėl įmonės stengiasi išsiskirti.' },
    { id: 'stackelberg', t: 'Pirmojo ėjimo pranašumas (Stackelberg)', d: 'Įmonė, kuri pirmoji priima sprendimą (pvz., pirmoji įdiegia 4G), gali užsitikrinti pranašumą, o kiti priversti prisitaikyti.' },
    { id: 'konkurencijos-teise', t: 'Konkurencijos teisė', d: 'Lietuvoje kartelius draudžia Konkurencijos įstatymo 5 straipsnis, ES – SESV 101 straipsnis. Priežiūrą vykdo Konkurencijos taryba. Oligopolija savaime neteisėta nėra – neteisėti karteliai.' },
    { id: 'dominuojanti', t: 'Piktnaudžiavimas dominuojančia padėtimi', d: 'Kai labai didelė įmonė naudojasi savo galia, pvz., nustato nepagrįstai dideles kainas. Draudžiama, nors būti didelei – ne.' },
    { id: 'susijungimai', t: 'Susijungimų kontrolė', d: 'Konkurencijos taryba tikrina, ar dviejų įmonių susijungimas per daug nesumažins konkurencijos, ir gali jį uždrausti.' },
    { id: 'pinigu-srautai', t: 'Pinigų srautai', d: 'Kiek pinigų iš tikrųjų įplaukė ir išmokėta. Investicija į bokštą – pinigų išmoka, bet ne visa – šių metų sąnaudos.' }
  ],

  /* ---------- pasiekimai ---------- */
  achievements: [
    { id: 'lyderis', name: 'Rinkos lyderis', d: 'Didžiausia rinkos dalis.' },
    { id: 'pionierius', name: 'Technologijų pionierius', d: 'Pirmieji įdiegė naujos kartos ryšį.' },
    { id: 'marketingas', name: 'Marketingo genijus', d: 'Daugiausia naujų klientų už reklamos eurą.' },
    { id: 'finansai', name: 'Finansų strategas', d: 'Pelnas, pinigai ir mažai skolos.' },
    { id: 'numyletinis', name: 'Klientų numylėtinis', d: 'Aukščiausias klientų pasitenkinimas.' },
    { id: 'karo', name: 'Kainų karo išgyventojas', d: 'Išgyveno kainų karą su pelnu.' },
    { id: 'feniksas', name: 'Feniksas', d: 'Atsigavo po nuostolingų metų.' },
    { id: 'regionu', name: 'Regionų herojus', d: 'Geriausia aprėptis regionuose.' },
    { id: 'inovacijos', name: 'Inovacijų lyderis', d: 'Daugiausia inovatyvių paslaugų.' },
    { id: 'tvarumas', name: 'Tvarumo lyderis', d: 'Aukščiausias tvarumo rodiklis.' },
    { id: 'efektyvus', name: 'Efektyviausias verslas', d: 'Didžiausia pelno marža.' },
    { id: 'saziningas', name: 'Sąžiningas konkurentas', d: 'Nė karto nedalyvavo kartelyje.' },
    { id: 'komanda', name: 'Komandinio darbo ekspertai', d: 'Pasiūlymus teikė visi komandos nariai.' },
    { id: 'sugrizimas', name: 'Didžiausias sugrįžimas', d: 'Iš paskutinės vietos pakilo į pirmąjį trejetą.' },
    { id: 'nauja-rinka', name: 'Naujos rinkos kūrėjas', d: 'Daug pajamų iš naujų paslaugų.' },
    { id: 'misija', name: 'Misija įvykdyta', d: 'Įvykdė raundo misiją.' }
  ]
};
if (typeof module !== 'undefined') module.exports = RK_DATA;
