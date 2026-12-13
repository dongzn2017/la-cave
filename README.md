# LA CAVE — 3D Web Horror Survival

> [Play the published build on GitHub Pages](https://dongzn2017.github.io/la-cave/)

A first-person WebGL survival game built with **Three.js**, with no build step. The manor leads to a 64 × 40 m cellar with timed blackouts, photographed surface materials, and six original animated creatures including a wave boss. The creature archive is available in **FR / 中文 / EN**.

---

## Modes / 游戏模式 / Modes de jeu

1. **Story Mode (3 Days / 故事模式 3 天 / Mode Histoire — 3 Jours)**
   - Explore the manor exterior, fall into the underground cellar, search glowing containers for tools/keys/weapon parts, and unlock the basement exit before the monsters catch you.
   - Dynamic power cycles (**Lit → 2.4s Flicker → Total Blackout → Restore**) across Days 1–3, with escalating monster counts (`2 → 3 → 4`).
2. **Endless Mode (10+ Waves, Starting AK-47 / 无尽模式 10+ 轮开局 AK-47 / Mode Infini)**
   - Start immediately with a full-auto **AK-47** (`30 / 150`, reload with `R`).
   - Survive waves scaling from `5 → 10 → 15 → … → 50` monsters across dynamic blackout cycles.
   - Monsters drop **Ammo**, **Medkits**, and **Flares** on death.
   - **Wave 10 Boss**: Crown Weaver (22 HP), with an option to continue into **Wave 11+** and persistent `localStorage` best wave & best kills records.

The **east service wing** connects the library and crypt via the freight platform, pump hall, and dynamo hall. Its three optional relays can be restored in any order. Each powers local emergency lighting; completing the circuit grants two flares and unlocks a reusable seven-second survey pulse (16-second cooldown). The survey gives priority to a dropped key, then the nearest stocked cache. The grid persists between story days and resets on a new run.

## Monsters / 怪物图鉴

Open **Creature archive / 怪物图鉴** from the title or pause menu, or append `/#specimens` to the server URL. Drag to orbit, zoom with the slider or mouse wheel, and switch between idle and moving poses. The archive uses the same models as live encounters.

[View the six-specimen contact sheet](assets/specimen-lineup.jpg) · [Regenerate the printable plate in a browser](tools/lineup.html)

| Record | Specimen | Distinguishing feature |
| --- | --- | --- |
| LC-01 | Bell Listener · 听钟人 | Split porcelain mask, pleated mantle, asymmetric walk |
| LC-02 | Kiln Hound · 窑背伏行者 | Five overlapping terracotta plates and six articulated feet |
| LC-03 | Well Lantern · 井灯浮灵 | Floating canopy with eight trailing filaments around a luminous core |
| LC-04 | Tide Coil · 潮纹盘鳗 | Thirteen-joint continuous skin; story day 3 or endless wave 2 onward |
| LC-05 | Copper Weaver · 铜纹织蛛 | Ridged carapace, clustered eyes, alternating eight-legged gait |
| LC-06 | Crown Weaver · 冠棘蛛后 | Fourteen crown spines and a distinct silhouette; wave 10 boss |

## Controls / 操作说明 / Commandes

| Key / Input | Action |
| :--- | :--- |
| `W A S D` / `Z Q S D` | Move (physical keys support QWERTY and AZERTY); arrow up/down move, left/right turn |
| `Mouse` | Look around (Pointer Lock) |
| `Shift` | Sprint |
| `C` / `Space` | Hold to crouch / dodge in the movement direction (24 stamina) |
| `E` | Interact / open containers / unlock doors |
| `F` / `T` / `Q` | Enter or leave a wardrobe / toggle flashlight / use a flare |
| `M` / `V` | Open the paused survey map and select a relay waypoint / use the unlocked supply scanner |
| `Right Click` | Aim and focus the flashlight |
| `Left Click` | Fire (hold for AK-47 full-auto in Endless Mode) |
| `R` | Reload AK-47 |
| `P` / `ESC` | Pause & Settings (Sensitivity, Film Grain, Quality High/Med/Low, Language) |

## Local Run / 本地运行

No build tools required. Serve the repository root with any static HTTP server:

```bash
python -m http.server 8000
```

Then open `http://localhost:8000/`.

Touch devices have a movement pad, drag-to-look, and action buttons. The inventory bar also controls reload, torch, flare, and scanner. An optional rig regression check requires Node.js 18+ but no package installation: `node --test tests/specimens.test.cjs`.

## License

Game code and original creature geometry: [MIT](./LICENSE). Included Poly Haven scans: [material credits and CC0 license](assets/materials/CREDITS.md). Interface icons: [Lucide](assets/lucide-LICENSE.txt) and [Feather](assets/feather-LICENSE.txt). No third-party character mesh or reference illustration is included.
