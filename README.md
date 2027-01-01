<img src="icon-192.png" width="96" align="right" alt="Sniper Tower icon">

# Sniper Tower

**Play in your browser: https://derresonanzmann.github.io/Sniper-Tower/**

A 3D hide-and-seek stealth game. One player is the shooter in a watchtower. Everyone else crawls through the forest in ghillie suits and tries to reach the tower without being seen. Play solo against bots or online with up to 24 players via invite link.

Version 0.57.0

![The sniper's view from the tower](bilder/sniper.jpg)

| Through the scope | Crawling in a ghillie suit |
| --- | --- |
| ![Scope view at 8x zoom](bilder/scope.jpg) | ![A sneaker hiding in the grass](bilder/sneaker.jpg) |

| Spectating: the sniper's field of view in yellow | The locker |
| --- | --- |
| ![Spectator view with the sniper's view cone](bilder/spectator.jpg) | ![Locker with suit colours and decorations](bilder/locker.jpg) |

## How a match works

1. **Lobby.** The sniper is drawn at random.
2. **Start point.** Sneakers pick a free start point in the outer zone on the 3D map and see where their team starts. The sniper is blind.
3. **Hide (15 s).** Sneakers crawl and hide. Each round they may advance one zone.
4. **Search (30 s, 5 shots).** The sniper looks through the scope. Every hit is a kill. Sneakers lie still.
5. **Final.** When a sneaker reaches the last zone, the sniper is warned and gets only 10 seconds. If a sneaker survives there, the sneakers win.

The sniper wins by finding everyone, or when nobody has reached the tower after 8 rounds.

## Progression and lobby

Every finished match gives XP (40 plus 10 per point) and levels up through 21 ranks from Private to General (stored locally). Lobby codes are MGRS-style grid coordinates such as `32U NB 48 21`. Anyone can volunteer as sniper; the draw is among the volunteers and the previous sniper sits out. In Operation the three squads use three landing points 120° apart (random every match); tapping a landing point picks the squad, and squads fast-rope from the transport helicopter. Until the squads are dropped the sniper can pick up and re-place mines, watched areas, sensors and spotlights.

## Third mode: Spotter (co-op)

Sniper and spotter lie on a hillside about 450 m from the tower and protect it against bot squads (same flow as Operation, without mortar, patrols and helicopter; steppe map, targets at 300–600 m, scope 3×/11×/27×, real muzzle velocities with drag). The sniper no longer gets automatic highlights and has to dial **elevation** and **windage** clicks on the scope (arrow keys); bullets drop and drift with the wind. The spotter looks through binoculars, marks targets (fire button) and reads range, wind and the firing solution to the sniper, then calls corrections from the last impact. Without a second human a radio spotter calls targets and the sniper sees the solution himself. Game-scale ballistics: 1 click = 1 mrad, muzzle velocity depends on the rifle.

## Credits for third-party assets

- Helicopter model: "Rescue Helicopter (low poly)" by blueskinrulez (https://sketchfab.com/models/0c4d0167c739469a992b5dab8fde510f), via OpenGameArt (https://opengameart.org/content/rescue-helicopter-low-poly), licence CC-BY 4.0. Recoloured olive for this game.

## Map: Abandoned village

A fifth map built from assets of my own asset builder ("Bauapp"): twelve different decayed houses (farmhouse, farm with annex, smithy, village shop, burnt-out house, barn, tenement, corner house, manor, bakery, office, forest hut) plus oaks, birches, maples, pines, spruces, shrubs, dead trees, deadwood, stumps, ferns and tall grass. Everything is baked (one mesh and one material per asset, with LODs). Houses are solid: nobody can enter them, and they block the sniper's line of sight. The web build uses 1K textures (512 on phones); the 2K masters are not part of the repository.

## Second mode: Operation

The host can switch the lobby to **Operation**. It keeps the idea (one sniper in the tower, everyone else has to get there) but runs in real time instead of rounds, so the attackers always have something to do.

- **Preparation (75 s):** the sniper places mines, red areas, spotlights and picks two perks. The attackers pick a squad and a start point.
- **Recon squad:** lies still at observation posts, which reveals mines and sensors, then marks the antenna site on the shared tablet map and radios the bearing.
- **Signals squad:** carries the antenna, builds it at the marked spot and aligns it to that bearing. A standing antenna jams the sniper's gadgets and releases smoke grenades.
- **Assault squad:** clears mines, lays smoke, cuts the wire around the tower and is the only squad that can take the flag. The flag only opens once posts and antenna are done.
- **Hits:** a hit wounds; a comrade lying next to you for 8 s patches you up. Otherwise you return with the next reinforcement wave (every 60 s) while the pool lasts.
- **Sniper:** 6 rounds per attacker (20 to 100). Perks: no-go quarter, motion sensors, barbed wire, thermal, spotter, hardened gear. Three hits earn a flare, five a drone. A shot at the antenna knocks it out of alignment.
- **Bots** play every role: they work through their squad's tasks, move when the sniper looks elsewhere, wait for smoke and help the wounded.

- **Every member counts:** each squad member carries a part and has an own share of every task; squads parachute in together, at least 40 m apart.
- **Sniper support:** a command map for mortar fire (2 missions of 12 shells in salvos of 3 on up to 4 targets you place, inaccurate), two patrol vehicles with four soldiers each and one helicopter with a searchlight. Patrols that find a body raise the alarm.
- **Attackers' tools:** suppressed pistol and knife against patrols, two smoke grenades each, a jammer at the antenna (searchlights, radio, locating patrols) and a medic transport for a squad that is completely down.
- **End:** the assault squad has to hold the ladder for 10 seconds to take out the sniper. Afterwards everyone watches the whole mission as a time lapse.
- **Terrain:** every Operation match grows a different forest from a new seed.

Keys in Operation (`F1` opens the guide): `T` tablet (the sniper gets the command map), `F`/left click pistol, `C` knife, `Space` (hold) get up and run, `X` smoke, `H` send the bearing, `Q`/`E` turn the antenna when you are next to it; sniper: `V` thermal, `B` flare, `N` drone.

## Rules worth knowing

- **Crawling:** slow is silent and leaves no trail. Fast is loud and leaves a trail in the grass.
- **Branches:** crawling through a bush snaps a branch. The blind sniper hears the direction on his compass.
- **Watched area:** from round 2 the sniper marks a 45° wedge. Anyone still inside when the timer ends is exposed, gets a red outline and may get up and sprint until they are out.
- **Lens flare:** the scope glints at the tower when the sniper looks your way.
- **Spectating:** eliminated players get a free-fly camera and see the sniper's field of view in yellow.

## Points

| Event | Points |
| --- | --- |
| Sniper: each hit | 5 |
| Sneaker: each zone survived | 2 |
| Sneaker: first in the last zone | 5 |

Spend points in the **locker** (suit colours, grass and branches) and at the **weapon table** (camo, muzzle, scope, charm). They are saved in your browser.

## Controls

| | Keyboard and mouse | Controller | Touch |
| --- | --- | --- | --- |
| Crawl | WASD | Left stick | Left half of the screen |
| Look | Mouse | Right stick | Drag |
| Crawl faster | Shift | RB | Button |
| Ready | Enter | Start | Button |
| Fire | Left click or Space | RT | Button |
| Scope zoom | Wheel or Q | LT | Button |
| Camera zoom | Wheel, + and − | | + and − buttons |
| Spectator camera | Mouse look, WASD fly, Space up, C down, Shift fast | Sticks | Left half fly, right half look |

## Languages

German and English, switchable in the menu.

## Tech

Plain JavaScript modules, no build step.

- `index.html`, `spiel.js`: page, UI, input, network
- `grafik.js`: Three.js scene, ground shader, grass, light and weather
- `spurfeld.js`: crawl trails as one GPU texture (depth, flattened grass, direction), shared by ground and grass
- `ghillie.js`: suit shader that samples the terrain colour around the wearer, and the fibre layer
- `requisiten.js`: modelled gear (bolt cutter, radio, mast, crates, mines, sandbags and so on), one mesh and one material each
- `natur.js`, `basis.js`, `opgrafik.js`: plants, village, airfield, Operation vehicles and gear
- `qualitaet.js`: graphics profiles and the resolution controller (no dependencies, tested in Node with `node test/regler.mjs`)
- `ktx.js`: loads compressed KTX2 textures on phones and falls back to WebP
- `logik.js`: rules, world and bots (runs in Node too)
- `ton.js`: sounds, synthesised with Web Audio
- `lib/`: [three.js](https://threejs.org) (MIT) (including its KTX2 loader and the Basis Universal transcoder, Apache 2.0), [ktx-parse](https://github.com/donmccurdy/KTX-Parse) (MIT), [zstddec](https://github.com/donmccurdy/zstddec) (MIT) and [PeerJS](https://peerjs.com) (MIT)

### Graphics profiles

Automatic, Performance, Balanced, Quality and Ultra change texture size, shadow size, resolution range, detail distance and post-processing. They never change the number of grass blades, bushes, trees, smoke or the camouflage values, so a low profile gives no advantage.

Automatic measures frame times in one-second windows and adapts the resolution. It lowers it after two bad windows and raises it only after six good ones. It can be switched off under Settings → Advanced.

Run locally with any static server, for example `python3 -m http.server`. `node test/sim.mjs` simulates full matches with bots.

Online play connects players directly through PeerJS. The player who opens the lobby is the host and has to stay in the game.

The **server browser** lists public lobbies. Hosts announce their lobby in a small Supabase table (`st_lobbys`) through three database functions; the table itself is not directly readable or writable.

## Assets

- Forest: trees, bushes, grass, ferns, rocks, stumps, logs, ground, bark and sky are built from [Poly Haven](https://polyhaven.com) assets (CC0): Pine Forest collection (fir and pine saplings, grass, fern, rock moss sets, tree stumps, dead tree trunk, dry branches, nettle, shrub), the textures Forest Ground 04 and Pine Bark, and the sky Kloofendal 48d Partly Cloudy (Pure Sky). Reduced and baked for the web.
- Tower marksman and all animations: [Mixamo](https://www.mixamo.com) (Adobe).
- Trees, young firs, shrubs and the deer: models from the owner's own asset builder (the same ones used in his game Emberfolk), with tiles from its texture stack; tower planks and sandbag cloth are Poly Haven textures (CC0) taken from that project.
- Mosin-Nagant model (also used as a stand-in for the Kar98k): "Your average Mosin" by Septh on [OpenGameArt](https://opengameart.org/content/your-average-mosin), CC-BY 3.0, loose parts removed and converted. The AX50 is based on the L118A1 model.
- Rifle shots: real recordings from [The Free Firearm Sound Library](https://opengameart.org/content/the-free-firearm-sound-library) (CC0) – Tikka T3, Springfield 1917, Arisaka, Mosin-Nagant and Savage Model 10 – trimmed and pitched per calibre.
- Ambience (all from OpenGameArt): birds by isaiah658 (CC0), crickets by Ted Kerr (CC0), rain on roof and gutter by Ogrebane (CC0), wind loop based on a recording by Jonathan Shaw (InspectorJ), CC-BY 3.0, storm wind by Flixberry Entertainment, CC-BY 3.0.
- Ghillie suit model and the five rifle models (L118A1, CheyTac M200, Barrett MRAD ELR, Truvelo 20 mm, Snipex Alligator): third-party models supplied by the project owner, converted and optimised for the web. Author and licence credits to be added here.
