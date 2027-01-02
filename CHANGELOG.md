# Changelog

## [1.5.5](https://github.com/forbiddenlink/constellation-events/compare/v1.5.4...v1.5.5) (2027-01-02)


### Bug Fixes

* **deps:** raise the glob floor to the patched major ([#214](https://github.com/forbiddenlink/constellation-events/issues/214)) ([635d033](https://github.com/forbiddenlink/constellation-events/commit/635d0337cab01fdd5bc6ae7d8f1d7f6f01939d01))

## [1.5.4](https://github.com/forbiddenlink/constellation-events/compare/v1.5.3...v1.5.4) (2027-01-02)


### Bug Fixes

* **deps:** raise stale glob, js-yaml and ws security floors ([#212](https://github.com/forbiddenlink/constellation-events/issues/212)) ([31f4556](https://github.com/forbiddenlink/constellation-events/commit/31f4556ddd18dccf401383bd57b059f402a22e89))

## [1.5.3](https://github.com/forbiddenlink/constellation-events/compare/v1.5.2...v1.5.3) (2027-01-01)


### Bug Fixes

* **footer:** print the current year ([#210](https://github.com/forbiddenlink/constellation-events/issues/210)) ([44426b5](https://github.com/forbiddenlink/constellation-events/commit/44426b5dac39dd8e65e63565f6f2c429675eb4f6))

## [1.5.2](https://github.com/forbiddenlink/constellation-events/compare/v1.5.1...v1.5.2) (2026-12-28)


### Bug Fixes

* **home:** fill the map frame and make its caption readable ([#205](https://github.com/forbiddenlink/constellation-events/issues/205)) ([c77005f](https://github.com/forbiddenlink/constellation-events/commit/c77005f17acb9c9d956d7e89dd16b95e60a60dea))
* **map:** load light pollution from NASA so the layer is not empty ([#203](https://github.com/forbiddenlink/constellation-events/issues/203)) ([4d97b6b](https://github.com/forbiddenlink/constellation-events/commit/4d97b6b4ee70e74018e37e2d9a0dee98d61693ab))
* **planner:** leave the date out of the prerendered page ([#201](https://github.com/forbiddenlink/constellation-events/issues/201)) ([fa90b3f](https://github.com/forbiddenlink/constellation-events/commit/fa90b3ff7eafbe4c970fde6b04aed090c24bcd13))
* show planner times in the plan's own time zone ([#202](https://github.com/forbiddenlink/constellation-events/issues/202)) ([bcea646](https://github.com/forbiddenlink/constellation-events/commit/bcea646274f0285b86fb1025e9396afd2157fb09))
* show sky times on the observed place's clock ([#204](https://github.com/forbiddenlink/constellation-events/issues/204)) ([4e8075d](https://github.com/forbiddenlink/constellation-events/commit/4e8075d1ed70c917a13b4094da76d7b8b5e27469))
* stop the home page being thrown away and redrawn on load ([#199](https://github.com/forbiddenlink/constellation-events/issues/199)) ([30cebcf](https://github.com/forbiddenlink/constellation-events/commit/30cebcfb2208ae174c54dcfcedd9cac00e9c744e))

## [1.5.1](https://github.com/forbiddenlink/constellation-events/compare/v1.5.0...v1.5.1) (2026-12-25)


### Bug Fixes

* **og:** build the share image once instead of on every request ([#196](https://github.com/forbiddenlink/constellation-events/issues/196)) ([cd3d33d](https://github.com/forbiddenlink/constellation-events/commit/cd3d33d610b78750abf5de051b0c1587be02d4ca))

## [1.5.0](https://github.com/forbiddenlink/constellation-events/compare/v1.4.1...v1.5.0) (2026-12-24)


### Features

* **email:** design the emails and give pass times in local time ([#194](https://github.com/forbiddenlink/constellation-events/issues/194)) ([bfaf18a](https://github.com/forbiddenlink/constellation-events/commit/bfaf18ae8283f182ab1b1cb3cb3ea7d5c5e74e85))

## [1.4.1](https://github.com/forbiddenlink/constellation-events/compare/v1.4.0...v1.4.1) (2026-12-22)


### Bug Fixes

* **horizons:** send JPL requests one at a time ([#191](https://github.com/forbiddenlink/constellation-events/issues/191)) ([bf3c515](https://github.com/forbiddenlink/constellation-events/commit/bf3c515567f56324e4e12ed061c42d1bf8b86bac))
* **sentry:** report upstream failures that routes hide ([#189](https://github.com/forbiddenlink/constellation-events/issues/189)) ([f8288b2](https://github.com/forbiddenlink/constellation-events/commit/f8288b2e212712a5d8e8f8c87d78d714ee571171))

## [1.4.0](https://github.com/forbiddenlink/constellation-events/compare/v1.3.0...v1.4.0) (2026-12-22)


### Features

* **auth:** password reset, email verification, privacy and Trigger.dev cleanup ([#184](https://github.com/forbiddenlink/constellation-events/issues/184)) ([7366dd9](https://github.com/forbiddenlink/constellation-events/commit/7366dd9ea62b543226aa884e8380a5746c3352aa))
* **contact:** working contact form via Resend, auth on the new domain ([#183](https://github.com/forbiddenlink/constellation-events/issues/183)) ([2c7d505](https://github.com/forbiddenlink/constellation-events/commit/2c7d50577d464b137404ad5e82bab3b1f9d089fe))
* email sky alerts for aurora and ISS passes ([#186](https://github.com/forbiddenlink/constellation-events/issues/186)) ([3d1bf5e](https://github.com/forbiddenlink/constellation-events/commit/3d1bf5ea9aa1f5ddbff2d9db1ca9953bbf893851))
* **marketplace:** Postgres store, shared rate limit, seller and admin management ([#181](https://github.com/forbiddenlink/constellation-events/issues/181)) ([52bb045](https://github.com/forbiddenlink/constellation-events/commit/52bb045032c0016f4d1127c614cea8604da49e63))


### Bug Fixes

* audit fixes for security, data honesty, UI states and copy ([#179](https://github.com/forbiddenlink/constellation-events/issues/179)) ([4e4c1d6](https://github.com/forbiddenlink/constellation-events/commit/4e4c1d643938de01036f29ebb343f0adafbb1b3d))
* **db:** pin sslmode=verify-full on the shared pool ([#185](https://github.com/forbiddenlink/constellation-events/issues/185)) ([708eabe](https://github.com/forbiddenlink/constellation-events/commit/708eabe33419da8fd4199784cbf1a8c0e635c9e1))
* **deps:** bump next to 16.5.3 (Dec 15 security release) ([#182](https://github.com/forbiddenlink/constellation-events/issues/182)) ([e56c91e](https://github.com/forbiddenlink/constellation-events/commit/e56c91e0d67f5dc9c4904d9a4539115500f284ed))
* **sentry:** stop the event scrubber recursing on circular objects ([#188](https://github.com/forbiddenlink/constellation-events/issues/188)) ([80230c0](https://github.com/forbiddenlink/constellation-events/commit/80230c0acf6706ea5c850ac85463940e4781739e))

## [1.3.0](https://github.com/forbiddenlink/constellation-events/compare/v1.2.9...v1.3.0) (2026-12-16)


### Features

* **seo:** add llms.txt for AI search ([#173](https://github.com/forbiddenlink/constellation-events/issues/173)) ([d11c5ab](https://github.com/forbiddenlink/constellation-events/commit/d11c5abeda50f6c7afadd1631c295ecbc0cd1695))


### Bug Fixes

* **deps:** patch vite and semver advisories ([#175](https://github.com/forbiddenlink/constellation-events/issues/175)) ([2b60758](https://github.com/forbiddenlink/constellation-events/commit/2b607587c1fd0f265ca76aaad1da3f9427ae9c61))

## [1.2.9](https://github.com/forbiddenlink/constellation-events/compare/v1.2.8...v1.2.9) (2026-12-13)


### Bug Fixes

* **home:** revalidate the prerendered page so past events drop off ([#171](https://github.com/forbiddenlink/constellation-events/issues/171)) ([7141ee0](https://github.com/forbiddenlink/constellation-events/commit/7141ee0fa41ff6ca1696136c8e9c4bfdaf42d1b0))

## [1.2.8](https://github.com/forbiddenlink/constellation-events/compare/v1.2.7...v1.2.8) (2026-12-07)


### Bug Fixes

* **release:** request workflows permission on the release app token ([#169](https://github.com/forbiddenlink/constellation-events/issues/169)) ([b96ec82](https://github.com/forbiddenlink/constellation-events/commit/b96ec82e4855de45a8ad0dac6db14221b7a8bc86))

## [1.2.7](https://github.com/forbiddenlink/constellation-events/compare/v1.2.6...v1.2.7) (2026-12-06)


### Bug Fixes

* **deps:** raise cross-spawn floor for GHSA-ghv9-86vm-4v8m ([#165](https://github.com/forbiddenlink/constellation-events/issues/165)) ([f9eac30](https://github.com/forbiddenlink/constellation-events/commit/f9eac30c4ce6780f89f9c5eb80d6a1a182b1202a))
* **deps:** raise cross-spawn floor to 7.1.1 for GHSA-w3gc-668g-rf8f ([#167](https://github.com/forbiddenlink/constellation-events/issues/167)) ([e06ba37](https://github.com/forbiddenlink/constellation-events/commit/e06ba37ccd45c6fd16d31a2d39969a8000e20f5a))

## [1.2.6](https://github.com/forbiddenlink/constellation-events/compare/v1.2.5...v1.2.6) (2026-12-03)


### Bug Fixes

* **marketplace:** stop mkdir on read-only /var/task ([#163](https://github.com/forbiddenlink/constellation-events/issues/163)) ([93561a1](https://github.com/forbiddenlink/constellation-events/commit/93561a1e9fa1248d80924aa60beaa7e2243b2efd))

## [1.2.5](https://github.com/forbiddenlink/constellation-events/compare/v1.2.4...v1.2.5) (2026-12-02)


### Bug Fixes

* **deps:** patch transitive glob and ws ([#161](https://github.com/forbiddenlink/constellation-events/issues/161)) ([915d4bd](https://github.com/forbiddenlink/constellation-events/commit/915d4bd1ae44ca966c3cf56b6fc70287ea569c6f))

## [1.2.4](https://github.com/forbiddenlink/constellation-events/compare/v1.2.3...v1.2.4) (2026-11-27)


### Bug Fixes

* **auth:** handle idle pg pool errors so a dropped connection is not an uncaught exception ([#154](https://github.com/forbiddenlink/constellation-events/issues/154)) ([b228c45](https://github.com/forbiddenlink/constellation-events/commit/b228c45d5077720cd65354c07a2cb130b14392a5))
* **csp,home:** allow light-pollution tile host, show default sky location ([#151](https://github.com/forbiddenlink/constellation-events/issues/151)) ([21f71d8](https://github.com/forbiddenlink/constellation-events/commit/21f71d85267133b71a5dc642b1d72a1771d48e32))
* **marketplace:** ignore trailing lines in the image public base env value ([#153](https://github.com/forbiddenlink/constellation-events/issues/153)) ([d748edb](https://github.com/forbiddenlink/constellation-events/commit/d748edb661eecf223353df86b464ebb86cc7af82))

## [1.2.3](https://github.com/forbiddenlink/constellation-events/compare/v1.2.2...v1.2.3) (2026-11-24)


### Bug Fixes

* sample 10 percent of traces and report global-error to Sentry ([#148](https://github.com/forbiddenlink/constellation-events/issues/148)) ([63dc505](https://github.com/forbiddenlink/constellation-events/commit/63dc505ed361e0d8b157ff20f1ea29c156fbc215))

## [1.2.2](https://github.com/forbiddenlink/constellation-events/compare/v1.2.1...v1.2.2) (2026-11-22)


### Bug Fixes

* allow startup without an unused email credential ([#144](https://github.com/forbiddenlink/constellation-events/issues/144)) ([42419ee](https://github.com/forbiddenlink/constellation-events/commit/42419ee47f032fc830492500f1e079464cc8592c))
* **deps:** bump better-auth to 1.7.25 for Nov 2026 security advisories ([#146](https://github.com/forbiddenlink/constellation-events/issues/146)) ([6344acd](https://github.com/forbiddenlink/constellation-events/commit/6344acd1ac5f9a2806c6d27399766664da45f1f4))

## [1.2.1](https://github.com/forbiddenlink/constellation-events/compare/v1.2.0...v1.2.1) (2026-11-15)


### Bug Fixes

* **events:** compute the event calendar for any year ([#138](https://github.com/forbiddenlink/constellation-events/issues/138)) ([39f6d32](https://github.com/forbiddenlink/constellation-events/commit/39f6d328c574c7348c18ff029798319ccb56460f))

## [1.2.0](https://github.com/forbiddenlink/constellation-events/compare/v1.1.7...v1.2.0) (2026-11-15)


### Features

* **home:** field-log home page redesign (draft) ([#130](https://github.com/forbiddenlink/constellation-events/issues/130)) ([11b47d1](https://github.com/forbiddenlink/constellation-events/commit/11b47d1acc17ab7cb6794b779c3cd955be4de85b))


### Bug Fixes

* **contact:** flatten the nested cards into one surface ([#134](https://github.com/forbiddenlink/constellation-events/issues/134)) ([eaa2b81](https://github.com/forbiddenlink/constellation-events/commit/eaa2b819dbe3dbbe1b35bb851a9fdd4abc98c3a4))
* **deps:** bump next to 16.4.5 for Nov 2026 security advisories ([#132](https://github.com/forbiddenlink/constellation-events/issues/132)) ([338501f](https://github.com/forbiddenlink/constellation-events/commit/338501fdb9e8743727395375246a4f6f97a27ff8))
* **deps:** lift glob/minimatch to patched majors ([#136](https://github.com/forbiddenlink/constellation-events/issues/136)) ([c7b570c](https://github.com/forbiddenlink/constellation-events/commit/c7b570ccc6ccb456579b096d78128b2847502b93))
* **geo:** save only a coarse location in localStorage ([#131](https://github.com/forbiddenlink/constellation-events/issues/131)) ([b7c15c6](https://github.com/forbiddenlink/constellation-events/commit/b7c15c6256d8e72f70217381bba50649d9dbeb86))
* **planner:** refresh the date shown after midnight or tab resume ([#137](https://github.com/forbiddenlink/constellation-events/issues/137)) ([aa8c9ae](https://github.com/forbiddenlink/constellation-events/commit/aa8c9aea23f68ea33a83798d7bd77505721f76db))

## [1.1.7](https://github.com/forbiddenlink/constellation-events/compare/v1.1.6...v1.1.7) (2026-11-04)


### Bug Fixes

* **a11y:** raise remaining muted text to WCAG AA contrast ([#129](https://github.com/forbiddenlink/constellation-events/issues/129)) ([84906ce](https://github.com/forbiddenlink/constellation-events/commit/84906ce182e314e070fcb205cd7b9a105e9ff7b0))
* **events:** show an honest state when /api/events is refused; raise footer link contrast ([#127](https://github.com/forbiddenlink/constellation-events/issues/127)) ([f15e498](https://github.com/forbiddenlink/constellation-events/commit/f15e4982f1e59bcd77cf6a3f3d32b7ed4c89732a))

## [1.1.6](https://github.com/forbiddenlink/constellation-events/compare/v1.1.5...v1.1.6) (2026-10-29)


### Bug Fixes

* **deps:** raise systeminformation and @hono/node-server override floors ([#122](https://github.com/forbiddenlink/constellation-events/issues/122)) ([dd4aee5](https://github.com/forbiddenlink/constellation-events/commit/dd4aee5de094d954c5804f08fb55920d33a0abc3))

## [1.1.5](https://github.com/forbiddenlink/constellation-events/compare/v1.1.4...v1.1.5) (2026-10-27)


### Bug Fixes

* **deps:** raise undici override floor to 7.30.1 ([#119](https://github.com/forbiddenlink/constellation-events/issues/119)) ([8881520](https://github.com/forbiddenlink/constellation-events/commit/888152027fc127f6d3ab6b4413a6d4f450a96d59))

## [1.1.4](https://github.com/forbiddenlink/constellation-events/compare/v1.1.3...v1.1.4) (2026-10-24)


### Bug Fixes

* **deps:** bump vitest so @vitest/mocker resolves to the patched version ([#113](https://github.com/forbiddenlink/constellation-events/issues/113)) ([a3884f7](https://github.com/forbiddenlink/constellation-events/commit/a3884f7ec58ee19db2a7613a054045bcefc2ab59))

## [1.1.3](https://github.com/forbiddenlink/constellation-events/compare/v1.1.2...v1.1.3) (2026-10-19)


### Bug Fixes

* **deps:** clear transitive CVEs with bounded overrides ([#105](https://github.com/forbiddenlink/constellation-events/issues/105)) ([9081107](https://github.com/forbiddenlink/constellation-events/commit/9081107f4c37a62155e6e48bda8b30158396fe5b))

## [1.1.2](https://github.com/forbiddenlink/constellation-events/compare/v1.1.1...v1.1.2) (2026-10-13)


### Bug Fixes

* **e2e:** stop waiting on networkidle in the hydration spec ([#103](https://github.com/forbiddenlink/constellation-events/issues/103)) ([2706bf5](https://github.com/forbiddenlink/constellation-events/commit/2706bf58e4de3fd9e992b8f555d37c5ea13ba32e))

## [1.1.1](https://github.com/forbiddenlink/constellation-events/compare/v1.1.0...v1.1.1) (2026-10-09)


### Bug Fixes

* **deps:** apply override fix plan ([#92](https://github.com/forbiddenlink/constellation-events/issues/92)) ([17769bf](https://github.com/forbiddenlink/constellation-events/commit/17769bfc566f146fb4f215376516c1119797079e))
* **deps:** apply override fix plan (round 2) ([#94](https://github.com/forbiddenlink/constellation-events/issues/94)) ([5a47222](https://github.com/forbiddenlink/constellation-events/commit/5a47222952228662779c5396cbe9949a1034117e))

## [1.1.0](https://github.com/forbiddenlink/constellation-events/compare/v1.0.5...v1.1.0) (2026-09-29)


### Features

* **marketplace:** add real per-user listing ownership via session ([#87](https://github.com/forbiddenlink/constellation-events/issues/87)) ([571f8c2](https://github.com/forbiddenlink/constellation-events/commit/571f8c2185cd162712faf0c3ab2b8963110032ff))


### Bug Fixes

* **content:** stop overstating the marketplace and fix a moon-phase bug ([#84](https://github.com/forbiddenlink/constellation-events/issues/84)) ([9086e44](https://github.com/forbiddenlink/constellation-events/commit/9086e44ee3a920eefab5f45e9ce7102a3faaf5b9))
* correctness and a11y issues across the product ([#80](https://github.com/forbiddenlink/constellation-events/issues/80)) ([7ad2a6f](https://github.com/forbiddenlink/constellation-events/commit/7ad2a6f5c8ab3923b97954019df7f148d4b54f0d))
* **csp:** stop dropping port and stop injecting a literal null origin ([#88](https://github.com/forbiddenlink/constellation-events/issues/88)) ([477183e](https://github.com/forbiddenlink/constellation-events/commit/477183e983244b7c9f1269d4858c241c381d4694))
* hydration mismatch in viewer-local time rendering ([#82](https://github.com/forbiddenlink/constellation-events/issues/82)) ([0bffab2](https://github.com/forbiddenlink/constellation-events/commit/0bffab2d2fa7e59440cbdb3d6c936ba5ed91202c))
* **security:** deny marketplace images by default when storage is unconfigured, add HSTS ([#83](https://github.com/forbiddenlink/constellation-events/issues/83)) ([38d5dd6](https://github.com/forbiddenlink/constellation-events/commit/38d5dd64f2917e19cc54435c3fd79063f45497a0))
* **security:** fail closed on marketplace writes when no write token is configured ([#85](https://github.com/forbiddenlink/constellation-events/issues/85)) ([b32f486](https://github.com/forbiddenlink/constellation-events/commit/b32f486c7986ffb8c42332806f808336af974898))

## [1.0.5](https://github.com/forbiddenlink/constellation-events/compare/v1.0.4...v1.0.5) (2026-09-25)


### Bug Fixes

* **viz:** give &lt;title&gt; a single expression child ([8328991](https://github.com/forbiddenlink/constellation-events/commit/8328991376aa495d908cf8952984842fdaa41f4c))

## [1.0.4](https://github.com/forbiddenlink/constellation-events/compare/v1.0.3...v1.0.4) (2026-09-19)


### Bug Fixes

* **deps:** bump @arcjet/next to 1.12.0 to stop idle GOAWAY crashes ([#72](https://github.com/forbiddenlink/constellation-events/issues/72)) ([a09f402](https://github.com/forbiddenlink/constellation-events/commit/a09f402f868776625bac304f9d26f04ee4a284eb))
* **sentry:** ship the client SDK under Turbopack and load instrumentation ([#69](https://github.com/forbiddenlink/constellation-events/issues/69)) ([5e18ef2](https://github.com/forbiddenlink/constellation-events/commit/5e18ef2d932f886f1743eea7ac18b1f3a438e97e))
* **seo:** stop falling back to constellation.app, a different product's domain ([#71](https://github.com/forbiddenlink/constellation-events/issues/71)) ([00a9180](https://github.com/forbiddenlink/constellation-events/commit/00a918016efd3fd07d9977617c28a9548f25cdcf))

## [1.0.3](https://github.com/forbiddenlink/constellation-events/compare/v1.0.2...v1.0.3) (2026-09-02)


### Bug Fixes

* **ci:** let pnpm/action-setup read the version from packageManager ([124e187](https://github.com/forbiddenlink/constellation-events/commit/124e187b6ca757a4d1b307e8704f9200944cd8fc))
* **deps:** give every resolution override an upper bound ([493897c](https://github.com/forbiddenlink/constellation-events/commit/493897c7ef1f51fe2f3dc16b599d372580810fe4))

## [1.0.2](https://github.com/forbiddenlink/constellation-events/compare/v1.0.1...v1.0.2) (2026-08-29)


### Bug Fixes

* **deps:** bump next to 16.3.3 for AVIF image RCE ([#51](https://github.com/forbiddenlink/constellation-events/issues/51)) ([fd75d14](https://github.com/forbiddenlink/constellation-events/commit/fd75d1421e970b4fc720e7dc9560dbd8dd20d42e))

## [1.0.1](https://github.com/forbiddenlink/constellation-events/compare/v1.0.0...v1.0.1) (2026-08-29)


### Bug Fixes

* harden workflow supply chain ([7de4e8b](https://github.com/forbiddenlink/constellation-events/commit/7de4e8bfd146dcc978e643c95dd8bbeedce99758))

## 1.0.0 (2026-08-16)


### Features

* Add astronomy-engine, night vision mode, and NASA APOD integration ([980705a](https://github.com/forbiddenlink/constellation-events/commit/980705a2a9044e741806b39e8a683722d7857328))
* celestial-timeline visual system ([b3bbc32](https://github.com/forbiddenlink/constellation-events/commit/b3bbc3239aa585078478aeaf53469205910afcb1))
* Comprehensive site audit - SEO, accessibility, and legal compliance ([148829e](https://github.com/forbiddenlink/constellation-events/commit/148829e04a770771300baa4aedb23bc9b4b3e756))
* Implement Deep Space Manifest marketplace design and update docs ([76b6329](https://github.com/forbiddenlink/constellation-events/commit/76b63299ef468d6d6a84de80c1bb6e7f6902084c))
* Polished design, fixed assets, and resolved functional bugs ([bbf73de](https://github.com/forbiddenlink/constellation-events/commit/bbf73de3a8acfc806c2e1a9043ad05ff020c82a5))
* Wire celestial-engine to live components for real ephemeris data ([6ff5534](https://github.com/forbiddenlink/constellation-events/commit/6ff55347a15875c78e75c424f818a6b6957dcd74))


### Bug Fixes

* add required maxDuration to TriggerConfig ([b607aca](https://github.com/forbiddenlink/constellation-events/commit/b607aca56edf6f25f5a3e74e049db34475312a72))
* add sentry.edge.config.ts to resolve Turbopack module not found error ([28ed170](https://github.com/forbiddenlink/constellation-events/commit/28ed170f235d55a9196b91f9ae3357dba455bd4f))
* address all persona-identified UX issues ([ba9f256](https://github.com/forbiddenlink/constellation-events/commit/ba9f256f6940004a08be0c75e4ddec2a3ebc5e72))
* cap cookie override below v2 to prevent @supabase/ssr build break ([b772ca3](https://github.com/forbiddenlink/constellation-events/commit/b772ca391e2772787c2688f71d087a72c7fc6a04))
* **ci:** add packageManager field for pnpm ([8f6fde6](https://github.com/forbiddenlink/constellation-events/commit/8f6fde6f98a5681d4f16cb656b9f760d0ccb3fde))
* **ci:** remove hardcoded pnpm version and update lockfile ([1e21396](https://github.com/forbiddenlink/constellation-events/commit/1e21396fbd2b8c5967892cf827136442605a32bf))
* correct template artifacts in auth and middleware imports ([aa04213](https://github.com/forbiddenlink/constellation-events/commit/aa04213288374557596caf742fecf921d13b3777))
* **csp:** unblock App Router hydration; allow NASA APOD + Sentry hosts ([d0e0a76](https://github.com/forbiddenlink/constellation-events/commit/d0e0a761c0b1c6a19de64d6b08b1c2152a2610b0))
* **deps:** clear high CVEs via same-major overrides ([d05d106](https://github.com/forbiddenlink/constellation-events/commit/d05d106abe7db79952d67774081ad605160c7c55))
* **deps:** pin undici &gt;=7.28.0 &lt;8 (CVE-2026-12151 floor, avoid v8 break) ([ed53f55](https://github.com/forbiddenlink/constellation-events/commit/ed53f5564be4184aea0aabb9222cd7549f5286e0))
* env.ts import, sentry paths, MSW types, safe-action api ([5367743](https://github.com/forbiddenlink/constellation-events/commit/5367743486f4ebfb04575c83d2f23c6425c01893))
* patch 9 security vulnerabilities ([107f3e5](https://github.com/forbiddenlink/constellation-events/commit/107f3e5bdc98377f4713a63aa36bf6e61029762e))
* pin nearest-safe transitive vulns (postcss, ws) via pnpm overrides ([0ecd5d7](https://github.com/forbiddenlink/constellation-events/commit/0ecd5d7c41a8c0b8ae2823640d3a8f9315555ba6))
* pin protobufjs to ^7.6.1 (CVSS 9.8) ([#15](https://github.com/forbiddenlink/constellation-events/issues/15)) ([e0833b6](https://github.com/forbiddenlink/constellation-events/commit/e0833b64cd66322efaff2209c12225eaf1a960c0))
* remove brace-expansion override breaking ESLint ([144f32e](https://github.com/forbiddenlink/constellation-events/commit/144f32ec9db66a85172b2482acce9efe37f63997))
* remove duplicate Sentry replay initialization ([ede9b76](https://github.com/forbiddenlink/constellation-events/commit/ede9b768d4c6e16dd83098292b4da609565f3b30))
* remove env.ts import from next.config to fix Vercel build ([db1857f](https://github.com/forbiddenlink/constellation-events/commit/db1857f9ad9030b90c1dcf8675ccad544739e24a))
* repair 246 broken tests across 21 test files ([bc64f36](https://github.com/forbiddenlink/constellation-events/commit/bc64f36ed2932df371cbd84d96275c527a446cc8))
* resolve build errors ([5639579](https://github.com/forbiddenlink/constellation-events/commit/56395796542f7c36a82c409be36d407bbf92d270))
* resolve Turbopack build failure caused by kysely adapter private API import ([e52c624](https://github.com/forbiddenlink/constellation-events/commit/e52c624ee443ab566ab977e8d1dfdf2f0f407794))
* resolve Vercel build errors ([ae059c4](https://github.com/forbiddenlink/constellation-events/commit/ae059c424d7548e20f296bca8c6ddd017727d590))
* sec sweep v3 - bump override floors + add fast-uri/uuid ([#16](https://github.com/forbiddenlink/constellation-events/issues/16)) ([d603935](https://github.com/forbiddenlink/constellation-events/commit/d603935eff9048d5f2d397546c76b101619d1ed3))
* **security:** pin transitive deps to patched versions (Dependabot high alerts) ([230a6d9](https://github.com/forbiddenlink/constellation-events/commit/230a6d9a835d6d997e89bd694d727145f11d8962))
* sentry instrumentation path and template artifacts ([f3ff5cd](https://github.com/forbiddenlink/constellation-events/commit/f3ff5cd166fde357dc68801fbc95eee60a9ab873))
* syntax error in next.config.js breaking Vercel build ([f4873e5](https://github.com/forbiddenlink/constellation-events/commit/f4873e5abee434e92501591e964b4f429d50df4c))
* upgrade minimatch for ESLint compatibility ([19e4622](https://github.com/forbiddenlink/constellation-events/commit/19e4622985c15faca7d1a37c3d0453d014b10e1b))
* use mockResolvedValue for React 19 strict mode compatibility ([3464cb8](https://github.com/forbiddenlink/constellation-events/commit/3464cb8a934fc1ab3d760cd536b716fcbb004c98))


### Reverts

* celestial-timeline (prod hydration break) ([213856b](https://github.com/forbiddenlink/constellation-events/commit/213856b220c5e2e23343cb9020d3a4371ae937b4))
