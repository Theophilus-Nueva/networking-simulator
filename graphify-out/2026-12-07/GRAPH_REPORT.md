# Graph Report - theo-network-simulator  (2026-12-07)

## Corpus Check
- 64 files · ~86,445 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 3 file(s) not represented in the graph (top: (none) 2, .css 1)

## Summary
- 839 nodes · 2459 edges · 32 communities (27 shown, 5 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 68 edges (avg confidence: 0.86)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `476d4743`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- network/lab.ts
- Legacy Monolithic Reference Prototype
- cable-view.ts
- package.json
- engine.ts
- wireless.ts
- CliSession
- Network Lab Simulator
- StaticBatch
- App TypeScript Config
- Node TypeScript Config
- Project Architecture & Entrypoint
- Oxlint Linter Config
- RJ45 Favicon Asset
- Root TypeScript References
- Vercel Hosting Headers
- CableBody
- packet-pulse.ts
- constants.ts
- dependencies
- FirstPersonCamera
- lab.spec.ts
- cmd.ts
- devices.ts
- workshop.ts
- vitest
- scripts
- cabinet-mesh.ts
- save.ts
- CableWorld
- first-person.ts
- LabEngine

## God Nodes (most connected - your core abstractions)
1. `LabEngine` - 115 edges
2. `CliSession` - 37 edges
3. `CmdSession` - 35 edges
4. `hostInfo()` - 29 edges
5. `useUi` - 28 edges
6. `DeviceKind` - 26 edges
7. `CableBody` - 25 edges
8. `isPortLinkUp()` - 24 edges
9. `activeLaptopAssociation()` - 22 edges
10. `FirstPersonCamera` - 21 edges

## Surprising Connections (you probably didn't know these)
- `PortBlink` --references--> `PortView`  [EXTRACTED]
  src/scene/packet-pulse.ts → src/scene/devices.ts
- `CabinetBay` --references--> `DeviceKind`  [EXTRACTED]
  src/scene/cabinet-mesh.ts → src/network/types.ts
- `index.html Application Entry Point` --implements--> `Network Lab Simulator`  [INFERRED]
  index.html → README.md
- `startEngine()` --calls--> `LabEngine`  [EXTRACTED]
  src/lab.ts → src/scene/engine.ts
- `LabEngine` --references--> `DeviceKind`  [EXTRACTED]
  src/scene/engine.ts → src/network/types.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Multi-Mode Cisco IOS CLI Command Dispatch Hierarchy** — reference_original_executeconsolecommand, reference_original_runexeccommand, reference_original_runglobalconfigcommand, reference_original_runinterfaceconfigcommand, reference_original_runvlanconfigcommand, reference_original_runlineconfigcommand, reference_original_rundhcpconfigcommand, reference_original_executeshowcommand [EXTRACTED 1.00]
- **Four-Layer Client Architecture** — readme_network_and_cli_layer, readme_physics_layer, readme_scene_layer, readme_ui_and_store_layer [EXTRACTED 1.00]
- **Deterministic 120Hz Verlet Cable Physics & Collision Pipeline** — reference_original_animate, reference_original_stepphysics, reference_original_verletcable, reference_original_resolvecablecollisions, reference_original_adddeviceobb [EXTRACTED 1.00]
- **3D Monitor Camera Glide & In-Bezel Terminal Projection Flow** — reference_original_openconsolemodal, reference_original_getmonitorfocuspose, reference_original_startcameratransition, reference_original_updatecameratransition, reference_original_updateconsolemodalprojection, reference_original_rendermonitorscreen [INFERRED 0.95]

## Communities (32 total, 5 thin omitted)

### Community 0 - "network/lab.ts"
Cohesion: 0.07
Nodes (47): addLabDevice(), common(), createApConfig(), createConsoleState(), createDefaultDevices(), createDefaultHosts(), createDeviceConfigs(), createLab() (+39 more)

### Community 1 - "Legacy Monolithic Reference Prototype"
Cohesion: 0.08
Nodes (55): activeDrag, addDeviceOBB, animate, applyPipeFilter, autoWireLab, buildPCStation, buildRouter, buildRunningConfig (+47 more)

### Community 2 - "cable-view.ts"
Cohesion: 0.11
Nodes (22): box(), buildPlug(), CABLE_COLORS, crossSection(), dir, HANDLE_NODE, mat4, ORIGIN (+14 more)

### Community 3 - "package.json"
Cohesion: 0.12
Nodes (16): devDependencies, oxlint@^1.94.0, tailwindcss@^4.3.5, @types/node@^26.6.6, @types/react@^19.3.0, @types/react-dom@^19.3.0, @types/three@^0.187.0, typescript@~7.0.2 (+8 more)

### Community 4 - "engine.ts"
Cohesion: 0.12
Nodes (20): removeHostSessions(), resetExtraHostSessions(), LedState, DeviceKind, CableLengthKey, MAX_STEPS_PER_FRAME, PhysicalCabinet, CableColor (+12 more)

### Community 5 - "wireless.ts"
Cohesion: 0.09
Nodes (49): react, bindDirectCliCallbacks(), bindHostCallbacks(), cmd, directCliSessions, extraSessions, getDirectCliSession(), getEngine() (+41 more)

### Community 6 - "CliSession"
Cohesion: 0.07
Nodes (15): CmdSession, echoText(), hopRow(), hopTime(), row(), vary(), CliSession, wlcBanner() (+7 more)

### Community 8 - "StaticBatch"
Cohesion: 0.42
Nodes (10): StaticBatch, std(), buildPhysicalCabinet(), assembleDevice(), box(), buildDeviceDisplayModel(), buildHardware(), part() (+2 more)

### Community 9 - "App TypeScript Config"
Cohesion: 0.11
Nodes (18): compilerOptions, allowArbitraryExtensions, allowImportingTsExtensions, jsx, lib, module, moduleDetection, moduleResolution (+10 more)

### Community 10 - "Node TypeScript Config"
Cohesion: 0.12
Nodes (16): compilerOptions, allowImportingTsExtensions, erasableSyntaxOnly, lib, module, moduleDetection, noEmit, noFallthroughCasesInSwitch (+8 more)

### Community 11 - "Project Architecture & Entrypoint"
Cohesion: 0.22
Nodes (11): index.html Application Entry Point, Root DOM Mount (#root), Debug Mode Hook (?debug / window.lab), Browser localStorage Persistence, Network & IOS-Style CLI Layer (src/network, src/cli), Network Lab Simulator, Cable Physics Simulation Layer (src/physics), CLI Reference Baseline (reference/original.html) (+3 more)

### Community 12 - "Oxlint Linter Config"
Cohesion: 0.33
Nodes (5): plugins, rules, react/only-export-components, react/rules-of-hooks, $schema

### Community 13 - "RJ45 Favicon Asset"
Cohesion: 0.67
Nodes (3): Favicon Slate and Amber Color Palette (#0f172a, #cbd5e1, #f59e0b), Application Favicon (32x32 SVG RJ45 Ethernet Port Icon), RJ45 Ethernet Jack Visual Motif (Housing, Latch Cutout, Four Contact Pins)

### Community 17 - "packet-pulse.ts"
Cohesion: 0.09
Nodes (26): listeners, onTraffic(), TrafficEvent, TrafficKind, TrafficListener, ActivePulse, BeadVisual, PacketPulseSystem (+18 more)

### Community 18 - "constants.ts"
Cohesion: 0.24
Nodes (12): Anchor, CABLE_LENGTH, CABLE_LENGTHS, CABLE_RADIUS, CONSTRAINT_ITERS, FIXED_DT, GRAVITY, MAX_CABLES (+4 more)

### Community 19 - "dependencies"
Cohesion: 0.14
Nodes (17): dependencies, @fontsource/jetbrains-mono@^5.3.0, @fontsource-variable/inter@^5.3.0, @fontsource-variable/jetbrains-mono@^5.3.0, react@^19.3.1, react-dom@^19.3.1, three@^0.187.0, zustand@^5.1.0 (+9 more)

### Community 21 - "lab.spec.ts"
Cohesion: 0.22
Nodes (6): @playwright/test@^1.65.2, @playwright/test, errors, settled(), Stats, stats()

### Community 22 - "cmd.ts"
Cohesion: 0.07
Nodes (90): vitest, BANNER, CmdHost, CONSOLE_ONLY, LAPTOP_COMMANDS, PC_COMMANDS, runDhcpConfigCommand(), runGlobalConfigCommand() (+82 more)

### Community 23 - "devices.ts"
Cohesion: 0.06
Nodes (33): Collider, accent, AssembledDevice, boltMat, brassPin, ciscoTeal, ColliderBinding, darkSlate (+25 more)

### Community 24 - "workshop.ts"
Cohesion: 0.39
Nodes (10): getVentMaterials(), canvas2d(), createOakWoodTexture(), createPlasterWallTexture(), createVentGridTexture(), createWhiteboardTexture(), createWorkshopFloorTexture(), WHITEBOARD_NODES (+2 more)

### Community 25 - "vitest"
Cohesion: 0.25
Nodes (7): @tailwindcss/vite@^4.3.5, vite@^8.4.0, @vitejs/plugin-react@^6.3.0, @tailwindcss/vite, vite, @vitejs/plugin-react, reloadOnSourceChange

### Community 26 - "scripts"
Cohesion: 0.29
Nodes (7): scripts, build, dev, lint, preview, test, test:e2e

### Community 27 - "cabinet-mesh.ts"
Cohesion: 0.09
Nodes (22): troika-three-text@^0.54.0, three, troika-three-text, Bucket, cache, tint(), CABINET_POS, CabinetBay (+14 more)

### Community 28 - "save.ts"
Cohesion: 0.19
Nodes (13): DeviceConfigs, WirelessState, DeviceLayout, clearSavedLab(), loadLab(), SavedLab, saveLab(), VALID_KINDS (+5 more)

### Community 29 - "CableWorld"
Cohesion: 0.25
Nodes (6): Vec3, CableWorld, collidePair(), nudge(), settle(), settleSteps()

### Community 30 - "first-person.ts"
Cohesion: 0.29
Nodes (6): DESK_DEPTH, DESK_WIDTH, FirstPersonOptions, LookDrag, MOVE_KEYS, TOUCH_LOOK_SENS

### Community 33 - "LabEngine"
Cohesion: 0.06
Nodes (8): getHostSessions(), removeLabDevice(), CableView, PortView, LabEngine, FocusDevice, PortFocusDevice, showToast()

## Knowledge Gaps
- **11 isolated node(s):** `applyPipeFilter`, `createOakWoodTexture`, `createPortLabelSprite`, `findNearestSnapPortByPOV`, `vlanAllowedOnSwitchPort` (+6 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 197 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **5 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `LabEngine` connect `LabEngine` to `network/lab.ts`, `engine.ts`, `wireless.ts`, `packet-pulse.ts`, `FirstPersonCamera`, `cmd.ts`, `cabinet-mesh.ts`?**
  _High betweenness centrality (0.133) - this node is a cross-community bridge._
- **What connects `applyPipeFilter`, `createOakWoodTexture`, `createPortLabelSprite` to the rest of the system?**
  _11 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `network/lab.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.0726764500349406 - nodes in this community are weakly interconnected._
- **Why does `three` connect `cabinet-mesh.ts` to `network/lab.ts`, `cable-view.ts`, `engine.ts`, `packet-pulse.ts`, `dependencies`, `devices.ts`, `workshop.ts`, `first-person.ts`?**
  _High betweenness centrality (0.073) - this node is a cross-community bridge._
- **Should `Legacy Monolithic Reference Prototype` be split into smaller, more focused modules?**
  _Cohesion score 0.07609427609427609 - nodes in this community are weakly interconnected._
- **Why does `CliSession` connect `CliSession` to `network/lab.ts`, `LabEngine`, `engine.ts`, `wireless.ts`, `cmd.ts`, `save.ts`?**
  _High betweenness centrality (0.043) - this node is a cross-community bridge._
- **Should `cable-view.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.11333333333333333 - nodes in this community are weakly interconnected._