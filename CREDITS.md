# Aqunopia · credits and licenses

The ocean uses original procedural geometry, shading, animation, graphics and synthesized sound. Type uses local system fonts. No external media, font files or tracking code are distributed. Runtime dependencies are identified below.

## Development tools

Checked on 2026-12-12 against the upstream license text. The tools below are unmodified, used only for development and excluded from the site. Their source or binary distributions are not vendored. Keep their original notices with any future redistribution.

| Component | Author | Original distribution | License and notices |
| --- | --- | --- | --- |
| esbuild 0.28.2 and matching @esbuild platform executable | Evan Wallace | [npm](https://www.npmjs.com/package/esbuild/v/0.28.2) | [MIT](licenses/esbuild.txt) · retain copyright and permission |
| TypeScript 6.0.3 | Microsoft | [npm](https://www.npmjs.com/package/typescript/v/6.0.3) | [Apache 2.0](licenses/typescript.txt) · retain notices including ThirdPartyNoticeText.txt |
| Playwright and playwright-core 1.60.0 | Microsoft, Google contributors | [npm](https://www.npmjs.com/package/playwright/v/1.60.0) | [Apache 2.0](licenses/playwright.txt) · retain NOTICE, ThirdPartyNotices and copyright |
| fsevents 2.3.2 (optional file watcher for macOS) | Philipp Dunkel, Ben Noordhuis, Elan Shankar, Paul Miller | [npm](https://www.npmjs.com/package/fsevents/v/2.3.2) | [MIT](https://github.com/fsevents/fsevents/blob/v2.3.2/LICENSE) · retain copyright and permission |

Both license families allow commercial projects, modification and redistribution subject to their terms. Apache redistribution also requires identifying changes, retaining applicable notices and including the license. No trademark rights are assumed.

For every new input record its name, author, original link, date, changes, license and required credit here before use. Confirm web delivery, redistribution of originals in the repository and any changes separately. Preserve upstream license files where applicable.

## Model production and evaluation

| Tool | Source | Review on 2026-12-12 | Use and distribution |
| --- | --- | --- | --- |
| Blender 5.3.1 · Blender Foundation and contributors | [Blender](https://www.blender.org/) · [glTF exporter manual](https://docs.blender.org/manual/en/5.3/addons/scene_gltf2.html) | GPL v3 or later per installed license. Preserve source and license obligations if redistributing the program. | Unmodified local authoring, geometry generation and baking. Only our original artwork is eligible for delivery. No bundled demonstration content. |
| Three.js r180 · Three.js authors | [Official release](https://github.com/mrdoob/three.js/tree/r180) | [MIT](licenses/three-r180.txt). Commercial use, editing and distribution allowed with notice. | Unmodified core, module, GLTFLoader and BufferGeometryUtils in vendor/three. Include the license in every site using them. |
| meshoptimizer 0.24 · Arseny Kapoulkine | [Official JS tools](https://github.com/zeux/meshoptimizer/tree/v0.24/js) | [MIT](licenses/meshoptimizer-0.24.txt). Commercial use, editing and redistribution allowed with notice. | Unmodified JavaScript and embedded WebAssembly encoder (offline) and decoder (runtime) in vendor/. Include its license with every distribution that uses it. |
| NumPy 2.3.4 · NumPy developers | [Project terms](https://numpy.org/doc/2.3/license.html) | BSD 3-Clause in the installed package. Retain the copyright, conditions and disclaimer if redistributing. | Bundled with Blender for offline procedural maps. No NumPy code in delivered artwork. |
| FFmpeg 8.0.1 · FFmpeg developers | [Source and license](https://ffmpeg.org/legal.html) | Local build reports GPL v3 or later with version3 and gpl enabled. | Offline capture encoding only. No library linking or program redistribution. |

Reference footage is observed for physical and artistic study only. No frames,
textures or models from those references are part of this project.
