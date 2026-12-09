# Graph Report - theo-network-simulator  (2026-12-10)

## Corpus Check
- 66 files · ~96,786 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 3 file(s) not represented in the graph (top: (none) 2, .css 1)

## Summary
- 918 nodes · 2689 edges · 29 communities (24 shown, 5 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 76 edges (avg confidence: 0.86)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `d861fe92`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- network/lab.ts
- Legacy Monolithic Reference Prototype
- cable-view.ts
- package.json
- OrbitCamera
- wireless.ts
- CmdSession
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
- engine.ts
- FirstPersonCamera
- cmd.ts
- devices.ts
- workshop.ts
- batch.ts
- dependencies
- lab.spec.ts
- LabEngine
- vitest
- scripts

## God Nodes (most connected - your core abstractions)
1. `LabEngine` - 123 edges
2. `CliSession` - 37 edges
3. `CmdSession` - 35 edges
4. `OrbitCamera` - 30 edges
5. `hostInfo()` - 30 edges
6. `useUi` - 28 edges
7. `isPortLinkUp()` - 27 edges
8. `DeviceKind` - 26 edges
9. `CableBody` - 25 edges
10. `activeLaptopAssociation()` - 23 edges

## Surprising Connections (you probably didn't know these)
- `PortBlink` --references--> `PortView`  [EXTRACTED]
  src/scene/packet-pulse.ts → src/scene/devices.ts
- `CabinetBay` --references--> `DeviceKind`  [EXTRACTED]
  src/scene/cabinet-mesh.ts → src/network/types.ts
- `DeviceItem` --references--> `DeviceKind`  [EXTRACTED]
  src/ui/Toolbar.tsx → src/network/types.ts
- `index.html Application Entry Point` --implements--> `Network Lab Simulator`  [INFERRED]
  index.html → README.md
- `rj45Parts` --calls--> `tint()`  [EXTRACTED]
  src/scene/cable-view.ts → src/scene/batch.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Multi-Mode Cisco IOS CLI Command Dispatch Hierarchy** — reference_original_executeconsolecommand, reference_original_runexeccommand, reference_original_runglobalconfigcommand, reference_original_runinterfaceconfigcommand, reference_original_runvlanconfigcommand, reference_original_runlineconfigcommand, reference_original_rundhcpconfigcommand, reference_original_executeshowcommand [EXTRACTED 1.00]
- **Four-Layer Client Architecture** — readme_network_and_cli_layer, readme_physics_layer, readme_scene_layer, readme_ui_and_store_layer [EXTRACTED 1.00]
- **Deterministic 120Hz Verlet Cable Physics & Collision Pipeline** — reference_original_animate, reference_original_stepphysics, reference_original_verletcable, reference_original_resolvecablecollisions, reference_original_adddeviceobb [EXTRACTED 1.00]
- **3D Monitor Camera Glide & In-Bezel Terminal Projection Flow** — reference_original_openconsolemodal, reference_original_getmonitorfocuspose, reference_original_startcameratransition, reference_original_updatecameratransition, reference_original_updateconsolemodalprojection, reference_original_rendermonitorscreen [INFERRED 0.95]

## Communities (29 total, 5 thin omitted)

### Community 0 - "network/lab.ts"
Cohesion: 0.05
Nodes (58): getContextHelp(), CliSession, COMPLETIONS, wlcBanner(), wlcPrompt(), laptopCmd, removeHostSessions(), resetExtraHostSessions() (+50 more)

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

### Community 6 - "CmdSession"
Cohesion: 0.13
Nodes (7): CmdSession, echoText(), hopRow(), hopTime(), row(), vary(), runCmd()

### Community 8 - "rack-mesh.ts"
Cohesion: 0.12
Nodes (17): three, troika-three-text, CABINET_POS, CabinetBay, PhysicalCabinet, SHELF_SPECS, DevicePose, PanelView (+9 more)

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
Cohesion: 0.28
Nodes (14): StaticBatch, std(), buildPhysicalCabinet(), assembleDevice(), box(), buildDeviceDisplayModel(), buildHardware(), getGlowAssets() (+6 more)

### Community 17 - "packet-pulse.ts"
Cohesion: 0.07
Nodes (38): LedState, listeners, onTraffic(), TrafficEvent, TrafficKind, TrafficListener, setPortLed(), Drag (+30 more)

### Community 18 - "engine.ts"
Cohesion: 0.06
Nodes (36): Anchor, CableBody, Vec3, CABLE_LENGTH, CABLE_LENGTHS, CABLE_RADIUS, CONSTRAINT_ITERS, DESK_DEPTH (+28 more)

### Community 22 - "cmd.ts"
Cohesion: 0.06
Nodes (101): BANNER, CmdHost, CONSOLE_ONLY, LAPTOP_COMMANDS, PC_COMMANDS, runDhcpConfigCommand(), runGlobalConfigCommand(), runInterfaceConfigCommand() (+93 more)

### Community 23 - "devices.ts"
Cohesion: 0.05
Nodes (41): DeviceInstance, LabPort, Collider, accent, applyShellEnvironment(), AssembledDevice, bankedLedGeo, boltMat (+33 more)

### Community 24 - "workshop.ts"
Cohesion: 0.25
Nodes (16): getCableOutlineMaterial(), getVentMaterials(), canvas2d(), createLedGlowTexture(), createOakWoodTexture(), createPlasterWallTexture(), createSlotVentTexture(), createVentGridTexture() (+8 more)

### Community 27 - "batch.ts"
Cohesion: 0.22
Nodes (8): Bucket, cache, getDeviceSilhouetteMaterial(), getOutlineMaterial(), metalCache, shouldOutline(), tint(), tmpSize

### Community 28 - "dependencies"
Cohesion: 0.14
Nodes (14): dependencies, @fontsource/jetbrains-mono@^5.3.0, @fontsource-variable/inter@^5.3.0, @fontsource-variable/jetbrains-mono@^5.3.0, react@^19.3.1, react-dom@^19.3.1, three@^0.187.0, troika-three-text@^0.54.0 (+6 more)

### Community 32 - "lab.spec.ts"
Cohesion: 0.22
Nodes (6): @playwright/test@^1.65.2, @playwright/test, errors, settled(), Stats, stats()

### Community 33 - "LabEngine"
Cohesion: 0.06
Nodes (10): DeviceKind, CableView, MovableDeviceId, PortView, DevicePress, isRackMountable(), LabEngine, RackMountKind (+2 more)

### Community 35 - "vitest"
Cohesion: 0.20
Nodes (9): @tailwindcss/vite@^4.3.5, vite@^8.4.0, @vitejs/plugin-react@^6.3.0, vitest@^5.1.2, @tailwindcss/vite, vite, @vitejs/plugin-react, vitest (+1 more)

### Community 37 - "scripts"
Cohesion: 0.29
Nodes (7): scripts, build, dev, lint, preview, test, test:e2e

## Knowledge Gaps
- **11 isolated node(s):** `applyPipeFilter`, `createOakWoodTexture`, `createPortLabelSprite`, `findNearestSnapPortByPOV`, `vlanAllowedOnSwitchPort` (+6 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 224 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **5 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `LabEngine` connect `LabEngine` to `OrbitCamera`, `wireless.ts`, `rack-mesh.ts`, `packet-pulse.ts`, `cmd.ts`, `devices.ts`?**
  _High betweenness centrality (0.131) - this node is a cross-community bridge._
- **What connects `applyPipeFilter`, `createOakWoodTexture`, `createPortLabelSprite` to the rest of the system?**
  _11 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `network/lab.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.05329153605015674 - nodes in this community are weakly interconnected._
- **Why does `three` connect `rack-mesh.ts` to `network/lab.ts`, `cable-view.ts`, `package.json`, `packet-pulse.ts`, `engine.ts`, `devices.ts`, `workshop.ts`, `batch.ts`, `dependencies`?**
  _High betweenness centrality (0.084) - this node is a cross-community bridge._
- **Should `Legacy Monolithic Reference Prototype` be split into smaller, more focused modules?**
  _Cohesion score 0.07609427609427609 - nodes in this community are weakly interconnected._
- **Why does `OrbitCamera` connect `OrbitCamera` to `packet-pulse.ts`, `engine.ts`, `LabEngine`?**
  _High betweenness centrality (0.046) - this node is a cross-community bridge._
- **Should `cable-view.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.10582010582010581 - nodes in this community are weakly interconnected._