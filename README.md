<img src="icon-192.png" width="96" align="right" alt="Sniper Tower icon">

# Sniper Tower

**Play in your browser: https://derresonanzmann.github.io/Sniper-Tower/**

A 3D hide-and-seek stealth game. One player is the shooter in a watchtower. Everyone else crawls through the forest in ghillie suits and tries to reach the tower without being seen. Play solo against bots or online with up to 8 players via invite link.

Version 0.35.0 (prototype)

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
- `grafik.js`: Three.js scene, all models and textures are generated in code
- `logik.js`: rules, world and bots (runs in Node too)
- `ton.js`: sounds, synthesised with Web Audio
- `lib/`: [three.js](https://threejs.org) (MIT) and [PeerJS](https://peerjs.com) (MIT)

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
