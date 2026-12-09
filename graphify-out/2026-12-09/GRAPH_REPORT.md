# Graph Report - theo-network-simulator  (2026-12-09)

## Corpus Check
- 65 files · ~90,815 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 3 file(s) not represented in the graph (top: (none) 2, .css 1)

## Summary
- 881 nodes · 2586 edges · 38 communities (33 shown, 5 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 74 edges (avg confidence: 0.86)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `dd349933`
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
- packet-pulse.ts
- constants.ts
- types.ts
- FirstPersonCamera
- CliSession
- cmd.ts
- devices.ts
- workshop.ts
- .reset
- save.ts
- engine.ts
- dependencies
- CableBody
- orbit-camera.ts
- world.ts
- lab.spec.ts
- LabEngine
- cli-parity.test.ts
- vitest
- session.ts
- scripts

## God Nodes (most connected - your core abstractions)
1. `LabEngine` - 120 edges
2. `CliSession` - 37 edges
3. `CmdSession` - 35 edges
4. `hostInfo()` - 30 edges
5. `useUi` - 28 edges
6. `isPortLinkUp()` - 27 edges
7. `DeviceKind` - 26 edges
8. `OrbitCamera` - 25 edges
9. `CableBody` - 25 edges
10. `showToast()` - 23 edges

## Surprising Connections (you probably didn't know these)
- `loose()` --calls--> `CableBody`  [EXTRACTED]
  src/test/physics.test.ts → src/physics/cable.ts
- `PortBlink` --references--> `PortView`  [EXTRACTED]
  src/scene/packet-pulse.ts → src/scene/devices.ts
- `CabinetBay` --references--> `DeviceKind`  [EXTRACTED]
  src/scene/cabinet-mesh.ts → src/network/types.ts
- `DeviceItem` --references--> `DeviceKind`  [EXTRACTED]
  src/ui/Toolbar.tsx → src/network/types.ts
- `index.html Application Entry Point` --implements--> `Network Lab Simulator`  [INFERRED]
  index.html → README.md

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Multi-Mode Cisco IOS CLI Command Dispatch Hierarchy** — reference_original_executeconsolecommand, reference_original_runexeccommand, reference_original_runglobalconfigcommand, reference_original_runinterfaceconfigcommand, reference_original_runvlanconfigcommand, reference_original_runlineconfigcommand, reference_original_rundhcpconfigcommand, reference_original_executeshowcommand [EXTRACTED 1.00]
- **Four-Layer Client Architecture** — readme_network_and_cli_layer, readme_physics_layer, readme_scene_layer, readme_ui_and_store_layer [EXTRACTED 1.00]
- **Deterministic 120Hz Verlet Cable Physics & Collision Pipeline** — reference_original_animate, reference_original_stepphysics, reference_original_verletcable, reference_original_resolvecablecollisions, reference_original_adddeviceobb [EXTRACTED 1.00]
- **3D Monitor Camera Glide & In-Bezel Terminal Projection Flow** — reference_original_openconsolemodal, reference_original_getmonitorfocuspose, reference_original_startcameratransition, reference_original_updatecameratransition, reference_original_updateconsolemodalprojection, reference_original_rendermonitorscreen [INFERRED 0.95]

## Communities (38 total, 5 thin omitted)

### Community 0 - "network/lab.ts"
Cohesion: 0.21
Nodes (21): addLabDevice(), common(), createApConfig(), createDefaultHosts(), createDeviceConfigs(), createHostIdentity(), createLaptopWifiState(), createPortsForDevice() (+13 more)

### Community 1 - "Legacy Monolithic Reference Prototype"
Cohesion: 0.08
Nodes (55): activeDrag, addDeviceOBB, animate, applyPipeFilter, autoWireLab, buildPCStation, buildRouter, buildRunningConfig (+47 more)

### Community 2 - "cable-view.ts"
Cohesion: 0.13
Nodes (20): tint(), box(), crossSection(), dir, mat4, ORIGIN, Place, place() (+12 more)

### Community 3 - "package.json"
Cohesion: 0.14
Nodes (19): devDependencies, oxlint@^1.94.0, tailwindcss@^4.3.5, @types/node@^26.6.6, @types/react@^19.3.0, @types/react-dom@^19.3.0, @types/three@^0.187.0, typescript@~7.0.2 (+11 more)

### Community 5 - "wireless.ts"
Cohesion: 0.07
Nodes (56): react, bindDirectCliCallbacks(), bindHostCallbacks(), cmd, directCliSessions, extraSessions, getDirectCliSession(), getEngine() (+48 more)

### Community 6 - "cmd.ts"
Cohesion: 0.07
Nodes (35): BANNER, CmdHost, CmdSession, CONSOLE_ONLY, echoText(), hopRow(), hopTime(), LAPTOP_COMMANDS (+27 more)

### Community 8 - "rack-mesh.ts"
Cohesion: 0.11
Nodes (19): three, troika-three-text, Bucket, cache, CABINET_POS, CabinetBay, PhysicalCabinet, SHELF_SPECS (+11 more)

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
Cohesion: 0.32
Nodes (12): StaticBatch, std(), buildPhysicalCabinet(), buildPlug(), assembleDevice(), box(), buildDeviceDisplayModel(), buildHardware() (+4 more)

### Community 17 - "packet-pulse.ts"
Cohesion: 0.08
Nodes (27): listeners, onTraffic(), TrafficEvent, TrafficKind, TrafficListener, ActivePulse, BeadVisual, PacketPulseSystem (+19 more)

### Community 18 - "constants.ts"
Cohesion: 0.20
Nodes (14): Anchor, CABLE_LENGTH, CABLE_LENGTHS, CABLE_RADIUS, CONSTRAINT_ITERS, DESK_DEPTH, DESK_WIDTH, GRAVITY (+6 more)

### Community 19 - "types.ts"
Cohesion: 0.15
Nodes (12): CliDeviceKind, CliMode, ConsoleDevId, DeviceConfig, DeviceId, DhcpPool, HostIdentity, LaptopWifiState (+4 more)

### Community 20 - "FirstPersonCamera"
Cohesion: 0.11
Nodes (6): FirstPersonCamera, FirstPersonOptions, isEditableElement(), LookDrag, MOVE_KEYS, TOUCH_LOOK_SENS

### Community 21 - "CliSession"
Cohesion: 0.20
Nodes (6): CliSession, laptopCmd, CableLink, LAN, setup(), setup()

### Community 22 - "cmd.ts"
Cohesion: 0.11
Nodes (57): runDhcpConfigCommand(), runGlobalConfigCommand(), runInterfaceConfigCommand(), runLineConfigCommand(), runVlanConfigCommand(), runExecCommand(), buildRunningConfig(), executeShowCommand() (+49 more)

### Community 23 - "devices.ts"
Cohesion: 0.06
Nodes (36): DeviceInstance, LabPort, Collider, accent, AssembledDevice, boltMat, brassPin, ciscoTeal (+28 more)

### Community 24 - "workshop.ts"
Cohesion: 0.37
Nodes (11): canvas2d(), createOakWoodTexture(), createPlasterWallTexture(), createVentGridTexture(), createWhiteboardTexture(), createWorkshopFloorTexture(), WHITEBOARD_NODES, backZ() (+3 more)

### Community 25 - ".reset"
Cohesion: 0.31
Nodes (5): removeHostSessions(), resetExtraHostSessions(), createConsoleState(), createDefaultDevices(), createLab()

### Community 26 - "save.ts"
Cohesion: 0.18
Nodes (14): DeviceConfigs, WirelessState, DeviceLayout, clearSavedLab(), loadLab(), SavedExtraDevice, SavedLab, saveLab() (+6 more)

### Community 27 - "engine.ts"
Cohesion: 0.13
Nodes (16): LedState, CableLengthKey, MAX_STEPS_PER_FRAME, CABLE_COLORS, CableColor, HANDLE_NODE, Drag, Glide (+8 more)

### Community 28 - "dependencies"
Cohesion: 0.14
Nodes (14): dependencies, @fontsource/jetbrains-mono@^5.3.0, @fontsource-variable/inter@^5.3.0, @fontsource-variable/jetbrains-mono@^5.3.0, react@^19.3.1, react-dom@^19.3.1, three@^0.187.0, troika-three-text@^0.54.0 (+6 more)

### Community 30 - "orbit-camera.ts"
Cohesion: 0.25
Nodes (7): DragMode, DragState, MAX_RADIUS, MIN_RADIUS, OrbitCameraOptions, SafariGestureEvent, TOUCH_ORBIT_SENS

### Community 31 - "world.ts"
Cohesion: 0.23
Nodes (7): Vec3, FIXED_DT, CableWorld, collidePair(), nudge(), settle(), settleSteps()

### Community 32 - "lab.spec.ts"
Cohesion: 0.22
Nodes (6): @playwright/test@^1.65.2, @playwright/test, errors, settled(), Stats, stats()

### Community 33 - "LabEngine"
Cohesion: 0.06
Nodes (11): DeviceKind, CableView, MovableDeviceId, PortView, DevicePress, isRackMountable(), LabEngine, RackMountKind (+3 more)

### Community 34 - "cli-parity.test.ts"
Cohesion: 0.25
Nodes (6): createPorts(), MODES, originalCli(), ROUTER, SHOWS, SWITCH

### Community 35 - "vitest"
Cohesion: 0.20
Nodes (9): @tailwindcss/vite@^4.3.5, vite@^8.4.0, @vitejs/plugin-react@^6.3.0, vitest@^5.1.2, @tailwindcss/vite, vite, @vitejs/plugin-react, vitest (+1 more)

### Community 36 - "session.ts"
Cohesion: 0.25
Nodes (6): getContextHelp(), COMPLETIONS, wlcPrompt(), eraseStartup(), saveStartup(), ConsoleState

### Community 37 - "scripts"
Cohesion: 0.29
Nodes (7): scripts, build, dev, lint, preview, test, test:e2e

## Knowledge Gaps
- **11 isolated node(s):** `applyPipeFilter`, `createOakWoodTexture`, `createPortLabelSprite`, `findNearestSnapPortByPOV`, `vlanAllowedOnSwitchPort` (+6 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 212 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **5 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `LabEngine` connect `LabEngine` to `OrbitCamera`, `wireless.ts`, `rack-mesh.ts`, `packet-pulse.ts`, `cmd.ts`, `devices.ts`, `engine.ts`?**
  _High betweenness centrality (0.131) - this node is a cross-community bridge._
- **What connects `applyPipeFilter`, `createOakWoodTexture`, `createPortLabelSprite` to the rest of the system?**
  _11 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Legacy Monolithic Reference Prototype` be split into smaller, more focused modules?**
  _Cohesion score 0.07609427609427609 - nodes in this community are weakly interconnected._
- **Why does `three` connect `rack-mesh.ts` to `cable-view.ts`, `package.json`, `cli-parity.test.ts`, `packet-pulse.ts`, `FirstPersonCamera`, `devices.ts`, `workshop.ts`, `engine.ts`, `dependencies`, `orbit-camera.ts`?**
  _High betweenness centrality (0.084) - this node is a cross-community bridge._
- **Should `cable-view.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.12554112554112554 - nodes in this community are weakly interconnected._
- **Why does `CliSession` connect `CliSession` to `network/lab.ts`, `LabEngine`, `cli-parity.test.ts`, `session.ts`, `wireless.ts`, `cmd.ts`, `cmd.ts`, `.reset`, `save.ts`, `engine.ts`?**
  _High betweenness centrality (0.041) - this node is a cross-community bridge._
- **Should `package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.1368421052631579 - nodes in this community are weakly interconnected._