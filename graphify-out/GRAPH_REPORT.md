# Graph Report - theo-network-simulator  (2026-12-13)

## Corpus Check
- 73 files · ~112,633 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 3 file(s) not represented in the graph (top: (none) 2, .css 1)

## Summary
- 1075 nodes · 3192 edges · 36 communities (30 shown, 6 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 108 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `97a7d78f`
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
- network/lab.ts
- scripts
- FirstPersonCamera
- Terminal.tsx
- rack-mesh.ts
- devices.ts
- workshop.ts
- constants.ts
- CmdSession
- types.ts
- wireless.test.ts
- engine.ts
- session.ts
- packet-pulse.ts
- LabEngine
- constants.ts
- CliSession
- typescript@~7.0.2

## God Nodes (most connected - your core abstractions)
1. `LabEngine` - 126 edges
2. `CliSession` - 49 edges
3. `CmdSession` - 48 edges
4. `OrbitCamera` - 30 edges
5. `isValidIPv4()` - 30 edges
6. `useUi` - 30 edges
7. `hostInfo()` - 28 edges
8. `DeviceKind` - 27 edges
9. `isPortLinkUp()` - 27 edges
10. `CableBody` - 25 edges

## Surprising Connections (you probably didn't know these)
- `DeviceItem` --references--> `DeviceKind`  [EXTRACTED]
  src/ui/Toolbar.tsx → src/network/types.ts
- `CabinetBay` --references--> `DeviceKind`  [EXTRACTED]
  src/scene/cabinet-mesh.ts → src/network/types.ts
- `originalCli()` --calls--> `createPorts()`  [EXTRACTED]
  src/test/cli-parity.test.ts → src/network/lab.ts
- `index.html Application Entry Point` --implements--> `Network Lab Simulator`  [INFERRED]
  index.html → README.md
- `CableView` --references--> `PortView`  [EXTRACTED]
  src/scene/cable-view.ts → src/scene/devices.ts

## Import Cycles
- 3-file cycle: `src/network/dhcp.ts -> src/network/reach.ts -> src/network/topology.ts -> src/network/dhcp.ts`

## Hyperedges (group relationships)
- **Multi-Mode Cisco IOS CLI Command Dispatch Hierarchy** — reference_original_executeconsolecommand, reference_original_runexeccommand, reference_original_runglobalconfigcommand, reference_original_runinterfaceconfigcommand, reference_original_runvlanconfigcommand, reference_original_runlineconfigcommand, reference_original_rundhcpconfigcommand, reference_original_executeshowcommand [EXTRACTED 1.00]
- **Four-Layer Client Architecture** — readme_network_and_cli_layer, readme_physics_layer, readme_scene_layer, readme_ui_and_store_layer [EXTRACTED 1.00]
- **Deterministic 120Hz Verlet Cable Physics & Collision Pipeline** — reference_original_animate, reference_original_stepphysics, reference_original_verletcable, reference_original_resolvecablecollisions, reference_original_adddeviceobb [EXTRACTED 1.00]
- **3D Monitor Camera Glide & In-Bezel Terminal Projection Flow** — reference_original_openconsolemodal, reference_original_getmonitorfocuspose, reference_original_startcameratransition, reference_original_updatecameratransition, reference_original_updateconsolemodalprojection, reference_original_rendermonitorscreen [INFERRED 0.95]

## Communities (36 total, 6 thin omitted)

### Community 0 - "package.json"
Cohesion: 0.16
Nodes (15): dependencies, @fontsource/jetbrains-mono@^5.3.0, @fontsource-variable/inter@^5.3.0, @fontsource-variable/jetbrains-mono@^5.3.0, react@^19.3.1, react-dom@^19.3.1, three@^0.187.0, name (+7 more)

### Community 1 - "Legacy Monolithic Reference Prototype"
Cohesion: 0.08
Nodes (55): activeDrag, addDeviceOBB, animate, applyPipeFilter, autoWireLab, buildPCStation, buildRouter, buildRunningConfig (+47 more)

### Community 2 - "cable-view.ts"
Cohesion: 0.11
Nodes (25): metal(), box(), buildPlug(), cableJacketMat(), crossSection(), dir, handleNode(), jacketCache (+17 more)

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
Nodes (114): BANNER, CmdHost, CONSOLE_ONLY, NETSH_IP_USAGE(), PC_COMMANDS, runExecCommand(), buildRunningConfig(), md5CryptLike() (+106 more)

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
Cohesion: 0.19
Nodes (21): Bucket, cache, getDeviceSilhouetteMaterial(), getHoverOutlineMaterial(), getHoverSilhouetteMaterial(), getOutlineMaterial(), makeSilhouetteMaterial(), metalCache (+13 more)

### Community 17 - "session.ts"
Cohesion: 0.26
Nodes (15): generateRsaKeys(), rsaKeyName(), runCryptoCommand(), runDhcpConfigCommand(), runGlobalConfigCommand(), runInterfaceConfigCommand(), runIpSshCommand(), runLineConfigCommand() (+7 more)

### Community 18 - "network/lab.ts"
Cohesion: 0.19
Nodes (22): addLabDevice(), common(), createApConfig(), createDeviceConfigs(), createHostIdentity(), createLaptopWifiState(), createPortsForDevice(), createRouterConfig() (+14 more)

### Community 19 - "scripts"
Cohesion: 0.29
Nodes (7): scripts, build, dev, lint, preview, test, test:e2e

### Community 21 - "Terminal.tsx"
Cohesion: 0.05
Nodes (75): zustand@^5.1.0, react, zustand, bindDirectCliCallbacks(), bindHostCallbacks(), cmd, directCliSessions, extraSessions (+67 more)

### Community 22 - "rack-mesh.ts"
Cohesion: 0.08
Nodes (29): troika-three-text@^0.54.0, three, troika-three-text, MAX_DEVICES, MAX_PER_KIND, CABINET_POS, CabinetBay, HOVER_TINT (+21 more)

### Community 23 - "devices.ts"
Cohesion: 0.06
Nodes (40): DeviceInstance, LabPort, Collider, accent, accentTeal, AssembledDevice, bankedLedGeo, BENCH_HOVER_TINT (+32 more)

### Community 24 - "workshop.ts"
Cohesion: 0.22
Nodes (16): getCableOutlineMaterial(), CABLE_COLORS, getGlowAssets(), getVentMaterials(), canvas2d(), createLedGlowTexture(), createOakWoodTexture(), createPlasterWallTexture() (+8 more)

### Community 25 - "constants.ts"
Cohesion: 0.11
Nodes (23): Anchor, CABLE_LENGTH, CABLE_RADIUS, CONSTRAINT_ITERS, DESK_DEPTH, DESK_WIDTH, GRAVITY, MAX_STEPS_PER_FRAME (+15 more)

### Community 26 - "CmdSession"
Cohesion: 0.06
Nodes (21): CmdSession, echoText(), hopRow(), hopTime(), row(), vary(), deviceOwningIp(), RemoteHost (+13 more)

### Community 27 - "types.ts"
Cohesion: 0.11
Nodes (15): CliDeviceKind, CliMode, ConsoleDevId, ConsoleState, DeviceConfig, DeviceConfigs, DeviceId, HostIdentity (+7 more)

### Community 28 - "wireless.test.ts"
Cohesion: 0.14
Nodes (12): vitest, CableLink, runCmd(), MODES, originalCli(), ROUTER, SHOWS, SWITCH (+4 more)

### Community 29 - "engine.ts"
Cohesion: 0.08
Nodes (36): LedState, HostIpMode, CableLengthKey, applyShellEnvironment(), DEFAULT_LAYOUT, DEVICE_FOOTPRINTS, DeviceLayout, setPortLed() (+28 more)

### Community 30 - "session.ts"
Cohesion: 0.17
Nodes (14): getContextHelp(), COMPLETIONS, labSessions, wlcBanner(), wlcPrompt(), removeHostSessions(), resetExtraHostSessions(), createConsoleState() (+6 more)

### Community 31 - "packet-pulse.ts"
Cohesion: 0.08
Nodes (33): listeners, onTraffic(), TrafficEvent, TrafficKind, TrafficListener, PortView, ActivePulse, BeadVisual (+25 more)

### Community 33 - "LabEngine"
Cohesion: 0.06
Nodes (16): removeLabDevice(), DeviceKind, PhysicalCabinet, CableColor, CableView, MovableDeviceId, DevicePress, isRackMountable() (+8 more)

### Community 35 - "constants.ts"
Cohesion: 0.11
Nodes (14): CableBody, Vec3, CABLE_LENGTHS, FIXED_DT, MAX_CABLES, CableWorld, collidePair(), liftNode() (+6 more)

### Community 39 - "CliSession"
Cohesion: 0.24
Nodes (6): CliSession, setup(), setup(), presetRouters(), setup(), setup()

## Knowledge Gaps
- **11 isolated node(s):** `applyPipeFilter`, `createOakWoodTexture`, `createPortLabelSprite`, `findNearestSnapPortByPOV`, `vlanAllowedOnSwitchPort` (+6 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 249 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **6 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `LabEngine` connect `LabEngine` to `OrbitCamera`, `types.ts`, `Terminal.tsx`, `rack-mesh.ts`, `devices.ts`, `engine.ts`, `packet-pulse.ts`?**
  _High betweenness centrality (0.128) - this node is a cross-community bridge._
- **What connects `applyPipeFilter`, `createOakWoodTexture`, `createPortLabelSprite` to the rest of the system?**
  _11 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Legacy Monolithic Reference Prototype` be split into smaller, more focused modules?**
  _Cohesion score 0.07609427609427609 - nodes in this community are weakly interconnected._
- **Why does `CliSession` connect `CliSession` to `LabEngine`, `types.ts`, `session.ts`, `Terminal.tsx`, `CmdSession`, `types.ts`, `wireless.test.ts`, `engine.ts`, `session.ts`?**
  _High betweenness centrality (0.074) - this node is a cross-community bridge._
- **Should `cable-view.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.10582010582010581 - nodes in this community are weakly interconnected._
- **Why does `three` connect `rack-mesh.ts` to `package.json`, `cable-view.ts`, `batch.ts`, `devices.ts`, `workshop.ts`, `constants.ts`, `wireless.test.ts`, `engine.ts`, `packet-pulse.ts`?**
  _High betweenness centrality (0.070) - this node is a cross-community bridge._
- **Should `devDependencies` be split into smaller, more focused modules?**
  _Cohesion score 0.14285714285714285 - nodes in this community are weakly interconnected._