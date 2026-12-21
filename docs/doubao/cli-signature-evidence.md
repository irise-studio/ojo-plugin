# OJO CLI 发布物签名与完整性核查证据（接入指南 4.6）

> **核查时间**：2026-12-21 16:44  
> **受测包**：`@touchine-ai/ojo@2.0.7`（npm 当前 `latest`：`2.0.7`）  
> **本地安装路径**：`~/.local/share/mise/installs/node/20.20.2/lib/node_modules/@touchine-ai/ojo`（`which ojo` → `~/.local/share/mise/installs/node/20/bin/ojo`，`realpath` → `~/.local/share/mise/installs/node/20.20.2/lib/node_modules/@touchine-ai/ojo/dist/index.js`）  
> **复现命令**：`node scripts/audit-cli-signature.mjs`  
> **总评结论**：**原生签名不适用**

> [!IMPORTANT]
> 根据豆包开放平台接入指南 **4.6「CLI 发布物签名与完整性验证」**：npm registry 签名和包哈希**不能替代**原生可执行文件的代码签名。仅在包体、全部依赖及运行时下载链路中**确无原生可执行文件或原生动态依赖**时，方可在自测报告模板中标注「原生签名不适用」并附本文件作为核查证据。
>
> **升级提醒**：当前本机审计的是 `@touchine-ai/ojo@2.0.7`（PR #84 合入并发版 `2.0.7` 后，请升级全局 CLI 并重新运行 `node scripts/audit-cli-signature.mjs` 刷新本文件及 SHA-1 / SHA-512，再执行 `dbx upload` / `dbx audit` 正式提审）。

---

## 一、自测报告模板复制表（CLI 连接器签名证据）

| 连接器 / CLI 版本 / 平台 | 结论 | 证据链接或附件 |
| --- | --- | --- |
| `ojo` / `@touchine-ai/ojo@2.0.7` / macOS ARM64 (darwin-arm64) | **原生签名不适用** | 纯 JavaScript npm 包（含 4 个 `sql.js` Wasm 与文本辅助脚本，0 个 Mach-O / ELF / PE32 原生二进制，0 条安装期钩子，3 个已核查 `.zip` 归档）；详见下文文件、依赖与运行时下载核查证据 |
| `ojo` / `@touchine-ai/ojo@2.0.7` / macOS x86_64 (darwin-x64) | **原生签名不适用** | 纯 JavaScript npm 包（含 4 个 `sql.js` Wasm 与文本辅助脚本，0 个 Mach-O / ELF / PE32 原生二进制，0 条安装期钩子，3 个已核查 `.zip` 归档）；详见下文文件、依赖与运行时下载核查证据 |
| `ojo` / `@touchine-ai/ojo@2.0.7` / Windows AMD64 (win32-x64) | **原生签名不适用** | 纯 JavaScript npm 包（含 4 个 `sql.js` Wasm 与文本辅助脚本，0 个 Mach-O / ELF / PE32 原生二进制，0 条安装期钩子，3 个已核查 `.zip` 归档）；详见下文文件、依赖与运行时下载核查证据 |
| `ojo` / `@touchine-ai/ojo@2.0.7` / Linux AMD64 (linux-x64) | **原生签名不适用** | 纯 JavaScript npm 包（含 4 个 `sql.js` Wasm 与文本辅助脚本，0 个 Mach-O / ELF / PE32 原生二进制，0 条安装期钩子，3 个已核查 `.zip` 归档）；详见下文文件、依赖与运行时下载核查证据 |
| `ojo` / `@touchine-ai/ojo@2.0.7` / Linux ARM64 (linux-arm64) | **原生签名不适用** | 纯 JavaScript npm 包（含 4 个 `sql.js` Wasm 与文本辅助脚本，0 个 Mach-O / ELF / PE32 原生二进制，0 条安装期钩子，3 个已核查 `.zip` 归档）；详见下文文件、依赖与运行时下载核查证据 |

---

## 二、npm 发布物来源与完整性元数据

> 以下哈希仅作为纯 JavaScript npm 包的**供应链来源与完整性溯源记录**；若后续任何版本引入原生二进制（如 `.node`、`Mach-O`、`ELF`、`PE32`），必须改用 `codesign` / Authenticode / 可信签名清单进行原生验签。

| 版本条目 | Tarball 来源 | SHA-1 (`dist.shasum`) | SHA-512 (`dist.integrity`) |
| --- | --- | --- | --- |
| 受测已安装版本 `2.0.7` | `https://registry.npmjs.org/@touchine-ai/ojo/-/ojo-2.0.7.tgz` | `c3b0bac23564d7af18563dc1b567711c11befc4c` | `sha512-u0ELkgdUItNOMbX3cab/t/T24CIg1kL+LJh17/cVsVQKmKsDY6hOa4drSWQ00YWnO0Rqi+0kE+Ai/sT9xagNIg==` |
| npm 当前 `latest` (`2.0.7`) | `https://registry.npmjs.org/@touchine-ai/ojo/-/ojo-2.0.7.tgz` | `c3b0bac23564d7af18563dc1b567711c11befc4c` | `sha512-u0ELkgdUItNOMbX3cab/t/T24CIg1kL+LJh17/cVsVQKmKsDY6hOa4drSWQ00YWnO0Rqi+0kE+Ai/sT9xagNIg==` |

---

## 三、包体文件扫描与原生二进制核查

- **扫描根目录**：`~/.local/share/mise/installs/node/20.20.2/lib/node_modules/@touchine-ai/ojo`（含其 `node_modules/`）
- **扫描文件总数**：10107 个文件，总体积 56.50 MB
- **扩展名分布（Top 15）**：`.js`: 2932、`.ts`: 2773、`.map`: 1251、`.mts`: 1075、`.mjs`: 1072、`.json`: 267、`.md`: 227、`(no ext)`: 193、`.cjs`: 127、`.cts`: 125、`.txt`: 23、`.yml`: 18、`.h`: 5、`.wasm`: 4、`.zip`: 3
- **检出原生文件数**：**0**（匹配规则：`/\.(?:node|dylib|so|dll|exe|pyd|lib|a)$/i`、`.so.<n>`、ELF/Mach-O/PE32 文件头魔数及 `file -b` 类型判定）

### 3.1 原生可执行文件 / 动态库检出结果

| 文件路径 | 大小 | 判定来源 | `file -b` 输出 |
| --- | --- | --- | --- |
| （无：共扫描 10107 个文件，检出 **0 个**原生可执行文件或原生动态库） | 0 B | — | — |

### 3.2 非原生字节码：WebAssembly（`sql.js`）

`sql.js` 使用纯 WebAssembly 字节码在 Node.js 虚拟机沙箱中读取本地 SQLite 会话存储，不含原生 OS 机器码可执行文件或动态链接库。

| 文件路径 | 大小 | `file -b` 输出 |
| --- | --- | --- |
| `node_modules/sql.js/dist/sql-wasm-browser-debug.wasm` | 752.6 KB | WebAssembly (wasm) binary module version 0x1 (MVP) |
| `node_modules/sql.js/dist/sql-wasm-browser.wasm` | 672.1 KB | WebAssembly (wasm) binary module version 0x1 (MVP) |
| `node_modules/sql.js/dist/sql-wasm-debug.wasm` | 752.6 KB | WebAssembly (wasm) binary module version 0x1 (MVP) |
| `node_modules/sql.js/dist/sql-wasm.wasm` | 672.1 KB | WebAssembly (wasm) binary module version 0x1 (MVP) |

### 3.3 可执行位 / 辅助脚本核查（`file -b`）

| 文件路径 | 大小 | `file -b` 输出 | Shebang |
| --- | --- | --- | --- |
| `dist/index.js` | 221.9 KB | a /usr/bin/env node script text executable, ASCII text, with very long lines (16922) | `#!/usr/bin/env node` |
| `node_modules/axios/lib/adapters/http.js` | 60.8 KB | Java source, Unicode text, UTF-8 text | — |
| `node_modules/cli-truncate/node_modules/slice-ansi/index.js` | 2.6 KB | Java source, ASCII text | — |
| `node_modules/is-docker/cli.js` | 131 B | a /usr/bin/env node script text executable, ASCII text | `#!/usr/bin/env node` |
| `node_modules/is-in-ci/cli.js` | 120 B | a /usr/bin/env node script text executable, ASCII text | `#!/usr/bin/env node` |
| `node_modules/is-inside-container/cli.js` | 149 B | a /usr/bin/env node script text executable, ASCII text | `#!/usr/bin/env node` |
| `node_modules/loose-envify/cli.js` | 356 B | a /usr/bin/env node script text executable, ASCII text | `#!/usr/bin/env node` |
| `node_modules/open/xdg-open` | 31.7 KB | POSIX shell script text executable, ASCII text | `#!/bin/sh` |
| `node_modules/semver/bin/semver.js` | 4.8 KB | a /usr/bin/env node script text executable, ASCII text | `#!/usr/bin/env node` |
| `node_modules/slice-ansi/index.js` | 3.8 KB | Java source, ASCII text | — |
| `node_modules/wrap-ansi/index.js` | 5.9 KB | Java source, ASCII text | — |

### 3.4 依赖内置归档文件（`.zip`）展开核查

| 归档路径 | 大小 | 文件数 | 内部扩展名 | 检出原生文件数 |
| --- | --- | --- | --- | --- |
| `node_modules/sql.js/dist/sqljs-all.zip` | 6.34 MB | 19 | `.js`、`.wasm` | 0 |
| `node_modules/sql.js/dist/sqljs-wasm.zip` | 350.9 KB | 2 | `.js`、`.wasm` | 0 |
| `node_modules/sql.js/dist/sqljs-worker-wasm.zip` | 351.8 KB | 2 | `.js`、`.wasm` | 0 |

---

## 四、依赖清单与安装期生命周期脚本核查

### 4.1 `@touchine-ai/ojo@2.0.7` 直接依赖

| 包名 | 版本范围 | 类型 |
| --- | --- | --- |
| `axios` | `^1.13.6` | production |
| `chalk` | `^5.6.2` | production |
| `chokidar` | `^5.0.0` | production |
| `cli-table3` | `^0.6.5` | production |
| `commander` | `^14.0.3` | production |
| `ink` | `^5.1.0` | production |
| `inquirer` | `^13.3.0` | production |
| `jszip` | `3.10.1` | production |
| `open` | `^11.0.0` | production |
| `ora` | `^9.3.0` | production |
| `parse5` | `8.0.0` | production |
| `react` | `^18.3.1` | production |
| `semver` | `^7.7.4` | production |
| `sql.js` | `^1.13.0` | production |
| `terminal-link` | `^5.0.0` | production |
| `ws` | `^8.21.1` | production |
| `zod` | `^4.3.6` | production |
| （无） | — | optional |

### 4.2 安装期生命周期钩子（`preinstall / install / postinstall`）

- **检出安装期钩子数**：**0**（安装已发布 npm tarball 时会执行的钩子）

| 包名与版本 | 钩子 | 命令 | 位置 |
| --- | --- | --- | --- |
| （未检测到任何 `preinstall` / `install` / `postinstall` 安装期钩子） | — | — | — |

### 4.3 仅发布/开发态 `prepare` 钩子（npm 安装 tarball 时不执行）

共 18 条（均为上游依赖源码仓库留下的构建或 husky 脚本，从 npm registry 安装时不会触发）：

| 包名与版本 | 钩子 | 命令 | 位置 |
| --- | --- | --- | --- |
| `@alcalzone/ansi-tokenize@0.1.3` | `prepare` | `tsc -p tsconfig.build.json` | `node_modules/@alcalzone/ansi-tokenize/package.json` |
| `signal-exit@4.1.0` | `prepare` | `tsc -p tsconfig.json && tsc -p tsconfig-esm.json && bash ./scripts/fixup.sh` | `node_modules/@inquirer/checkbox/node_modules/signal-exit/package.json` |
| `signal-exit@4.1.0` | `prepare` | `tsc -p tsconfig.json && tsc -p tsconfig-esm.json && bash ./scripts/fixup.sh` | `node_modules/@inquirer/confirm/node_modules/signal-exit/package.json` |
| `signal-exit@4.1.0` | `prepare` | `tsc -p tsconfig.json && tsc -p tsconfig-esm.json && bash ./scripts/fixup.sh` | `node_modules/@inquirer/core/node_modules/signal-exit/package.json` |
| `signal-exit@4.1.0` | `prepare` | `tsc -p tsconfig.json && tsc -p tsconfig-esm.json && bash ./scripts/fixup.sh` | `node_modules/@inquirer/editor/node_modules/signal-exit/package.json` |
| `signal-exit@4.1.0` | `prepare` | `tsc -p tsconfig.json && tsc -p tsconfig-esm.json && bash ./scripts/fixup.sh` | `node_modules/@inquirer/expand/node_modules/signal-exit/package.json` |
| `signal-exit@4.1.0` | `prepare` | `tsc -p tsconfig.json && tsc -p tsconfig-esm.json && bash ./scripts/fixup.sh` | `node_modules/@inquirer/input/node_modules/signal-exit/package.json` |
| `signal-exit@4.1.0` | `prepare` | `tsc -p tsconfig.json && tsc -p tsconfig-esm.json && bash ./scripts/fixup.sh` | `node_modules/@inquirer/number/node_modules/signal-exit/package.json` |
| `signal-exit@4.1.0` | `prepare` | `tsc -p tsconfig.json && tsc -p tsconfig-esm.json && bash ./scripts/fixup.sh` | `node_modules/@inquirer/password/node_modules/signal-exit/package.json` |
| `signal-exit@4.1.0` | `prepare` | `tsc -p tsconfig.json && tsc -p tsconfig-esm.json && bash ./scripts/fixup.sh` | `node_modules/@inquirer/rawlist/node_modules/signal-exit/package.json` |
| `signal-exit@4.1.0` | `prepare` | `tsc -p tsconfig.json && tsc -p tsconfig-esm.json && bash ./scripts/fixup.sh` | `node_modules/@inquirer/search/node_modules/signal-exit/package.json` |
| `signal-exit@4.1.0` | `prepare` | `tsc -p tsconfig.json && tsc -p tsconfig-esm.json && bash ./scripts/fixup.sh` | `node_modules/@inquirer/select/node_modules/signal-exit/package.json` |
| `axios@1.22.0` | `prepare` | `husky` | `node_modules/axios/package.json` |
| `code-excerpt@4.0.0` | `prepare` | `npm run build` | `node_modules/code-excerpt/package.json` |
| `convert-to-spaces@2.0.1` | `prepare` | `npm run build` | `node_modules/convert-to-spaces/package.json` |
| `ink@5.2.1` | `prepare` | `npm run build` | `node_modules/ink/package.json` |
| `signal-exit@4.1.0` | `prepare` | `tsc -p tsconfig.json && tsc -p tsconfig-esm.json && bash ./scripts/fixup.sh` | `node_modules/ora/node_modules/signal-exit/package.json` |
| `patch-console@2.0.0` | `prepare` | `npm run build` | `node_modules/patch-console/package.json` |

---

## 五、运行时下载与动态加载核查（`dist/index.js`）

- **入口文件**：`dist/index.js`（221.9 KB，SHA-256: `57e28db7252121b27a4fe00a13b7bfac3e552adbfe77634309bbc405bb82467e`）
- **去重后 URL 总数**：9
- **二进制扩展名下载 URL（`.exe/.dmg/.pkg/.msi/.AppImage/.tar.gz/.tgz/.zip/.node/.dll/.dylib/.so`）**：0 条

### 5.1 OJO 服务与 npm 更新检查地址

- **OJO 业务域名 URL（1 条）**：`https://ojo.art`
- **npm 更新检查 URL（1 条）**：`https://registry.npmjs.org/${encodeURIComponent`

### 5.2 运行时下载 / 原生加载特征扫描

| 检测特征 | 命中数 | 样本 |
| --- | --- | --- |
| `github.com/.../releases` / `curl -L` / `wget` / `process.dlopen` | 0 | 未检出 |

### 5.3 其他内置 URL 来源汇总（按 Origin）

| Origin | URL 数量 | 说明 |
| --- | --- | --- |
| `http://${AUTH_SERVER_HOST}:${port}` | 3 | 依赖内置常量 / 协议文档 / 错误提示链接（非原生二进制下载） |
| `http://127.0.0.1` | 1 | 依赖内置常量 / 协议文档 / 错误提示链接（非原生二进制下载） |
| `http://www.w3.org` | 1 | 依赖内置常量 / 协议文档 / 错误提示链接（非原生二进制下载） |
| `https://github.com` | 1 | 依赖内置常量 / 协议文档 / 错误提示链接（非原生二进制下载） |
| `https://ojo.invalid` | 1 | 依赖内置常量 / 协议文档 / 错误提示链接（非原生二进制下载） |

---

## 六、结论与复核说明

1. `@touchine-ai/ojo@2.0.7` 由 TypeScript 编译为单个 ESM 入口 `dist/index.js`（由 Node.js >= 20 直接解释执行），检出 **0 个**原生可执行文件（Mach-O / ELF / PE32）或原生插件（`.node` / `.dylib` / `.so` / `.dll`）。
2. 全量安装目录（10107 个文件，含 3 个已展开核查的 `.zip` 归档）除 JavaScript / JSON / Markdown / CSS / sourcemap 等文本资产外，仅含 4 个 `sql.js` WebAssembly 字节码文件及 POSIX shell 脚本（`open/xdg-open`，用于打开系统默认浏览器）；检出安装期钩子 0 条。
3. `dist/index.js` 运行时未检出任何二进制下载 URL 或 `process.dlopen` / `curl -L` / `wget` 特征，仅包含 OJO 业务域名与 npm 版本检查地址。
4. 若提审包切换为 `@touchine-ai/ojo@2.0.7` 或更高版本，请在安装目标版本后重新执行 `node scripts/audit-cli-signature.mjs` 更新本报告。
