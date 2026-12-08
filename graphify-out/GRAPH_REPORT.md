# Graph Report - theo-network-simulator  (2026-12-08)

## Corpus Check
- 64 files · ~88,994 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 3 file(s) not represented in the graph (top: (none) 2, .css 1)

## Summary
- 849 nodes · 2532 edges · 28 communities (23 shown, 5 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 72 edges (avg confidence: 0.86)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `0b577f2e`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- network/lab.ts
- Legacy Monolithic Reference Prototype
- cable-view.ts
- package.json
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
- CableBody
- packet-pulse.ts
- engine.ts
- dependencies
- FirstPersonCamera
- lab.spec.ts
- cmd.ts
- devices.ts
- workshop.ts
- vitest
- scripts
- troika-three-text.d.ts
- LabEngine

## God Nodes (most connected - your core abstractions)
1. `LabEngine` - 120 edges
2. `CliSession` - 37 edges
3. `CmdSession` - 35 edges
4. `hostInfo()` - 30 edges
5. `useUi` - 28 edges
6. `isPortLinkUp()` - 27 edges
7. `DeviceKind` - 26 edges
8. `CableBody` - 25 edges
9. `showToast()` - 23 edges
10. `activeLaptopAssociation()` - 23 edges

## Surprising Connections (you probably didn't know these)
- `loose()` --calls--> `CableBody`  [EXTRACTED]
  src/test/physics.test.ts → src/physics/cable.ts
- `PortBlink` --references--> `PortView`  [EXTRACTED]
  src/scene/packet-pulse.ts → src/scene/devices.ts
- `index.html Application Entry Point` --implements--> `Network Lab Simulator`  [INFERRED]
  index.html → README.md
- `buildPlug()` --calls--> `std()`  [EXTRACTED]
  src/scene/cable-view.ts → src/scene/batch.ts
- `buildWorkshop()` --calls--> `buildPlug()`  [EXTRACTED]
  src/scene/workshop.ts → src/scene/cable-view.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Multi-Mode Cisco IOS CLI Command Dispatch Hierarchy** — reference_original_executeconsolecommand, reference_original_runexeccommand, reference_original_runglobalconfigcommand, reference_original_runinterfaceconfigcommand, reference_original_runvlanconfigcommand, reference_original_runlineconfigcommand, reference_original_rundhcpconfigcommand, reference_original_executeshowcommand [EXTRACTED 1.00]
- **Four-Layer Client Architecture** — readme_network_and_cli_layer, readme_physics_layer, readme_scene_layer, readme_ui_and_store_layer [EXTRACTED 1.00]
- **Deterministic 120Hz Verlet Cable Physics & Collision Pipeline** — reference_original_animate, reference_original_stepphysics, reference_original_verletcable, reference_original_resolvecablecollisions, reference_original_adddeviceobb [EXTRACTED 1.00]
- **3D Monitor Camera Glide & In-Bezel Terminal Projection Flow** — reference_original_openconsolemodal, reference_original_getmonitorfocuspose, reference_original_startcameratransition, reference_original_updatecameratransition, reference_original_updateconsolemodalprojection, reference_original_rendermonitorscreen [INFERRED 0.95]

## Communities (28 total, 5 thin omitted)

### Community 0 - "network/lab.ts"
Cohesion: 0.07
Nodes (45): removeHostSessions(), resetExtraHostSessions(), addLabDevice(), common(), createApConfig(), createConsoleState(), createDefaultDevices(), createDefaultHosts() (+37 more)

### Community 1 - "Legacy Monolithic Reference Prototype"
Cohesion: 0.08
Nodes (55): activeDrag, addDeviceOBB, animate, applyPipeFilter, autoWireLab, buildPCStation, buildRouter, buildRunningConfig (+47 more)

### Community 2 - "cable-view.ts"
Cohesion: 0.09
Nodes (29): CableLengthKey, Bucket, cache, tint(), box(), buildPlug(), CABLE_COLORS, CableColor (+21 more)

### Community 3 - "package.json"
Cohesion: 0.14
Nodes (19): devDependencies, oxlint@^1.94.0, tailwindcss@^4.3.5, @types/node@^26.6.6, @types/react@^19.3.0, @types/react-dom@^19.3.0, @types/three@^0.187.0, typescript@~7.0.2 (+11 more)

### Community 5 - "wireless.ts"
Cohesion: 0.09
Nodes (50): react, bindDirectCliCallbacks(), bindHostCallbacks(), cmd, directCliSessions, extraSessions, getDirectCliSession(), getEngine() (+42 more)

### Community 6 - "CliSession"
Cohesion: 0.07
Nodes (16): CmdSession, echoText(), hopRow(), hopTime(), row(), vary(), CliSession, wlcBanner() (+8 more)

### Community 8 - "rack-mesh.ts"
Cohesion: 0.17
Nodes (22): StaticBatch, std(), buildPhysicalCabinet(), CABINET_POS, PhysicalCabinet, SHELF_SPECS, assembleDevice(), box() (+14 more)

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

### Community 16 - "CableBody"
Cohesion: 0.19
Nodes (4): CableBody, collidePair(), nudge(), settle()

### Community 17 - "packet-pulse.ts"
Cohesion: 0.09
Nodes (26): listeners, onTraffic(), TrafficEvent, TrafficKind, TrafficListener, ActivePulse, BeadVisual, PacketPulseSystem (+18 more)

### Community 18 - "engine.ts"
Cohesion: 0.10
Nodes (32): LedState, Anchor, Vec3, CABLE_LENGTH, CABLE_LENGTHS, CABLE_RADIUS, CONSTRAINT_ITERS, DESK_DEPTH (+24 more)

### Community 19 - "dependencies"
Cohesion: 0.15
Nodes (13): dependencies, @fontsource/jetbrains-mono@^5.3.0, @fontsource-variable/inter@^5.3.0, @fontsource-variable/jetbrains-mono@^5.3.0, react@^19.3.1, react-dom@^19.3.1, three@^0.187.0, zustand@^5.1.0 (+5 more)

### Community 21 - "lab.spec.ts"
Cohesion: 0.22
Nodes (6): @playwright/test@^1.65.2, @playwright/test, errors, settled(), Stats, stats()

### Community 22 - "cmd.ts"
Cohesion: 0.06
Nodes (106): BANNER, CmdHost, CONSOLE_ONLY, LAPTOP_COMMANDS, PC_COMMANDS, runDhcpConfigCommand(), runGlobalConfigCommand(), runInterfaceConfigCommand() (+98 more)

### Community 23 - "devices.ts"
Cohesion: 0.06
Nodes (40): DeviceInstance, DeviceKind, LabPort, Collider, CabinetBay, accent, AssembledDevice, boltMat (+32 more)

### Community 24 - "workshop.ts"
Cohesion: 0.22
Nodes (15): troika-three-text@^0.54.0, three, troika-three-text, getVentMaterials(), canvas2d(), createOakWoodTexture(), createPlasterWallTexture(), createVentGridTexture() (+7 more)

### Community 25 - "vitest"
Cohesion: 0.20
Nodes (9): @tailwindcss/vite@^4.3.5, vite@^8.4.0, @vitejs/plugin-react@^6.3.0, vitest@^5.1.2, @tailwindcss/vite, vite, @vitejs/plugin-react, vitest (+1 more)

### Community 26 - "scripts"
Cohesion: 0.29
Nodes (7): scripts, build, dev, lint, preview, test, test:e2e

### Community 33 - "LabEngine"
Cohesion: 0.06
Nodes (8): CableView, MovableDeviceId, PortView, isRackMountable(), LabEngine, RackMountKind, FocusDevice, showToast()

## Knowledge Gaps
- **11 isolated node(s):** `applyPipeFilter`, `createOakWoodTexture`, `createPortLabelSprite`, `findNearestSnapPortByPOV`, `vlanAllowedOnSwitchPort` (+6 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 198 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **5 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `LabEngine` connect `LabEngine` to `wireless.ts`, `rack-mesh.ts`, `packet-pulse.ts`, `engine.ts`, `FirstPersonCamera`, `cmd.ts`, `devices.ts`?**
  _High betweenness centrality (0.135) - this node is a cross-community bridge._
- **What connects `applyPipeFilter`, `createOakWoodTexture`, `createPortLabelSprite` to the rest of the system?**
  _11 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `network/lab.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.07402597402597402 - nodes in this community are weakly interconnected._
- **Why does `three` connect `workshop.ts` to `network/lab.ts`, `cable-view.ts`, `package.json`, `rack-mesh.ts`, `packet-pulse.ts`, `engine.ts`, `dependencies`, `devices.ts`, `troika-three-text.d.ts`?**
  _High betweenness centrality (0.072) - this node is a cross-community bridge._
- **Should `Legacy Monolithic Reference Prototype` be split into smaller, more focused modules?**
  _Cohesion score 0.07609427609427609 - nodes in this community are weakly interconnected._
- **Why does `CliSession` connect `CliSession` to `network/lab.ts`, `LabEngine`, `wireless.ts`, `engine.ts`, `cmd.ts`?**
  _High betweenness centrality (0.042) - this node is a cross-community bridge._
- **Should `cable-view.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.08712121212121213 - nodes in this community are weakly interconnected._