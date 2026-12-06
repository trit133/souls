# Region 3: The Forge Reaches (the Anvil's siege)

Design doc, 2026-12-06. Built on Jonah's approved pitch (2026-12-05); the core doesn't change, this adds the detail.
Follows `docs/region2-design.md`'s structure.

The regime's war foundry was a mile-tall walking forge-cathedral: **Saint Ferrum's Anvil, "the Anvil"**. It forged the
weapons made from the stolen future, on the march. 300 years ago it froze mid-stride in a snow waste. An army has
besieged it ever since; no one told them the war ended. You go from their trenches, up the colossus, inside it, to its
heart.

Palette: **snow white, steel grey, furnace orange**. Very different from region 1 (ruined city) and region 2
(underground).

Rules carried over from regions 1 and 2, unchanged:
- each raid area is carved along a layout graph every raid (mapgraph.js): the layout's **shape** is picked per raid,
  its stops placed as a graph (loops, forks, bridges), each stop its own clearing, the ground settled smooth between
  them (carvedmaps.js);
- the terrain system (terrain.js): terraces, slopes, ladders, falls;
- the raid shape: three shrines, then the way to the area's boss opens, then the region's final area (a final module
  in modules.js's FINAL_MODULES);
- the party rules: three players;
- the drop rates, the gold rates (progress.js's GOLD_RATE / REGION_GOLD) and the gem rules are the ones in the files.

---

## 1. Theme, lore, light and camera

**The Anvil** is the big shape of the whole region: a mile-tall walking forge-cathedral, frozen mid-stride with one
leg raised, head bowed over the snow waste, its furnace doors dark for 300 years. The siege army (the **Vigil**) camped
at its feet three centuries ago and never went home. Their trenches, wire and shell craters ring the colossus like a
moat. The colossus itself is three places: the **leg and hull** outside (the gantries), the **cathedral-forge** inside
(the nave), and the **engine-heart** on its back (the final area).

Light, per area:
- **The Vigil Line** (area 1): white-out daylight, blizzard haze, everything desaturated except the furnace orange
  leaking from the colossus's feet and the red of the siege flares. Snow glows faintly under the pixel render pass.
- **The Gantries** (area 2): open sky above, grey steel, wind-blown snow streaking past; the colossus's hull is dark
  riveted iron with warm furnace seams glowing through the plate.
- **The Foundry Nave** (area 3): the darkest area in the game so far: black iron vaults, molten orange channels,
  steam, sparks. The only light is fire.
- **The Heart** (final): storm sky, lightning, the engine-heart's orange glow from below; the colossus's back is an
  open-air engine deck under snow.

Camera note (top-down): the colossus reads from above as one huge dark mass with a lit seam network (its furnace
channels) — you always know which way is "up the Anvil". Snow is a bright, flat field from above, so the trench lines
and craters read as dark cuts in white; the blizzard is a moving noise layer over the ground, not a fog wall, so the
play area stays readable. Height reads by shadow and by the terrain's edge shading (terrain.js already draws terrace
edges): a fall is always visible as a lit drop. The Heart's arena is open sky, so from above it reads as a lit platform
in a white storm — the tilt in phase 3 shows as the whole platform's shadow shifting.

---

## 2. Gold multiplier and difficulty

**Gold multiplier: 1.7×** (REGION_WORTH.r3 in items.js; progress.js's GOLD_RATE / REGION_GOLD applies it). A raid's
loot is worth 1.7× region 2's at the same effort.

Difficulty: region 3 starts **slightly easier relative to player power than the Crucible** was (players arrive with
region 2's gear), then climbs steeply. Region 2's area 3 was 440–520 regular hp / 950 heavy / hits 40–48 / +20
armour; region 3's area 1 starts a little under that relative to the player's new power, then climbs:

| | Area 1 The Vigil Line | Area 2 The Gantries | Area 3 The Foundry Nave | Final The Heart |
|---|---|---|---|---|
| Regular enemy health | 480–540 | 560–620 | 620–680 | 700–760 |
| Heavy enemy health | 1000 | 1100 | 1200 | 1350 |
| Typical hit | 44–50 | 50–56 | 56–62 | 62–70 |
| Armour / resistance | +22 | +26 | +30 | +34 |
| Loot tops out at | uncommon | rare | epic (chests) | — (no loot, like the Crucible) |

Boss hp follows the same curve. The approach's two elites are at region 2's Crucible-approach level +10%; Saint
Ferrum himself is a touch tougher than the Kilnfather but his phases are more readable (see §6).

---

## 3. Materials, gems and relics

Ten new materials (items.js's rarity ladder: 3 common, 3 uncommon, 2 rare, 1 epic, 1 legendary), all found in the
region's chests, supply crates and drops. The **top item drops in area 2** (The Gantries) come from the **hoard chest**
(the basement chest, like region 2's).

| # | Material | Rarity | Where |
|---|---|---|---|
| 1 | Trench Scrap | common | area 1, everywhere |
| 2 | Frozen Coal | common | area 1, craters and braziers |
| 3 | Bale Wire | common | area 1, barbed wire runs |
| 4 | Hull Plate | uncommon | area 2, the gantries |
| 5 | Slag Bolt | uncommon | area 2, hull seams |
| 6 | Chain Link | uncommon | area 2, the lifts |
| 7 | Forge Glass | rare | area 3, the nave's moulds |
| 8 | Saint Iron | rare | area 3, the Choir's reliquaries |
| 9 | Anvil Heart-Shard | epic | area 2–3 chests (the Gantries' hoard chest and the Nave's reliquary vault) |
| 10 | Ferrum's Last Ingot | legendary | the hoard chest (area 2), 1 per raid |

**Three boss gems** (shaped like each boss's head, not consumed; the three together open the Gem Door to the final
area):
- **Oskarr's Skull-Gem** (Lord-Marshal Oskarr): a marching marshal's skull in iron, one eye a red lens.
- **The Chain-Abbess's Hook-Gem**: her tonsured head bent under a crown of hooks.
- **The Armourer's Visor-Gem**: a smith-priest's helm, visor down, glowing at the breath-holes.

**Two relics** (like region 2's relics: trader-quest artifacts hidden on a raid map, 'recover' quests; flavour
objects, no price, no stat effects):
- **Sergeant Krell's Dented Flask** — hidden in area 1 (The Vigil Line): a mess-tin flask, 300 years of snow in the
  bottom, still sealed. Krell's recover quest.
- **Fat Tobias's Recipe Slate** — hidden in area 3 (The Foundry Nave, the reliquary vault): a slate of camp recipes
  burned into the stone; the only meal the Vigil ever ate that wasn't ration-paste. Tobias's recover quest.

---

## 4. Ground, wall textures and flora

New look tiles (carvedlook.mjs conventions): snow (walkable, bright), packed snow (trench floors), ice (a look only
— glazed bright patches on snow and iron, no gameplay effect), iron plate (hull, gantries), riveted iron (walls),
grating (see-through floors on the gantries), soot (near the nave's furnaces), slag (broken ground), and the
colossus's own dark plate with its lit seam network.

Flora: almost none — it's a snow waste. Instead: frozen dead and gear in the trenches (area 1), wire and sandbag
works, ice-frozen flagons and mess tins; on the gantries, ice-hung chains and frozen pennants; in the nave, hanging
censers and votive racks instead of plants. No neon, no clean sci-fi: everything grimdark, pixel-rendered.

---

## 5. The three areas

Each area: lore quote, look, layout shapes (procedural, per raid), set pieces, boss site, basement, 4 enemies, the new
shrine, 2 old shrines mixed in, and the boss.

### Area 1 — THE VIGIL LINE

> *"Day ninety-one. The wire holds, the line holds. Marshal Oskarr says the Anvil struck its colours at dawn and the
> guns must be silent by noon — but the guns have not answered, and the whistle still goes out at four. Private Aldous
> froze to his post with the order in his hand: no one goes home until the war is won. No one has told him it ended.
> Three hundred years of whistles, and the Anvil stands with its leg raised, mid-stride, saying nothing."*
> — Vigil marching order, nailed to a wire post, 300 years old

Frozen siege trenches at the colossus's feet. Blizzard, barbed wire, shell craters, flares, frozen dead, the giant's
shadow over everything. The colossus's foot is a hill on the horizon; its shadow never moves.

**Layout shapes** (2–4 per area, picked per raid):
- **Trench Zigzag**: the walkable ground is a zigzag trench line with fire-step gaps; craters punch holes in it.
- **Crater Field**: open snow, pocked with craters (terrain dips); the trench is a broken ring around a gun line.
- **No Man's Land Fork**: two trench forks that rejoin at the colossus's foot (a fork that rejoins, mapgraph.js).
- **Siege Camp Horseshoe**: the camp's horseshoe of tents and wire, opening towards the Anvil.

**Set pieces**: a frozen field kitchen (steam still rising from a pot, 300 years on); a chapel of rifles stacked in
the snow; a whistle-corpse with a brass whistle still in its teeth; the colossus's shadow (a permanent dark band
across the map, purely visual).

**Boss site**: the marshal's command trench, a deep dugout at the map's far end, behind wire.

**Basement**: the dugout has a stair down to a flooded shell-charge store — a basement room with one chest and a
narrow ladder back up. The hoard chest is in area 2, not here.

**Enemies (4):**
1. **Frostbitten Conscript** (fodder). Charges in waves on a whistle. *Tell*: the whistle sound + a huddle 2 s before
   a wave. *Counterplay*: break the wave's momentum with a heavy hit or a block-stagger; they part around the fallen.
2. **Mortar Crew** (ranged). Marks circles with flares, then shells them. *Tell*: a red flare pops, the circle
   telegraphs for 1.5 s. *Counterplay*: move out of the marked circle; kill the crew before the second volley.
3. **Wire-Crawler** (assassin). Moves under the snow (only a wake shows), surfaces to hook you and drag you towards
   the wire. *Tell*: the snow wake + a wire-snick sound. *Counterplay*: watch the wake, roll sideways; hit it while
   it's surfaced.
4. **Sapper Brute** (heavy). A gas tank on his back; charges, then the tank bursts in a gas cloud that lingers.
   *Tell*: the tank's hiss + a crouch before the charge. *Counterplay*: don't corner him; kill him at range so the
   burst is away from the lane, or hit him when he's already charging past.

**New shrine — THE BARRAGE.** Three flare posts stand around the shrine. Light all 3 (hold E, 2 s each) to call the
siege guns onto the shrine. Lighting a post marks an impact zone near it (a telegraphed circle, 2 s fuse); the guns
fire the moment the third post is lit, all marked zones at once. A lit post stays lit — the fight is dodging the
volley, not re-lighting. *Party*: any player can light any post; the zones are shared (everyone must dodge the same
shells). Anyone inside a zone when it fires takes heavy damage.

**Old shrines mixed in (2)**, from the classic kinds: the **elite** shrine (an elite and its pack stand round the
shrine — here, a frozen Vigil war-captain and his honour guard) and the **circle** shrine (stand in the ring for 30 s
— here, a platoon must form up on the parade ground and hold the line).

**Boss — LORD-MARSHAL OSKARR.** Still commands the siege from his dugout. *Phase 1* (four attacks):
- **Field Volley**: calls artillery onto lanes — marked circles along the trench, like the Mortar Crew but bigger and
  in a line. Counterplay: read the lane, move along it, not across it.
- **Up the Conscripts**: whistles up Frostbitten Conscript waves (two waves spawn at the wire). Counterplay: hold the
  dugout mouth; the waves funnel.
- **Marshal's Sidearm**: a slow heavy revolver shot at the player furthest away — a long telegraph (the hammer cock
  clicks) then a fast shot. Counterplay: strafe on the click.
- **Wire Snare**: fires a grapple that drags you into the barbed wire (a snare, damage over time until you roll out).
  Counterplay: roll against the pull, or kill the wire-post he fired from.

*Phase 2* (below 50% hp): he climbs into an **iron walking-frame** — a siege exo-frame on stubby legs. The frame
stomps (shockwave rings), sweeps its arm (a wide arc), its chest opens a mortar rack (marked circles), and it vents
steam from its knee joints (a burst that blinds and pushes). The frame is slow but tall: roll under the sweep, stay
outside the stomp ring, and hit the knee joints when it vents. *Gem*: Oskarr's Skull-Gem.

---

### Area 2 — THE GANTRIES

> *"Up the leg, up the hull, to the Anvil's heart. The lifts are chained; the chains are ours. Brother Hull-wright
> hammers the ninth seam and counts the rivets like a rosary — four thousand, two hundred, and every one a prayer for
> the hand that froze on the hammer. The wind takes the prayer off the buttress and the wind keeps it. Below, the
> Vigil fire small in the snow. Above, the Anvil's dark plate, and the seams glowing like a wound that will not close."*
> — Hull-wright's prayer, scratched into a buttress

Scaffolds, chain lifts, buttress walkways up the colossus's leg and hull. Wind gusts push you; falls hurt (the
existing height/fall system, terrain.js + falls). The hull is riveted iron with furnace seams glowing through.

**Layout shapes:**
- **Switchback Climb**: the walkable ground is a switchback up the leg (terraces joined by slopes and ladders).
- **Buttress Ring**: a ring of buttress walkways around a hull section, with gaps you can fall through.
- **Twin Lift Towers**: two chain-lift towers joined by a high walkway (twin lanes, mapgraph.js).
- **Scaffold Maze**: close scaffolds, grating floors, lots of short falls.

**Set pieces**: a chain lift frozen mid-shaft (a ladder up its shaft); a gargoyle perch row; a crane arm hanging a
swaying load; a buttress walkway that collapses under weight (a timed fall — telegraphed by groaning metal).

**Boss site**: the Chain-Abbess's lift-shaft head, a platform at the top of a chain tower.

**Basement**: inside the hull, a flooded ballast room — the **hoard chest** lives here (Ferrum's Last Ingot).

**Enemies (4):**
1. **Hull-Wright** (fodder). Rivet hooks on both arms; swipes and hooks you towards a ledge. *Tell*: the hook glints
   before a swipe. *Counterplay*: parry the hook; don't stand near edges.
2. **Penitent Hauler** (ranged). Chained to a load; hurls chunks of the load (stone/iron) in an arc. *Tell*: the
   hauler braces, the chain goes taut. *Counterplay*: strafe the arc; the load is heavy — it shatters on impact,
   leaving cover-breaking debris.
3. **Gargoyle Servitor** (assassin). Drops from perches onto you, then scuttles. *Tell*: a shadow on the ground +
   a stone-scrape from above. *Counterplay*: watch the shadow, roll; it's fragile up close.
4. **Crane-Arm Heavy** (heavy). A crane arm for an arm; sweeps it in a wide arc, then slams. *Tell*: the arm raises
   overhead, the chain rattles. *Counterplay*: roll under the sweep; hit the legs; the slam leaves the arm stuck for
   a moment (free hit window).

**New shrine — THE CRANE.** A load (a crated hull plate) hangs from a crane arm over a short rail. Grab it (hold E)
and haul/push it along the rail to the shrine's drop-zone, then shove it off the end (a physical action, like the Ore
Cart's push — no timing bar). The load swings as you haul; if you let go mid-swing it swings back and can be caught
again. Three loads must be delivered. *Party*: any player can haul any load; loads are independent, so players can
split up. Enemies interrupt hauling (letting go drops the load where it stands).

**Old shrines mixed in (2)**, from the classic kinds: the **valve** shrine (three valves stand round the shrine 6–7 m
out; stand at one for 5 s to turn it — it slips back when nobody is there; enemies come in every 7 s; all three open
breaks it — here, steam valves on a buttress that bleed the hull's pressure) and the **bells** shrine (a hymn of 4
notes plays on three bells every 7 s; strike them in that order; a wrong bell restarts and calls guards — here, the
lift-shaft's warning bells, rung by hand as the shaft's counterweights fall).

**Boss — THE CHAIN-ABBESS.** Bound in chains at the lift-shaft head; she controls the lifts, so the arena moves.
*Phase 1* (four attacks):
- **Chain-Whip**: a long arcing lash across the platform (the chain coils first — a clear tell). Counterplay: roll
  through the coil, not away from it.
- **Hook-Anchors**: hurls hook-anchors that stick and mark circles, then drag the platform towards them.
  Counterplay: don't stand in the marked circles; the drag is slow, keep moving up-platform.
- **Lift Drop**: she slams the chain and the platform you're on drops a terrace (a fall — the height/fall system).
  Counterplay: read the chain's tension (it goes slack before the drop); stay on the far side.
- **Bound Swing**: she swings her bindings as a flail (a short arc, fast). Counterplay: block or roll; it staggers
  her bindings open a little (a free hit window after three).

*Phase 2* (below 50%): she breaks her bindings; the lifts run wild (the arena tilts more, gaps open in the floor),
and she rides a chain like a whip, lashing across the platform. The chain-whip is now two chains (a wider arc), and
she adds **Shaft Pull** — she hauls a lift up through the floor (a pillar rises, crushing anything on its spot).
*Counterplay*: read the lift's direction (the chain's tension shows), stay on the rising side; the whip has a clear
tell (the chain coils); the pillar's spot is marked by the shaft's grate lifting. *Gem*: the Chain-Abbess's
Hook-Gem.

---

### Area 3 — THE FOUNDRY NAVE

> *"The Choir sings the iron cool. The presses beat it true. The Anvil forgives nothing. Brother Armourer works the
> ninth bellows and the nave breathes with him; the moulds take the pour and the pour takes the song, and what comes
> out the other end is a blade, a plate, a god — it does not matter which, so long as it is forged. The channels run
> orange. The vaults are black. Nothing here has been cold in three hundred years, and nothing here will be."*
> — Forge-Choir antiphon, half-melted into a mould

Inside, a cathedral-forge. Conveyor belts that carry you, stamping presses, molten iron in moulds and channels,
steam. The darkest area: black iron vaults, orange channels, sparks.

**Layout shapes:**
- **Nave Aisle**: a long central aisle (the conveyor) with side chapels (moulds, presses).
- **Crossing Ring**: a ring around the crossing (the nave's centre), with the great furnace in the middle.
- **Mould Gallery**: a gallery of iron moulds (terrain blocks) with channels between — lava channels cut the ground.
- **Transept Fork**: a fork that rejoins at the apse (the boss site).

**Set pieces**: a stamping press that comes down on a timer (crushes anything under it — telegraphed by the press
raising and a hiss); a conveyor that carries you one way (you can walk against it, slowly); a molten channel (lava,
damage over time); a steam vent that bursts (pushes you, blinds for a moment).

**Boss site**: the apse, before the great furnace.

**Basement**: under the apse, the **reliquary vault** — a basement room with the Choir's relic chests (Fat Tobias's
Recipe Slate is hidden here, §3).

**Enemies (4):**
1. **Forge-Choir Acolyte** (fodder). Smith-priests; chant and swing hammer-pikes in a group. *Tell*: the chant
   swells before a group swing. *Counterplay*: break the chant (kill the leader); they scatter when the chant breaks.
2. **Molten Cast** (ranged). Iron "casts" still cooling; they lob globs of molten iron (arcing, leaves fire pools).
   *Tell*: the cast glows brighter before it lobs. *Counterplay*: strafe the arc; don't stand in the fire pools.
3. **Choir Cantor** (assassin). A smith-priest with a censer on a chain; swings it in a wide arc, then vanishes into
   steam and reappears behind you. *Tell*: the censer's chain rattles, then a steam-burst. *Counterplay*: hit it
   during the steam-burst's settle; it's fragile while re-materialising.
4. **Press-Guard** (heavy). A heavy welded to a press-frame; slams the press down (a column of damage), then the
   frame's steam vents push you back. *Tell*: the press raises, the steam hisses. *Counterplay*: stay outside the
   press's column; hit the frame's joints; the steam push is a cue to reposition, not to flee.

**New shrine — THE BELLOWS.** Work 3 bellows to keep furnace pressure in a safe band until it bursts. Three bellows
(hold E to pump); each raises the pressure. The pressure gauge shows a safe band (a green zone); if it leaves the
band (too high or too low) the furnace surges (a shockwave + fire). Keep it in the band for 20 s and it bursts
(opening the boss way). *Party*: any player can work any bellow; the gauge is shared. Over-pumping is as bad as
under-pumping — watch the gauge together.

**Old shrines mixed in (2)**, from the classic kinds: the **altar** shrine (three cursed war-saint effigies stand round
the shrine; once you come near, enemies pour out every few seconds until all three are broken — here, three frozen
Vigil war-saint statues, cracked and leaking frost) and the **elite** shrine (an elite and its pack — here, a Choir
Cantor Elder and two Molten Casts, cooling and slow).

**Boss — THE ARMOURER.** Forges new plates onto himself mid-fight; you break them off. *Phase 1* (four attacks):
- **Forge-Hammer**: a wide overhead arc (a clear wind-up — the hammer raises high, the anvil flares). Counterplay:
  roll behind him; the recovery is long.
- **Anvil Slam**: he slams the anvil (a shockwave ring that expands). Counterplay: roll through the ring, or get
  behind the moulds (cover).
- **Plate Forge**: he hammers a new plate onto himself (2 s, harmless) — each plate is an armour layer that absorbs
  hits. Counterplay: punish the forge; break the plates off with heavy hits (each broken plate is a free hit window
  and a shard that flies off — dodge it).
- **Molten Pour**: he tips a mould channel; molten iron runs along the floor towards you (a line hazard).
  Counterplay: stand on the high side of the terrace; the pour follows the ground.

*Phase 2* (below 50%): he sheds the plates he's lost and forges faster (the forge is now 1 s); the arena's channels
flare (lava rises in the moulds). He adds **Choir Call** — two Forge-Choir Acolytes chant in from the side aisles to
hand him plates. *Counterplay*: kill the acolytes first; the plates stop coming. The hammer wind-up is unchanged —
that's your window. *Gem*: the Armourer's Visor-Gem.

---

## 6. The final area — THE HEART

Like region 2's Crucible: a short approach (the region's hardest enemies, two elites, then the Gem Door needing all
3 gems), then a separate arena: the open-air engine-heart on the colossus's back in the storm.

**Approach**: the hardest enemies of the region (a mix of all twelve, at the Final column of §2's table), then **two elites** (a Press-Guard
Elder and a Choir Cantor Master — each with one extra move), then the **Gem Door** (needs all 3 gems: Oskarr's, the
Abbess's, the Armourer's). Beyond the door, a short walk up the colossus's spine to the engine-heart.

**Arena — the engine-heart**: an open-air platform on the colossus's back, under the storm. The engine-heart is a
great furnace-anvil, orange, wired with the colossus's sinew-cables. Lightning strikes around it.

**Final boss — SAINT FERRUM**, wired into the engine-heart. 3 phases:
- **Phase 1 — the Smith at Work** (100–60%). He stands at the anvil and works, deliberate blows:
  - *Anvil Strike*: he brings the hammer down on the workpiece — a shockwave ring that expands across the deck.
    Counterplay: roll through the ring, or stand behind the engine's cable-hubs (cover).
  - *Quench*: he dips a hot plate into the quench trough — a burst of steam that pushes you back and blinds for a
    moment. Counterplay: stay upwind (the storm's wind is shown by the snow streaks); the push is a cue to
    reposition, not to flee.
  - *Cable Lash*: his sinew-cables (still wired into the engine) lash out in a wide arc. Counterplay: the cables
    drag on the deck first (a scrape tell); roll towards him, under the lash.
  - *Call the Storm*: he raises the hammer and lightning strikes marked circles (like the Mortar Crew but bigger and
    faster — 1 s fuse). Counterplay: watch the sky, not the boss; the circles telegraph before the strike.
  Readable, deliberate blows — he is a smith at work, not a brawler.
- **Phase 2 — the Forge Roars** (60–30%). The engine-heart roars; the arena's floor heats (lava channels open between
  the plates — permanent hazards, reposition constantly). Ferrum forges a weapon mid-fight (a hammer of pure
  furnace-light) and swings it in overhead slams (column damage). He adds *Molten Spray* — the channels flare and
  spit globs of molten iron (arcing, leaves fire pools). Counterplay: strafe the arc; the lava channels are the
  reposition cue — move when they flare, not after. The overhead slam has a clear wind-up (the hammer raises, the
  storm lights it from behind).
- **Phase 3 — the First Step** (below 30%). **The Anvil takes its first step in 300 years.** The arena tilts and
  shakes (the whole platform leans, then lurches — like the Chain-Abbess's moving arena but bigger); lightning strikes
  in waves (three circles at once, staggered); Ferrum casts off his cables and fights free of the engine, faster,
  with the hammer. The tilt is the mechanic: stand on the rising side, dodge the lurches. The lurches also shift the
  lava channels — a channel that was safe may open under you. This is the region's climax — the storm, the tilt, the
  lightning, the step.

*Drop*: no loot (like the Crucible). His kill gives his 5 unique runes, opens the region boss buff choice and the
trophy shelf slot, and unlocks Fat Tobias.

---

## 7. Shrine summary table

| Area | New shrine | Old shrines mixed in |
|---|---|---|
| r3a1 The Vigil Line | **The Barrage** (light 3 flare posts, dodge the volley) | elite, circle |
| r3a2 The Gantries | **The Crane** (haul 3 loads to the drop-zone) | valve, bells |
| r3a3 The Foundry Nave | **The Bellows** (keep pressure in the band 20 s) | altar, elite |
| r3f The Heart | — (Gem Door + boss) | — |

Each area's shrine setup follows the lanternhold.js pattern: `shrines: { must: '<new kind>', pool: ['<old>', '<old>'] }`.
The old shrines use the existing kinds (elite, circle, altar, valve, bells), re-dressed for the area. The three new
shrines are new kinds (barrage, crane, bellows) following the same party rules (shared progress, shared telegraphs).

---

## 8. Traders — Krell and Tobias

Two new traders (traders.js conventions). Both are filled in like kettle/sorrow: a stall, a stock list,
8 quests, a level-5 buff.

### Sergeant Krell (gun-runner)
Unlocks after the first warden (Oskarr). A quartermaster-sergeant who runs supply lines between the trenches.
Stall: a sandbagged ammo dump with a field-desk.

- **Sells**: region-3 common and uncommon materials (Trench Scrap, Frozen Coal, Bale Wire, Hull Plate, Slag Bolt,
  Chain Link). Markup: 3×.
- **Buys**: region-3 common and uncommon materials, at a share of their worth that rises with his level.
- **Quests (8)** (mixing hunt / supply / recover):
  1. *Supply Run* (supply): hand over 10 Trench Scrap. 1800 gold, 400 xp, 1 emerald.
  2. *Wire Work* (supply): hand over 5 Bale Wire. 1500 gold, 350 xp, 1 emerald.
  3. *Cold Coals* (supply): hand over 8 Frozen Coal. 1600 gold, 350 xp, 1 emerald.
  4. *First Blood* (hunt): kill 15 Frostbitten Conscripts. 2000 gold, 500 xp, 2 emeralds.
  5. *Wire Harvest* (hunt): kill 8 Wire-Crawlers. 2200 gold, 500 xp, 2 emeralds.
  6. *Demolition Detail* (hunt): kill 5 Sapper Brutes. 2500 gold, 600 xp, 2 emeralds.
  7. *Salvage Op* (supply): hand over 6 Hull Plate. 2400 gold, 550 xp, 2 emeralds.
  8. *The Dented Flask* (recover): find Sergeant Krell's Dented Flask in area 1 (The Vigil Line). 3000 gold,
     700 xp, 3 emeralds.
- **Level-5 buff**: **+15% gold from raids** (Krell's "quartermaster's cut" — he skims a little off every raid's
  loot, but it's more than you'd earn without him). Distinct from Grist (+300 hp), Vesk (+1 flask), Kettle (+400 hp),
  Sorrow (+1 flask).

### Fat Tobias (camp cook)
Unlocks after Saint Ferrum. A camp cook who followed the siege for 300 years; now he cooks for whoever comes.
Stall: a mess-tent with a pot ever on the boil.

- **Sells**: region-3 rare, epic and legendary materials (Forge Glass, Saint Iron, Anvil Heart-Shard,
  Ferrum's Last Ingot). Markup: 2.5×. Also buys gems (gems: true).
- **Buys**: region-3 materials, at a share of their worth that rises with his level.
- **Quests (8)** (mixing hunt / supply / recover):
  1. *Good Iron* (supply): hand over 4 Saint Iron (for a pot that won't crack). 3000 gold, 400 xp, 1 emerald.
  2. *Glass Jars* (supply): hand over 4 Forge Glass (for preserving). 3200 gold, 400 xp, 1 emerald.
  3. *A Rare Spice* (supply): hand over 2 Anvil Heart-Shards (he grinds them into the stew; don't ask). 3500 gold,
     500 xp, 2 emeralds.
  4. *The Last Supper* (supply): hand over 1 Ferrum's Last Ingot (he'll beat it into a serving platter). 4500 gold,
     700 xp, 3 emeralds.
  5. *Mortar Practice* (hunt): kill 12 Mortar Crew. 3500 gold, 600 xp, 2 emeralds.
  6. *Gargoyle Hunt* (hunt): kill 10 Gargoyle Servitors. 4000 gold, 650 xp, 2 emeralds.
  7. *Press Gang* (hunt): kill 6 Press-Guards. 4500 gold, 700 xp, 3 emeralds.
  8. *The Recipe Slate* (recover): find Fat Tobias's Recipe Slate in area 3 (The Foundry Nave, reliquary vault).
     5000 gold, 800 xp, 3 emeralds.
- **Level-5 buff**: **+10 stamina and +10 mana for every character** (Tobias's "hot meal" — he feeds you before
  you go out; you've got the energy). Distinct from Grist (+300 hp), Vesk (+1 flask), Kettle (+400 hp), Sorrow
  (+1 flask), Krell (+15% gold).

---

## 9. Region weapons (3, one per class)

Three new weapons (weapons.js / weaponmoves.js conventions), one per class, built at the workbench from region-3
materials. Each is **different, not stronger** than region 2's. Each has a special (on the block/parry/plasma
button), 3 named combos, and one evolution.

### Templar — heavy melee: **THE SIEGE-LANCE**
A bayonet-lance and short blade — a siege-line weapon for charging trenches. Medium reach, fast thrusts, heavy
thrust finishers. Different from region 2's Pit-Breaker (a two-handed maul): this is a thrusting weapon with
longer reach and a defensive stance built in.
- **Special (block/parry/plasma)**: *Brace* — plant the lance butt-first, entering a braced stance for 3 s. Incoming
  hits during Brace stagger the attacker (a brief knockback). Good against charges (Frostbitten Conscripts, Sapper
  Brutes).
- **Combos (3)**:
  1. *Thrust Line* — 3 rapid forward thrusts (the third has extra reach; hits two enemies in a line).
  2. *Sweep and Brace* — a wide horizontal sweep (hits all around), then auto-brace for 1 s (free defensive window).
  3. *Bayonet Charge* — lunge forward 3 m on the final hit (closes distance, impales; heavy stagger).
- **Evolution**: *Ferrum's Siege-Lance* — the lance tip becomes furnace-hot; thrusts leave a brief burn trail
  (damage over time on the line). The brace window is 4 s instead of 3.

### Shrike — fast assassin: **THE SIEGE-HOOKS**
A pair of climbing hooks (the Vigil's trench-clearing tools). Fast, light, bleed. Different from region 2's Glass
Chakrams (thrown, bouncing, mid-range): these stay in the hand for close slashing, and the special pulls.
- **Special (block/parry/plasma)**: *Hook Pull* — fire a hook, pull yourself to the target (or pull a light enemy
  to you); gaps the distance, sets up a backstab.
- **Combos (3)**:
  1. *Flurry Cut* — 5 quick slashes, each applying bleed.
  2. *Cross Hook* — a crossing slash (bleed + disarms the enemy's weapon for 3 s).
  3. *Spin Dance* — spin both hooks in a circle (hits all around, light damage, no bleed but knockback).
- **Evolution**: *Abbess's Siege-Hooks* — the hooks become chain-blades; the special pulls harder (pulls heavy
  enemies too), the combos apply bleed faster.

### Adept — caster: **THE SIGNAL-STAFF**
A flare-pistol mounted on a staff — fires signal rounds that burn, mark, and illuminate. Ranged, fire, light.
Different from region 2's Lantern Censer (a chained melee-mixed weapon): this is a pure ranged fire-staff.
- **Special (block/parry/plasma)**: *Flare Wall* — fire 3 flares in an arc that form a wall of light (enemies that
  cross it take fire damage and are slowed for 2 s). Defensive zone control.
- **Combos (3)**:
  1. *Signal Burst* — fire 3 quick flare-rounds (each a small fire bolt; the third marks the target — marked
    enemies take +20% damage from all sources for 3 s).
  2. *Ground Flare* — lob a flare that lands and burns (a fire pool, 3 m radius, 4 s).
  3. *Storm Call* — channel for 2 s, then lightning strikes the marked target (big single-hit damage; the mark
    from Signal Burst is required).
- **Evolution**: *Ferrum's Signal-Staff* — the staff becomes a lightning-rod; Storm Call strikes 2 targets
  (the marked one + the nearest); the flare wall lasts 4 s.

All three: everything that burns, sparkles or glows uses the wielder's chest-glow colour (rig.chestGlow) — the
project rule. No neon, no clean sci-fi.

---

## 10. Runes (25, split)

25 new runes (runes.js conventions), split: **10 main** (2 per type: roll, aura, summon, buff, utility), **10
supports** (2 per type), **5 uniques** (1 per type) granted by Saint Ferrum. Early ones are tame (small numbers,
clear effects).

Rules followed:
- **Roll** = changes the roll itself (never a cooldown reduction).
- **Aura** = always on, round you (slow / burn / damage only).
- **Summon** = a key, on a cooldown.
- **Buff** = a key, a set number of uses per raid.
- **Utility** = base stats (health, stamina, mana, damage %) or an extra revive.
- **Supports** strengthen a TYPE (written like "Support · Aura: +1 m radius").
- No traversal, zips, throws or event triggers.

### Main runes (10)
- **Roll (2)**:
  1. *Snow-Step* — your roll leaves a frost trail for 3 s; enemies on it move 10% slower. Tame: short trail,
     small slow.
  2. *Anvil-Roll* — your roll ends with a small shockwave (0.5 m radius, low damage, breaks poise on fodder).
     Tame: small radius, low damage.
- **Aura (2)**:
  3. *Furnace-Aura* — a warm aura always on (3 m radius): enemies within take 2 fire damage per second. Tame:
     small radius, low dps.
  4. *Blizzard-Aura* — a cold aura always on (3 m radius): enemies within move 8% slower. Tame: small radius,
     small slow.
- **Summon (2)**:
  5. *Conscript-Wave* — summon 2 Frostbitten Conscripts for 10 s (they charge the nearest enemy and die).
     Tame: low hp, short time, 30 s cooldown.
  6. *Choir-Summon* — summon 1 Forge-Choir Acolyte for 15 s (it chants and swings). Tame: one enemy, medium time,
     45 s cooldown.
- **Buff (2)**:
  7. *Rally Cry* — press the key: +20% damage for 8 s. 3 uses per raid. Tame: short time, clear trigger.
  8. *Forge Surge* — press the key: +25% attack speed for 6 s. 3 uses per raid. Tame: short time, clear trigger.
- **Utility (2)**:
  9. *Vigil's Endurance* — +50 max health. Tame: small flat bonus.
  10. *Siege-Stamina* — +15 max stamina. Tame: small flat bonus.

### Support runes (10)
Supports strengthen a type, not one named rune (like region 1 and 2's), and can go in as many sockets as you like.
- **Support · Roll (2)**:
  11. *Packed Snow* — Support · Roll: +0.5 m roll distance.
  12. *Hobnails* — Support · Roll: whatever your roll leaves behind (a trail, a shockwave) lasts or reaches 30% more.
- **Support · Aura (2)**:
  13. *Brazier Coals* — Support · Aura: +1 m radius.
  14. *Bitter Wind* — Support · Aura: +4% slow and +1 burn a second.
- **Support · Summon (2)**:
  15. *Muster Roll* — Support · Summon: summons last 4 s longer.
  16. *Drill Sergeant* — Support · Summon: −8 s cooldown.
- **Support · Buff (2)**:
  17. *Spare Rations* — Support · Buff: +1 use a raid.
  18. *Long Watch* — Support · Buff: +2 s to each use.
- **Support · Utility (2)**:
  19. *Greatcoat* — Support · Utility: +40 health.
  20. *Hot Tea* — Support · Utility: +8 stamina and +8 mana.

### Unique runes (5, granted by Saint Ferrum)
- **Roll**: *Ferrum's Step* — your roll leaves a furnace-light trail for 5 s; enemies on it burn for 5 dps.
- **Aura**: *Anvil's Presence* — a huge aura (5 m radius): enemies within move 15% slower and take 5 fire dps.
- **Summon**: *Saint's Champion* — summon Saint Ferrum's echo for 20 s (it strikes the anvil every 4 s, shockwave
  ring, 3 m radius). 90 s cooldown.
- **Buff**: *Ferrum's Blessing* — press the key: +40% damage for 12 s. 2 uses per raid.
- **Utility**: *Anvil's Revive* — once per raid, when you die you revive with 30% health (a second chance).

Total: 25 runes (10 main, 10 supports, 5 uniques).

---

## 11. Armour (22 pieces)

Two new sets per class, a piece for every armour slot, matching region 2's `deeparmory.js` exactly: Templar 4 slots
(helmet, pauldron, chest, legs), Shrike 4 (cloak, mask, shirt, band), Adept 3 (shoulder, shirt, pants), so 11 × 2 =
**22 pieces**. Each has the four colour channels (main / trim / detail / glow); the glow parts take the chest-glow
colour. Some carry a particle effect, noted below.

### Templar set 1 — Anvil-Warden (furnace plate)
- Helmet: *Anvil-Warden's Helm* — a riveted bucket helm, its visor a grate of furnace-glass glowing at the slits.
- Pauldron: *Anvil-Warden's Pauldrons* — stacked boiler plates with a vent on each shoulder (embers drift up).
- Chest: *Anvil-Warden's Cuirass* — soot-black plate, a furnace seam glowing down the breastbone.
- Legs: *Anvil-Warden's Greaves* — heavy riveted shins, heat-scarred knee cops.

### Templar set 2 — Vigil Marshal (siege officer)
- Helmet: *Marshal's Spiked Helm* — a tall spiked helm under a frozen horsehair crest, a breath-mask of brass.
- Pauldron: *Marshal's Epaulettes* — iron epaulettes with rotted gold fringe and campaign plates.
- Chest: *Marshal's Greatcoat* — a stiff frost-rimed greatcoat over a breastplate, medals in rows.
- Legs: *Marshal's Boots* — knee boots in iron splints, wire wound round the calves.

### Shrike set 1 — Wire-Runner (trench raider)
- Cloak: *Snow-Smock* — a hooded white smock, ragged at the hem (snow sheds off it as you move).
- Mask: *Gas-Hood* — a canvas hood with round goggle-lenses and a filter snout.
- Shirt: *Trench Jerkin* — quilted padding under a leather jerkin, wire-cutters on the belt.
- Band: *Wire-Wraps* — forearms bound in barbed wire over leather.

### Shrike set 2 — Gargoyle (perch-stalker)
- Cloak: *Gargoyle's Mantle* — a short cape of overlapping stone-grey scales, like folded wings.
- Mask: *Gargoyle's Face* — a grinning carved-stone face-plate, cracked across.
- Shirt: *Gargoyle's Hide* — a close stone-textured vest, iron rings at the seams.
- Band: *Gargoyle's Talons* — clawed bracers, stone-tipped.

### Adept set 1 — Forge-Choir (smith-priest)
- Shoulder: *Choir Mantle* — a heavy chasuble collar hung with votive ingots.
- Shirt: *Choir Robe* — a scorched cassock, molten channels stitched in glowing thread.
- Pants: *Choir Skirts* — leather smith's skirts over iron-shod boots, steam venting at the hem.

### Adept set 2 — Storm-Caller (the Heart's lightning)
- Shoulder: *Lightning-Rod Pauldron* — an iron spire on one shoulder, sparks crawling up it now and then.
- Shirt: *Storm Vestment* — a dark oilskin vestment wound with copper wire.
- Pants: *Copper-Wound Leggings* — wrapped legs, copper bands at knee and ankle.

---

## 12. Region map (code-drawn like mapart.js drawDeep)

The region map (worldmap.js / mapart.js conventions) shows the snow waste with the Anvil at its centre. The map is
drawn in code: a hill-shaded relief (the snow waste is white, the Anvil is dark grey), the siege lines (dark cuts in
the white), the colossus's silhouette (a mile-tall shape, one leg raised, head bowed). 

- **The Vigil Line** (area 1): the trench network around the Anvil's feet (a dark zigzag in the white), the craters
  (small dark dots), the colossus's shadow (a permanent dark band).
- **The Gantries** (area 2): the Anvil's leg and hull (the dark mass), the scaffolds and walkways (thin lines up the
  leg), the lift towers (two vertical lines).
- **The Foundry Nave** (area 3): the Anvil's interior (not visible from above, but the map shows the nave's outline
  as a cut in the hull — a dark rectangle with the crossing's ring).
- **The Heart** (final): the Anvil's back (the top of the dark mass), the engine-heart (an orange dot), the storm
  (a white haze over the top).

The map is a top-down view: the snow waste is the background (white), the Anvil is the foreground (dark), the siege
lines are the cuts in the white. The colossus reads as one huge shape with its lit seam network (the furnace channels
are thin orange lines). Height reads by shadow (the Anvil's shadow is a dark band across the snow). 

---

## 13. Suggested build order (small stages)

Like region 2's, and each stage is pushed only once it's tested on its own:
1. **Framework**: region 3 opens on the world map after the Kilnfather (`after: 'r2f'`); its areas in `regions.js`,
   gold ×1.7, the 10 materials, 3 gems and 2 relics in `items.js`, joeandre's keys.
2. **Look**: snow, ice, iron-plate and grating textures, the blizzard, and a sky for each area (`lighting.js`),
   tried in the training ring first.
3. **The Vigil Line**: its layout shapes, the four enemies, the Barrage shrine, then Lord-Marshal Oskarr.
4. **The Gantries**: shapes (and wind gusts), the four enemies, the Crane, then the Chain-Abbess.
5. **The Foundry Nave**: shapes, the conveyors and presses, the four enemies, the Bellows, then the Armourer.
6. **The Heart**: the approach and Gem Door (`modules.js FINAL_MODULES`), then Saint Ferrum and the tilting arena.
7. **Traders**: Krell's and Tobias's trades, quests and perks.
8. **Weapons, runes, armour**: the three weapons with their evolutions, the 25 runes, the 22 armour pieces; joeandre
   gets all of it.
9. **Region map**: drawn in code, as §12.

---

## 14. Questions for Jonah

1. **New systems.** Wind gusts (the Gantries), conveyors and stamping presses (the Nave) and a tilting arena (Saint
   Ferrum's phase 3) are new mechanics, not reskins. Keep all four, or cut any to keep the build smaller?
2. **Krell's perk** is +15% raid gold, the first perk that isn't health or a flask. Happy with that?
3. **Summon runes** call friendly Conscripts and Choir Acolytes. Fine to fight alongside the region's own enemies?
