# Graph Report - theo-network-simulator  (2026-12-10)

## Corpus Check
- 67 files · ~96,957 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 3 file(s) not represented in the graph (top: (none) 2, .css 1)

## Summary
- 926 nodes · 2713 edges · 33 communities (28 shown, 5 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 76 edges (avg confidence: 0.86)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `c84c5ec7`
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
- engine.ts
- engine.ts
- save.ts
- FirstPersonCamera
- PortView
- cmd.ts
- devices.ts
- workshop.ts
- packet-pulse.ts
- packet-sound.ts
- batch.ts
- dependencies
- lab.spec.ts
- LabEngine
- vitest
- scripts

## God Nodes (most connected - your core abstractions)
1. `LabEngine` - 124 edges
2. `CliSession` - 37 edges
3. `CmdSession` - 35 edges
4. `OrbitCamera` - 30 edges
5. `hostInfo()` - 30 edges
6. `DeviceKind` - 28 edges
7. `useUi` - 28 edges
8. `isPortLinkUp()` - 27 edges
9. `CableBody` - 25 edges
10. `activeLaptopAssociation()` - 23 edges

## Surprising Connections (you probably didn't know these)
- `CabinetBay` --references--> `DeviceKind`  [EXTRACTED]
  src/scene/cabinet-mesh.ts → src/network/types.ts
- `DeviceItem` --references--> `DeviceKind`  [EXTRACTED]
  src/ui/Toolbar.tsx → src/network/types.ts
- `index.html Application Entry Point` --implements--> `Network Lab Simulator`  [INFERRED]
  index.html → README.md
- `buildPlug()` --calls--> `getOutlineMaterial()`  [EXTRACTED]
  src/scene/cable-view.ts → src/scene/batch.ts
- `buildWorkshop()` --calls--> `StaticBatch`  [EXTRACTED]
  src/scene/workshop.ts → src/scene/batch.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Multi-Mode Cisco IOS CLI Command Dispatch Hierarchy** — reference_original_executeconsolecommand, reference_original_runexeccommand, reference_original_runglobalconfigcommand, reference_original_runinterfaceconfigcommand, reference_original_runvlanconfigcommand, reference_original_runlineconfigcommand, reference_original_rundhcpconfigcommand, reference_original_executeshowcommand [EXTRACTED 1.00]
- **Four-Layer Client Architecture** — readme_network_and_cli_layer, readme_physics_layer, readme_scene_layer, readme_ui_and_store_layer [EXTRACTED 1.00]
- **Deterministic 120Hz Verlet Cable Physics & Collision Pipeline** — reference_original_animate, reference_original_stepphysics, reference_original_verletcable, reference_original_resolvecablecollisions, reference_original_adddeviceobb [EXTRACTED 1.00]
- **3D Monitor Camera Glide & In-Bezel Terminal Projection Flow** — reference_original_openconsolemodal, reference_original_getmonitorfocuspose, reference_original_startcameratransition, reference_original_updatecameratransition, reference_original_updateconsolemodalprojection, reference_original_rendermonitorscreen [INFERRED 0.95]

## Communities (33 total, 5 thin omitted)

### Community 0 - "network/lab.ts"
Cohesion: 0.05
Nodes (61): getContextHelp(), CliSession, COMPLETIONS, wlcBanner(), wlcComplete(), wlcPrompt(), laptopCmd, removeHostSessions() (+53 more)

### Community 1 - "Legacy Monolithic Reference Prototype"
Cohesion: 0.08
Nodes (55): activeDrag, addDeviceOBB, animate, applyPipeFilter, autoWireLab, buildPCStation, buildRouter, buildRunningConfig (+47 more)

### Community 2 - "cable-view.ts"
Cohesion: 0.11
Nodes (25): metal(), box(), buildPlug(), CABLE_COLORS, cableJacketMat(), crossSection(), dir, HANDLE_NODE (+17 more)

### Community 3 - "package.json"
Cohesion: 0.14
Nodes (19): devDependencies, oxlint@^1.94.0, tailwindcss@^4.3.5, @types/node@^26.6.6, @types/react@^19.3.0, @types/react-dom@^19.3.0, @types/three@^0.187.0, typescript@~7.0.2 (+11 more)

### Community 5 - "wireless.ts"
Cohesion: 0.07
Nodes (58): react, bindDirectCliCallbacks(), bindHostCallbacks(), cmd, directCliSessions, extraSessions, getDirectCliSession(), getEngine() (+50 more)

### Community 6 - "cmd.ts"
Cohesion: 0.07
Nodes (40): BANNER, CmdHost, CmdSession, CONSOLE_ONLY, echoText(), hopRow(), hopTime(), LAPTOP_COMMANDS (+32 more)

### Community 8 - "rack-mesh.ts"
Cohesion: 0.12
Nodes (22): troika-three-text@^0.54.0, troika-three-text, CABINET_POS, CabinetBay, PhysicalCabinet, SHELF_SPECS, buildDeviceDisplayModel(), DevicePose (+14 more)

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

### Community 17 - "engine.ts"
Cohesion: 0.12
Nodes (17): LedState, listeners, onTraffic(), TrafficEvent, TrafficListener, Drag, Glide, LEDS (+9 more)

### Community 18 - "engine.ts"
Cohesion: 0.06
Nodes (39): Anchor, CableBody, Collider, Vec3, CABLE_LENGTH, CABLE_LENGTHS, CABLE_RADIUS, CONSTRAINT_ITERS (+31 more)

### Community 19 - "save.ts"
Cohesion: 0.16
Nodes (16): DeviceConfigs, WirelessState, CableLengthKey, DeviceLayout, clearSavedLab(), loadLab(), SavedCable, SavedExtraDevice (+8 more)

### Community 21 - "PortView"
Cohesion: 0.21
Nodes (4): PortView, setPortLed(), PacketPulseSystem, PortBlink

### Community 22 - "cmd.ts"
Cohesion: 0.13
Nodes (50): runDhcpConfigCommand(), runGlobalConfigCommand(), runInterfaceConfigCommand(), runLineConfigCommand(), runVlanConfigCommand(), runExecCommand(), buildRunningConfig(), executeShowCommand() (+42 more)

### Community 23 - "devices.ts"
Cohesion: 0.05
Nodes (36): accent, applyShellEnvironment(), bankedLedGeo, boltMat, brassPin, ciscoTeal, darkSlate, DEFAULT_LAYOUT (+28 more)

### Community 24 - "workshop.ts"
Cohesion: 0.25
Nodes (16): getCableOutlineMaterial(), getGlowAssets(), getVentMaterials(), canvas2d(), createLedGlowTexture(), createOakWoodTexture(), createPlasterWallTexture(), createSlotVentTexture() (+8 more)

### Community 25 - "packet-pulse.ts"
Cohesion: 0.21
Nodes (9): TrafficKind, ActivePulse, BeadVisual, PULSE_STYLE, PulseHop, pulseHopDuration(), PulseStyle, sampleCablePoint() (+1 more)

### Community 26 - "packet-sound.ts"
Cohesion: 0.32
Nodes (12): getAudioContext(), getNoiseBuffer(), playCablePlug(), playCableUnplug(), playPacketArrive(), playPacketSend(), playTone(), scheduleNoise() (+4 more)

### Community 27 - "batch.ts"
Cohesion: 0.14
Nodes (10): three, Bucket, cache, getDeviceSilhouetteMaterial(), metalCache, shouldOutline(), tint(), tmpSize (+2 more)

### Community 28 - "dependencies"
Cohesion: 0.15
Nodes (13): dependencies, @fontsource/jetbrains-mono@^5.3.0, @fontsource-variable/inter@^5.3.0, @fontsource-variable/jetbrains-mono@^5.3.0, react@^19.3.1, react-dom@^19.3.1, three@^0.187.0, zustand@^5.1.0 (+5 more)

### Community 32 - "lab.spec.ts"
Cohesion: 0.22
Nodes (6): @playwright/test@^1.65.2, @playwright/test, errors, settled(), Stats, stats()

### Community 33 - "LabEngine"
Cohesion: 0.06
Nodes (10): DeviceKind, CableColor, CableView, MovableDeviceId, DevicePress, isRackMountable(), LabEngine, RackMountKind (+2 more)

### Community 35 - "vitest"
Cohesion: 0.20
Nodes (9): @tailwindcss/vite@^4.3.5, vite@^8.4.0, @vitejs/plugin-react@^6.3.0, vitest@^5.1.2, @tailwindcss/vite, vite, @vitejs/plugin-react, vitest (+1 more)

### Community 37 - "scripts"
Cohesion: 0.29
Nodes (7): scripts, build, dev, lint, preview, test, test:e2e

## Knowledge Gaps
- **11 isolated node(s):** `applyPipeFilter`, `createOakWoodTexture`, `createPortLabelSprite`, `findNearestSnapPortByPOV`, `vlanAllowedOnSwitchPort` (+6 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 227 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **5 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `LabEngine` connect `LabEngine` to `network/lab.ts`, `OrbitCamera`, `wireless.ts`, `rack-mesh.ts`, `engine.ts`, `PortView`, `cmd.ts`, `packet-pulse.ts`?**
  _High betweenness centrality (0.131) - this node is a cross-community bridge._
- **What connects `applyPipeFilter`, `createOakWoodTexture`, `createPortLabelSprite` to the rest of the system?**
  _11 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `network/lab.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.050436953807740326 - nodes in this community are weakly interconnected._
- **Why does `three` connect `batch.ts` to `network/lab.ts`, `cable-view.ts`, `package.json`, `rack-mesh.ts`, `engine.ts`, `engine.ts`, `devices.ts`, `workshop.ts`, `packet-pulse.ts`, `dependencies`?**
  _High betweenness centrality (0.085) - this node is a cross-community bridge._
- **Should `Legacy Monolithic Reference Prototype` be split into smaller, more focused modules?**
  _Cohesion score 0.07609427609427609 - nodes in this community are weakly interconnected._
- **Why does `OrbitCamera` connect `OrbitCamera` to `engine.ts`, `engine.ts`, `LabEngine`?**
  _High betweenness centrality (0.046) - this node is a cross-community bridge._
- **Should `cable-view.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.10582010582010581 - nodes in this community are weakly interconnected._