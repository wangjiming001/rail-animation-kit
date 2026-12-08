# Native Rail mineral-pan regression (local profile, not production acceptance)

Reference: Ricks Clips TRUkQ1wbV2E, 27.49–31.75. The actor, pan and receiver are established before the cut; at about 28.89 the point of view follows the actor's sight line to the moving pan. The rim, hands and receiver initially identify it. About 29.88–30.13 the same camera moves into the evidence; after 31.02 the actor begins a different operation. No image or sound from the reference is used in the new render.

The native Rail workshop-only compiler rejected this scene. The first repair is a deliberately scoped `mine-sift` profile. Use the existing BRIDGE and draft scripts, their ink/DOF/tone/grade, and the native World's update API. The mine world adapter reuses already-authored local scene modules, pan, acting and head rig; it is not arbitrary text-to-scene generation. It uses a single stage clock through both cuts. A new camera uses the previous learned gaze capability, not a second general-purpose production renderer. Timing was aligned manually to the source-action beats. Added locally colored floor texture and a practical light marker; removed inappropriate crossbars from the receiving bucket.

Prepare original Rail word-timing fixture as required by the unmodified native story import, previously locally generated only for the engine test. Local dependencies, adapted SVGs in public/native-mine and the previous resolved performance plan are required. Those private working copies are not dependencies shipped to main. The .3 draft output is deliberately silent and not the production default.

```sh
node scripts/rail-mine-asset-inventory.mjs <道具资产库> <inventory.json>
node scripts/rail-stage-mine-character.mjs <prepared-mine-character-dir> <人物资产库> <character-binding.json>
python scripts/rail-stage-mine-environment.py <saved-cave.svg> <cave-binding.json>
node scripts/rail-native-mine-plan.mjs <reviewed-mine-plan.json> <rail-profile.json> <inventory.json> <character-binding.json> <cave-binding.json>
BRIDGE_ENTRY=native-mine-entry.tsx RAIL_REQUIRE_SKILLS=1 RAIL_SKILL_PLAN=<rail-profile.json> \
 node upstream/claude-shorts-skills/skills/cartoon-3d-short/templates/scripts/render_draft.mjs \
 NativeRailMine out/mine.mp4 <approved-mix-or-silent-fixture.wav> --scale .3
node scripts/rail-native-mine-check.mjs out/mine.mp4 out/mine_rail-native-trace.json <rail-profile.json>
```

On a fresh clone, copy the authorized working assets into `public/native-mine/` before attempting this scope. The renderer fails on missing textures and does not swap in the workshop. This branch contains no video, narration, reference screenshots, or copied working assets. No default entry or final render gate was relaxed.

## Observed outcome

The original draft renderer wrote and decoded 128 frames at 30 fps, with cuts at F42 and F106 and a single continuous close-up change at F72–81. Retained continuous grip and pan state at both cuts. The workshop profile still produced its previously supported frame. Visually, the mine variant improves the pan material and progresses to the magnifier; it still lacks the original's grounded lighting, visible off-pan depth, and clearly localised concentration of fine gold sediment. This is an engineering test, not visual approval or a claim of general new-story generation.


## Asset policy

The mine profile resolves the pan interior before rendering: compatible complete inventory asset, then a compatible recorded assembly from verified existing parts, then a newly drawn asset that has been registered. Match the required views and actions; unsupported use does not count as stock. Each recipe lists the original part IDs. Missing files or layers stop the draft instead of silently switching materials.

The renderer maps the selected **bowl / wear / recess** layers onto its native 3D pan. It does not flatten the SVG's baked-in contents onto the model; moving particles stay separate. Output is withheld unless the observed mapping matches the decision for the rendered range. The test is not a visual quality verdict. Other roles/scenes still need adapters; the original default and final gate are unchanged.

Inventory schema: `library`, `assemblies`, `drawings` are lists. Candidate entries declare an ID, family, supported views/actions, relative SVG file and actual top-level layer IDs. Assembly entries declare compatible views/actions and ordered existing part IDs; pan layers are registered to the same 314:228 view box. Redrawn entries are finished files, not permission to auto-create an unknown shape. Test the priority and rejection paths with `node --test scripts/rail-asset-policy.test.mjs`.


## Character binding, version 2
The sifting character is registered separately from the yellow-cap worker at 8 seconds. The existing recolored outfit keeps the registered outfit geometry; the earlier library-derived expression sequence is reused as separate animation textures. The new rounded cheek form, cap with badge, and two curved spectacle rims attach to the same 3D head; they do not create another face card. A recording or original frame is not used as a texture.

The native draft entry verifies the actual file digests. Each full-character frame must report the actual clothing and expression maps on the meshes and the visible head, hat, and two rims. The eye-line POV is allowed to show only the two existing hands. Any other missing recorded part or a mismatched file blocks the draft instead of swapping the character. This is scoped to the current mine profile, not a generic cast system or final acceptance.

## Seven live checks for the mine entry
Only the supported native mine profile is being verified here. Before rendering, it must provide all seven execution sections. After rendering, the draft uses actual camera data, the mapped pan and rim, a seated scene anchor, set dressing texture references and position, active lamps, color material and the Bridge grade effect, and continuous pan/rest/reach state. Static IDs in the original planning log alone are not counted. The draft blocks delivery if a check is absent or if expected parameters differ from the actual state. This technical test does not approve R's visual style, does not enable arbitrary story layouts, and does not modify the legacy default renderer.

Preferred entry: `npm run render -- <rail-profile.json> <out.mp4> <mix.wav>`; it refuses a missing plan and will not fall back to the old renderer. To test further, run the diagnostic stills with `RAIL_SKILL_PLAN=... node scripts/rail-seven-visual-test.mjs <evidence-dir>` and measure the fixed-frame pairs with `python scripts/rail-seven-pixel-report.py <evidence-dir>`. The probes each change just one section (setup FOV, rim tone, actor placement, crate placement, key intensity, floor base color, or timing of the magnifier). Test values are not used in the delivered scene. Leave the original film and unsupported new-script profiles outside this approval.

## Applying the distilled cave layout, not merely selecting a wooden crate

At R's ~28.8 s the retaining wall recedes along one side under a rough roof; the opening continues behind the staging area, with an in-frame practical and hard shadows falling onto ground. In the pan view the background does not disappear into a plain backdrop. These observations, plus the cave-recess component card (wall thickness, uneven ground, deeper darker opening and practical lighting), drive the supported `cave.retaining-gallery.v1` layout now. The previous environment test verified only that an indexed object was followed and could move; it was not verification of the cave layout.

The entry requires the layout, and blocks if the constructed wall, roof, successive open frames, in-frame practical position, or shadow-light configuration did not bind. Props, character, cameras and acting remain as before. Roof and wall textures and shadows are new approximations; the stage is not the reference asset or proof of visual equivalence.

For operating scope and execution receipts, see [the native entry contract](rail-native-entry-contract.md).
