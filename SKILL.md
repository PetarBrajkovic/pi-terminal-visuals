---
name: terminal-visuals
description: Show inline PNGs, data structures, labeled grids and Mermaid diagrams in Pi conversations.
---

- **Inline PNGs:** Use an existing still image in the current project's `viz/` folder. Put only its filename in a standalone paragraph, for example `![[viz-tree-1700000000000.png]]`. Replace the example with the actual filename: `viz-`, a lowercase slug using letters, digits or hyphens, a hyphen, a 13-digit timestamp and `.png`. If no compatible file exists, ask for one or offer a native diagram. The extension displays images; it does not generate them.
- **Data structures and labeled grids:** Read [programming.md](programming.md) for the matching `native` command. Send one short `viz` fence.
- **Relationships, sequences and architecture:** Use Pi's standard `mermaid` fence directly, separate from `viz`.
