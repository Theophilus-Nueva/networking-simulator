# Graph Report - theo-network-simulator  (2026-12-06)

## Corpus Check
- 61 files · ~79,104 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 3 file(s) not represented in the graph (top: (none) 2, .css 1)

## Summary
- 771 nodes · 2219 edges · 23 communities (19 shown, 4 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 61 edges (avg confidence: 0.86)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `0bd9db92`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- network/lab.ts
- Legacy Monolithic Reference Prototype
- 3D Lab Engine & Interaction
- package.json
- CmdSession
- wireless.ts
- cmd.ts
- Network Lab Simulator
- StaticBatch
- App TypeScript Config
- Node TypeScript Config
- Project Architecture & Entrypoint
- Oxlint Linter Config
- RJ45 Favicon Asset
- Root TypeScript References
- Vercel Hosting Headers
- engine.ts
- cable-view.ts
- FirstPersonCamera
- reach.ts
- devices.ts
- cabinet-mesh.ts
- workshop.ts

## God Nodes (most connected - your core abstractions)
1. `LabEngine` - 100 edges
2. `CliSession` - 37 edges
3. `CmdSession` - 35 edges
4. `useUi` - 28 edges
5. `CableBody` - 25 edges
6. `hostInfo()` - 25 edges
7. `isPortLinkUp()` - 21 edges
8. `activeLaptopAssociation()` - 21 edges
9. `FirstPersonCamera` - 19 edges
10. `DeviceKind` - 19 edges

## Surprising Connections (you probably didn't know these)
- `CabinetBay` --references--> `DeviceKind`  [EXTRACTED]
  src/scene/cabinet-mesh.ts → src/network/types.ts
- `index.html Application Entry Point` --implements--> `Network Lab Simulator`  [INFERRED]
  index.html → README.md
- `PhysicalCabinet` --references--> `DeviceKind`  [EXTRACTED]
  src/scene/cabinet-mesh.ts → src/network/types.ts
- `LabEngine` --references--> `PhysicalCabinet`  [EXTRACTED]
  src/scene/engine.ts → src/scene/cabinet-mesh.ts
- `buildWorkshop()` --calls--> `StaticBatch`  [EXTRACTED]
  src/scene/workshop.ts → src/scene/batch.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Multi-Mode Cisco IOS CLI Command Dispatch Hierarchy** — reference_original_executeconsolecommand, reference_original_runexeccommand, reference_original_runglobalconfigcommand, reference_original_runinterfaceconfigcommand, reference_original_runvlanconfigcommand, reference_original_runlineconfigcommand, reference_original_rundhcpconfigcommand, reference_original_executeshowcommand [EXTRACTED 1.00]
- **Four-Layer Client Architecture** — readme_network_and_cli_layer, readme_physics_layer, readme_scene_layer, readme_ui_and_store_layer [EXTRACTED 1.00]
- **Deterministic 120Hz Verlet Cable Physics & Collision Pipeline** — reference_original_animate, reference_original_stepphysics, reference_original_verletcable, reference_original_resolvecablecollisions, reference_original_adddeviceobb [EXTRACTED 1.00]
- **3D Monitor Camera Glide & In-Bezel Terminal Projection Flow** — reference_original_openconsolemodal, reference_original_getmonitorfocuspose, reference_original_startcameratransition, reference_original_updatecameratransition, reference_original_updateconsolemodalprojection, reference_original_rendermonitorscreen [INFERRED 0.95]

## Communities (23 total, 4 thin omitted)

### Community 0 - "network/lab.ts"
Cohesion: 0.11
Nodes (31): removeHostSessions(), resetExtraHostSessions(), addLabDevice(), common(), createApConfig(), createConsoleState(), createDefaultDevices(), createDefaultHosts() (+23 more)

### Community 1 - "Legacy Monolithic Reference Prototype"
Cohesion: 0.08
Nodes (55): activeDrag, addDeviceOBB, animate, applyPipeFilter, autoWireLab, buildPCStation, buildRouter, buildRunningConfig (+47 more)

### Community 2 - "3D Lab Engine & Interaction"
Cohesion: 0.07
Nodes (8): removeLabDevice(), DeviceKind, CableView, MovableDeviceId, PortView, DevicePress, LabEngine, showToast()

### Community 3 - "package.json"
Cohesion: 0.05
Nodes (42): @fontsource/jetbrains-mono@^5.3.0, devDependencies, oxlint@^1.94.0, @playwright/test@^1.65.2, tailwindcss@^4.3.5, @tailwindcss/vite@^4.3.5, @types/node@^26.6.6, @types/react@^19.3.0 (+34 more)

### Community 4 - "CmdSession"
Cohesion: 0.08
Nodes (11): CmdSession, CliSession, wlcBanner(), wlcPrompt(), HostSessions, laptopCmd, CableLink, runCmd() (+3 more)

### Community 5 - "wireless.ts"
Cohesion: 0.09
Nodes (44): dependencies, @fontsource-variable/inter@^5.3.0, @fontsource-variable/jetbrains-mono@^5.3.0, react@^19.3.1, react-dom@^19.3.1, three@^0.187.0, troika-three-text@^0.54.0, zustand@^5.1.0 (+36 more)

### Community 6 - "cmd.ts"
Cohesion: 0.07
Nodes (61): vitest, BANNER, CmdHost, CONSOLE_ONLY, echoText(), hopRow(), hopTime(), LAPTOP_COMMANDS (+53 more)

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

### Community 16 - "engine.ts"
Cohesion: 0.05
Nodes (52): LedState, DeviceConfigs, WirelessState, Anchor, CableBody, Vec3, CABLE_LENGTH, CABLE_LENGTHS (+44 more)

### Community 18 - "cable-view.ts"
Cohesion: 0.11
Nodes (22): box(), buildPlug(), CABLE_COLORS, crossSection(), dir, HANDLE_NODE, mat4, ORIGIN (+14 more)

### Community 22 - "reach.ts"
Cohesion: 0.09
Nodes (62): runDhcpConfigCommand(), runGlobalConfigCommand(), runInterfaceConfigCommand(), runLineConfigCommand(), runVlanConfigCommand(), runExecCommand(), getContextHelp(), buildRunningConfig() (+54 more)

### Community 23 - "devices.ts"
Cohesion: 0.06
Nodes (36): DeviceInstance, LabPort, Collider, accent, AssembledDevice, boltMat, brassPin, ciscoTeal (+28 more)

### Community 26 - "cabinet-mesh.ts"
Cohesion: 0.11
Nodes (18): three, troika-three-text, Bucket, cache, tint(), CABINET_POS, CabinetBay, PhysicalCabinet (+10 more)

### Community 29 - "workshop.ts"
Cohesion: 0.40
Nodes (9): getVentMaterials(), canvas2d(), createOakWoodTexture(), createVentGridTexture(), createWhiteboardTexture(), createWorkshopFloorTexture(), WHITEBOARD_NODES, box() (+1 more)

## Knowledge Gaps
- **11 isolated node(s):** `applyPipeFilter`, `createOakWoodTexture`, `createPortLabelSprite`, `findNearestSnapPortByPOV`, `vlanAllowedOnSwitchPort` (+6 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 182 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **4 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `LabEngine` connect `3D Lab Engine & Interaction` to `wireless.ts`, `cmd.ts`, `engine.ts`, `FirstPersonCamera`, `devices.ts`, `cabinet-mesh.ts`?**
  _High betweenness centrality (0.128) - this node is a cross-community bridge._
- **What connects `applyPipeFilter`, `createOakWoodTexture`, `createPortLabelSprite` to the rest of the system?**
  _11 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `network/lab.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.11379800853485064 - nodes in this community are weakly interconnected._
- **Why does `three` connect `cabinet-mesh.ts` to `network/lab.ts`, `package.json`, `wireless.ts`, `engine.ts`, `cable-view.ts`, `devices.ts`, `workshop.ts`?**
  _High betweenness centrality (0.074) - this node is a cross-community bridge._
- **Should `Legacy Monolithic Reference Prototype` be split into smaller, more focused modules?**
  _Cohesion score 0.07609427609427609 - nodes in this community are weakly interconnected._
- **Why does `CmdSession` connect `CmdSession` to `network/lab.ts`, `3D Lab Engine & Interaction`, `wireless.ts`, `cmd.ts`, `engine.ts`?**
  _High betweenness centrality (0.047) - this node is a cross-community bridge._
- **Should `3D Lab Engine & Interaction` be split into smaller, more focused modules?**
  _Cohesion score 0.06782106782106782 - nodes in this community are weakly interconnected._