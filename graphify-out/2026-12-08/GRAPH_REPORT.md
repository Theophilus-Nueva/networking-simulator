# Graph Report - theo-network-simulator  (2026-12-08)

## Corpus Check
- 65 files · ~90,725 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 3 file(s) not represented in the graph (top: (none) 2, .css 1)

## Summary
- 879 nodes · 2582 edges · 35 communities (29 shown, 6 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 74 edges (avg confidence: 0.86)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `dd349933`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- network/lab.ts
- Legacy Monolithic Reference Prototype
- cable-view.ts
- package.json
- OrbitCamera
- wireless.ts
- CliSession
- Network Lab Simulator
- rack-mesh.ts
- App TypeScript Config
- Node TypeScript Config
- Project Architecture & Entrypoint
- Oxlint Linter Config
- RJ45 Favicon Asset
- Root TypeScript References
- Vercel Hosting Headers
- .constructor
- packet-pulse.ts
- constants.ts
- types.ts
- FirstPersonCamera
- CliSession
- cmd.ts
- devices.ts
- workshop.ts
- session.ts
- save.ts
- engine.ts
- three
- CableBody
- orbit-camera.ts
- world.ts
- DeviceKind
- LabEngine
- cli-parity.test.ts

## God Nodes (most connected - your core abstractions)
1. `LabEngine` - 120 edges
2. `CliSession` - 37 edges
3. `CmdSession` - 35 edges
4. `hostInfo()` - 30 edges
5. `useUi` - 28 edges
6. `isPortLinkUp()` - 27 edges
7. `DeviceKind` - 26 edges
8. `OrbitCamera` - 25 edges
9. `CableBody` - 25 edges
10. `activeLaptopAssociation()` - 23 edges

## Surprising Connections (you probably didn't know these)
- `loose()` --calls--> `CableBody`  [EXTRACTED]
  src/test/physics.test.ts → src/physics/cable.ts
- `originalCli()` --calls--> `createPorts()`  [EXTRACTED]
  src/test/cli-parity.test.ts → src/network/lab.ts
- `index.html Application Entry Point` --implements--> `Network Lab Simulator`  [INFERRED]
  index.html → README.md
- `DevicePress` --references--> `MovableDeviceId`  [EXTRACTED]
  src/scene/engine.ts → src/scene/devices.ts
- `startEngine()` --calls--> `LabEngine`  [EXTRACTED]
  src/lab.ts → src/scene/engine.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Multi-Mode Cisco IOS CLI Command Dispatch Hierarchy** — reference_original_executeconsolecommand, reference_original_runexeccommand, reference_original_runglobalconfigcommand, reference_original_runinterfaceconfigcommand, reference_original_runvlanconfigcommand, reference_original_runlineconfigcommand, reference_original_rundhcpconfigcommand, reference_original_executeshowcommand [EXTRACTED 1.00]
- **Four-Layer Client Architecture** — readme_network_and_cli_layer, readme_physics_layer, readme_scene_layer, readme_ui_and_store_layer [EXTRACTED 1.00]
- **Deterministic 120Hz Verlet Cable Physics & Collision Pipeline** — reference_original_animate, reference_original_stepphysics, reference_original_verletcable, reference_original_resolvecablecollisions, reference_original_adddeviceobb [EXTRACTED 1.00]
- **3D Monitor Camera Glide & In-Bezel Terminal Projection Flow** — reference_original_openconsolemodal, reference_original_getmonitorfocuspose, reference_original_startcameratransition, reference_original_updatecameratransition, reference_original_updateconsolemodalprojection, reference_original_rendermonitorscreen [INFERRED 0.95]

## Communities (35 total, 6 thin omitted)

### Community 0 - "network/lab.ts"
Cohesion: 0.22
Nodes (19): addLabDevice(), common(), createApConfig(), createDeviceConfigs(), createHostIdentity(), createLaptopWifiState(), createRouterConfig(), createSwitchConfig() (+11 more)

### Community 1 - "Legacy Monolithic Reference Prototype"
Cohesion: 0.08
Nodes (55): activeDrag, addDeviceOBB, animate, applyPipeFilter, autoWireLab, buildPCStation, buildRouter, buildRunningConfig (+47 more)

### Community 2 - "cable-view.ts"
Cohesion: 0.13
Nodes (20): box(), buildPlug(), crossSection(), dir, mat4, ORIGIN, Place, place() (+12 more)

### Community 3 - "package.json"
Cohesion: 0.05
Nodes (43): @fontsource/jetbrains-mono@^5.3.0, devDependencies, oxlint@^1.94.0, @playwright/test@^1.65.2, tailwindcss@^4.3.5, @tailwindcss/vite@^4.3.5, @types/node@^26.6.6, @types/react@^19.3.0 (+35 more)

### Community 5 - "wireless.ts"
Cohesion: 0.08
Nodes (46): dependencies, @fontsource-variable/inter@^5.3.0, @fontsource-variable/jetbrains-mono@^5.3.0, react@^19.3.1, react-dom@^19.3.1, three@^0.187.0, zustand@^5.1.0, @fontsource-variable/inter (+38 more)

### Community 6 - "CliSession"
Cohesion: 0.13
Nodes (8): CmdSession, echoText(), hopRow(), hopTime(), row(), vary(), HostSessions, runCmd()

### Community 8 - "rack-mesh.ts"
Cohesion: 0.18
Nodes (11): troika-three-text@^0.54.0, troika-three-text, DevicePose, PhysicalRack, RACK_POS, RACK_ROT_Y, RACK_SLOT_COUNT, RACK_SLOT_YS (+3 more)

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

### Community 16 - ".constructor"
Cohesion: 0.42
Nodes (10): StaticBatch, std(), buildPhysicalCabinet(), assembleDevice(), box(), buildDeviceDisplayModel(), buildHardware(), part() (+2 more)

### Community 17 - "packet-pulse.ts"
Cohesion: 0.08
Nodes (28): listeners, onTraffic(), TrafficEvent, TrafficKind, TrafficListener, PortView, ActivePulse, BeadVisual (+20 more)

### Community 18 - "constants.ts"
Cohesion: 0.21
Nodes (12): Anchor, CABLE_LENGTH, CABLE_LENGTHS, CABLE_RADIUS, GRAVITY, MAX_CABLES, MAX_STEPS_PER_FRAME, NODES (+4 more)

### Community 19 - "types.ts"
Cohesion: 0.12
Nodes (16): getContextHelp(), CliDeviceKind, CliMode, ConsoleDevId, ConsoleState, DeviceConfig, DeviceId, DevId (+8 more)

### Community 21 - "CliSession"
Cohesion: 0.24
Nodes (5): CliSession, CableLink, LAN, setup(), setup()

### Community 22 - "cmd.ts"
Cohesion: 0.06
Nodes (102): BANNER, CmdHost, CONSOLE_ONLY, LAPTOP_COMMANDS, PC_COMMANDS, runDhcpConfigCommand(), runGlobalConfigCommand(), runInterfaceConfigCommand() (+94 more)

### Community 23 - "devices.ts"
Cohesion: 0.06
Nodes (36): DeviceInstance, LabPort, Collider, accent, AssembledDevice, boltMat, brassPin, ciscoTeal (+28 more)

### Community 24 - "workshop.ts"
Cohesion: 0.39
Nodes (10): getVentMaterials(), canvas2d(), createOakWoodTexture(), createPlasterWallTexture(), createVentGridTexture(), createWhiteboardTexture(), createWorkshopFloorTexture(), WHITEBOARD_NODES (+2 more)

### Community 25 - "session.ts"
Cohesion: 0.17
Nodes (12): COMPLETIONS, wlcPrompt(), removeHostSessions(), resetExtraHostSessions(), createConsoleState(), createDefaultDevices(), createDefaultHosts(), createLab() (+4 more)

### Community 26 - "save.ts"
Cohesion: 0.19
Nodes (13): DeviceConfigs, WirelessState, DeviceLayout, clearSavedLab(), loadLab(), SavedLab, saveLab(), VALID_KINDS (+5 more)

### Community 27 - "engine.ts"
Cohesion: 0.14
Nodes (15): LedState, CableLengthKey, CABLE_COLORS, CableColor, HANDLE_NODE, Drag, Glide, LEDS (+7 more)

### Community 28 - "three"
Cohesion: 0.20
Nodes (6): three, Bucket, cache, tint(), troika-three-text, Text

### Community 30 - "orbit-camera.ts"
Cohesion: 0.14
Nodes (13): DESK_DEPTH, DESK_WIDTH, FirstPersonOptions, LookDrag, MOVE_KEYS, TOUCH_LOOK_SENS, DragMode, DragState (+5 more)

### Community 31 - "world.ts"
Cohesion: 0.21
Nodes (8): Vec3, CONSTRAINT_ITERS, FIXED_DT, CableWorld, collidePair(), nudge(), settle(), settleSteps()

### Community 32 - "DeviceKind"
Cohesion: 0.24
Nodes (10): DeviceKind, CABINET_POS, CabinetBay, PhysicalCabinet, SHELF_SPECS, PanelView, DevicePress, WORKSHOP_FLOOR_Y (+2 more)

### Community 33 - "LabEngine"
Cohesion: 0.06
Nodes (7): getHostSessions(), CableView, MovableDeviceId, isRackMountable(), LabEngine, RackMountKind, showToast()

### Community 34 - "cli-parity.test.ts"
Cohesion: 0.25
Nodes (5): MODES, originalCli(), ROUTER, SHOWS, SWITCH

## Knowledge Gaps
- **11 isolated node(s):** `applyPipeFilter`, `createOakWoodTexture`, `createPortLabelSprite`, `findNearestSnapPortByPOV`, `vlanAllowedOnSwitchPort` (+6 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 212 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **6 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `LabEngine` connect `LabEngine` to `DeviceKind`, `OrbitCamera`, `wireless.ts`, `rack-mesh.ts`, `packet-pulse.ts`, `cmd.ts`, `devices.ts`, `engine.ts`?**
  _High betweenness centrality (0.132) - this node is a cross-community bridge._
- **What connects `applyPipeFilter`, `createOakWoodTexture`, `createPortLabelSprite` to the rest of the system?**
  _11 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Legacy Monolithic Reference Prototype` be split into smaller, more focused modules?**
  _Cohesion score 0.07609427609427609 - nodes in this community are weakly interconnected._
- **Why does `three` connect `three` to `DeviceKind`, `cable-view.ts`, `package.json`, `cli-parity.test.ts`, `wireless.ts`, `rack-mesh.ts`, `packet-pulse.ts`, `devices.ts`, `workshop.ts`, `engine.ts`, `orbit-camera.ts`?**
  _High betweenness centrality (0.084) - this node is a cross-community bridge._
- **Should `cable-view.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.12648221343873517 - nodes in this community are weakly interconnected._
- **Why does `CliSession` connect `CliSession` to `network/lab.ts`, `LabEngine`, `cli-parity.test.ts`, `wireless.ts`, `CliSession`, `types.ts`, `cmd.ts`, `session.ts`, `save.ts`, `engine.ts`?**
  _High betweenness centrality (0.041) - this node is a cross-community bridge._
- **Should `package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.05442176870748299 - nodes in this community are weakly interconnected._