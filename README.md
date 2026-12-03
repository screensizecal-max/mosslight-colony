# Mosslight Colony

A complete, original colony sim game: land on a wild meadow with four named
settlers, raise cottages, farms, lumber camps, quarries and workshops, keep
everyone fed through four seasons, and grow Mosslight into a thriving colony
by Day 30.

Named colonists walk the settlement doing visible work — Mira the farmer
tends her crops, Bram the lumberjack fells trees, Sella the miner digs stone,
Odo the builder raises walls — carrying each harvest home to the town square.
Food runs short in winter, storms damage buildings, traders pass through, and
new settlers arrive when there is room, food and hope.

Entered in make.fun's **"Make the best colony sim game"** bounty ($100 in USDC).

## Run it

```sh
python3 -m http.server 8080 --directory game
```

Then open <http://localhost:8080> in desktop Chrome and click (or press Enter)
to found your colony.

> Opening `game/index.html` directly with `file://` does not work: the game
> uses ES modules, which browsers block over `file://` for security. Serve
> it over HTTP as above — no build step, no network requests, everything
> is a local file.

## How to play

- **Build:** click a building in the build menu (left, open over the map),
  then click a tile. Farms grow 40% faster on fertile soil. Right-click or
  Esc cancels. Keys 1–8 pick a building.
- **Orders:** click a settler to inspect them, then click a job in the bottom
  bar to reassign them — Farmer, Lumberjack, Miner, Builder or Settler.
- **Inspect:** click any building or tile to see what it is and what it needs.
  Damaged buildings need a builder to repair them.
- **Survive:** each settler eats 1 food a day. Farms, berry bushes and traders
  keep the stores full; hungry settlers weaken and die. New settlers arrive
  when there is housing, food and happiness to spare.
- **Seasons:** every 6 days the season turns — Spring, Summer, Autumn, Winter.
  Crops grow fastest in summer and slowest in winter.
- **Goal:** reach Day 30 with at least 8 settlers and 5 buildings raised —
  mere survival is not thriving. Score is days survived,
  settlers, buildings raised and stores kept. Best score is saved in your
  browser.
- **Controls:** Space pauses, F toggles fast-forward, B hides the build menu,
  M toggles sound.
