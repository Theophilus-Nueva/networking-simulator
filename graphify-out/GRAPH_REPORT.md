# Graph Report - theo-network-simulator  (2026-12-10)

## Corpus Check
- 72 files · ~105,590 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 3 file(s) not represented in the graph (top: (none) 2, .css 1)

## Summary
- 1031 nodes · 3066 edges · 38 communities (32 shown, 6 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 105 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `4dae1439`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- save.ts
- Legacy Monolithic Reference Prototype
- cable-view.ts
- devDependencies
- OrbitCamera
- wireless.ts
- PortView
- Network Lab Simulator
- types.ts
- App TypeScript Config
- Node TypeScript Config
- Project Architecture & Entrypoint
- Oxlint Linter Config
- RJ45 Favicon Asset
- Root TypeScript References
- Vercel Hosting Headers
- .constructor
- RemoteSession
- packet-sound.ts
- dhcp.test.ts
- FirstPersonCamera
- package.json
- engine.ts
- devices.ts
- workshop.ts
- packet-pulse.ts
- network/lab.ts
- ghost-model.ts
- CmdSession
- lab.spec.ts
- engine.ts
- vite.config.ts
- LabEngine
- scripts
- constants.ts
- remote.ts
- CliSession
- batch.ts

## God Nodes (most connected - your core abstractions)
1. `LabEngine` - 117 edges
2. `CliSession` - 49 edges
3. `CmdSession` - 48 edges
4. `OrbitCamera` - 30 edges
5. `isValidIPv4()` - 30 edges
6. `hostInfo()` - 30 edges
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
- `ActivePulse` --references--> `TrafficKind`  [EXTRACTED]
  src/scene/packet-pulse.ts → src/network/traffic.ts
- `PortBlink` --references--> `PortView`  [EXTRACTED]
  src/scene/packet-pulse.ts → src/scene/devices.ts

## Import Cycles
- 3-file cycle: `src/network/dhcp.ts -> src/network/reach.ts -> src/network/topology.ts -> src/network/dhcp.ts`

## Hyperedges (group relationships)
- **Multi-Mode Cisco IOS CLI Command Dispatch Hierarchy** — reference_original_executeconsolecommand, reference_original_runexeccommand, reference_original_runglobalconfigcommand, reference_original_runinterfaceconfigcommand, reference_original_runvlanconfigcommand, reference_original_runlineconfigcommand, reference_original_rundhcpconfigcommand, reference_original_executeshowcommand [EXTRACTED 1.00]
- **Four-Layer Client Architecture** — readme_network_and_cli_layer, readme_physics_layer, readme_scene_layer, readme_ui_and_store_layer [EXTRACTED 1.00]
- **Deterministic 120Hz Verlet Cable Physics & Collision Pipeline** — reference_original_animate, reference_original_stepphysics, reference_original_verletcable, reference_original_resolvecablecollisions, reference_original_adddeviceobb [EXTRACTED 1.00]
- **3D Monitor Camera Glide & In-Bezel Terminal Projection Flow** — reference_original_openconsolemodal, reference_original_getmonitorfocuspose, reference_original_startcameratransition, reference_original_updatecameratransition, reference_original_updateconsolemodalprojection, reference_original_rendermonitorscreen [INFERRED 0.95]

## Communities (38 total, 6 thin omitted)

### Community 0 - "save.ts"
Cohesion: 0.15
Nodes (18): DeviceConfigs, HostIpMode, WirelessState, DeviceLayout, backfillCliConfig(), clearSavedLab(), loadLab(), SavedExtraDevice (+10 more)

### Community 1 - "Legacy Monolithic Reference Prototype"
Cohesion: 0.08
Nodes (55): activeDrag, addDeviceOBB, animate, applyPipeFilter, autoWireLab, buildPCStation, buildRouter, buildRunningConfig (+47 more)

### Community 2 - "cable-view.ts"
Cohesion: 0.10
Nodes (25): tint(), box(), CABLE_COLORS, cableJacketMat(), crossSection(), dir, handleNode(), jacketCache (+17 more)

### Community 3 - "devDependencies"
Cohesion: 0.12
Nodes (16): devDependencies, oxlint@^1.94.0, tailwindcss@^4.3.5, @types/node@^26.6.6, @types/react@^19.3.0, @types/react-dom@^19.3.0, @types/three@^0.187.0, typescript@~7.0.2 (+8 more)

### Community 5 - "wireless.ts"
Cohesion: 0.06
Nodes (79): react, bindDirectCliCallbacks(), bindHostCallbacks(), directCliSessions, extraSessions, getDirectCliSession(), getEngine(), laptopSession (+71 more)

### Community 6 - "PortView"
Cohesion: 0.18
Nodes (6): PortView, setPortLed(), PacketPulseSystem, PortBlink, sampleCablePoint(), sampleHopPoint()

### Community 8 - "types.ts"
Cohesion: 0.05
Nodes (122): BANNER, CmdHost, CONSOLE_ONLY, echoText(), hopRow(), hopTime(), NETSH_IP_USAGE(), PC_COMMANDS (+114 more)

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

### Community 17 - "RemoteSession"
Cohesion: 0.15
Nodes (3): deviceOwningIp(), RemoteHost, RemoteSession

### Community 18 - "packet-sound.ts"
Cohesion: 0.31
Nodes (15): getAudioContext(), getNoiseBuffer(), playCablePlug(), playCableUnplug(), playDevicePlace(), playPacketArrive(), playPacketSend(), playRackMount() (+7 more)

### Community 19 - "dhcp.test.ts"
Cohesion: 0.12
Nodes (14): vitest, cmd, laptopCmd, CableLink, runCmd(), LAN, setup(), LAN (+6 more)

### Community 21 - "package.json"
Cohesion: 0.14
Nodes (17): dependencies, @fontsource/jetbrains-mono@^5.3.0, @fontsource-variable/inter@^5.3.0, @fontsource-variable/jetbrains-mono@^5.3.0, react@^19.3.1, react-dom@^19.3.1, three@^0.187.0, zustand@^5.1.0 (+9 more)

### Community 22 - "engine.ts"
Cohesion: 0.11
Nodes (18): three, CABINET_POS, CabinetBay, SHELF_SPECS, DevicePose, PanelView, PhysicalRack, RACK_POS (+10 more)

### Community 23 - "devices.ts"
Cohesion: 0.05
Nodes (41): DeviceInstance, LabPort, Collider, accent, applyShellEnvironment(), AssembledDevice, bankedLedGeo, boltMat (+33 more)

### Community 24 - "workshop.ts"
Cohesion: 0.22
Nodes (19): getCableOutlineMaterial(), metal(), std(), buildPlug(), getVentMaterials(), canvas2d(), createLedGlowTexture(), createOakWoodTexture() (+11 more)

### Community 25 - "packet-pulse.ts"
Cohesion: 0.27
Nodes (9): TrafficKind, ActivePulse, BeadVisual, hopLength(), PULSE_STYLE, PulseHop, pulseHopDuration(), pulsePathDuration() (+1 more)

### Community 26 - "network/lab.ts"
Cohesion: 0.12
Nodes (32): removeHostSessions(), resetExtraHostSessions(), addLabDevice(), common(), createApConfig(), createConsoleState(), createDefaultDevices(), createDefaultHosts() (+24 more)

### Community 27 - "ghost-model.ts"
Cohesion: 0.33
Nodes (8): troika-three-text@^0.54.0, troika-three-text, buildDeviceDisplayModel(), buildGhostModel(), GHOST_OPACITY, ghostMatCache, isDecalMat(), toGhostMat()

### Community 30 - "lab.spec.ts"
Cohesion: 0.22
Nodes (6): @playwright/test@^1.65.2, @playwright/test, errors, settled(), Stats, stats()

### Community 31 - "engine.ts"
Cohesion: 0.12
Nodes (18): LedState, listeners, onTraffic(), TrafficEvent, TrafficListener, CableLengthKey, Drag, Glide (+10 more)

### Community 32 - "vite.config.ts"
Cohesion: 0.25
Nodes (7): @tailwindcss/vite@^4.3.5, vite@^8.4.0, @vitejs/plugin-react@^6.3.0, @tailwindcss/vite, vite, @vitejs/plugin-react, reloadOnSourceChange

### Community 33 - "LabEngine"
Cohesion: 0.06
Nodes (13): removeLabDevice(), DeviceKind, PhysicalCabinet, CableColor, CableView, MovableDeviceId, DevicePress, isRackMountable() (+5 more)

### Community 34 - "scripts"
Cohesion: 0.29
Nodes (7): scripts, build, dev, lint, preview, test, test:e2e

### Community 35 - "constants.ts"
Cohesion: 0.06
Nodes (36): Anchor, CableBody, Vec3, CABLE_LENGTH, CABLE_LENGTHS, CABLE_RADIUS, CONSTRAINT_ITERS, DESK_DEPTH (+28 more)

### Community 37 - "remote.ts"
Cohesion: 0.32
Nodes (10): RemoteProto, Stage, VtyLogin, addVtyLogin(), forDevice(), freeVtyLine(), open, removeVtyLogin() (+2 more)

### Community 39 - "CliSession"
Cohesion: 0.20
Nodes (4): CliSession, wlcBanner(), getHostSessions(), HostSessions

### Community 41 - "batch.ts"
Cohesion: 0.25
Nodes (7): Bucket, cache, getDeviceSilhouetteMaterial(), getOutlineMaterial(), metalCache, shouldOutline(), tmpSize

## Knowledge Gaps
- **11 isolated node(s):** `applyPipeFilter`, `createOakWoodTexture`, `createPortLabelSprite`, `findNearestSnapPortByPOV`, `vlanAllowedOnSwitchPort` (+6 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 243 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **6 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `LabEngine` connect `LabEngine` to `OrbitCamera`, `wireless.ts`, `PortView`, `types.ts`, `engine.ts`, `devices.ts`, `packet-pulse.ts`, `engine.ts`?**
  _High betweenness centrality (0.122) - this node is a cross-community bridge._
- **What connects `applyPipeFilter`, `createOakWoodTexture`, `createPortLabelSprite` to the rest of the system?**
  _11 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `save.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.14761904761904762 - nodes in this community are weakly interconnected._
- **Why does `three` connect `engine.ts` to `cable-view.ts`, `constants.ts`, `batch.ts`, `package.json`, `devices.ts`, `workshop.ts`, `packet-pulse.ts`, `network/lab.ts`, `ghost-model.ts`, `engine.ts`?**
  _High betweenness centrality (0.073) - this node is a cross-community bridge._
- **Should `Legacy Monolithic Reference Prototype` be split into smaller, more focused modules?**
  _Cohesion score 0.07609427609427609 - nodes in this community are weakly interconnected._
- **Why does `CliSession` connect `CliSession` to `save.ts`, `LabEngine`, `remote.ts`, `wireless.ts`, `types.ts`, `RemoteSession`, `dhcp.test.ts`, `network/lab.ts`, `engine.ts`?**
  _High betweenness centrality (0.064) - this node is a cross-community bridge._
- **Should `cable-view.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.09523809523809523 - nodes in this community are weakly interconnected._