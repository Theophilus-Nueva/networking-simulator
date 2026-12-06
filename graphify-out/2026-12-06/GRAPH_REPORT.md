# Graph Report - theo-network-simulator  (2026-12-06)

## Corpus Check
- 59 files · ~77,136 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 3 file(s) not represented in the graph (top: (none) 2, .css 1)

## Summary
- 762 nodes · 2160 edges · 28 communities (22 shown, 6 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 60 edges (avg confidence: 0.86)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `d6280e52`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- network/lab.ts
- Legacy Monolithic Reference Prototype
- 3D Lab Engine & Interaction
- package.json
- CmdSession
- wireless.ts
- cabinet-mesh.ts
- Network Lab Simulator
- batch.ts
- App TypeScript Config
- Node TypeScript Config
- Project Architecture & Entrypoint
- Oxlint Linter Config
- RJ45 Favicon Asset
- Root TypeScript References
- Vercel Hosting Headers
- engine.ts
- world.ts
- cable-view.ts
- FirstPersonCamera
- constants.ts
- reach.ts
- devices.ts
- CableBody
- cabinet-mesh.ts
- StaticBatch
- workshop.ts
- troika-three-text.d.ts

## God Nodes (most connected - your core abstractions)
1. `LabEngine` - 99 edges
2. `CliSession` - 37 edges
3. `CmdSession` - 35 edges
4. `useUi` - 26 edges
5. `CableBody` - 25 edges
6. `isPortLinkUp()` - 21 edges
7. `FirstPersonCamera` - 19 edges
8. `DeviceKind` - 19 edges
9. `hostInfo()` - 19 edges
10. `isValidIPv4()` - 18 edges

## Surprising Connections (you probably didn't know these)
- `loose()` --calls--> `CableBody`  [EXTRACTED]
  src/test/physics.test.ts → src/physics/cable.ts
- `index.html Application Entry Point` --implements--> `Network Lab Simulator`  [INFERRED]
  index.html → README.md
- `DevicePress` --references--> `MovableDeviceId`  [EXTRACTED]
  src/scene/engine.ts → src/scene/devices.ts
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

## Communities (28 total, 6 thin omitted)

### Community 0 - "network/lab.ts"
Cohesion: 0.07
Nodes (46): removeHostSessions(), resetExtraHostSessions(), addLabDevice(), common(), createApConfig(), createConsoleState(), createDefaultDevices(), createDefaultHosts() (+38 more)

### Community 1 - "Legacy Monolithic Reference Prototype"
Cohesion: 0.08
Nodes (55): activeDrag, addDeviceOBB, animate, applyPipeFilter, autoWireLab, buildPCStation, buildRouter, buildRunningConfig (+47 more)

### Community 2 - "3D Lab Engine & Interaction"
Cohesion: 0.07
Nodes (6): CableColor, CableView, MovableDeviceId, PortView, LabEngine, showToast()

### Community 3 - "package.json"
Cohesion: 0.05
Nodes (43): @fontsource/jetbrains-mono@^5.3.0, devDependencies, oxlint@^1.94.0, @playwright/test@^1.65.2, tailwindcss@^4.3.5, @tailwindcss/vite@^4.3.5, @types/node@^26.6.6, @types/react@^19.3.0 (+35 more)

### Community 4 - "CmdSession"
Cohesion: 0.08
Nodes (14): CmdSession, echoText(), hopRow(), hopTime(), row(), vary(), CliSession, HostSessions (+6 more)

### Community 5 - "wireless.ts"
Cohesion: 0.08
Nodes (48): dependencies, @fontsource-variable/inter@^5.3.0, @fontsource-variable/jetbrains-mono@^5.3.0, react@^19.3.1, react-dom@^19.3.1, three@^0.187.0, zustand@^5.1.0, @fontsource-variable/inter (+40 more)

### Community 6 - "cabinet-mesh.ts"
Cohesion: 0.31
Nodes (8): DeviceKind, CABINET_POS, CabinetBay, PhysicalCabinet, SHELF_SPECS, PanelView, DevicePress, WORKSHOP_FLOOR_Y

### Community 8 - "batch.ts"
Cohesion: 0.50
Nodes (3): Bucket, cache, tint()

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

### Community 16 - "engine.ts"
Cohesion: 0.18
Nodes (11): CableLengthKey, MAX_STEPS_PER_FRAME, CABLE_COLORS, HANDLE_NODE, Drag, Glide, LEDS, ScreenSurface (+3 more)

### Community 17 - "world.ts"
Cohesion: 0.26
Nodes (7): Vec3, FIXED_DT, CableWorld, collidePair(), nudge(), settle(), settleSteps()

### Community 18 - "cable-view.ts"
Cohesion: 0.13
Nodes (19): box(), crossSection(), dir, mat4, ORIGIN, Place, place(), prevT (+11 more)

### Community 21 - "constants.ts"
Cohesion: 0.16
Nodes (17): Anchor, CABLE_LENGTH, CABLE_LENGTHS, CABLE_RADIUS, CONSTRAINT_ITERS, DESK_DEPTH, DESK_WIDTH, GRAVITY (+9 more)

### Community 22 - "reach.ts"
Cohesion: 0.06
Nodes (106): BANNER, CmdHost, CONSOLE_ONLY, LAPTOP_COMMANDS, PC_COMMANDS, runDhcpConfigCommand(), runGlobalConfigCommand(), runInterfaceConfigCommand() (+98 more)

### Community 23 - "devices.ts"
Cohesion: 0.06
Nodes (36): DeviceInstance, LabPort, Collider, accent, AssembledDevice, boltMat, brassPin, ciscoTeal (+28 more)

### Community 26 - "cabinet-mesh.ts"
Cohesion: 0.17
Nodes (13): troika-three-text@^0.54.0, three, troika-three-text, DevicePose, PhysicalRack, RACK_POS, RACK_ROT_Y, RACK_SLOT_COUNT (+5 more)

### Community 28 - "StaticBatch"
Cohesion: 0.33
Nodes (11): StaticBatch, std(), buildPhysicalCabinet(), buildPlug(), assembleDevice(), box(), buildDeviceDisplayModel(), buildHardware() (+3 more)

### Community 29 - "workshop.ts"
Cohesion: 0.45
Nodes (9): canvas2d(), createOakWoodTexture(), createVentGridTexture(), createWhiteboardTexture(), createWindowViewTexture(), createWorkshopFloorTexture(), WHITEBOARD_NODES, box() (+1 more)

## Knowledge Gaps
- **11 isolated node(s):** `applyPipeFilter`, `createOakWoodTexture`, `createPortLabelSprite`, `findNearestSnapPortByPOV`, `vlanAllowedOnSwitchPort` (+6 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 183 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **6 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `LabEngine` connect `3D Lab Engine & Interaction` to `wireless.ts`, `cabinet-mesh.ts`, `engine.ts`, `FirstPersonCamera`, `reach.ts`, `devices.ts`, `cabinet-mesh.ts`?**
  _High betweenness centrality (0.129) - this node is a cross-community bridge._
- **What connects `applyPipeFilter`, `createOakWoodTexture`, `createPortLabelSprite` to the rest of the system?**
  _11 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `network/lab.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.07205513784461152 - nodes in this community are weakly interconnected._
- **Why does `three` connect `cabinet-mesh.ts` to `network/lab.ts`, `package.json`, `wireless.ts`, `cabinet-mesh.ts`, `batch.ts`, `engine.ts`, `cable-view.ts`, `constants.ts`, `devices.ts`, `workshop.ts`, `troika-three-text.d.ts`?**
  _High betweenness centrality (0.076) - this node is a cross-community bridge._
- **Should `Legacy Monolithic Reference Prototype` be split into smaller, more focused modules?**
  _Cohesion score 0.07609427609427609 - nodes in this community are weakly interconnected._
- **Why does `CmdSession` connect `CmdSession` to `network/lab.ts`, `3D Lab Engine & Interaction`, `wireless.ts`, `engine.ts`, `reach.ts`?**
  _High betweenness centrality (0.049) - this node is a cross-community bridge._
- **Should `3D Lab Engine & Interaction` be split into smaller, more focused modules?**
  _Cohesion score 0.06606060606060606 - nodes in this community are weakly interconnected._