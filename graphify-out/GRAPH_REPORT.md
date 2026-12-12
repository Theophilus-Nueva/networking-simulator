# Graph Report - theo-network-simulator  (2026-12-12)

## Corpus Check
- 74 files · ~112,225 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 3 file(s) not represented in the graph (top: (none) 2, .css 1)

## Summary
- 1069 nodes · 3197 edges · 42 communities (32 shown, 10 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 108 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `67268067`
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
- RemoteSession
- session.ts
- scripts
- FirstPersonCamera
- src/lab.ts
- rack-mesh.ts
- devices.ts
- workshop.ts
- network/lab.ts
- CmdSession
- save.ts
- ghost-model.ts
- engine.ts
- cli-parity.test.ts
- engine.ts
- troika-three-text.d.ts
- LabEngine
- CableBody
- constants.ts
- world.ts
- orbit-camera.ts
- typescript@~7.0.2
- CliSession
- types.ts
- removeHostSessions

## God Nodes (most connected - your core abstractions)
1. `LabEngine` - 121 edges
2. `CliSession` - 49 edges
3. `CmdSession` - 48 edges
4. `useUi` - 31 edges
5. `OrbitCamera` - 30 edges
6. `isValidIPv4()` - 30 edges
7. `hostInfo()` - 30 edges
8. `DeviceKind` - 28 edges
9. `isPortLinkUp()` - 27 edges
10. `CableBody` - 25 edges

## Surprising Connections (you probably didn't know these)
- `loose()` --calls--> `CableBody`  [EXTRACTED]
  src/test/physics.test.ts → src/physics/cable.ts
- `DeviceItem` --references--> `DeviceKind`  [EXTRACTED]
  src/ui/Toolbar.tsx → src/network/types.ts
- `CabinetBay` --references--> `DeviceKind`  [EXTRACTED]
  src/scene/cabinet-mesh.ts → src/network/types.ts
- `index.html Application Entry Point` --implements--> `Network Lab Simulator`  [INFERRED]
  index.html → README.md
- `TerminalView()` --calls--> `hostInfo()`  [EXTRACTED]
  src/ui/Terminal.tsx → src/network/reach.ts

## Import Cycles
- 3-file cycle: `src/network/dhcp.ts -> src/network/reach.ts -> src/network/topology.ts -> src/network/dhcp.ts`

## Hyperedges (group relationships)
- **Multi-Mode Cisco IOS CLI Command Dispatch Hierarchy** — reference_original_executeconsolecommand, reference_original_runexeccommand, reference_original_runglobalconfigcommand, reference_original_runinterfaceconfigcommand, reference_original_runvlanconfigcommand, reference_original_runlineconfigcommand, reference_original_rundhcpconfigcommand, reference_original_executeshowcommand [EXTRACTED 1.00]
- **Four-Layer Client Architecture** — readme_network_and_cli_layer, readme_physics_layer, readme_scene_layer, readme_ui_and_store_layer [EXTRACTED 1.00]
- **Deterministic 120Hz Verlet Cable Physics & Collision Pipeline** — reference_original_animate, reference_original_stepphysics, reference_original_verletcable, reference_original_resolvecablecollisions, reference_original_adddeviceobb [EXTRACTED 1.00]
- **3D Monitor Camera Glide & In-Bezel Terminal Projection Flow** — reference_original_openconsolemodal, reference_original_getmonitorfocuspose, reference_original_startcameratransition, reference_original_updatecameratransition, reference_original_updateconsolemodalprojection, reference_original_rendermonitorscreen [INFERRED 0.95]

## Communities (42 total, 10 thin omitted)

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
Nodes (106): BANNER, CmdHost, CONSOLE_ONLY, echoText(), hopRow(), hopTime(), NETSH_IP_USAGE(), PC_COMMANDS (+98 more)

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
Cohesion: 0.15
Nodes (24): Bucket, cache, getDeviceSilhouetteMaterial(), getHoverOutlineMaterial(), getHoverSilhouetteMaterial(), getOutlineMaterial(), makeSilhouetteMaterial(), metalCache (+16 more)

### Community 17 - "RemoteSession"
Cohesion: 0.11
Nodes (14): deviceOwningIp(), RemoteHost, RemoteSession, Stage, DevId, Lab, VtyLogin, addVtyLogin() (+6 more)

### Community 18 - "session.ts"
Cohesion: 0.19
Nodes (20): generateRsaKeys(), rsaKeyName(), runCryptoCommand(), runDhcpConfigCommand(), runGlobalConfigCommand(), runInterfaceConfigCommand(), runIpSshCommand(), runLineConfigCommand() (+12 more)

### Community 19 - "scripts"
Cohesion: 0.29
Nodes (7): scripts, build, dev, lint, preview, test, test:e2e

### Community 21 - "src/lab.ts"
Cohesion: 0.05
Nodes (85): zustand@^5.1.0, react, zustand, bindDirectCliCallbacks(), bindHostCallbacks(), directCliSessions, extraSessions, getDirectCliSession() (+77 more)

### Community 22 - "rack-mesh.ts"
Cohesion: 0.14
Nodes (18): three, CABINET_POS, CabinetBay, PhysicalCabinet, SHELF_SPECS, DevicePose, PanelView, PhysicalRack (+10 more)

### Community 23 - "devices.ts"
Cohesion: 0.05
Nodes (41): DeviceInstance, LabPort, Collider, accent, accentTeal, applyShellEnvironment(), AssembledDevice, bankedLedGeo (+33 more)

### Community 24 - "workshop.ts"
Cohesion: 0.25
Nodes (16): getCableOutlineMaterial(), getVentMaterials(), canvas2d(), createLedGlowTexture(), createOakWoodTexture(), createPlasterWallTexture(), createSlotVentTexture(), createVentGridTexture() (+8 more)

### Community 25 - "network/lab.ts"
Cohesion: 0.19
Nodes (25): addLabDevice(), common(), createApConfig(), createConsoleState(), createDefaultDevices(), createDefaultHosts(), createDeviceConfigs(), createHostIdentity() (+17 more)

### Community 27 - "save.ts"
Cohesion: 0.18
Nodes (18): HostIpMode, HostIpSettings, DeviceLayout, backfillCliConfig(), clearSavedLab(), loadLab(), migrateWirelessEntry(), SavedExtraDevice (+10 more)

### Community 28 - "ghost-model.ts"
Cohesion: 0.33
Nodes (8): troika-three-text@^0.54.0, troika-three-text, buildDeviceDisplayModel(), buildGhostModel(), GHOST_OPACITY, ghostMatCache, isDecalMat(), toGhostMat()

### Community 29 - "engine.ts"
Cohesion: 0.13
Nodes (16): LedState, CableLengthKey, MAX_STEPS_PER_FRAME, Drag, Glide, LEDS, PDU_CURSOR_SVG, resampleNodes() (+8 more)

### Community 30 - "cli-parity.test.ts"
Cohesion: 0.14
Nodes (15): vitest, createPorts(), CableLink, runCmd(), MODES, originalCli(), ROUTER, SHOWS (+7 more)

### Community 31 - "engine.ts"
Cohesion: 0.08
Nodes (25): listeners, onTraffic(), TrafficEvent, TrafficKind, TrafficListener, PortView, ActivePulse, BeadVisual (+17 more)

### Community 33 - "LabEngine"
Cohesion: 0.05
Nodes (22): removeLabDevice(), DeviceKind, CableColor, CableView, MovableDeviceId, DevicePress, isRackMountable(), LabEngine (+14 more)

### Community 35 - "constants.ts"
Cohesion: 0.13
Nodes (19): Anchor, CABLE_LENGTH, CABLE_LENGTHS, CABLE_RADIUS, CONSTRAINT_ITERS, DESK_DEPTH, DESK_WIDTH, GRAVITY (+11 more)

### Community 36 - "world.ts"
Cohesion: 0.23
Nodes (9): Vec3, FIXED_DT, CableWorld, collidePair(), liftNode(), nodeWeight(), nudge(), settle() (+1 more)

### Community 37 - "orbit-camera.ts"
Cohesion: 0.25
Nodes (7): DragMode, DragState, MAX_RADIUS, MIN_RADIUS, MOVE_KEYS, OrbitCameraOptions, SafariGestureEvent

### Community 39 - "CliSession"
Cohesion: 0.16
Nodes (9): CliSession, wlcBanner(), cmd, HostSessions, laptopCmd, setup(), setup(), setup() (+1 more)

### Community 40 - "types.ts"
Cohesion: 0.12
Nodes (14): CliDeviceKind, CliMode, ConsoleDevId, ConsoleState, DeviceConfig, DeviceConfigs, DeviceId, LaptopWifiState (+6 more)

## Knowledge Gaps
- **11 isolated node(s):** `applyPipeFilter`, `createOakWoodTexture`, `createPortLabelSprite`, `findNearestSnapPortByPOV`, `vlanAllowedOnSwitchPort` (+6 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 247 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **10 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `LabEngine` connect `LabEngine` to `OrbitCamera`, `types.ts`, `src/lab.ts`, `rack-mesh.ts`, `devices.ts`, `engine.ts`, `engine.ts`?**
  _High betweenness centrality (0.133) - this node is a cross-community bridge._
- **What connects `applyPipeFilter`, `createOakWoodTexture`, `createPortLabelSprite` to the rest of the system?**
  _11 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Legacy Monolithic Reference Prototype` be split into smaller, more focused modules?**
  _Cohesion score 0.07609427609427609 - nodes in this community are weakly interconnected._
- **Why does `three` connect `rack-mesh.ts` to `package.json`, `troika-three-text.d.ts`, `cable-view.ts`, `constants.ts`, `orbit-camera.ts`, `batch.ts`, `devices.ts`, `workshop.ts`, `ghost-model.ts`, `engine.ts`, `cli-parity.test.ts`, `engine.ts`?**
  _High betweenness centrality (0.086) - this node is a cross-community bridge._
- **Should `cable-view.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.10098522167487685 - nodes in this community are weakly interconnected._
- **Why does `CmdSession` connect `CmdSession` to `LabEngine`, `CliSession`, `types.ts`, `removeHostSessions`, `RemoteSession`, `src/lab.ts`, `engine.ts`, `cli-parity.test.ts`?**
  _High betweenness centrality (0.065) - this node is a cross-community bridge._
- **Should `devDependencies` be split into smaller, more focused modules?**
  _Cohesion score 0.14285714285714285 - nodes in this community are weakly interconnected._