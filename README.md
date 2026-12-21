# Plugin security audit

[简体中文](README.zh.md)

Open an installed bundle's detail page in **Plugins**.
When an update is available, **Audit update** opens a new conversation with a draft
for reviewing the installed and target versions.
Review the draft and send it when ready.
DSH may reuse an empty conversation and append the prompt to its existing draft.

Supports registry updates and updates from the official catalog.
Requires DeepSeek Harness 0.2.2-rc.5 or later with the Web client. Install on its own
or manage alongside other plugins with [Atlas Modular Improvement Plan](../dsh-atlas-atlas/README.md).

## Screenshots

The real **Audit update** control opened an unsent draft for a demo package.
No audit was run. The screenshots show the Chinese UI.

<picture> <source media="(prefers-color-scheme: dark)" srcset="docs/assets/screenshots/main-dark.png">
<img width="646" alt="Unsent draft opened by the Audit update control for a demo package"
src="docs/assets/screenshots/main-light.png"> </picture>

**Audit update control**

<picture> <source media="(prefers-color-scheme: dark)" srcset="docs/assets/screenshots/entry-dark.png"> <img width="94"
alt="Audit update control on the plugin detail page" src="docs/assets/screenshots/entry-light.png"> </picture>

[Project documentation](docs/README.md)
