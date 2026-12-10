# Graph Report - theo-network-simulator  (2026-12-10)

## Corpus Check
- 72 files · ~104,807 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 3 file(s) not represented in the graph (top: (none) 2, .css 1)

## Summary
- 1026 nodes · 3040 edges · 44 communities (36 shown, 8 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 105 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `d5de3888`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- session.ts
- Legacy Monolithic Reference Prototype
- cable-view.ts
- devDependencies
- OrbitCamera
- wireless.ts
- ghost-model.ts
- Network Lab Simulator
- cmd.ts
- App TypeScript Config
- Node TypeScript Config
- Project Architecture & Entrypoint
- Oxlint Linter Config
- RJ45 Favicon Asset
- Root TypeScript References
- Vercel Hosting Headers
- .constructor
- RemoteSession
- dhcp.ts
- CliSession
- FirstPersonCamera
- package.json
- engine.ts
- devices.ts
- workshop.ts
- packet-pulse.ts
- network/lab.ts
- reach.ts
- CmdSession
- CableBody
- lab.spec.ts
- engine.ts
- vite.config.ts
- LabEngine
- scripts
- constants.ts
- types.ts
- remote.ts
- world.ts
- dhcp.test.ts
- physics.test.ts
- batch.ts
- orbit-camera.ts

## God Nodes (most connected - your core abstractions)
1. `LabEngine` - 117 edges
2. `CliSession` - 49 edges
3. `CmdSession` - 48 edges
4. `hostInfo()` - 30 edges
5. `OrbitCamera` - 30 edges
6. `isValidIPv4()` - 30 edges
7. `useUi` - 29 edges
8. `DeviceKind` - 28 edges
9. `isPortLinkUp()` - 27 edges
10. `CableBody` - 25 edges

## Surprising Connections (you probably didn't know these)
- `PortBlink` --references--> `PortView`  [EXTRACTED]
  src/scene/packet-pulse.ts → src/scene/devices.ts
- `DeviceItem` --references--> `DeviceKind`  [EXTRACTED]
  src/ui/Toolbar.tsx → src/network/types.ts
- `loose()` --calls--> `CableBody`  [EXTRACTED]
  src/test/physics.test.ts → src/physics/cable.ts
- `CabinetBay` --references--> `DeviceKind`  [EXTRACTED]
  src/scene/cabinet-mesh.ts → src/network/types.ts
- `index.html Application Entry Point` --implements--> `Network Lab Simulator`  [INFERRED]
  index.html → README.md

## Import Cycles
- 3-file cycle: `src/network/dhcp.ts -> src/network/reach.ts -> src/network/topology.ts -> src/network/dhcp.ts`

## Hyperedges (group relationships)
- **Multi-Mode Cisco IOS CLI Command Dispatch Hierarchy** — reference_original_executeconsolecommand, reference_original_runexeccommand, reference_original_runglobalconfigcommand, reference_original_runinterfaceconfigcommand, reference_original_runvlanconfigcommand, reference_original_runlineconfigcommand, reference_original_rundhcpconfigcommand, reference_original_executeshowcommand [EXTRACTED 1.00]
- **Four-Layer Client Architecture** — readme_network_and_cli_layer, readme_physics_layer, readme_scene_layer, readme_ui_and_store_layer [EXTRACTED 1.00]
- **Deterministic 120Hz Verlet Cable Physics & Collision Pipeline** — reference_original_animate, reference_original_stepphysics, reference_original_verletcable, reference_original_resolvecablecollisions, reference_original_adddeviceobb [EXTRACTED 1.00]
- **3D Monitor Camera Glide & In-Bezel Terminal Projection Flow** — reference_original_openconsolemodal, reference_original_getmonitorfocuspose, reference_original_startcameratransition, reference_original_updatecameratransition, reference_original_updateconsolemodalprojection, reference_original_rendermonitorscreen [INFERRED 0.95]

## Communities (44 total, 8 thin omitted)

### Community 0 - "session.ts"
Cohesion: 0.13
Nodes (34): generateRsaKeys(), rsaKeyName(), runCryptoCommand(), runDhcpConfigCommand(), runGlobalConfigCommand(), runInterfaceConfigCommand(), runIpSshCommand(), runLineConfigCommand() (+26 more)

### Community 1 - "Legacy Monolithic Reference Prototype"
Cohesion: 0.08
Nodes (55): activeDrag, addDeviceOBB, animate, applyPipeFilter, autoWireLab, buildPCStation, buildRouter, buildRunningConfig (+47 more)

### Community 2 - "cable-view.ts"
Cohesion: 0.10
Nodes (26): metal(), box(), buildPlug(), CABLE_COLORS, cableJacketMat(), crossSection(), dir, handleNode() (+18 more)

### Community 3 - "devDependencies"
Cohesion: 0.12
Nodes (16): devDependencies, oxlint@^1.94.0, tailwindcss@^4.3.5, @types/node@^26.6.6, @types/react@^19.3.0, @types/react-dom@^19.3.0, @types/three@^0.187.0, typescript@~7.0.2 (+8 more)

### Community 5 - "wireless.ts"
Cohesion: 0.07
Nodes (64): react, bindDirectCliCallbacks(), bindHostCallbacks(), directCliSessions, extraSessions, getDirectCliSession(), getEngine(), getHostSessions() (+56 more)

### Community 6 - "ghost-model.ts"
Cohesion: 0.33
Nodes (8): troika-three-text@^0.54.0, troika-three-text, buildDeviceDisplayModel(), buildGhostModel(), GHOST_OPACITY, ghostMatCache, isDecalMat(), toGhostMat()

### Community 8 - "cmd.ts"
Cohesion: 0.11
Nodes (39): BANNER, CmdHost, CONSOLE_ONLY, echoText(), hopRow(), hopTime(), NETSH_IP_USAGE(), PC_COMMANDS (+31 more)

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
Cohesion: 0.41
Nodes (10): getOutlineMaterial(), StaticBatch, std(), buildPhysicalCabinet(), assembleDevice(), box(), buildHardware(), part() (+2 more)

### Community 17 - "RemoteSession"
Cohesion: 0.15
Nodes (3): deviceOwningIp(), RemoteHost, RemoteSession

### Community 18 - "dhcp.ts"
Cohesion: 0.17
Nodes (20): isValidIPv4(), addressesInUse(), applyApipa(), applyLease(), canLease(), DHCP_LEASE_MS, DhcpBinding, DhcpServer (+12 more)

### Community 19 - "CliSession"
Cohesion: 0.15
Nodes (10): CliSession, wlcBanner(), wlcPrompt(), cmd, laptopCmd, LAN, setup(), setup() (+2 more)

### Community 21 - "package.json"
Cohesion: 0.14
Nodes (17): dependencies, @fontsource/jetbrains-mono@^5.3.0, @fontsource-variable/inter@^5.3.0, @fontsource-variable/jetbrains-mono@^5.3.0, react@^19.3.1, react-dom@^19.3.1, three@^0.187.0, zustand@^5.1.0 (+9 more)

### Community 22 - "engine.ts"
Cohesion: 0.11
Nodes (18): three, CABINET_POS, CabinetBay, SHELF_SPECS, DevicePose, PanelView, PhysicalRack, RACK_POS (+10 more)

### Community 23 - "devices.ts"
Cohesion: 0.05
Nodes (45): DeviceInstance, LabPort, Collider, accent, applyShellEnvironment(), AssembledDevice, bankedLedGeo, boltMat (+37 more)

### Community 24 - "workshop.ts"
Cohesion: 0.23
Nodes (17): getCableOutlineMaterial(), getGlowAssets(), getVentMaterials(), canvas2d(), createLedGlowTexture(), createOakWoodTexture(), createPlasterWallTexture(), createSlotVentTexture() (+9 more)

### Community 25 - "packet-pulse.ts"
Cohesion: 0.09
Nodes (27): listeners, onTraffic(), TrafficEvent, TrafficKind, TrafficListener, ActivePulse, BeadVisual, PacketPulseSystem (+19 more)

### Community 26 - "network/lab.ts"
Cohesion: 0.07
Nodes (51): removeHostSessions(), resetExtraHostSessions(), addLabDevice(), common(), createApConfig(), createConsoleState(), createDefaultDevices(), createDefaultHosts() (+43 more)

### Community 27 - "reach.ts"
Cohesion: 0.21
Nodes (32): hostLinkUp(), refreshDhcpLeases(), apSwitchContext(), hostInfo(), hostLanNeighbors(), hubNeighbors(), INTERNET, LAPTOP (+24 more)

### Community 30 - "lab.spec.ts"
Cohesion: 0.22
Nodes (6): @playwright/test@^1.65.2, @playwright/test, errors, settled(), Stats, stats()

### Community 31 - "engine.ts"
Cohesion: 0.16
Nodes (13): LedState, CableLengthKey, Drag, Glide, LEDS, PDU_CURSOR_SVG, resampleNodes(), RESET_KINDS (+5 more)

### Community 32 - "vite.config.ts"
Cohesion: 0.25
Nodes (7): @tailwindcss/vite@^4.3.5, vite@^8.4.0, @vitejs/plugin-react@^6.3.0, @tailwindcss/vite, vite, @vitejs/plugin-react, reloadOnSourceChange

### Community 33 - "LabEngine"
Cohesion: 0.06
Nodes (13): removeLabDevice(), DeviceKind, PhysicalCabinet, CableColor, CableView, MovableDeviceId, PortView, DevicePress (+5 more)

### Community 34 - "scripts"
Cohesion: 0.29
Nodes (7): scripts, build, dev, lint, preview, test, test:e2e

### Community 35 - "constants.ts"
Cohesion: 0.16
Nodes (15): Anchor, CABLE_RADIUS, CONSTRAINT_ITERS, DESK_DEPTH, DESK_WIDTH, FIXED_DT, GRAVITY, MAX_STEPS_PER_FRAME (+7 more)

### Community 36 - "types.ts"
Cohesion: 0.14
Nodes (14): ApConfig, CliDeviceKind, CliMode, ConsoleDevId, DeviceConfig, DeviceId, LaptopWifiState, LineConfig (+6 more)

### Community 37 - "remote.ts"
Cohesion: 0.32
Nodes (10): RemoteProto, Stage, VtyLogin, addVtyLogin(), forDevice(), freeVtyLine(), open, removeVtyLogin() (+2 more)

### Community 38 - "world.ts"
Cohesion: 0.26
Nodes (8): Vec3, CableWorld, collidePair(), liftNode(), nodeWeight(), nudge(), settle(), settleSteps()

### Community 39 - "dhcp.test.ts"
Cohesion: 0.29
Nodes (6): vitest, CableLink, LAN, POOL, LAN, SSH_SETUP

### Community 40 - "physics.test.ts"
Cohesion: 0.25
Nodes (5): CABLE_LENGTH, CABLE_LENGTHS, MAX_CABLES, COLLIDERS, loose()

### Community 41 - "batch.ts"
Cohesion: 0.25
Nodes (7): Bucket, cache, getDeviceSilhouetteMaterial(), metalCache, shouldOutline(), tint(), tmpSize

### Community 42 - "orbit-camera.ts"
Cohesion: 0.25
Nodes (7): DragMode, DragState, MAX_RADIUS, MIN_RADIUS, MOVE_KEYS, OrbitCameraOptions, SafariGestureEvent

## Knowledge Gaps
- **11 isolated node(s):** `applyPipeFilter`, `createOakWoodTexture`, `createPortLabelSprite`, `findNearestSnapPortByPOV`, `vlanAllowedOnSwitchPort` (+6 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 243 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **8 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `LabEngine` connect `LabEngine` to `OrbitCamera`, `wireless.ts`, `dhcp.ts`, `engine.ts`, `devices.ts`, `packet-pulse.ts`, `reach.ts`, `engine.ts`?**
  _High betweenness centrality (0.124) - this node is a cross-community bridge._
- **What connects `applyPipeFilter`, `createOakWoodTexture`, `createPortLabelSprite` to the rest of the system?**
  _11 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `session.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.12753623188405797 - nodes in this community are weakly interconnected._
- **Why does `three` connect `engine.ts` to `cable-view.ts`, `constants.ts`, `ghost-model.ts`, `batch.ts`, `orbit-camera.ts`, `package.json`, `devices.ts`, `workshop.ts`, `packet-pulse.ts`, `network/lab.ts`, `engine.ts`?**
  _High betweenness centrality (0.071) - this node is a cross-community bridge._
- **Should `Legacy Monolithic Reference Prototype` be split into smaller, more focused modules?**
  _Cohesion score 0.07609427609427609 - nodes in this community are weakly interconnected._
- **Why does `OrbitCamera` connect `OrbitCamera` to `LabEngine`, `orbit-camera.ts`, `engine.ts`?**
  _High betweenness centrality (0.046) - this node is a cross-community bridge._
- **Should `cable-view.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.10098522167487685 - nodes in this community are weakly interconnected._