# Sniper Tower

Play: https://derresonanzmann.github.io/Sniper-Tower/

Browser game: one shooter in a tower, everyone else crawls through the forest in ghillie suits.
Solo against bots or online with up to 8 players via invite link. Version 0.4.0 (prototype).

- `index.html`, `spiel.js` (client, UI, network), `grafik.js` (Three.js scene), `logik.js` (rules, world, bots), `ton.js` (sounds)
- `lib/`: three.js (MIT) and PeerJS (MIT)
- Tests: `node test/sim.mjs` simulates full matches with bots.
