# Network Lab Simulator

See README.md for commands and architecture.

## graphify

This project has a knowledge graph in `graphify-out/`.

- For questions about the codebase, start with `graphify query "<question>"`, `graphify path "A" "B"` or `graphify explain "X"`; then read the source files it points to before editing.
- `graphify-out/GRAPH_REPORT.md` has the overview (communities, most connected nodes).
- After changing code, run `graphify update .` to keep the graph current (AST only, no token cost).
- Nodes from `reference/original.html` are the old prototype, not live code.
