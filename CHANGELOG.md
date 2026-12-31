# Changelog

## [6.0.2](https://github.com/theodrosyimer/oxc-config/compare/6.0.1...6.0.2) (2026-12-31)

### 🐛 Bug Fixes

* **deps:** update dependencies ([#27](https://github.com/theodrosyimer/oxc-config/issues/27)) ([0659176](https://github.com/theodrosyimer/oxc-config/commit/06591763dce11440f93e26cf5a153986527870a7))

## [6.0.1](https://github.com/theodrosyimer/oxc-config/compare/6.0.0...6.0.1) (2026-12-30)

### 🐛 Bug Fixes

* **deps:** update thyi packages ([#31](https://github.com/theodrosyimer/oxc-config/issues/31)) ([b8b8e45](https://github.com/theodrosyimer/oxc-config/commit/b8b8e4579b1d47ab6a9b7adf3b7ae876dc0916cd))

## [6.0.0](https://github.com/theodrosyimer/oxc-config/compare/5.1.0...6.0.0) (2026-12-29)

### ⚠ BREAKING CHANGES

* the oxc-config command is no longer in this package,
  and the oxlint peer starts at 1.98.0.

### ♻️ Code Refactoring

* keep the presets, move the setup out ([0a832b9](https://github.com/theodrosyimer/oxc-config/commit/0a832b9b971ff76c7c9b2a2a52cd5fc9b2cedc28))

## [5.1.0](https://github.com/theodrosyimer/oxc-config/compare/5.0.5...5.1.0) (2026-12-25)

### ✨ Features

* refuse a loose zod object nobody needs ([2852583](https://github.com/theodrosyimer/oxc-config/commit/2852583a0e69c204477b9e460235906dae86a3f5))
* word a nested loose object apart ([4248201](https://github.com/theodrosyimer/oxc-config/commit/4248201375a1af6d086c807c6313c62224ba164f))

### 🐛 Bug Fixes

* name no project of mine in what it prints ([fba96fa](https://github.com/theodrosyimer/oxc-config/commit/fba96fa04d92c5ed402737ce249d260ff6642d47))
* **setup:** leave a runtime typescript 6 alone ([53339bc](https://github.com/theodrosyimer/oxc-config/commit/53339bcabc86329396f0466e128be26d1f762da5))
* **setup:** leave a workspace's typescript 6 alone ([47d035e](https://github.com/theodrosyimer/oxc-config/commit/47d035e12ff0803ab81c2863564b0e2bc1cfb26c))

### 📚 Documentation

* **prd:** give each slice its category ([a2817a3](https://github.com/theodrosyimer/oxc-config/commit/a2817a3f238a352c9270dda8291b1f33e76b80ca))
* **prd:** match the scenarios to the code ([a9d8f36](https://github.com/theodrosyimer/oxc-config/commit/a9d8f36477515ee2e5da875727b88c8caa2051cb))
* **prd:** say any package, any app ([edd53c8](https://github.com/theodrosyimer/oxc-config/commit/edd53c8fa265b2c65636900bdc9b82bc1032b861))

### ♻️ Code Refactoring

* keep a zod object loose only when used ([5e7b6de](https://github.com/theodrosyimer/oxc-config/commit/5e7b6de8b2921719460bd21774204d6a4232b838))

## [5.0.5](https://github.com/theodrosyimer/oxc-config/compare/5.0.4...5.0.5) (2026-12-24)

### 🐛 Bug Fixes

* **deps:** update thyi packages ([#21](https://github.com/theodrosyimer/oxc-config/issues/21)) ([47c7e95](https://github.com/theodrosyimer/oxc-config/commit/47c7e95c1610d98d166eb2cfaf1009c3892be4c9))

## [5.0.4](https://github.com/theodrosyimer/oxc-config/compare/5.0.3...5.0.4) (2026-12-23)

### 🐛 Bug Fixes

* **deps:** pin dependencies ([#11](https://github.com/theodrosyimer/oxc-config/issues/11)) ([0d2a083](https://github.com/theodrosyimer/oxc-config/commit/0d2a083add86de466be005c124e9f9aed58775a7))

## [5.0.3](https://github.com/theodrosyimer/oxc-config/compare/5.0.2...5.0.3) (2026-12-23)

### 🐛 Bug Fixes

* stop the commit when lint-staged fails ([1938448](https://github.com/theodrosyimer/oxc-config/commit/19384485e4ce968b31b9172ab7118e94beb0064b))

## [5.0.2](https://github.com/theodrosyimer/oxc-config/compare/5.0.1...5.0.2) (2026-12-22)

### ⚡ Performance Improvements

* parse the imports with oxc's parser ([0aeac9a](https://github.com/theodrosyimer/oxc-config/commit/0aeac9a08466765bd5977a354a789e00c710cbff))
* read the command line without contract ([a33b4b5](https://github.com/theodrosyimer/oxc-config/commit/a33b4b51597d650eb40f4e0c186359ad3d0d6efd))

### 📚 Documentation

* loading fewer import rules saves too little ([2f0a7c8](https://github.com/theodrosyimer/oxc-config/commit/2f0a7c867821c5156c6955bceccc68ac4ad5d336))

## [5.0.1](https://github.com/theodrosyimer/oxc-config/compare/5.0.0...5.0.1) (2026-12-22)

### 🐛 Bug Fixes

* **setup:** a monorepo's commits find the package ([ea6c0d9](https://github.com/theodrosyimer/oxc-config/commit/ea6c0d99dc1fe9dbb4eb8fdbf03fcff3fb045f81))

## [5.0.0](https://github.com/theodrosyimer/oxc-config/compare/4.11.1...5.0.0) (2026-12-22)

### ⚠ BREAKING CHANGES

* run oxc-config project setup in place of setup, read
  its answer as JSON, and expect exit status 1 where a failed run gave 3.
  The presets are unchanged.

### ✨ Features

* lose nothing a project wrote, answer json ([585c5f9](https://github.com/theodrosyimer/oxc-config/commit/585c5f933530dbc43f5fe0b3ef4bdde5626e4b38))

## [4.11.1](https://github.com/theodrosyimer/oxc-config/compare/4.11.0...4.11.1) (2026-12-22)

### 🐛 Bug Fixes

* publish a manifest naming shipped files ([e63482b](https://github.com/theodrosyimer/oxc-config/commit/e63482baf3846b0614cd7a0cc211fe5d232000d5))

## [4.11.0](https://github.com/theodrosyimer/oxc-config/compare/4.10.0...4.11.0) (2026-12-21)

### ✨ Features

* refuse the packages never used ([0acf138](https://github.com/theodrosyimer/oxc-config/commit/0acf138d6a28a6ffd6527b92a3846f53cf258cff))

## [4.10.0](https://github.com/theodrosyimer/oxc-config/compare/4.9.0...4.10.0) (2026-12-21)

### ✨ Features

* read the project's own source condition ([72bf5fc](https://github.com/theodrosyimer/oxc-config/commit/72bf5fc2ef5690258f9a99762278342e97850bd8))

### 🐛 Bug Fixes

* read a tsconfig that extends a list ([63a23cf](https://github.com/theodrosyimer/oxc-config/commit/63a23cfa9a53ed1f3876ca4a2afbaa07ba64e642))

## [4.9.0](https://github.com/theodrosyimer/oxc-config/compare/4.8.0...4.9.0) (2026-12-21)

### ✨ Features

* leave fitness's copy to fitness ([411a74b](https://github.com/theodrosyimer/oxc-config/commit/411a74bc050790bf13a5998ee66fd2b7f63b4986))

## [4.8.0](https://github.com/theodrosyimer/oxc-config/compare/4.7.1...4.8.0) (2026-12-18)

### ✨ Features

* **react:** refuse state copied in by effects ([e8fdb71](https://github.com/theodrosyimer/oxc-config/commit/e8fdb716c4b1345bec961971e0e18589ac70b41c))

## [4.7.1](https://github.com/theodrosyimer/oxc-config/compare/4.7.0...4.7.1) (2026-12-18)

### 🐛 Bug Fixes

* **react:** a feature draft is a reducer ([ea9c169](https://github.com/theodrosyimer/oxc-config/commit/ea9c1692c40ac97d1b3ba7d981fd8b4f008108ea))

## [4.7.0](https://github.com/theodrosyimer/oxc-config/compare/4.6.3...4.7.0) (2026-12-18)

### ✨ Features

* **react:** add the react hooks policy rules ([7abc4fe](https://github.com/theodrosyimer/oxc-config/commit/7abc4fef2ad0be78a8e090a4c76888b1fae80c2e))

### 📚 Documentation

* **react:** resync the hooks policy page ([ae26cf5](https://github.com/theodrosyimer/oxc-config/commit/ae26cf538ff6d782b3dbfaabad5d57e5d77cd62d))

## [4.6.3](https://github.com/theodrosyimer/oxc-config/compare/4.6.2...4.6.3) (2026-12-12)

### 🐛 Bug Fixes

* **oxfmt:** settle every file in one pass ([464f765](https://github.com/theodrosyimer/oxc-config/commit/464f7659edad2a54108f23c44700bda710b98a28))

### 💎 Style Changes

* collapse the objects that fit on one line ([ea551e5](https://github.com/theodrosyimer/oxc-config/commit/ea551e57c9d7b5d79d4c406098d6da7eb2fa7573))

## [4.6.2](https://github.com/theodrosyimer/oxc-config/compare/4.6.1...4.6.2) (2026-12-12)

### 🐛 Bug Fixes

* **setup:** keep a hook the project changed ([a1705cc](https://github.com/theodrosyimer/oxc-config/commit/a1705cc7f9046ac3e29232bfcfcba4ed9e2b5e4a))

## [4.6.1](https://github.com/theodrosyimer/oxc-config/compare/4.6.0...4.6.1) (2026-12-12)

### 🐛 Bug Fixes

* **setup:** read tsconfig and .gitignore whole ([a6cae43](https://github.com/theodrosyimer/oxc-config/commit/a6cae435308e982afef987effa5752469b3fe982))

## [4.6.0](https://github.com/theodrosyimer/oxc-config/compare/4.5.2...4.6.0) (2026-12-12)

### ✨ Features

* a commitlint preset, ./commitlint ([2351fbc](https://github.com/theodrosyimer/oxc-config/commit/2351fbcc37f2b3ca704080a203ed7eab21635d5d))
* **setup:** write the git hooks ([66b87b2](https://github.com/theodrosyimer/oxc-config/commit/66b87b2b40bfd26b1ba558fbf2f612c3a728be93))

### 📚 Documentation

* give the scripts the setup writes ([5e543ef](https://github.com/theodrosyimer/oxc-config/commit/5e543ef32117333c018cef99d257416afed521f8))

## [4.5.2](https://github.com/theodrosyimer/oxc-config/compare/4.5.1...4.5.2) (2026-12-12)

### 🐛 Bug Fixes

* **setup:** one name per script, all ts type-read ([378131b](https://github.com/theodrosyimer/oxc-config/commit/378131bbe5d1129ee37333defadc31a3d3f6bc6c))

### 📚 Documentation

* say what setup does to scripts and tsconfig ([e088d7c](https://github.com/theodrosyimer/oxc-config/commit/e088d7c8de7d874dc39736ccc0e59ccaacca0df0))

## [4.5.1](https://github.com/theodrosyimer/oxc-config/compare/4.5.0...4.5.1) (2026-12-11)

### 🐛 Bug Fixes

* **deps:** ship the latest oxfmt and oxlint ([158aa6b](https://github.com/theodrosyimer/oxc-config/commit/158aa6ba2ce31d500a226ef317326602126be3de))

### 📚 Documentation

* allow a project's own oxlint ignores ([7f09050](https://github.com/theodrosyimer/oxc-config/commit/7f090505b7401c15ddb7cd768e5dae6a111d3606))
* name the setup command in the readme ([06f8507](https://github.com/theodrosyimer/oxc-config/commit/06f8507e83a8705946f4a5c41b1646f7b3047a70))
* record that the git hooks move here ([ee3b30c](https://github.com/theodrosyimer/oxc-config/commit/ee3b30c6f28935859a5e847287625f129321a990))

## [4.5.0](https://github.com/theodrosyimer/oxc-config/compare/4.4.10...4.5.0) (2026-12-11)

### ✨ Features

* set up a pnpm and turborepo monorepo ([5533224](https://github.com/theodrosyimer/oxc-config/commit/5533224bd8a890f4d4af6b10b40e1318b54c2503))

### 📚 Documentation

* record where a monorepo's config lives ([0d1a129](https://github.com/theodrosyimer/oxc-config/commit/0d1a129e2b95b56d2b948ef73479d8cbeccf5c16))

## [4.4.10](https://github.com/theodrosyimer/oxc-config/compare/4.4.9...4.4.10) (2026-12-11)

### 🐛 Bug Fixes

* never move a project's tool back ([44ddf0b](https://github.com/theodrosyimer/oxc-config/commit/44ddf0b7da2d4fb8de7d9f20f366967acbe7e4bf))

## [4.4.9](https://github.com/theodrosyimer/oxc-config/compare/4.4.8...4.4.9) (2026-12-11)

### 🐛 Bug Fixes

* set the presets' own repository up ([502dd3f](https://github.com/theodrosyimer/oxc-config/commit/502dd3f3379422b254f81c666cd20acab7bc37ca))

### 📚 Documentation

* record the hook and lib rulings ([2f1a0c9](https://github.com/theodrosyimer/oxc-config/commit/2f1a0c9fbbff83a60b660062519422a809d8c12c))

## [4.4.8](https://github.com/theodrosyimer/oxc-config/compare/4.4.7...4.4.8) (2026-12-11)

### 🐛 Bug Fixes

* format staged files after their lint fixes ([5d0c678](https://github.com/theodrosyimer/oxc-config/commit/5d0c6787b1488d6a99b8455e258019a3928d84ed))
* lint the code of lib folders ([02b641a](https://github.com/theodrosyimer/oxc-config/commit/02b641abee8fe8da3e8394c624ea0859abd6088f))

## [4.4.7](https://github.com/theodrosyimer/oxc-config/compare/4.4.6...4.4.7) (2026-12-11)

### 🐛 Bug Fixes

* ignore the changelog before the first release ([fcedb33](https://github.com/theodrosyimer/oxc-config/commit/fcedb338f191d29f44bc4997213a26498a97939f))

## [4.4.6](https://github.com/theodrosyimer/oxc-config/compare/4.4.5...4.4.6) (2026-12-11)

### 🐛 Bug Fixes

* format after the setup's lint fixes ([ee78edb](https://github.com/theodrosyimer/oxc-config/commit/ee78edbd7b3383d454889b7c46501db8670ee60a))
* let a catch drop an error it does not need ([6122f58](https://github.com/theodrosyimer/oxc-config/commit/6122f58acc8d94866e30750611bd2480deb4667f))

## [4.4.5](https://github.com/theodrosyimer/oxc-config/compare/4.4.4...4.4.5) (2026-12-10)

### 🐛 Bug Fixes

* lint plain javascript with node globals ([d40af99](https://github.com/theodrosyimer/oxc-config/commit/d40af99d854fb1c21917b2510cc8f14fadca8e09))

## [4.4.4](https://github.com/theodrosyimer/oxc-config/compare/4.4.3...4.4.4) (2026-12-10)

### 🐛 Bug Fixes

* keep a project's own lint-staged config ([6a9e048](https://github.com/theodrosyimer/oxc-config/commit/6a9e048f67c2f4be06de8f117a4c8a2dfe98ac72))

## [4.4.3](https://github.com/theodrosyimer/oxc-config/compare/4.4.2...4.4.3) (2026-12-10)

### 🐛 Bug Fixes

* carry only an ignore list Prettier read ([c47563a](https://github.com/theodrosyimer/oxc-config/commit/c47563a32bdf8afe3b302158878fccf49feba1d9))
* preset from runtime deps, keep script eslint ([ba8af18](https://github.com/theodrosyimer/oxc-config/commit/ba8af18a93c49b547c1e94a380c9ab2f00bb4b8c))

## [4.4.2](https://github.com/theodrosyimer/oxc-config/compare/4.4.1...4.4.2) (2026-12-10)

### 🐛 Bug Fixes

* keep a tool the product depends on in place ([7072f7a](https://github.com/theodrosyimer/oxc-config/commit/7072f7ad867b9d71738cf90e5c5abc0bae243f75))

## [4.4.1](https://github.com/theodrosyimer/oxc-config/compare/4.4.0...4.4.1) (2026-12-10)

### 🐛 Bug Fixes

* build the setup command before publishing ([8b8ece0](https://github.com/theodrosyimer/oxc-config/commit/8b8ece05c92e01c806048d90df4dc7c4ed5f2a02))

## [4.4.0](https://github.com/theodrosyimer/oxc-config/compare/4.3.0...4.4.0) (2026-12-10)

### ✨ Features

* oxc-config setup for single packages ([0cc9c45](https://github.com/theodrosyimer/oxc-config/commit/0cc9c4583e1c818e65aa47490842dc487e80966f))

### 📚 Documentation

* AGENTS.md for the setup command ([66c3329](https://github.com/theodrosyimer/oxc-config/commit/66c3329a571e7ed658834654b16fe137066395f5))

## [4.3.0](https://github.com/theodrosyimer/oxc-config/compare/4.2.0...4.3.0) (2026-12-10)

### ✨ Features

* edec's oxfmt and web React settings become the shared presets ([01ce83d](https://github.com/theodrosyimer/oxc-config/commit/01ce83d8f8cd8c3fea39faaa0cb2f32a94d909ba))

## [4.2.0](https://github.com/theodrosyimer/oxc-config/compare/4.1.0...4.2.0) (2026-10-18)

### ✨ Features

* run the import rules from eslint-plugin-import-x with @repo/source ([6b5358c](https://github.com/theodrosyimer/oxc-config/commit/6b5358cee5a9146442401e6341fdfd5de9827732))

### 📚 Documentation

* note the typescript 6 requirement and the import-x cost ([5d9ba02](https://github.com/theodrosyimer/oxc-config/commit/5d9ba0297fe739326194c80e37ab9280f162978b))

## [4.1.0](https://github.com/theodrosyimer/oxc-config/compare/4.0.1...4.1.0) (2026-10-18)

### ✨ Features

* add eslint-plugin-better-tailwindcss to the React configs ([679df8f](https://github.com/theodrosyimer/oxc-config/commit/679df8fea9400d5e094cfe6e2de9fee79a02a5c4))

### 📚 Documentation

* add the monorepo setup to the README ([83e65a9](https://github.com/theodrosyimer/oxc-config/commit/83e65a9b2cbb3506ef3dca14dc47489ef227a891))

## [4.0.1](https://github.com/theodrosyimer/oxc-config/compare/4.0.0...4.0.1) (2026-10-18)

### 📚 Documentation

* remove the sample CI workflow from the README ([ba806e8](https://github.com/theodrosyimer/oxc-config/commit/ba806e805d5dd8d5fff8479cae5f0da80bf978da))

## [4.0.0](https://github.com/theodrosyimer/oxc-config/compare/3.2.0...4.0.0) (2026-10-18)

### ⚠ BREAKING CHANGES

* the onlyWarn helper and the ./only-warn export are
  removed, as are the baseJsPlugins, reactJsPlugins and reactRules exports
  of the main entry. Every Oxlint category is off, so rules that were on
  through correctness or suspicious and are not in eslint-config 3.0.1 no
  longer report. The React config adds react-perf, react/no-unsafe and the
  eight React Native plugin rules at error, and bans NativeWind,
  TouchableOpacity, TouchableHighlight and react-native's Image,
  SafeAreaView and KeyboardAvoidingView.

### ✨ Features

* match eslint-config 3.0.1 exactly and add a React Native plugin ([3745ca9](https://github.com/theodrosyimer/oxc-config/commit/3745ca9619588a40481809b7aa4bd67b3b48e01f))

## [3.2.0](https://github.com/theodrosyimer/oxc-config/compare/3.0.4...3.2.0) (2026-10-18)

### ✨ Features

* match @thyi/eslint-config v3 rules and add react-web ([15ed2c7](https://github.com/theodrosyimer/oxc-config/commit/15ed2c732f8a9e42195949372f224badbb99f362))

### 🐛 Bug Fixes

* **ci:** publish with pnpm through OIDC like eslint-config ([aa0b3fe](https://github.com/theodrosyimer/oxc-config/commit/aa0b3fe7f79001fe48c1910f73982692f0077556))

## [3.0.4](https://github.com/theodrosyimer/oxc-config/compare/3.0.3...3.0.4) (2026-08-23)

* comment out publish step in release workflow ([1071e13](https://github.com/theodrosyimer/oxc-config/commit/1071e13c764b78d533c024b6ed34aa48ab01ee39))
* fix formatting in changelog for consistency ([9a8fe4a](https://github.com/theodrosyimer/oxc-config/commit/9a8fe4af9a01f1e74f74c5fbe87a1e53dd93d153))

## [3.0.3](https://github.com/theodrosyimer/oxc-config/compare/3.0.2...3.0.3) (2026-08-23)

- update changelog formatting for consistency ([5e6fd90](https://github.com/theodrosyimer/oxc-config/commit/5e6fd909f70f8a9b2efc4177624dcd4eadfb441e))
- update publish steps in release workflow ([e7638da](https://github.com/theodrosyimer/oxc-config/commit/e7638da41531816e75b99f989c0093ca7df0e192))

## [3.0.2](https://github.com/theodrosyimer/oxc-config/compare/3.0.1...3.0.2) (2026-08-23)

- add build step and bootstrap publish variant to release workflow ([94a6125](https://github.com/theodrosyimer/oxc-config/commit/94a61259513328032075487bac96b9f755b31373))
- add dependency integrity verification step in release workflow ([8b213bf](https://github.com/theodrosyimer/oxc-config/commit/8b213bf514de8cee7d30fdb56d308de9e363c63f))
- remove build step from release workflow ([c0f82a9](https://github.com/theodrosyimer/oxc-config/commit/c0f82a912ad2db0913c3282e87f090533487875c))

### 💎 Style Changes

- format changelog ([36f988b](https://github.com/theodrosyimer/oxc-config/commit/36f988b38a54358f2d06808af4d218e89e8df1fe))

## 3.0.1 (2026-08-23)

- add .nvmrc file with Node.js version 24.19.0 ([5341d9c](https://github.com/theodrosyimer/oxc-config/commit/5341d9c4ca4bbb8de3f382c5a8f5fb8579fb830a))
- project initialization ([fbed60e](https://github.com/theodrosyimer/oxc-config/commit/fbed60ed02b4a03257703f2c2a51e38e6fa4aec1))
- remove build step from release workflow and update dependency integrity check ([9cc698d](https://github.com/theodrosyimer/oxc-config/commit/9cc698d2cc5aafd8b7749ab4f5c4169102eefc86))
- streamline CI workflow by removing unnecessary build and test steps ([b397358](https://github.com/theodrosyimer/oxc-config/commit/b397358c392c3e4e9b074df6a55643faa82c0f6c))
- update configuration files ([4b133d3](https://github.com/theodrosyimer/oxc-config/commit/4b133d3d1568cfbe5d3e9eb11795f85d5c44447b))

### 🐛 Bug Fixes

- add missing dependency ([e29c763](https://github.com/theodrosyimer/oxc-config/commit/e29c76317295fbc6c415bfd14ef21df9da594b7b))

### 💎 Style Changes

- forma config files ([1dc41bb](https://github.com/theodrosyimer/oxc-config/commit/1dc41bb750753454b6ccb64fba5cbc47b7b7767c))
