# Aqunopia · credits and licenses

The ocean combines original geometry, shading, animation and synthesized sound with the material sources below. Type uses local system fonts. Runtime dependencies and offline inputs are listed separately.

## Material sources

[**Rusty Metal 02**](https://polyhaven.com/a/rusty_metal_02) by **Rob Tuytel**,
Poly Haven. Retrieved 2026-12-13 JST from a
[pinned mirror](https://github.com/hwcgames/snald/tree/b2cc54fd22c2a1b55baf821671582a24eebf9422/textures/rusty_metal_02/textures).
The [publisher's license](https://polyhaven.com/license) and
[CC0 1.0 Universal legal code](https://creativecommons.org/publicdomain/zero/1.0/legalcode.en)
permit commercial use, web distribution, repository redistribution and
modification without mandatory attribution. The credit here is voluntary.
The input files are unchanged. The surface treatment combines their
pigmentation, normal relief and roughness with local variation and deposits.

| Map, original 1024×1024 JPEG | SHA-256 |
| --- | --- |
| [rusty_metal_02_diff_1k.jpg](https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/rusty_metal_02/rusty_metal_02_diff_1k.jpg) | `adaf094391518b6afe787a123942110aa88ef521c844f970b124420f5ed5d3d9` |
| [rusty_metal_02_nor_gl_1k.jpg](https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/rusty_metal_02/rusty_metal_02_nor_gl_1k.jpg) | `995197a62cac6fbb000e6e6591a3330a3b77ef069c4ac58f505b586b9bdbd97b` |
| [rusty_metal_02_rough_1k.jpg](https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/rusty_metal_02/rusty_metal_02_rough_1k.jpg) | `178deb5896232f0498555676e55a3be1d6d197e2211d8d17cb8386a868bfd54a` |

[**Concrete**](https://polyhaven.com/a/concrete) by **Rob Tuytel**, Poly Haven.
Retrieved 2026-12-13 JST. [Poly Haven's license](https://polyhaven.com/license)
and [CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/legalcode.en)
allow modification, commercial use, repository redistribution and web delivery
without required attribution. Color and roughness are unchanged. Only the
normal map's EXIF and editor application blocks were removed. Decoded RGB
pixels match the original. Its distributed SHA-256 is
`d920f30e2d8c97d4acff2e2e3e21a1960589aa4b8afb38551f7565d06db3b7df`.

| Map, original 1024×1024 JPEG | SHA-256 |
| --- | --- |
| [concrete_diff_1k.jpg](https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/concrete/concrete_diff_1k.jpg) | `046c0e2aebe31e6043a6bc074e779f6a345f1d823d0ca1c69446c5cabadefa8a` |
| [concrete_nor_gl_1k.jpg](https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/concrete/concrete_nor_gl_1k.jpg) | `298a0e93040c9d76d239a894bdf28a9787755ea5f22baa068ffa8075369ee428` |
| [concrete_rough_1k.jpg](https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/concrete/concrete_rough_1k.jpg) | `0dc74e17295160cf2fc214bf22a57fddc68f261e2cbacebb706f5b3fa5d07458` |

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
| Blender 5.3.1 · Blender Foundation and contributors | [Blender](https://www.blender.org/) · [glTF exporter manual](https://docs.blender.org/manual/en/5.3/addons/scene_gltf2.html) | GPL v3 or later per installed license. Preserve source and license obligations if redistributing the program. | Unmodified local authoring, geometry generation and baking. No bundled demonstration content. |
| Three.js r180 · Three.js authors | [Official release](https://github.com/mrdoob/three.js/tree/r180) | [MIT](licenses/three-r180.txt). Commercial use, editing and distribution allowed with notice. | Unmodified core, module, GLTFLoader and BufferGeometryUtils in vendor/three. Include the license in every site using them. |
| meshoptimizer 0.24 · Arseny Kapoulkine | [Official JS tools](https://github.com/zeux/meshoptimizer/tree/v0.24/js) | [MIT](licenses/meshoptimizer-0.24.txt). Commercial use, editing and redistribution allowed with notice. | Unmodified JavaScript and embedded WebAssembly encoder (offline) and decoder (runtime) in vendor/. Include its license with every distribution that uses it. |
| NumPy 2.3.4 · NumPy developers | [Project terms](https://numpy.org/doc/2.3/license.html) | BSD 3-Clause in the installed package. Retain the copyright, conditions and disclaimer if redistributing. | Bundled with Blender for offline procedural maps. No NumPy code in delivered artwork. |
| FFmpeg 8.0.1 · FFmpeg developers | [Source and license](https://ffmpeg.org/legal.html) | Local build reports GPL v3 or later with version3 and gpl enabled. | Offline capture encoding only. No library linking or program redistribution. |

Reference footage is observed for physical and artistic study only. No frames,
textures or models from those references are part of this project.

The parasol jelly is an original Blender model. The form and motion studies
consulted [MBARI’s crown jelly observations](https://www.mbari.org/animal/deep-sea-crown-jelly/),
[oral anatomy photographed by lifefish](https://stockarch.com/images/nature/underwater/moon-jelly-structure-6694.html)
and [Gemmell et al. on free swimming](https://pmc.ncbi.nlm.nih.gov/articles/PMC3816424/).
These are reference links. The mesh, joint weights and surface fields are
original, with no imported media or measurements sampled from the images.

The woven glass sponge is original geometry and procedural tissue. References
for attachment, shape and reinforcing ridges, consulted on 2026-12-13, were
[NOAA on glass sponges](https://oceanexplorer.noaa.gov/ocean-fact/glass-sponges/),
[the Puerto Rico expedition photograph](https://oceanexplorer.noaa.gov/multimedia/explorations-24pr-usvi-biotech-gallery-media-glass-sponge/)
and [the glass sponge ridge study](https://pmc.ncbi.nlm.nih.gov/articles/PMC8424341/).
No third-party photographs, geometry or research datasets are distributed
or sampled in the asset.

Night optics and the surface plankton layer use original code. The
[reef twilight study](https://pubmed.ncbi.nlm.nih.gov/21307063/) and
[Scripps on bioluminescent waves](https://scripps.ucsd.edu/news/red-tides-and-bioluminescence)
were consulted on 2026-12-13 as references for lighting and behaviour.
No photographs, recordings, code or numerical datasets from these sources
are embedded in the work.
