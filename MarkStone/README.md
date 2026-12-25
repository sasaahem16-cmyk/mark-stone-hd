# Mark Stone HD — The Complete Game (20 Missions)

A first-person stealth shooter. You are Mark Stone, a special-forces agent
betrayed and imprisoned by Damian Ross. Escape, then hunt his weapons-smuggling
network across 20 connected missions to the final confrontation at dawn.

This expanded HD edition uses real high-detail models and textures, more props
and vehicles per mission, dynamic music (stealth / alarm / combat), realistic
weapon, alarm and engine sounds, and English voice acting with English subtitles.
The large size is real content loaded per quality setting, not duplicated files.

## Running the game
1. Extract the zip anywhere (you need space for the full extracted size).
2. Run `MarkStone.exe` (keep `resources.neu` next to it in the same folder).
3. If Windows warns (SmartScreen), choose **More info**, then **Run anyway**.

## Quality settings
- **Low**: lightweight embedded models, no shadows. Starts automatically on weak
  GPUs such as the Quadro K620.
- **Medium**: HD models and textures with normal maps, real environment textures
  per theme, extra props and vehicles, shadows. Loaded from disk at mission
  start, so missions may take a few extra seconds to begin.
- **High**: everything above plus higher render resolution and stronger lighting
  for powerful PCs.
- Adaptive resolution automatically lowers render scale if frame time spikes,
  then recovers, to avoid lag and hangs.
- Changing quality applies models and textures from the next mission.

## Combat fixes (v2.3, from INSTINCT's description)
- Reload and rapid clicks fixed: fast follow-up shots are buffered instead
  of being eaten, reload shows in the HUD, and switching weapons mid-reload
  is clean.
- Walls and cover now block bullets by height: shooting over a low crate
  works, shooting into a wall stops there. Head shots deal extra damage
  versus body shots, and low cover protects you while crouched or prone.
- Guard/cover collision tightened (no pushing through walls), guards got
  visors, radios, belts, knee pads and armbands, and your gloves/sleeves
  were detailed.

## UI + performance (v2.2)
- Clearer interface: tidier main menu, mission/objective header in the HUD,
  weapon slots 1-4, faster compass, result screen as stat cards.
- Less lag: static geometry merging (far fewer draw calls), far guards and
  lights culled on Low, fewer per-frame AI/UI updates. Low still auto-starts
  on weak GPUs such as the Quadro K620.

## Expanded missions (v2.1)
- Every mission area is larger: ring streets with detailed annex buildings
  (records/security offices, stores, workshops, archive, checkpoint, vehicle
  bay), street cover, barriers, lamps and patrols.
- Each mission has extra objectives in the outer district plus 3 optional
  intel files (+150 score each), so missions take much longer than before.
- Playtest fixes: weapon grip/orientation, guard facing and held weapons,
  APC steering/camera, collision on props, named interaction prompts, and
  punching never fires your weapon.

## Realism polish (v2.1)
- Warmer fill + cool rim lighting, bump detail on concrete/floor/metal,
  vignette and a compass with objective marker.
- Guards wear vests, pouches, backpacks and helmets with clothing tint
  variants; weapons have suppressor/optic/light attachments, breathing
  sway, sprint-lowered carry, ADS zoom and reload animation.
- Quality settings unchanged: Low for weak GPUs (auto-detected), Medium/High
  use HD models, shadows and higher resolution.

## Controls
- **W A S D** Move | **Mouse** Look | **Shift** Sprint (loud — guards hear it)
- **Ctrl / C** Crouch | **Z** Prone | **Space** Jump
- **E** Interact (the prompt names the exact item/action; some actions say **Hold E**)
- **F** Punch / silent takedown from behind (punching never fires your weapon)
- **Left mouse** Fire (punch when unarmed) | **Right mouse** Aim | **R** Reload
- Arrow keys also move / steer
- **1 / 2 / 3 / 4** Pistol / Rifle / Sniper / Shotgun | **Esc** Pause | **Enter** Skip scene
- In the APC: **W/S** Drive, **A/D** Steer, **Space** Brake, **E** Exit

## Tips
- Guards see and hear: crouching and going prone shrink their vision range,
  while sprinting and rifle fire draw them in. The pistol is suppressed.
- Cameras beep as they spot you, then trigger the alarm and flashing beacons.
  Disable the alarm panel where one exists.
- Missions unlock strictly in sequence: only Mission 1 is open at first, and
  finishing a mission unlocks only the next one. The mission list shows a
  picture, description, lock state and grade for every mission.
- **New Game** on the main menu resets progress after confirmation; settings stay.
- Music shifts between stealth, alarm and combat. Volume is in Settings.

## Note
If you see slowdown, choose Low quality and close other programs.
Tell us your FPS on each quality, any error you notice, and the mission name.

## Mission environments
Mission 1 is a full prison compound: cell block with two rows of cells and an
upper gallery, control room, armory, cafeteria with food and water, showers,
guard room, exercise yard, vehicle parking, watchtowers and a guarded main
gate — with a service-tunnel alternative if you prefer brains over bullets.
Every other mission also has its own place: port with ship and cranes,
warehouse interior, villa rooms, desert hangar and runway, truck convoy,
village houses, smuggling tunnel, train cars you walk through, hotel lobby,
bank vault, comms hall, newsroom, factory production line, island meeting
house, military port, the main-base prison compound, network laboratories and
the final airfield.
