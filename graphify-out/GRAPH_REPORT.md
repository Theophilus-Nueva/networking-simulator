# Graph Report - theo-network-simulator  (2026-12-10)

## Corpus Check
- 69 files · ~100,828 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 3 file(s) not represented in the graph (top: (none) 2, .css 1)

## Summary
- 970 nodes · 2887 edges · 27 communities (22 shown, 5 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 81 edges (avg confidence: 0.86)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `c558c1c6`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- network/lab.ts
- Legacy Monolithic Reference Prototype
- cable-view.ts
- package.json
- OrbitCamera
- wireless.ts
- cmd.ts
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
- rack-mesh.ts
- engine.ts
- CmdSession
- FirstPersonCamera
- batch.ts
- devices.ts
- workshop.ts
- packet-pulse.ts
- types.ts
- LabEngine

## God Nodes (most connected - your core abstractions)
1. `LabEngine` - 124 edges
2. `CmdSession` - 40 edges
3. `CliSession` - 39 edges
4. `hostInfo()` - 34 edges
5. `OrbitCamera` - 30 edges
6. `isValidIPv4()` - 29 edges
7. `useUi` - 29 edges
8. `DeviceKind` - 28 edges
9. `isPortLinkUp()` - 27 edges
10. `CableBody` - 25 edges

## Surprising Connections (you probably didn't know these)
- `CabinetBay` --references--> `DeviceKind`  [EXTRACTED]
  src/scene/cabinet-mesh.ts → src/network/types.ts
- `DeviceItem` --references--> `DeviceKind`  [EXTRACTED]
  src/ui/Toolbar.tsx → src/network/types.ts
- `index.html Application Entry Point` --implements--> `Network Lab Simulator`  [INFERRED]
  index.html → README.md
- `validateStaticSettings()` --calls--> `computeNetworkAddr()`  [EXTRACTED]
  src/network/dhcp.ts → src/cli/utils.ts
- `validateStaticSettings()` --calls--> `isValidIPv4()`  [EXTRACTED]
  src/network/dhcp.ts → src/cli/utils.ts

## Import Cycles
- 3-file cycle: `src/network/dhcp.ts -> src/network/reach.ts -> src/network/topology.ts -> src/network/dhcp.ts`

## Hyperedges (group relationships)
- **Multi-Mode Cisco IOS CLI Command Dispatch Hierarchy** — reference_original_executeconsolecommand, reference_original_runexeccommand, reference_original_runglobalconfigcommand, reference_original_runinterfaceconfigcommand, reference_original_runvlanconfigcommand, reference_original_runlineconfigcommand, reference_original_rundhcpconfigcommand, reference_original_executeshowcommand [EXTRACTED 1.00]
- **Four-Layer Client Architecture** — readme_network_and_cli_layer, readme_physics_layer, readme_scene_layer, readme_ui_and_store_layer [EXTRACTED 1.00]
- **Deterministic 120Hz Verlet Cable Physics & Collision Pipeline** — reference_original_animate, reference_original_stepphysics, reference_original_verletcable, reference_original_resolvecablecollisions, reference_original_adddeviceobb [EXTRACTED 1.00]
- **3D Monitor Camera Glide & In-Bezel Terminal Projection Flow** — reference_original_openconsolemodal, reference_original_getmonitorfocuspose, reference_original_startcameratransition, reference_original_updatecameratransition, reference_original_updateconsolemodalprojection, reference_original_rendermonitorscreen [INFERRED 0.95]

## Communities (27 total, 5 thin omitted)

### Community 0 - "network/lab.ts"
Cohesion: 0.07
Nodes (52): removeHostSessions(), resetExtraHostSessions(), addLabDevice(), common(), createApConfig(), createConsoleState(), createDefaultDevices(), createDefaultHosts() (+44 more)

### Community 1 - "Legacy Monolithic Reference Prototype"
Cohesion: 0.08
Nodes (55): activeDrag, addDeviceOBB, animate, applyPipeFilter, autoWireLab, buildPCStation, buildRouter, buildRunningConfig (+47 more)

### Community 2 - "cable-view.ts"
Cohesion: 0.10
Nodes (24): tint(), box(), CABLE_COLORS, cableJacketMat(), crossSection(), dir, HANDLE_NODE, jacketCache (+16 more)

### Community 3 - "package.json"
Cohesion: 0.05
Nodes (42): @fontsource/jetbrains-mono@^5.3.0, devDependencies, oxlint@^1.94.0, @playwright/test@^1.65.2, tailwindcss@^4.3.5, @tailwindcss/vite@^4.3.5, @types/node@^26.6.6, @types/react@^19.3.0 (+34 more)

### Community 5 - "wireless.ts"
Cohesion: 0.09
Nodes (46): dependencies, @fontsource-variable/inter@^5.3.0, @fontsource-variable/jetbrains-mono@^5.3.0, react@^19.3.1, react-dom@^19.3.1, three@^0.187.0, zustand@^5.1.0, @fontsource-variable/inter (+38 more)

### Community 6 - "cmd.ts"
Cohesion: 0.06
Nodes (71): vitest, BANNER, CmdHost, CONSOLE_ONLY, LAPTOP_COMMANDS, NETSH_IP_USAGE(), PC_COMMANDS, row() (+63 more)

### Community 8 - "rack-mesh.ts"
Cohesion: 0.33
Nodes (8): troika-three-text@^0.54.0, troika-three-text, buildDeviceDisplayModel(), buildGhostModel(), GHOST_OPACITY, ghostMatCache, isDecalMat(), toGhostMat()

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
Cohesion: 0.30
Nodes (12): StaticBatch, buildPhysicalCabinet(), assembleDevice(), box(), buildHardware(), getGlowAssets(), makeGlowMesh(), part() (+4 more)

### Community 17 - "rack-mesh.ts"
Cohesion: 0.11
Nodes (18): three, CABINET_POS, CabinetBay, SHELF_SPECS, DevicePose, PanelView, PhysicalRack, RACK_POS (+10 more)

### Community 18 - "engine.ts"
Cohesion: 0.05
Nodes (47): LedState, Anchor, CableBody, Vec3, CABLE_LENGTH, CABLE_LENGTHS, CABLE_RADIUS, CONSTRAINT_ITERS (+39 more)

### Community 19 - "CmdSession"
Cohesion: 0.08
Nodes (13): CmdSession, echoText(), hopRow(), hopTime(), vary(), CliSession, cmd, HostSessions (+5 more)

### Community 21 - "batch.ts"
Cohesion: 0.25
Nodes (7): Bucket, cache, getDeviceSilhouetteMaterial(), getOutlineMaterial(), metalCache, shouldOutline(), tmpSize

### Community 23 - "devices.ts"
Cohesion: 0.05
Nodes (41): DeviceInstance, LabPort, Collider, accent, applyShellEnvironment(), AssembledDevice, bankedLedGeo, boltMat (+33 more)

### Community 24 - "workshop.ts"
Cohesion: 0.22
Nodes (19): getCableOutlineMaterial(), metal(), std(), buildPlug(), getVentMaterials(), canvas2d(), createLedGlowTexture(), createOakWoodTexture() (+11 more)

### Community 25 - "packet-pulse.ts"
Cohesion: 0.08
Nodes (29): listeners, onTraffic(), TrafficEvent, TrafficKind, TrafficListener, PortView, setPortLed(), ActivePulse (+21 more)

### Community 26 - "types.ts"
Cohesion: 0.07
Nodes (87): runDhcpConfigCommand(), runGlobalConfigCommand(), runInterfaceConfigCommand(), runLineConfigCommand(), runVlanConfigCommand(), runExecCommand(), getContextHelp(), buildRunningConfig() (+79 more)

### Community 33 - "LabEngine"
Cohesion: 0.06
Nodes (12): removeLabDevice(), DeviceKind, PhysicalCabinet, CableColor, CableView, MovableDeviceId, DevicePress, isRackMountable() (+4 more)

## Knowledge Gaps
- **11 isolated node(s):** `applyPipeFilter`, `createOakWoodTexture`, `createPortLabelSprite`, `findNearestSnapPortByPOV`, `vlanAllowedOnSwitchPort` (+6 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 232 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **5 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `LabEngine` connect `LabEngine` to `OrbitCamera`, `wireless.ts`, `cmd.ts`, `rack-mesh.ts`, `engine.ts`, `devices.ts`, `packet-pulse.ts`, `types.ts`?**
  _High betweenness centrality (0.126) - this node is a cross-community bridge._
- **What connects `applyPipeFilter`, `createOakWoodTexture`, `createPortLabelSprite` to the rest of the system?**
  _11 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `network/lab.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.06504494976203067 - nodes in this community are weakly interconnected._
- **Why does `three` connect `rack-mesh.ts` to `network/lab.ts`, `cable-view.ts`, `package.json`, `wireless.ts`, `rack-mesh.ts`, `engine.ts`, `batch.ts`, `devices.ts`, `workshop.ts`, `packet-pulse.ts`?**
  _High betweenness centrality (0.079) - this node is a cross-community bridge._
- **Should `Legacy Monolithic Reference Prototype` be split into smaller, more focused modules?**
  _Cohesion score 0.07609427609427609 - nodes in this community are weakly interconnected._
- **Why does `OrbitCamera` connect `OrbitCamera` to `LabEngine`, `engine.ts`?**
  _High betweenness centrality (0.044) - this node is a cross-community bridge._
- **Should `cable-view.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.09971509971509972 - nodes in this community are weakly interconnected._