# Graph Report - theo-network-simulator  (2026-12-10)

## Corpus Check
- 72 files · ~106,148 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 3 file(s) not represented in the graph (top: (none) 2, .css 1)

## Summary
- 1030 nodes · 3070 edges · 38 communities (32 shown, 6 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 105 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `620a4159`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- engine.ts
- Legacy Monolithic Reference Prototype
- cable-view.ts
- devDependencies
- OrbitCamera
- wireless.ts
- cmd.ts
- Network Lab Simulator
- save.ts
- App TypeScript Config
- Node TypeScript Config
- Project Architecture & Entrypoint
- Oxlint Linter Config
- RJ45 Favicon Asset
- Root TypeScript References
- Vercel Hosting Headers
- .constructor
- RemoteSession
- cmd.ts
- CliSession
- FirstPersonCamera
- package.json
- rack-mesh.ts
- devices.ts
- workshop.ts
- packet-pulse.ts
- types.ts
- constants.ts
- CmdSession
- PortView
- lab.spec.ts
- three
- vite.config.ts
- LabEngine
- scripts
- packet-sound.ts
- remote.ts

## God Nodes (most connected - your core abstractions)
1. `LabEngine` - 124 edges
2. `CliSession` - 49 edges
3. `CmdSession` - 48 edges
4. `hostInfo()` - 34 edges
5. `OrbitCamera` - 30 edges
6. `isValidIPv4()` - 30 edges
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
- `loose()` --calls--> `CableBody`  [EXTRACTED]
  src/test/physics.test.ts → src/physics/cable.ts
- `LabEngine` --references--> `PacketPulseSystem`  [EXTRACTED]
  src/scene/engine.ts → src/scene/packet-pulse.ts

## Import Cycles
- 3-file cycle: `src/network/dhcp.ts -> src/network/reach.ts -> src/network/topology.ts -> src/network/dhcp.ts`

## Hyperedges (group relationships)
- **Multi-Mode Cisco IOS CLI Command Dispatch Hierarchy** — reference_original_executeconsolecommand, reference_original_runexeccommand, reference_original_runglobalconfigcommand, reference_original_runinterfaceconfigcommand, reference_original_runvlanconfigcommand, reference_original_runlineconfigcommand, reference_original_rundhcpconfigcommand, reference_original_executeshowcommand [EXTRACTED 1.00]
- **Four-Layer Client Architecture** — readme_network_and_cli_layer, readme_physics_layer, readme_scene_layer, readme_ui_and_store_layer [EXTRACTED 1.00]
- **Deterministic 120Hz Verlet Cable Physics & Collision Pipeline** — reference_original_animate, reference_original_stepphysics, reference_original_verletcable, reference_original_resolvecablecollisions, reference_original_adddeviceobb [EXTRACTED 1.00]
- **3D Monitor Camera Glide & In-Bezel Terminal Projection Flow** — reference_original_openconsolemodal, reference_original_getmonitorfocuspose, reference_original_startcameratransition, reference_original_updatecameratransition, reference_original_updateconsolemodalprojection, reference_original_rendermonitorscreen [INFERRED 0.95]

## Communities (38 total, 6 thin omitted)

### Community 0 - "engine.ts"
Cohesion: 0.11
Nodes (19): removeHostSessions(), resetExtraHostSessions(), LedState, CableLengthKey, CableColor, Drag, Glide, LEDS (+11 more)

### Community 1 - "Legacy Monolithic Reference Prototype"
Cohesion: 0.08
Nodes (55): activeDrag, addDeviceOBB, animate, applyPipeFilter, autoWireLab, buildPCStation, buildRouter, buildRunningConfig (+47 more)

### Community 2 - "cable-view.ts"
Cohesion: 0.09
Nodes (25): tint(), box(), CABLE_COLORS, cableJacketMat(), crossSection(), dir, handleNode(), jacketCache (+17 more)

### Community 3 - "devDependencies"
Cohesion: 0.12
Nodes (16): devDependencies, oxlint@^1.94.0, tailwindcss@^4.3.5, @types/node@^26.6.6, @types/react@^19.3.0, @types/react-dom@^19.3.0, @types/three@^0.187.0, typescript@~7.0.2 (+8 more)

### Community 5 - "wireless.ts"
Cohesion: 0.07
Nodes (62): react, bindDirectCliCallbacks(), bindHostCallbacks(), directCliSessions, extraSessions, getDirectCliSession(), getEngine(), getHostSessions() (+54 more)

### Community 6 - "cmd.ts"
Cohesion: 0.08
Nodes (83): runExecCommand(), executeShowCommand(), formatLeaseDate(), MONTHS, computeNetworkAddr(), formatUptime(), isValidIPv4(), maskToCidr() (+75 more)

### Community 8 - "save.ts"
Cohesion: 0.18
Nodes (17): HostIpMode, HostIpSettings, DeviceLayout, backfillCliConfig(), clearSavedLab(), loadLab(), SavedExtraDevice, SavedHostIp (+9 more)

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
Cohesion: 0.37
Nodes (11): getOutlineMaterial(), StaticBatch, std(), buildPhysicalCabinet(), assembleDevice(), box(), buildHardware(), part() (+3 more)

### Community 17 - "RemoteSession"
Cohesion: 0.15
Nodes (3): deviceOwningIp(), RemoteHost, RemoteSession

### Community 18 - "cmd.ts"
Cohesion: 0.10
Nodes (21): vitest, BANNER, CmdHost, CONSOLE_ONLY, echoText(), hopRow(), hopTime(), PC_COMMANDS (+13 more)

### Community 19 - "CliSession"
Cohesion: 0.17
Nodes (9): CliSession, wlcBanner(), wlcPrompt(), cmd, laptopCmd, setup(), setup(), setup() (+1 more)

### Community 21 - "package.json"
Cohesion: 0.14
Nodes (17): dependencies, @fontsource/jetbrains-mono@^5.3.0, @fontsource-variable/inter@^5.3.0, @fontsource-variable/jetbrains-mono@^5.3.0, react@^19.3.1, react-dom@^19.3.1, three@^0.187.0, zustand@^5.1.0 (+9 more)

### Community 22 - "rack-mesh.ts"
Cohesion: 0.11
Nodes (22): troika-three-text@^0.54.0, troika-three-text, CABINET_POS, CabinetBay, PhysicalCabinet, SHELF_SPECS, buildDeviceDisplayModel(), DevicePose (+14 more)

### Community 23 - "devices.ts"
Cohesion: 0.05
Nodes (43): DeviceInstance, LabPort, Collider, accent, applyShellEnvironment(), AssembledDevice, bankedLedGeo, boltMat (+35 more)

### Community 24 - "workshop.ts"
Cohesion: 0.23
Nodes (18): getCableOutlineMaterial(), metal(), buildPlug(), getGlowAssets(), getVentMaterials(), canvas2d(), createLedGlowTexture(), createOakWoodTexture() (+10 more)

### Community 25 - "packet-pulse.ts"
Cohesion: 0.16
Nodes (13): listeners, onTraffic(), TrafficEvent, TrafficKind, TrafficListener, ActivePulse, BeadVisual, PULSE_STYLE (+5 more)

### Community 26 - "types.ts"
Cohesion: 0.05
Nodes (71): generateRsaKeys(), rsaKeyName(), runCryptoCommand(), runDhcpConfigCommand(), runGlobalConfigCommand(), runInterfaceConfigCommand(), runIpSshCommand(), runLineConfigCommand() (+63 more)

### Community 27 - "constants.ts"
Cohesion: 0.06
Nodes (37): Anchor, CableBody, Vec3, CABLE_LENGTH, CABLE_LENGTHS, CABLE_RADIUS, CONSTRAINT_ITERS, DESK_DEPTH (+29 more)

### Community 28 - "CmdSession"
Cohesion: 0.16
Nodes (4): CmdSession, NETSH_IP_USAGE(), row(), HostSessions

### Community 29 - "PortView"
Cohesion: 0.26
Nodes (4): PortView, setPortLed(), PacketPulseSystem, PortBlink

### Community 30 - "lab.spec.ts"
Cohesion: 0.22
Nodes (6): @playwright/test@^1.65.2, @playwright/test, errors, settled(), Stats, stats()

### Community 31 - "three"
Cohesion: 0.15
Nodes (9): three, Bucket, cache, getDeviceSilhouetteMaterial(), metalCache, shouldOutline(), tmpSize, troika-three-text (+1 more)

### Community 32 - "vite.config.ts"
Cohesion: 0.25
Nodes (7): @tailwindcss/vite@^4.3.5, vite@^8.4.0, @vitejs/plugin-react@^6.3.0, @tailwindcss/vite, vite, @vitejs/plugin-react, reloadOnSourceChange

### Community 33 - "LabEngine"
Cohesion: 0.06
Nodes (11): removeLabDevice(), ledState(), DeviceKind, rssiToPercent(), CableView, MovableDeviceId, DevicePress, isRackMountable() (+3 more)

### Community 34 - "scripts"
Cohesion: 0.29
Nodes (7): scripts, build, dev, lint, preview, test, test:e2e

### Community 35 - "packet-sound.ts"
Cohesion: 0.35
Nodes (12): getAudioContext(), getNoiseBuffer(), playCablePlug(), playCableUnplug(), playPacketArrive(), playPacketSend(), playTone(), playUsbPlug() (+4 more)

### Community 36 - "remote.ts"
Cohesion: 0.36
Nodes (9): Stage, VtyLogin, addVtyLogin(), forDevice(), freeVtyLine(), open, removeVtyLogin(), vtyLineCount() (+1 more)

## Knowledge Gaps
- **11 isolated node(s):** `applyPipeFilter`, `createOakWoodTexture`, `createPortLabelSprite`, `findNearestSnapPortByPOV`, `vlanAllowedOnSwitchPort` (+6 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 241 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **6 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `LabEngine` connect `LabEngine` to `engine.ts`, `OrbitCamera`, `wireless.ts`, `cmd.ts`, `rack-mesh.ts`, `devices.ts`, `packet-pulse.ts`, `PortView`?**
  _High betweenness centrality (0.091) - this node is a cross-community bridge._
- **What connects `applyPipeFilter`, `createOakWoodTexture`, `createPortLabelSprite` to the rest of the system?**
  _11 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `engine.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.11255411255411256 - nodes in this community are weakly interconnected._
- **Why does `three` connect `three` to `engine.ts`, `cable-view.ts`, `package.json`, `rack-mesh.ts`, `devices.ts`, `workshop.ts`, `packet-pulse.ts`, `types.ts`, `constants.ts`?**
  _High betweenness centrality (0.084) - this node is a cross-community bridge._
- **Should `Legacy Monolithic Reference Prototype` be split into smaller, more focused modules?**
  _Cohesion score 0.07609427609427609 - nodes in this community are weakly interconnected._
- **Why does `CmdSession` connect `CmdSession` to `engine.ts`, `LabEngine`, `.historyStep`, `cmd.ts`, `wireless.ts`, `RemoteSession`, `cmd.ts`, `CliSession`, `types.ts`?**
  _High betweenness centrality (0.063) - this node is a cross-community bridge._
- **Should `cable-view.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.08817204301075268 - nodes in this community are weakly interconnected._