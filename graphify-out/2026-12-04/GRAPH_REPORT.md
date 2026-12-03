# Graph Report - theo-network-simulator  (2026-12-04)

## Corpus Check
- 55 files · ~71,520 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 3 file(s) not represented in the graph (top: (none) 2, .css 1)

## Summary
- 710 nodes · 1949 edges · 26 communities (22 shown, 4 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 56 edges (avg confidence: 0.86)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- CliSession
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
- session.ts
- network/lab.ts
- engine.ts
- types.ts
- FirstPersonCamera
- cli-parity.test.ts
- types.ts
- devices.ts
- buildHardware
- buildHardware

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
- `CabinetBay` --references--> `DeviceKind`  [EXTRACTED]
  src/scene/cabinet-mesh.ts → src/network/types.ts
- `index.html Application Entry Point` --implements--> `Network Lab Simulator`  [INFERRED]
  index.html → README.md
- `buildWorkshop()` --calls--> `StaticBatch`  [EXTRACTED]
  src/scene/workshop.ts → src/scene/batch.ts
- `startEngine()` --calls--> `LabEngine`  [EXTRACTED]
  src/lab.ts → src/scene/engine.ts
- `LabEngine` --references--> `PhysicalCabinet`  [EXTRACTED]
  src/scene/engine.ts → src/scene/cabinet-mesh.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Multi-Mode Cisco IOS CLI Command Dispatch Hierarchy** — reference_original_executeconsolecommand, reference_original_runexeccommand, reference_original_runglobalconfigcommand, reference_original_runinterfaceconfigcommand, reference_original_runvlanconfigcommand, reference_original_runlineconfigcommand, reference_original_rundhcpconfigcommand, reference_original_executeshowcommand [EXTRACTED 1.00]
- **Four-Layer Client Architecture** — readme_network_and_cli_layer, readme_physics_layer, readme_scene_layer, readme_ui_and_store_layer [EXTRACTED 1.00]
- **Deterministic 120Hz Verlet Cable Physics & Collision Pipeline** — reference_original_animate, reference_original_stepphysics, reference_original_verletcable, reference_original_resolvecablecollisions, reference_original_adddeviceobb [EXTRACTED 1.00]
- **3D Monitor Camera Glide & In-Bezel Terminal Projection Flow** — reference_original_openconsolemodal, reference_original_getmonitorfocuspose, reference_original_startcameratransition, reference_original_updatecameratransition, reference_original_updateconsolemodalprojection, reference_original_rendermonitorscreen [INFERRED 0.95]

## Communities (26 total, 4 thin omitted)

### Community 0 - "CliSession"
Cohesion: 0.16
Nodes (8): CliSession, wlcBanner(), wlcPrompt(), laptopCmd, CableLink, LAN, setup(), setup()

### Community 1 - "Legacy Monolithic Reference Prototype"
Cohesion: 0.08
Nodes (55): activeDrag, addDeviceOBB, animate, applyPipeFilter, autoWireLab, buildPCStation, buildRouter, buildRunningConfig (+47 more)

### Community 2 - "3D Lab Engine & Interaction"
Cohesion: 0.07
Nodes (8): DeviceKind, CableView, MovableDeviceId, PortView, DevicePress, LabEngine, FocusDevice, showToast()

### Community 3 - "package.json"
Cohesion: 0.06
Nodes (41): devDependencies, oxlint@^1.94.0, @playwright/test@^1.65.2, tailwindcss@^4.3.5, @tailwindcss/vite@^4.3.5, @types/node@^26.6.6, @types/react@^19.3.0, @types/react-dom@^19.3.0 (+33 more)

### Community 4 - "CmdSession"
Cohesion: 0.12
Nodes (8): CmdSession, echoText(), hopRow(), hopTime(), row(), vary(), HostSessions, runCmd()

### Community 5 - "wireless.ts"
Cohesion: 0.08
Nodes (48): dependencies, @fontsource-variable/inter@^5.3.0, @fontsource-variable/jetbrains-mono@^5.3.0, react@^19.3.1, react-dom@^19.3.1, three@^0.187.0, zustand@^5.1.0, @fontsource-variable/inter (+40 more)

### Community 6 - "cable-view.ts"
Cohesion: 0.11
Nodes (22): box(), buildPlug(), CABLE_COLORS, crossSection(), dir, HANDLE_NODE, mat4, ORIGIN (+14 more)

### Community 8 - "cabinet-mesh.ts"
Cohesion: 0.16
Nodes (12): three, MAX_DEVICES, MAX_PER_KIND, Bucket, cache, tint(), CABINET_POS, CabinetBay (+4 more)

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

### Community 16 - "session.ts"
Cohesion: 0.21
Nodes (23): runDhcpConfigCommand(), runGlobalConfigCommand(), runInterfaceConfigCommand(), runLineConfigCommand(), runVlanConfigCommand(), runExecCommand(), getContextHelp(), buildRunningConfig() (+15 more)

### Community 17 - "network/lab.ts"
Cohesion: 0.21
Nodes (21): addLabDevice(), common(), createApConfig(), createDefaultHosts(), createDeviceConfigs(), createHostIdentity(), createLaptopWifiState(), createPortsForDevice() (+13 more)

### Community 18 - "engine.ts"
Cohesion: 0.07
Nodes (40): LedState, Anchor, CableBody, Vec3, CABLE_LENGTH, CABLE_RADIUS, CONSTRAINT_ITERS, DESK_DEPTH (+32 more)

### Community 19 - "types.ts"
Cohesion: 0.10
Nodes (18): ApConfig, CliDeviceKind, CliMode, ConsoleDevId, ConsoleState, DeviceConfig, DeviceConfigs, DeviceId (+10 more)

### Community 21 - "cli-parity.test.ts"
Cohesion: 0.19
Nodes (9): createConsoleState(), createDefaultDevices(), createLab(), createPorts(), MODES, originalCli(), ROUTER, SHOWS (+1 more)

### Community 22 - "types.ts"
Cohesion: 0.09
Nodes (64): BANNER, CmdHost, CONSOLE_ONLY, LAPTOP_COMMANDS, PC_COMMANDS, isValidIPv4(), runWlcCommand(), wlcHelp() (+56 more)

### Community 23 - "devices.ts"
Cohesion: 0.07
Nodes (33): DeviceInstance, LabPort, Collider, accent, boltMat, brassPin, ciscoTeal, ColliderBinding (+25 more)

### Community 24 - "buildHardware"
Cohesion: 0.62
Nodes (4): StaticBatch, buildPhysicalCabinet(), box(), buildHardware()

### Community 25 - "buildHardware"
Cohesion: 0.32
Nodes (12): std(), canvas2d(), createLabelAtlas(), createOakWoodTexture(), createVentGridTexture(), createWhiteboardTexture(), createWindowViewTexture(), createWorkshopFloorTexture() (+4 more)

## Knowledge Gaps
- **11 isolated node(s):** `applyPipeFilter`, `createOakWoodTexture`, `createPortLabelSprite`, `findNearestSnapPortByPOV`, `vlanAllowedOnSwitchPort` (+6 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 172 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **4 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `LabEngine` connect `3D Lab Engine & Interaction` to `wireless.ts`, `cabinet-mesh.ts`, `engine.ts`, `FirstPersonCamera`, `types.ts`, `devices.ts`?**
  _High betweenness centrality (0.111) - this node is a cross-community bridge._
- **What connects `applyPipeFilter`, `createOakWoodTexture`, `createPortLabelSprite` to the rest of the system?**
  _11 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Legacy Monolithic Reference Prototype` be split into smaller, more focused modules?**
  _Cohesion score 0.07609427609427609 - nodes in this community are weakly interconnected._
- **Why does `three` connect `cabinet-mesh.ts` to `package.json`, `wireless.ts`, `cable-view.ts`, `engine.ts`, `cli-parity.test.ts`, `devices.ts`, `buildHardware`?**
  _High betweenness centrality (0.069) - this node is a cross-community bridge._
- **Should `3D Lab Engine & Interaction` be split into smaller, more focused modules?**
  _Cohesion score 0.07031463748290014 - nodes in this community are weakly interconnected._
- **Why does `CmdSession` connect `CmdSession` to `CliSession`, `3D Lab Engine & Interaction`, `wireless.ts`, `engine.ts`, `types.ts`?**
  _High betweenness centrality (0.052) - this node is a cross-community bridge._
- **Should `package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.05735430157261795 - nodes in this community are weakly interconnected._