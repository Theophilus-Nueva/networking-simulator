# Graph Report - theo-network-simulator  (2026-12-06)

## Corpus Check
- 64 files · ~83,993 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 3 file(s) not represented in the graph (top: (none) 2, .css 1)

## Summary
- 821 nodes · 2393 edges · 32 communities (27 shown, 5 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 68 edges (avg confidence: 0.86)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `9dd9e6cf`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- network/lab.ts
- Legacy Monolithic Reference Prototype
- 3D Lab Engine & Interaction
- package.json
- troika-three-text.d.ts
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
- constants.ts
- packet-pulse.ts
- cable-view.ts
- CableBody
- FirstPersonCamera
- package.json
- cmd.ts
- devices.ts
- cabinet-mesh.ts
- engine.ts
- cabinet-mesh.ts
- lab.spec.ts
- .spawn
- workshop.ts
- vite.config.ts
- scripts

## God Nodes (most connected - your core abstractions)
1. `LabEngine` - 112 edges
2. `CliSession` - 37 edges
3. `CmdSession` - 35 edges
4. `hostInfo()` - 29 edges
5. `useUi` - 29 edges
6. `CableBody` - 25 edges
7. `isPortLinkUp()` - 24 edges
8. `activeLaptopAssociation()` - 22 edges
9. `FirstPersonCamera` - 21 edges
10. `showToast()` - 20 edges

## Surprising Connections (you probably didn't know these)
- `loose()` --calls--> `CableBody`  [EXTRACTED]
  src/test/physics.test.ts → src/physics/cable.ts
- `PortBlink` --references--> `PortView`  [EXTRACTED]
  src/scene/packet-pulse.ts → src/scene/devices.ts
- `index.html Application Entry Point` --implements--> `Network Lab Simulator`  [INFERRED]
  index.html → README.md
- `LabEngine` --references--> `FirstPersonCamera`  [EXTRACTED]
  src/scene/engine.ts → src/scene/first-person.ts
- `LabEngine` --references--> `PacketPulseSystem`  [EXTRACTED]
  src/scene/engine.ts → src/scene/packet-pulse.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Multi-Mode Cisco IOS CLI Command Dispatch Hierarchy** — reference_original_executeconsolecommand, reference_original_runexeccommand, reference_original_runglobalconfigcommand, reference_original_runinterfaceconfigcommand, reference_original_runvlanconfigcommand, reference_original_runlineconfigcommand, reference_original_rundhcpconfigcommand, reference_original_executeshowcommand [EXTRACTED 1.00]
- **Four-Layer Client Architecture** — readme_network_and_cli_layer, readme_physics_layer, readme_scene_layer, readme_ui_and_store_layer [EXTRACTED 1.00]
- **Deterministic 120Hz Verlet Cable Physics & Collision Pipeline** — reference_original_animate, reference_original_stepphysics, reference_original_verletcable, reference_original_resolvecablecollisions, reference_original_adddeviceobb [EXTRACTED 1.00]
- **3D Monitor Camera Glide & In-Bezel Terminal Projection Flow** — reference_original_openconsolemodal, reference_original_getmonitorfocuspose, reference_original_startcameratransition, reference_original_updatecameratransition, reference_original_updateconsolemodalprojection, reference_original_rendermonitorscreen [INFERRED 0.95]

## Communities (32 total, 5 thin omitted)

### Community 0 - "network/lab.ts"
Cohesion: 0.09
Nodes (41): addLabDevice(), common(), createApConfig(), createConsoleState(), createDefaultDevices(), createDefaultHosts(), createDeviceConfigs(), createHostIdentity() (+33 more)

### Community 1 - "Legacy Monolithic Reference Prototype"
Cohesion: 0.08
Nodes (55): activeDrag, addDeviceOBB, animate, applyPipeFilter, autoWireLab, buildPCStation, buildRouter, buildRunningConfig (+47 more)

### Community 2 - "3D Lab Engine & Interaction"
Cohesion: 0.05
Nodes (10): removeHostSessions(), resetExtraHostSessions(), CableView, PortView, LabEngine, clearSavedLab(), saveLab(), FocusDevice (+2 more)

### Community 3 - "package.json"
Cohesion: 0.14
Nodes (19): devDependencies, oxlint@^1.94.0, tailwindcss@^4.3.5, @types/node@^26.6.6, @types/react@^19.3.0, @types/react-dom@^19.3.0, @types/three@^0.187.0, typescript@~7.0.2 (+11 more)

### Community 5 - "wireless.ts"
Cohesion: 0.11
Nodes (43): react, bindDirectCliCallbacks(), cmd, directCliSessions, extraSessions, getDirectCliSession(), getEngine(), laptopSession (+35 more)

### Community 6 - "CliSession"
Cohesion: 0.07
Nodes (16): CmdSession, echoText(), hopRow(), hopTime(), row(), vary(), CliSession, bindHostCallbacks() (+8 more)

### Community 8 - "StaticBatch"
Cohesion: 0.41
Nodes (9): StaticBatch, buildPhysicalCabinet(), assembleDevice(), box(), buildDeviceDisplayModel(), buildHardware(), part(), buildPhysicalRack() (+1 more)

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

### Community 16 - "constants.ts"
Cohesion: 0.17
Nodes (16): Anchor, Vec3, CABLE_LENGTH, CABLE_LENGTHS, CABLE_RADIUS, CONSTRAINT_ITERS, FIXED_DT, GRAVITY (+8 more)

### Community 17 - "packet-pulse.ts"
Cohesion: 0.10
Nodes (20): listeners, onTraffic(), TrafficEvent, TrafficKind, TrafficListener, ActivePulse, BeadVisual, PacketPulseSystem (+12 more)

### Community 18 - "cable-view.ts"
Cohesion: 0.13
Nodes (19): box(), crossSection(), dir, mat4, ORIGIN, Place, place(), prevT (+11 more)

### Community 19 - "CableBody"
Cohesion: 0.19
Nodes (4): CableBody, collidePair(), nudge(), settle()

### Community 21 - "package.json"
Cohesion: 0.15
Nodes (13): dependencies, @fontsource/jetbrains-mono@^5.3.0, @fontsource-variable/inter@^5.3.0, @fontsource-variable/jetbrains-mono@^5.3.0, react@^19.3.1, react-dom@^19.3.1, three@^0.187.0, zustand@^5.1.0 (+5 more)

### Community 22 - "cmd.ts"
Cohesion: 0.06
Nodes (105): BANNER, CmdHost, CONSOLE_ONLY, LAPTOP_COMMANDS, PC_COMMANDS, runDhcpConfigCommand(), runGlobalConfigCommand(), runInterfaceConfigCommand() (+97 more)

### Community 23 - "devices.ts"
Cohesion: 0.06
Nodes (36): DeviceInstance, LabPort, Collider, accent, AssembledDevice, boltMat, brassPin, ciscoTeal (+28 more)

### Community 24 - "cabinet-mesh.ts"
Cohesion: 0.18
Nodes (12): troika-three-text@^0.54.0, troika-three-text, DevicePose, PanelView, PhysicalRack, RACK_POS, RACK_ROT_Y, RACK_SLOT_COUNT (+4 more)

### Community 25 - "engine.ts"
Cohesion: 0.15
Nodes (14): DESK_DEPTH, DESK_WIDTH, MAX_STEPS_PER_FRAME, CABLE_COLORS, HANDLE_NODE, Drag, Glide, LEDS (+6 more)

### Community 26 - "cabinet-mesh.ts"
Cohesion: 0.19
Nodes (9): DeviceKind, CABINET_POS, CabinetBay, PhysicalCabinet, SHELF_SPECS, MovableDeviceId, DevicePress, WORKSHOP_FLOOR_Y (+1 more)

### Community 27 - "lab.spec.ts"
Cohesion: 0.22
Nodes (6): @playwright/test@^1.65.2, @playwright/test, errors, settled(), Stats, stats()

### Community 28 - ".spawn"
Cohesion: 0.43
Nodes (4): CableLengthKey, CableColor, SavedCable, UiState

### Community 29 - "workshop.ts"
Cohesion: 0.22
Nodes (15): three, Bucket, cache, std(), tint(), buildPlug(), getVentMaterials(), canvas2d() (+7 more)

### Community 30 - "vite.config.ts"
Cohesion: 0.20
Nodes (9): @tailwindcss/vite@^4.3.5, vite@^8.4.0, @vitejs/plugin-react@^6.3.0, vitest@^5.1.2, @tailwindcss/vite, vite, @vitejs/plugin-react, vitest (+1 more)

### Community 31 - "scripts"
Cohesion: 0.29
Nodes (7): scripts, build, dev, lint, preview, test, test:e2e

## Knowledge Gaps
- **11 isolated node(s):** `applyPipeFilter`, `createOakWoodTexture`, `createPortLabelSprite`, `findNearestSnapPortByPOV`, `vlanAllowedOnSwitchPort` (+6 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 191 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **5 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `LabEngine` connect `3D Lab Engine & Interaction` to `wireless.ts`, `StaticBatch`, `packet-pulse.ts`, `FirstPersonCamera`, `cmd.ts`, `devices.ts`, `cabinet-mesh.ts`, `engine.ts`, `cabinet-mesh.ts`, `.spawn`?**
  _High betweenness centrality (0.136) - this node is a cross-community bridge._
- **What connects `applyPipeFilter`, `createOakWoodTexture`, `createPortLabelSprite` to the rest of the system?**
  _11 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `network/lab.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.09013605442176871 - nodes in this community are weakly interconnected._
- **Why does `three` connect `workshop.ts` to `network/lab.ts`, `package.json`, `troika-three-text.d.ts`, `packet-pulse.ts`, `cable-view.ts`, `package.json`, `devices.ts`, `cabinet-mesh.ts`, `engine.ts`, `cabinet-mesh.ts`?**
  _High betweenness centrality (0.076) - this node is a cross-community bridge._
- **Should `Legacy Monolithic Reference Prototype` be split into smaller, more focused modules?**
  _Cohesion score 0.07609427609427609 - nodes in this community are weakly interconnected._
- **Why does `CliSession` connect `CliSession` to `network/lab.ts`, `3D Lab Engine & Interaction`, `wireless.ts`, `StaticBatch`, `cmd.ts`, `engine.ts`?**
  _High betweenness centrality (0.044) - this node is a cross-community bridge._
- **Should `3D Lab Engine & Interaction` be split into smaller, more focused modules?**
  _Cohesion score 0.05325260052786834 - nodes in this community are weakly interconnected._