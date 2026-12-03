# Graph Report - theo-network-simulator  (2026-12-04)

## Corpus Check
- 55 files · ~70,987 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 3 file(s) not represented in the graph (top: (none) 2, .css 1)

## Summary
- 718 nodes · 1974 edges · 27 communities (23 shown, 4 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 58 edges (avg confidence: 0.86)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- dependencies
- Legacy Monolithic Reference Prototype
- 3D Lab Engine & Interaction
- package.json
- CmdSession
- wireless.ts
- cable-view.ts
- Network Lab Simulator
- cabinet-mesh.ts
- App TypeScript Config
- Node TypeScript Config
- Project Architecture & Entrypoint
- Oxlint Linter Config
- RJ45 Favicon Asset
- Root TypeScript References
- Vercel Hosting Headers
- network/lab.ts
- lab.spec.ts
- engine.ts
- engine.ts
- FirstPersonCamera
- vitest
- types.ts
- devices.ts
- buildHardware
- buildHardware
- scripts

## God Nodes (most connected - your core abstractions)
1. `LabEngine` - 82 edges
2. `CliSession` - 37 edges
3. `CmdSession` - 35 edges
4. `CableBody` - 24 edges
5. `useUi` - 24 edges
6. `isPortLinkUp()` - 21 edges
7. `FirstPersonCamera` - 19 edges
8. `DeviceKind` - 19 edges
9. `hostInfo()` - 19 edges
10. `isValidIPv4()` - 18 edges

## Surprising Connections (you probably didn't know these)
- `index.html Application Entry Point` --implements--> `Network Lab Simulator`  [INFERRED]
  index.html → README.md
- `CabinetBay` --references--> `DeviceKind`  [EXTRACTED]
  src/scene/cabinet-mesh.ts → src/network/types.ts
- `LabEngine` --references--> `PhysicalCabinet`  [EXTRACTED]
  src/scene/engine.ts → src/scene/cabinet-mesh.ts
- `buildPhysicalCabinet()` --calls--> `createLabelAtlas()`  [EXTRACTED]
  src/scene/cabinet-mesh.ts → src/scene/textures.ts
- `PortView` --references--> `LabPort`  [EXTRACTED]
  src/scene/devices.ts → src/network/types.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Multi-Mode Cisco IOS CLI Command Dispatch Hierarchy** — reference_original_executeconsolecommand, reference_original_runexeccommand, reference_original_runglobalconfigcommand, reference_original_runinterfaceconfigcommand, reference_original_runvlanconfigcommand, reference_original_runlineconfigcommand, reference_original_rundhcpconfigcommand, reference_original_executeshowcommand [EXTRACTED 1.00]
- **Four-Layer Client Architecture** — readme_network_and_cli_layer, readme_physics_layer, readme_scene_layer, readme_ui_and_store_layer [EXTRACTED 1.00]
- **Deterministic 120Hz Verlet Cable Physics & Collision Pipeline** — reference_original_animate, reference_original_stepphysics, reference_original_verletcable, reference_original_resolvecablecollisions, reference_original_adddeviceobb [EXTRACTED 1.00]
- **3D Monitor Camera Glide & In-Bezel Terminal Projection Flow** — reference_original_openconsolemodal, reference_original_getmonitorfocuspose, reference_original_startcameratransition, reference_original_updatecameratransition, reference_original_updateconsolemodalprojection, reference_original_rendermonitorscreen [INFERRED 0.95]

## Communities (27 total, 4 thin omitted)

### Community 0 - "dependencies"
Cohesion: 0.18
Nodes (11): dependencies, @fontsource-variable/inter@^5.3.0, @fontsource-variable/jetbrains-mono@^5.3.0, react@^19.3.1, react-dom@^19.3.1, three@^0.187.0, zustand@^5.1.0, @fontsource-variable/inter (+3 more)

### Community 1 - "Legacy Monolithic Reference Prototype"
Cohesion: 0.08
Nodes (55): activeDrag, addDeviceOBB, animate, applyPipeFilter, autoWireLab, buildPCStation, buildRouter, buildRunningConfig (+47 more)

### Community 2 - "3D Lab Engine & Interaction"
Cohesion: 0.07
Nodes (6): CableView, PortView, LabEngine, FocusDevice, PcApp, showToast()

### Community 3 - "package.json"
Cohesion: 0.14
Nodes (19): devDependencies, oxlint@^1.94.0, tailwindcss@^4.3.5, @types/node@^26.6.6, @types/react@^19.3.0, @types/react-dom@^19.3.0, @types/three@^0.187.0, typescript@~7.0.2 (+11 more)

### Community 4 - "CmdSession"
Cohesion: 0.07
Nodes (16): CmdSession, echoText(), hopRow(), hopTime(), row(), vary(), CliSession, wlcBanner() (+8 more)

### Community 5 - "wireless.ts"
Cohesion: 0.11
Nodes (36): react, bindDirectCliCallbacks(), bindHostCallbacks(), cmd, directCliSessions, extraSessions, getDirectCliSession(), getEngine() (+28 more)

### Community 6 - "cable-view.ts"
Cohesion: 0.10
Nodes (24): Bucket, cache, tint(), box(), buildPlug(), crossSection(), dir, HANDLE_NODE (+16 more)

### Community 8 - "cabinet-mesh.ts"
Cohesion: 0.23
Nodes (10): DeviceKind, CABINET_POS, CabinetBay, PhysicalCabinet, SHELF_SPECS, MovableDeviceId, PanelView, DevicePress (+2 more)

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

### Community 16 - "network/lab.ts"
Cohesion: 0.07
Nodes (68): runDhcpConfigCommand(), runGlobalConfigCommand(), runInterfaceConfigCommand(), runLineConfigCommand(), runVlanConfigCommand(), runExecCommand(), getContextHelp(), buildRunningConfig() (+60 more)

### Community 17 - "lab.spec.ts"
Cohesion: 0.22
Nodes (6): @playwright/test@^1.65.2, @playwright/test, errors, settled(), Stats, stats()

### Community 18 - "engine.ts"
Cohesion: 0.09
Nodes (25): Anchor, CableBody, Vec3, CABLE_LENGTH, CABLE_RADIUS, CONSTRAINT_ITERS, DESK_DEPTH, DESK_WIDTH (+17 more)

### Community 19 - "engine.ts"
Cohesion: 0.14
Nodes (19): DeviceConfigs, WirelessState, CABLE_COLORS, DEFAULT_LAYOUT, DEVICE_FOOTPRINTS, DeviceLayout, DevicePose, Drag (+11 more)

### Community 21 - "vitest"
Cohesion: 0.20
Nodes (9): @tailwindcss/vite@^4.3.5, vite@^8.4.0, @vitejs/plugin-react@^6.3.0, vitest@^5.1.2, @tailwindcss/vite, vite, @vitejs/plugin-react, vitest (+1 more)

### Community 22 - "types.ts"
Cohesion: 0.09
Nodes (68): BANNER, CmdHost, CONSOLE_ONLY, LAPTOP_COMMANDS, PC_COMMANDS, isValidIPv4(), runWlcCommand(), wlcHelp() (+60 more)

### Community 23 - "devices.ts"
Cohesion: 0.07
Nodes (34): DeviceInstance, LabPort, Collider, accent, AssembledDevice, boltMat, brassPin, ciscoTeal (+26 more)

### Community 24 - "buildHardware"
Cohesion: 0.41
Nodes (9): StaticBatch, std(), buildPhysicalCabinet(), assembleDevice(), box(), buildDeviceDisplayModel(), buildHardware(), getVentMaterials() (+1 more)

### Community 25 - "buildHardware"
Cohesion: 0.32
Nodes (12): three, canvas2d(), createLabelAtlas(), createOakWoodTexture(), createVentGridTexture(), createWhiteboardTexture(), createWindowViewTexture(), createWorkshopFloorTexture() (+4 more)

### Community 26 - "scripts"
Cohesion: 0.29
Nodes (7): scripts, build, dev, lint, preview, test, test:e2e

## Knowledge Gaps
- **11 isolated node(s):** `applyPipeFilter`, `createOakWoodTexture`, `createPortLabelSprite`, `findNearestSnapPortByPOV`, `vlanAllowedOnSwitchPort` (+6 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 175 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **4 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `LabEngine` connect `3D Lab Engine & Interaction` to `wireless.ts`, `cabinet-mesh.ts`, `engine.ts`, `FirstPersonCamera`, `types.ts`, `devices.ts`?**
  _High betweenness centrality (0.110) - this node is a cross-community bridge._
- **What connects `applyPipeFilter`, `createOakWoodTexture`, `createPortLabelSprite` to the rest of the system?**
  _11 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Legacy Monolithic Reference Prototype` be split into smaller, more focused modules?**
  _Cohesion score 0.07609427609427609 - nodes in this community are weakly interconnected._
- **Why does `three` connect `buildHardware` to `dependencies`, `package.json`, `cable-view.ts`, `cabinet-mesh.ts`, `network/lab.ts`, `engine.ts`, `engine.ts`, `devices.ts`?**
  _High betweenness centrality (0.069) - this node is a cross-community bridge._
- **Should `3D Lab Engine & Interaction` be split into smaller, more focused modules?**
  _Cohesion score 0.07199529826623567 - nodes in this community are weakly interconnected._
- **Why does `CmdSession` connect `CmdSession` to `3D Lab Engine & Interaction`, `engine.ts`, `wireless.ts`, `types.ts`?**
  _High betweenness centrality (0.051) - this node is a cross-community bridge._
- **Should `package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.1368421052631579 - nodes in this community are weakly interconnected._