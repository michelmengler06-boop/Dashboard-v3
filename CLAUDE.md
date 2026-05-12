# Life OS v3 — Michel Mengler

Dashboard lifestyle gamificata "Hunter System" (Solo Leveling style) + tracker pro per studio, palestra avanzata, cibo, recovery e statistiche.

## Profilo
- **Personaggio**: Michel Mengler · classe Imprenditore · rank iniziale E
- **Locale**: it-CH (svizzero)
- **Scuola**: voti scala 1–6, sufficienza 4, step 0.25
- **Persistenza**: localStorage, chiave `lifeOS:v3`, migration da `life_os_pro_v4/v3/v2` e `lifeOS:v1`

## Stack
- HTML + CSS custom (no framework) + JavaScript vanilla modulare
- PWA installabile (manifest + service worker)
- Nessuna dipendenza esterna a runtime (chart custom SVG)
- Hosting locale: `python3 -m http.server 8765 --directory /Users/michelmengler/dashboard-v3`

## Struttura
```
/
├── index.html
├── styles.css
├── manifest.json
├── sw.js
├── icon.svg
└── js/
    ├── utils.js       # $, $$, date, toast, uid, dom helpers
    ├── state.js       # state shape + load/save/migrate
    ├── character.js   # XP/level/rank/HP/MP/attributi/daily quest/trophy/gold
    ├── score.js       # day score /100, trend 7gg vs 7gg, score chart 14gg
    ├── hero.js        # HUB: hero card + quest + trophy + radar + notebook + score chart
    ├── agenda.js      # CALENDAR: month dots + Eisenhower + eventi 7gg
    ├── studio.js      # STUDIO: Kanban + Pomodoro + voti CH + skill tree
    ├── workout.js     # WORKOUT: schede + range/tempo/partials + delta + line chart
    ├── habits.js      # HABITS: oggi + heatmap + streak + freeze
    ├── vita.js        # LIFE: food + sleep + weight + macro
    ├── stats.js       # STATS: progressione esercizio + radar + improvement log
    ├── backup.js      # export/import JSON + reset
    └── app.js         # init + tabs + visibility + service worker
```

## Tab nav (6)
HUB · AGENDA · STUDIO · PALESTRA · ABITUDINI · VITA

## Sistema XP (chi guadagna cosa)
| Azione                            | XP                | Attr           | Gold |
|-----------------------------------|-------------------|----------------|------|
| Task completata bassa             | 10                | INT            | 5    |
| Task media                        | 25                | INT            | 10   |
| Task alta                         | 50                | INT/DIS        | 20   |
| Eisenhower Q1 (boss)              | 60                | DIS            | 25   |
| Eisenhower Q2 (training)          | 50                | WIS            | 20   |
| Pomodoro completato               | 15                | INT/DIS        | 5    |
| Abitudine spuntata                | 15                | DIS            | 3    |
| Voto registrato (per qualità)     | 5/25/50/80        | INT            | 25/50/100 alti |
| Allenamento terminato             | 50 + 3/set        | STR/VIT        | 30   |
| Set "extra" (partials/drop/etc)   | +5/extra          | STR            | —    |
| Food log entry                    | 3                 | VIT            | —    |
| Check-in sonno+peso               | 5                 | VIT            | —    |
| Nota scritta                      | 5                 | WIS            | —    |
| Daily quest                       | 10–110 (variabile)| variabile      | 5–30 |

## Formula livelli
- `xpForNext(L) = floor(100 * L^1.5)`
- Rank by level: E(1) D(10) C(20) B(35) A(55) S(80) SS(110) SSS(150)
- Ogni level up: +3 a 2 attributi random, HP+10, MP+5

## Trophy tier (auto-unlock)
- **Common** (grigio): prima task / primo workout / prima abitudine / primo voto
- **Rare** (verde): 7g streak / 10 workout / voto ≥ 5 / 10 task
- **Epic** (blu): 30g streak / 50 workout / voto ≥ 5.5 / 100 task / rank D
- **Legendary** (viola): 100g streak / 100 workout / voto = 6 / rank C
- **Mythic** (oro): 365g streak / 500 workout / rank S

## Workout — modello set
```js
{
  id, mode: 'reps'|'time', isRange: bool,
  reps, repMin, repMax,       // se mode=reps
  sec,  secMin, secMax,       // se mode=time
  kg, restMin, restMax,
  done: bool,
  extras: [{ id, type: 'partials'|'drop'|'restpause'|'cluster', reps, kg, note }]
}
```

## Don't
- Niente backend, OAuth, sync cloud
- Niente librerie esterne CDN (Chart.js sostituito con SVG custom)
- Niente meteo (rimosso per scelta utente)
