# Graph Report - theo-network-simulator  (2026-12-13)

## Corpus Check
- 74 files · ~112,230 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 3 file(s) not represented in the graph (top: (none) 2, .css 1)

## Summary
- 1075 nodes · 3198 edges · 34 communities (28 shown, 6 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 108 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `bfcf05b9`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- package.json
- Legacy Monolithic Reference Prototype
- cable-view.ts
- devDependencies
- OrbitCamera
- lab.spec.ts
- vite.config.ts
- Network Lab Simulator
- types.ts
- App TypeScript Config
- Node TypeScript Config
- Project Architecture & Entrypoint
- Oxlint Linter Config
- RJ45 Favicon Asset
- Root TypeScript References
- Vercel Hosting Headers
- batch.ts
- session.ts
- scripts
- FirstPersonCamera
- Terminal.tsx
- rack-mesh.ts
- devices.ts
- workshop.ts
- network/lab.ts
- CmdSession
- types.ts
- engine.ts
- save.ts
- LabEngine
- session.ts
- constants.ts
- typescript@~7.0.2
- CliSession

## God Nodes (most connected - your core abstractions)
1. `LabEngine` - 124 edges
2. `CliSession` - 49 edges
3. `CmdSession` - 48 edges
4. `useUi` - 32 edges
5. `OrbitCamera` - 30 edges
6. `isValidIPv4()` - 30 edges
7. `DeviceKind` - 28 edges
8. `hostInfo()` - 28 edges
9. `isPortLinkUp()` - 27 edges
10. `CableBody` - 25 edges

## Surprising Connections (you probably didn't know these)
- `DeviceItem` --references--> `DeviceKind`  [EXTRACTED]
  src/ui/Toolbar.tsx → src/network/types.ts
- `CabinetBay` --references--> `DeviceKind`  [EXTRACTED]
  src/scene/cabinet-mesh.ts → src/network/types.ts
- `PortBlink` --references--> `PortView`  [EXTRACTED]
  src/scene/packet-pulse.ts → src/scene/devices.ts
- `originalCli()` --calls--> `createPorts()`  [EXTRACTED]
  src/test/cli-parity.test.ts → src/network/lab.ts
- `index.html Application Entry Point` --implements--> `Network Lab Simulator`  [INFERRED]
  index.html → README.md

## Import Cycles
- 3-file cycle: `src/network/dhcp.ts -> src/network/reach.ts -> src/network/topology.ts -> src/network/dhcp.ts`

## Hyperedges (group relationships)
- **Multi-Mode Cisco IOS CLI Command Dispatch Hierarchy** — reference_original_executeconsolecommand, reference_original_runexeccommand, reference_original_runglobalconfigcommand, reference_original_runinterfaceconfigcommand, reference_original_runvlanconfigcommand, reference_original_runlineconfigcommand, reference_original_rundhcpconfigcommand, reference_original_executeshowcommand [EXTRACTED 1.00]
- **Four-Layer Client Architecture** — readme_network_and_cli_layer, readme_physics_layer, readme_scene_layer, readme_ui_and_store_layer [EXTRACTED 1.00]
- **Deterministic 120Hz Verlet Cable Physics & Collision Pipeline** — reference_original_animate, reference_original_stepphysics, reference_original_verletcable, reference_original_resolvecablecollisions, reference_original_adddeviceobb [EXTRACTED 1.00]
- **3D Monitor Camera Glide & In-Bezel Terminal Projection Flow** — reference_original_openconsolemodal, reference_original_getmonitorfocuspose, reference_original_startcameratransition, reference_original_updatecameratransition, reference_original_updateconsolemodalprojection, reference_original_rendermonitorscreen [INFERRED 0.95]

## Communities (34 total, 6 thin omitted)

### Community 0 - "package.json"
Cohesion: 0.16
Nodes (15): dependencies, @fontsource/jetbrains-mono@^5.3.0, @fontsource-variable/inter@^5.3.0, @fontsource-variable/jetbrains-mono@^5.3.0, react@^19.3.1, react-dom@^19.3.1, three@^0.187.0, name (+7 more)

### Community 1 - "Legacy Monolithic Reference Prototype"
Cohesion: 0.08
Nodes (55): activeDrag, addDeviceOBB, animate, applyPipeFilter, autoWireLab, buildPCStation, buildRouter, buildRunningConfig (+47 more)

### Community 2 - "cable-view.ts"
Cohesion: 0.10
Nodes (26): metal(), box(), buildPlug(), CABLE_COLORS, cableJacketMat(), crossSection(), dir, handleNode() (+18 more)

### Community 3 - "devDependencies"
Cohesion: 0.14
Nodes (14): devDependencies, oxlint@^1.94.0, tailwindcss@^4.3.5, @types/node@^26.6.6, @types/react@^19.3.0, @types/react-dom@^19.3.0, @types/three@^0.187.0, vitest@^5.1.2 (+6 more)

### Community 5 - "lab.spec.ts"
Cohesion: 0.22
Nodes (6): @playwright/test@^1.65.2, @playwright/test, errors, settled(), Stats, stats()

### Community 6 - "vite.config.ts"
Cohesion: 0.25
Nodes (7): @tailwindcss/vite@^4.3.5, vite@^8.4.0, @vitejs/plugin-react@^6.3.0, @tailwindcss/vite, vite, @vitejs/plugin-react, reloadOnSourceChange

### Community 8 - "types.ts"
Cohesion: 0.06
Nodes (112): BANNER, CmdHost, CONSOLE_ONLY, NETSH_IP_USAGE(), PC_COMMANDS, runExecCommand(), buildRunningConfig(), md5CryptLike() (+104 more)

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

### Community 16 - "batch.ts"
Cohesion: 0.18
Nodes (21): Bucket, cache, getDeviceSilhouetteMaterial(), getHoverOutlineMaterial(), getHoverSilhouetteMaterial(), getOutlineMaterial(), makeSilhouetteMaterial(), metalCache (+13 more)

### Community 18 - "session.ts"
Cohesion: 0.29
Nodes (14): generateRsaKeys(), rsaKeyName(), runCryptoCommand(), runDhcpConfigCommand(), runGlobalConfigCommand(), runInterfaceConfigCommand(), runIpSshCommand(), runLineConfigCommand() (+6 more)

### Community 19 - "scripts"
Cohesion: 0.29
Nodes (7): scripts, build, dev, lint, preview, test, test:e2e

### Community 21 - "Terminal.tsx"
Cohesion: 0.05
Nodes (77): zustand@^5.1.0, react, zustand, bindDirectCliCallbacks(), bindHostCallbacks(), directCliSessions, extraSessions, getDirectCliSession() (+69 more)

### Community 22 - "rack-mesh.ts"
Cohesion: 0.09
Nodes (27): troika-three-text@^0.54.0, three, troika-three-text, CABINET_POS, CabinetBay, PhysicalCabinet, SHELF_SPECS, buildDeviceDisplayModel() (+19 more)

### Community 23 - "devices.ts"
Cohesion: 0.05
Nodes (40): Collider, accent, accentTeal, applyShellEnvironment(), AssembledDevice, bankedLedGeo, boltMat, brassPin (+32 more)

### Community 24 - "workshop.ts"
Cohesion: 0.24
Nodes (15): getCableOutlineMaterial(), getGlowAssets(), getVentMaterials(), canvas2d(), createLedGlowTexture(), createOakWoodTexture(), createPlasterWallTexture(), createSlotVentTexture() (+7 more)

### Community 25 - "network/lab.ts"
Cohesion: 0.22
Nodes (21): addLabDevice(), common(), createApConfig(), createDeviceConfigs(), createHostIdentity(), createLaptopWifiState(), createPortsForDevice(), createRouterConfig() (+13 more)

### Community 26 - "CmdSession"
Cohesion: 0.11
Nodes (14): deviceOwningIp(), RemoteHost, RemoteProto, RemoteSession, Stage, DevId, VtyLogin, addVtyLogin() (+6 more)

### Community 29 - "types.ts"
Cohesion: 0.12
Nodes (17): ApConfig, CliDeviceKind, CliMode, ConsoleDevId, DeviceConfig, DeviceId, DeviceInstance, LabPort (+9 more)

### Community 31 - "engine.ts"
Cohesion: 0.06
Nodes (49): removeHostSessions(), resetExtraHostSessions(), LedState, listeners, onTraffic(), TrafficEvent, TrafficKind, TrafficListener (+41 more)

### Community 32 - "save.ts"
Cohesion: 0.13
Nodes (22): DeviceConfigs, HostIpMode, HostIpSettings, WirelessState, CableLengthKey, DeviceLayout, backfillCliConfig(), clearSavedLab() (+14 more)

### Community 33 - "LabEngine"
Cohesion: 0.05
Nodes (15): removeLabDevice(), DeviceKind, CableColor, CableView, MovableDeviceId, PortView, DevicePress, isRackMountable() (+7 more)

### Community 34 - "session.ts"
Cohesion: 0.23
Nodes (11): getContextHelp(), COMPLETIONS, labSessions, createConsoleState(), createDefaultDevices(), createDefaultHosts(), createLab(), createPorts() (+3 more)

### Community 35 - "constants.ts"
Cohesion: 0.06
Nodes (36): Anchor, CableBody, Vec3, CABLE_LENGTH, CABLE_LENGTHS, CABLE_RADIUS, CONSTRAINT_ITERS, DESK_DEPTH (+28 more)

### Community 39 - "CliSession"
Cohesion: 0.05
Nodes (29): vitest, CmdSession, echoText(), hopRow(), hopTime(), row(), vary(), CliSession (+21 more)

## Knowledge Gaps
- **11 isolated node(s):** `applyPipeFilter`, `createOakWoodTexture`, `createPortLabelSprite`, `findNearestSnapPortByPOV`, `vlanAllowedOnSwitchPort` (+6 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 250 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **6 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `LabEngine` connect `LabEngine` to `OrbitCamera`, `types.ts`, `Terminal.tsx`, `rack-mesh.ts`, `types.ts`, `engine.ts`?**
  _High betweenness centrality (0.146) - this node is a cross-community bridge._
- **What connects `applyPipeFilter`, `createOakWoodTexture`, `createPortLabelSprite` to the rest of the system?**
  _11 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Legacy Monolithic Reference Prototype` be split into smaller, more focused modules?**
  _Cohesion score 0.07609427609427609 - nodes in this community are weakly interconnected._
- **Why does `three` connect `rack-mesh.ts` to `package.json`, `cable-view.ts`, `constants.ts`, `CliSession`, `batch.ts`, `devices.ts`, `workshop.ts`, `engine.ts`?**
  _High betweenness centrality (0.076) - this node is a cross-community bridge._
- **Should `cable-view.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.10098522167487685 - nodes in this community are weakly interconnected._
- **Why does `CliSession` connect `CliSession` to `save.ts`, `LabEngine`, `session.ts`, `types.ts`, `session.ts`, `Terminal.tsx`, `CmdSession`, `engine.ts`?**
  _High betweenness centrality (0.065) - this node is a cross-community bridge._
- **Should `devDependencies` be split into smaller, more focused modules?**
  _Cohesion score 0.14285714285714285 - nodes in this community are weakly interconnected._