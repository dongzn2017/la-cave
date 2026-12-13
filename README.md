# LA CAVE — 3D Web Horror Survival

> **Play Online (GitHub Pages)**: https://dongzn2017.github.io/la-cave/

A pure-browser 3D first-person horror survival game built with **Three.js** (zero build step, runs directly in any modern WebGL browser). Features a weathered manor intro cinematic, dynamic flickering & total blackout lighting cycles, realistic procedural weathered wall/floor shaders, 24fps camera film grain post-processing, 4 distinct non-human monster archetypes + a Wave 10 Boss, and **FR / 中文 / EN** language switching.

---

## Modes / 游戏模式 / Modes de jeu

1. **Story Mode (3 Days / 故事模式 3 天 / Mode Histoire — 3 Jours)**
   - Explore the manor exterior, fall into the underground cellar, search glowing containers for tools/keys/weapon parts, and unlock the basement exit before the monsters catch you.
   - Dynamic power cycles (**Lit → 2.4s Flicker → Total Blackout → Restore**) across Days 1–3, with escalating monster counts (`2 → 3 → 4`).
2. **Endless Mode (10+ Waves, Starting AK-47 / 无尽模式 10+ 轮开局 AK-47 / Mode Infini)**
   - Start immediately with a full-auto **AK-47** (`30 / 150`, reload with `R`).
   - Survive waves scaling from `5 → 10 → 15 → … → 50` monsters across dynamic blackout cycles.
   - Monsters drop **Ammo**, **Medkits**, and **Flares** on death.
   - **Wave 10 Boss**: Giant Broodmother Spider (`2.1×` scale, 22 HP), with an option to continue into **Wave 11+** and persistent `localStorage` best wave & best kills records.

## Monsters / 怪物图鉴

- **Cave Spider (洞穴蜘蛛 / Araignée)** — 8 articulated procedural legs, skittering ambush hunter.
- **Floor Crawler (多足爬行怪 / Rampant)** — 6-limbed undulating low-profile stalker.
- **Tentacle Wraith (漂浮触手怪 / Spectre)** — 6 writhing tentacles hovering through the dark.
- **Cellar Stalker (地窖潜行者 / Rôdeur)** — Heavy knee-bending bipedal pursuer.
- **Broodmother Spider Boss (母蛛 Boss)** — Wave 10 apex threat in Endless Mode.

## Controls / 操作说明 / Commandes

| Key / Input | Action |
| :--- | :--- |
| `W A S D` / `Z Q S D` / Arrow Keys | Move (supports both QWERTY & AZERTY) |
| `Mouse` | Look around (Pointer Lock) |
| `Shift` | Sprint |
| `C` | Crouch (hide / reduce noise) |
| `E` | Interact / open containers / unlock doors |
| `F` | Toggle Flashlight |
| `Left Click` | Fire (hold for AK-47 full-auto in Endless Mode) |
| `R` | Reload AK-47 |
| `P` / `ESC` | Pause & Settings (Sensitivity, Film Grain, Quality High/Med/Low, Language) |

## Local Run / 本地运行

No build tools required. Serve the repository root with any static HTTP server:

```bash
python -m http.server 8000
```

Then open `http://localhost:8000/`.

## License

MIT License — see [LICENSE](./LICENSE).
