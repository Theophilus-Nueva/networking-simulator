# Graph Report - theo-network-simulator  (2026-12-10)

## Corpus Check
- 69 files · ~101,072 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 3 file(s) not represented in the graph (top: (none) 2, .css 1)

## Summary
- 971 nodes · 2893 edges · 36 communities (30 shown, 6 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 81 edges (avg confidence: 0.86)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `a2c79638`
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
- reach.ts
- App TypeScript Config
- Node TypeScript Config
- Project Architecture & Entrypoint
- Oxlint Linter Config
- RJ45 Favicon Asset
- Root TypeScript References
- Vercel Hosting Headers
- .constructor
- rack-mesh.ts
- CableBody
- CmdSession
- FirstPersonCamera
- dhcp.ts
- engine.ts
- devices.ts
- workshop.ts
- packet-pulse.ts
- session.ts
- constants.ts
- orbit-camera.ts
- types.ts
- world.ts
- dependencies
- lab.spec.ts
- LabEngine
- vitest
- scripts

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
- `PortBlink` --references--> `PortView`  [EXTRACTED]
  src/scene/packet-pulse.ts → src/scene/devices.ts
- `DeviceItem` --references--> `DeviceKind`  [EXTRACTED]
  src/ui/Toolbar.tsx → src/network/types.ts
- `index.html Application Entry Point` --implements--> `Network Lab Simulator`  [INFERRED]
  index.html → README.md
- `startEngine()` --calls--> `LabEngine`  [EXTRACTED]
  src/lab.ts → src/scene/engine.ts

## Import Cycles
- 3-file cycle: `src/network/dhcp.ts -> src/network/reach.ts -> src/network/topology.ts -> src/network/dhcp.ts`

## Hyperedges (group relationships)
- **Multi-Mode Cisco IOS CLI Command Dispatch Hierarchy** — reference_original_executeconsolecommand, reference_original_runexeccommand, reference_original_runglobalconfigcommand, reference_original_runinterfaceconfigcommand, reference_original_runvlanconfigcommand, reference_original_runlineconfigcommand, reference_original_rundhcpconfigcommand, reference_original_executeshowcommand [EXTRACTED 1.00]
- **Four-Layer Client Architecture** — readme_network_and_cli_layer, readme_physics_layer, readme_scene_layer, readme_ui_and_store_layer [EXTRACTED 1.00]
- **Deterministic 120Hz Verlet Cable Physics & Collision Pipeline** — reference_original_animate, reference_original_stepphysics, reference_original_verletcable, reference_original_resolvecablecollisions, reference_original_adddeviceobb [EXTRACTED 1.00]
- **3D Monitor Camera Glide & In-Bezel Terminal Projection Flow** — reference_original_openconsolemodal, reference_original_getmonitorfocuspose, reference_original_startcameratransition, reference_original_updatecameratransition, reference_original_updateconsolemodalprojection, reference_original_rendermonitorscreen [INFERRED 0.95]

## Communities (36 total, 6 thin omitted)

### Community 0 - "network/lab.ts"
Cohesion: 0.07
Nodes (50): removeHostSessions(), resetExtraHostSessions(), addLabDevice(), common(), createApConfig(), createConsoleState(), createDefaultDevices(), createDefaultHosts() (+42 more)

### Community 1 - "Legacy Monolithic Reference Prototype"
Cohesion: 0.08
Nodes (55): activeDrag, addDeviceOBB, animate, applyPipeFilter, autoWireLab, buildPCStation, buildRouter, buildRunningConfig (+47 more)

### Community 2 - "cable-view.ts"
Cohesion: 0.09
Nodes (27): CableLengthKey, tint(), box(), CableColor, cableJacketMat(), crossSection(), dir, HANDLE_NODE (+19 more)

### Community 3 - "package.json"
Cohesion: 0.14
Nodes (19): devDependencies, oxlint@^1.94.0, tailwindcss@^4.3.5, @types/node@^26.6.6, @types/react@^19.3.0, @types/react-dom@^19.3.0, @types/three@^0.187.0, typescript@~7.0.2 (+11 more)

### Community 5 - "wireless.ts"
Cohesion: 0.09
Nodes (53): react, bindDirectCliCallbacks(), bindHostCallbacks(), directCliSessions, extraSessions, getDirectCliSession(), getEngine(), laptopSession (+45 more)

### Community 6 - "cmd.ts"
Cohesion: 0.12
Nodes (37): BANNER, CmdHost, CONSOLE_ONLY, LAPTOP_COMMANDS, NETSH_IP_USAGE(), PC_COMMANDS, runWlcCommand(), wlcBanner() (+29 more)

### Community 8 - "reach.ts"
Cohesion: 0.19
Nodes (31): hostLinkUp(), refreshDhcpLeases(), apSwitchContext(), Echo, hostInfo(), hostLanNeighbors(), hubNeighbors(), INTERNET (+23 more)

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
Cohesion: 0.18
Nodes (21): Bucket, cache, getDeviceSilhouetteMaterial(), getOutlineMaterial(), metal(), metalCache, shouldOutline(), StaticBatch (+13 more)

### Community 17 - "rack-mesh.ts"
Cohesion: 0.09
Nodes (25): troika-three-text@^0.54.0, three, troika-three-text, CABINET_POS, CabinetBay, PhysicalCabinet, SHELF_SPECS, buildDeviceDisplayModel() (+17 more)

### Community 19 - "CmdSession"
Cohesion: 0.08
Nodes (15): CmdSession, echoText(), hopRow(), hopTime(), vary(), CliSession, cmd, HostSessions (+7 more)

### Community 21 - "dhcp.ts"
Cohesion: 0.13
Nodes (28): row(), computeNetworkAddr(), isValidIPv4(), addressesInUse(), applyApipa(), applyLease(), canLease(), DHCP_LEASE_MS (+20 more)

### Community 22 - "engine.ts"
Cohesion: 0.13
Nodes (15): LedState, MAX_STEPS_PER_FRAME, CABLE_COLORS, Drag, Glide, LEDS, PDU_CURSOR_SVG, RESET_KINDS (+7 more)

### Community 23 - "devices.ts"
Cohesion: 0.05
Nodes (41): DeviceInstance, LabPort, Collider, accent, applyShellEnvironment(), AssembledDevice, bankedLedGeo, boltMat (+33 more)

### Community 24 - "workshop.ts"
Cohesion: 0.25
Nodes (16): getCableOutlineMaterial(), getVentMaterials(), canvas2d(), createLedGlowTexture(), createOakWoodTexture(), createPlasterWallTexture(), createSlotVentTexture(), createVentGridTexture() (+8 more)

### Community 25 - "packet-pulse.ts"
Cohesion: 0.08
Nodes (29): listeners, onTraffic(), TrafficEvent, TrafficKind, TrafficListener, setPortLed(), ActivePulse, BeadVisual (+21 more)

### Community 26 - "session.ts"
Cohesion: 0.18
Nodes (26): runDhcpConfigCommand(), runGlobalConfigCommand(), runInterfaceConfigCommand(), runLineConfigCommand(), runVlanConfigCommand(), runExecCommand(), getContextHelp(), buildRunningConfig() (+18 more)

### Community 27 - "constants.ts"
Cohesion: 0.22
Nodes (11): Anchor, CABLE_LENGTH, CABLE_LENGTHS, CABLE_RADIUS, CONSTRAINT_ITERS, GRAVITY, MAX_CABLES, NODES (+3 more)

### Community 28 - "orbit-camera.ts"
Cohesion: 0.14
Nodes (13): DESK_DEPTH, DESK_WIDTH, FirstPersonOptions, LookDrag, MOVE_KEYS, TOUCH_LOOK_SENS, DragMode, DragState (+5 more)

### Community 29 - "types.ts"
Cohesion: 0.14
Nodes (13): CliDeviceKind, CliMode, ConsoleDevId, ConsoleState, DeviceConfig, DeviceId, HostIdentity, LaptopWifiState (+5 more)

### Community 30 - "world.ts"
Cohesion: 0.23
Nodes (9): Vec3, FIXED_DT, CableWorld, collidePair(), liftNode(), nodeWeight(), nudge(), settle() (+1 more)

### Community 31 - "dependencies"
Cohesion: 0.15
Nodes (13): dependencies, @fontsource/jetbrains-mono@^5.3.0, @fontsource-variable/inter@^5.3.0, @fontsource-variable/jetbrains-mono@^5.3.0, react@^19.3.1, react-dom@^19.3.1, three@^0.187.0, zustand@^5.1.0 (+5 more)

### Community 32 - "lab.spec.ts"
Cohesion: 0.22
Nodes (6): @playwright/test@^1.65.2, @playwright/test, errors, settled(), Stats, stats()

### Community 33 - "LabEngine"
Cohesion: 0.05
Nodes (13): getHostSessions(), removeLabDevice(), ledState(), DeviceKind, CableView, MovableDeviceId, PortView, DevicePress (+5 more)

### Community 34 - "vitest"
Cohesion: 0.20
Nodes (9): @tailwindcss/vite@^4.3.5, vite@^8.4.0, @vitejs/plugin-react@^6.3.0, vitest@^5.1.2, @tailwindcss/vite, vite, @vitejs/plugin-react, vitest (+1 more)

### Community 35 - "scripts"
Cohesion: 0.29
Nodes (7): scripts, build, dev, lint, preview, test, test:e2e

## Knowledge Gaps
- **11 isolated node(s):** `applyPipeFilter`, `createOakWoodTexture`, `createPortLabelSprite`, `findNearestSnapPortByPOV`, `vlanAllowedOnSwitchPort` (+6 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 232 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **6 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `LabEngine` connect `LabEngine` to `OrbitCamera`, `wireless.ts`, `reach.ts`, `rack-mesh.ts`, `engine.ts`, `devices.ts`, `packet-pulse.ts`?**
  _High betweenness centrality (0.126) - this node is a cross-community bridge._
- **What connects `applyPipeFilter`, `createOakWoodTexture`, `createPortLabelSprite` to the rest of the system?**
  _11 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `network/lab.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.06779661016949153 - nodes in this community are weakly interconnected._
- **Why does `three` connect `rack-mesh.ts` to `network/lab.ts`, `cable-view.ts`, `package.json`, `.constructor`, `engine.ts`, `devices.ts`, `workshop.ts`, `packet-pulse.ts`, `orbit-camera.ts`, `dependencies`?**
  _High betweenness centrality (0.079) - this node is a cross-community bridge._
- **Should `Legacy Monolithic Reference Prototype` be split into smaller, more focused modules?**
  _Cohesion score 0.07609427609427609 - nodes in this community are weakly interconnected._
- **Why does `OrbitCamera` connect `OrbitCamera` to `LabEngine`, `orbit-camera.ts`, `engine.ts`?**
  _High betweenness centrality (0.044) - this node is a cross-community bridge._
- **Should `cable-view.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.09195402298850575 - nodes in this community are weakly interconnected._