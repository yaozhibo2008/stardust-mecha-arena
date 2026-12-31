# 《星尘机甲竞技场》项目技能

本目录只安装经过来源、许可和脚本审查的游戏开发技能。安装方式是 `git clone --depth 1` 到临时目录后人工审阅再复制，没有运行远程管道安装脚本（无 `curl | sh`、无 `npx skills add`）。

本作为原创程序化机甲竞技射击，画面与音频走 Three.js / WebAudio，不接入付费生成服务，不填写 API 密钥。

## 已安装技能

| Skill Name | Source Repo | License | Script Audit | Intended Use in 《星尘机甲竞技场》 |
| --- | --- | --- | --- | --- |
| `threejs-scene` | [yaozhibo2008/wasteland-boss-rush](https://github.com/yaozhibo2008/wasteland-boss-rush)（源自 [Moh4696/open-3d-skills](https://github.com/Moh4696/open-3d-skills)） | MIT | 通过。无独立脚本；starter 的 `env.js` / `kit.js` / `main.js` / `scene.js` 仅为本地 Three.js 场景代码。`index.html` 用 jsDelivr 加载 three r169，无密钥、无 `eval`。 | 程序化机甲与竞技场建模、物理天空与昼夜光照、软阴影、GTAO/Bloom、画质高/中/低档。 |
| `site-check` | [yaozhibo2008/wasteland-boss-rush](https://github.com/yaozhibo2008/wasteland-boss-rush)（源自 open-3d-skills） | MIT | 通过。`scripts/check.py` 用 Playwright 截桌面/平板/手机并写本地报告；`scripts/serve.py` 默认绑定 `127.0.0.1` 的静态服务器。仅读取 Playwright 浏览器路径环境变量，无凭据探测、无远程执行。 | 桌面 + 手机截图自查、空白画布/报错/溢出检查、帧时与 draw call 测量。 |
| `game-bosses` | [MengTo/Skills](https://github.com/MengTo/Skills) | MIT | 通过。`encounter.mjs` / `inspect.mjs` / `encounter.test.mjs` 为离线固定步长战斗示例与 Node 测试，无网络、无 `eval`。 | 多阶段 Boss 机甲：可读前摇、承诺攻击、阶段转换、反击窗口。 |
| `design-action-combat` | [MengTo/Skills](https://github.com/MengTo/Skills) | MIT | 通过。仅 `SKILL.md` 与 agent 元数据，无脚本。 | 射击命中、技能窗口、武器切换、连击与击杀反馈的战斗状态机。 |
| `build-threejs-enemy-systems` | [MengTo/Skills](https://github.com/MengTo/Skills) | MIT | 通过。仅文档，无脚本。 | 敌机原型、招式数据、碰撞体/插槽约定、波次中的敌人运行时。 |
| `design-game-encounters` | [MengTo/Skills](https://github.com/MengTo/Skills) | MIT | 通过。仅文档，无脚本。 | AI 敌机波次编排、竞技场压力节奏、Boss 战遭遇。 |
| `author-game-levels` | [MengTo/Skills](https://github.com/MengTo/Skills) | MIT | 通过。仅文档，无脚本。 | 三张竞技场地图的可读布局、碰撞/导航分层、动机光照。 |
| `build-game-camera-controls` | [MengTo/Skills](https://github.com/MengTo/Skills) | MIT | 通过。仅文档，无脚本。 | 第三人称跟随、瞄准、镜头震动、触控镜头分区。 |
| `game-vfx` | [MengTo/Skills](https://github.com/MengTo/Skills) | MIT | 通过。`audit.mjs` / `field.mjs` / `water.mjs` / `check.test.mjs` 为离线命中与表面传导校验。`references/video.md` 提到可选的 Muse Video 动态参考，不要求密钥；本作用程序化特效。 | 弹道、命中、技能爆发、天气与战斗特效的可读性与校验。 |
| `tune-enemy-ai` | [MengTo/Skills](https://github.com/MengTo/Skills) | MIT | 通过。仅文档，无脚本。 | 敌机感知、间距、开火决策、Boss 行为状态机。 |
| `build-game-audio-feedback` | [MengTo/Skills](https://github.com/MengTo/Skills) | MIT | 通过。仅文档，无脚本。 | 程序化音效与背景音乐、浏览器音频解锁、混音优先级。 |
| `build-mobile-threejs-games` | [MengTo/Skills](https://github.com/MengTo/Skills) | MIT | 通过。仅文档，无脚本。 | 手机双摇杆（移动+瞄准射击）、技能按钮、安全区与横竖屏。 |
| `optimize-threejs-games` | [MengTo/Skills](https://github.com/MengTo/Skills) | MIT | 通过。仅文档，无脚本。 | 画质三档、draw call / 粒子预算、移动端性能。 |
| `build-game-inventory` | [MengTo/Skills](https://github.com/MengTo/Skills) | MIT | 通过。仅文档，无脚本。 | 武器升级、配件、机甲解锁与 localStorage 存档。 |
| `ship-web-games` | [MengTo/Skills](https://github.com/MengTo/Skills) | MIT | 通过。仅文档，无脚本。 | Vite 生产构建与 GitHub Pages 发布核对。 |
| `test-playable-web-games` | [MengTo/Skills](https://github.com/MengTo/Skills) | MIT | 通过。仅文档，无脚本。 | 可玩流程、键鼠/触控、存档、结算与排行榜回归。 |
| `threejs-weather` | [MengTo/Skills](https://github.com/MengTo/Skills) | MIT | 通过。只复制 `SKILL.md` 与 `agents/openai.yaml`；未复制 demo 中的 vendored `three.min.js`。无脚本。 | 昼夜与天气：雨/风暴/闪电、体积跟随镜头、湿地面。 |
| `threejs-game-director` | [majidmanzarpour/threejs-game-skills](https://github.com/majidmanzarpour/threejs-game-skills) | MIT | 通过（已剥离）。保留 `scripts/check_evidence.py`（只检查本地证据文件）。**未安装** `scripts/probe_asset_credentials.sh`（会 source shell profile 并探测 `TRIPO_API_KEY` / `GEMINI_API_KEY` / `ELEVENLABS_API_KEY`）。`SKILL.md` 已改为程序化资产路径。 | 整局制作入口：可玩循环优先，再扩展地图/机甲/波次/升级，最后做证据核对。 |
| `threejs-gameplay-systems` | [majidmanzarpour/threejs-game-skills](https://github.com/majidmanzarpour/threejs-game-skills) | MIT | 通过。`create_threejs_game.py` 只复制本地脚手架；脚手架内脚本为本地 Vite/Playwright 测试钩子。无密钥。 | Vite + TypeScript + Three.js 可玩骨架、输入、碰撞、手感（hitstop/震动）。 |
| `threejs-aaa-graphics-builder` | [majidmanzarpour/threejs-game-skills](https://github.com/majidmanzarpour/threejs-game-skills) | MIT | 通过。无脚本；参考图为本地 scorecard anchors。`SKILL.md` 已去掉凭据探测与付费生成指引。 | 机甲/场景程序化造型、PBR、光照与画面评分。 |
| `threejs-aaa-vfx-builder` | [majidmanzarpour/threejs-game-skills](https://github.com/majidmanzarpour/threejs-game-skills) | MIT | 通过。`assets/vfx-kit/*.ts` 为本地程序化 VFX 模块，无网络、无 `eval`。 | 武器开火、爆炸、护盾、技能与冲击波特效。 |
| `threejs-game-ui-designer` | [majidmanzarpour/threejs-game-skills](https://github.com/majidmanzarpour/threejs-game-skills) | MIT | 通过。仅文档。已去掉对付费图像生成技能的依赖说明。 | 中文开始菜单、HUD、结算、排行榜、触控 UI。 |
| `threejs-qa-release` | [majidmanzarpour/threejs-game-skills](https://github.com/majidmanzarpour/threejs-game-skills) | MIT | 通过。`inspect-threejs-canvas.mjs` 用本地 Playwright 打开给定 URL，测量画布像素并写本地报告。默认 URL 为 `127.0.0.1`。 | 构建通过后的画布检查、桌面/手机试玩与发布核对。 |
| `threejs-debug-profiler` | [majidmanzarpour/threejs-game-skills](https://github.com/majidmanzarpour/threejs-game-skills) | MIT | 通过。仅文档，无脚本。 | 空白画布、着色器/NaN、移动端输入与性能剖析。 |

共 **24** 个技能。

## 许可文件

- [`LICENSE.open-3d-skills`](./LICENSE.open-3d-skills) — MIT, Copyright (c) 2026 exploraX（`threejs-scene`、`site-check`）
- [`LICENSE.mengto-skills`](./LICENSE.mengto-skills) — MIT, Copyright (c) 2026 Meng To
- [`LICENSE.threejs-game-skills`](./LICENSE.threejs-game-skills) — MIT, Copyright (c) 2026 Majid Manzarpour

## 跳过 / 拒绝的技能

| Skill | Source | Reason |
| --- | --- | --- |
| `threejs-3d-generator` | threejs-game-skills | 需要 Tripo API 密钥与付费 3D 生成。 |
| `threejs-image-generator` | threejs-game-skills | 需要 Gemini API 密钥与付费图像生成。 |
| `threejs-audio-generator` | threejs-game-skills | 需要 ElevenLabs API 密钥与付费音频生成；本作用 WebAudio 合成。 |
| `probe_asset_credentials.sh` | threejs-game-director | 凭据/环境探测脚本：会 source `~/.zprofile` / `~/.zshrc` 等并报告 API 密钥是否存在。技能本身保留，该脚本已剥离。 |
| `threejs-game-skills/install.sh` 与 `npx skills add` | threejs-game-skills | 远程/一键安装路径；按规则不运行。 |
| `create-game-vfx` | MengTo/Skills | 与已安装的 `game-vfx`、`threejs-aaa-vfx-builder` 高度重叠。 |
| `build-game-monster-system` | MengTo/Skills | 与 `build-threejs-enemy-systems` 重叠，且面向绑定怪物绑定流程；机甲敌人用 enemy-systems 即可。 |
| `author-game-foley` | MengTo/Skills | 与 `build-game-audio-feedback` 重叠，并指向外部 Earshot 工作流。 |
| `design-glass-game-hud` | MengTo/Skills | 与 `threejs-game-ui-designer` 重叠。 |
| `build-3d-character-selector` | MengTo/Skills | 角色生产流程依赖 Seedream / Tripo / Higgsfield 等外部生成。 |
| `build-lens-raindrops` | MengTo/Skills | 驾驶舱镜头雨滴特效，不是本作主循环必需；天气由 `threejs-weather` 覆盖。 |
| `image-to-3d-character` / `image-to-rigged-character` / `character-rig` / `game-dev-character-model` | MengTo/Skills | 依赖图像生成或 Tripo 类外部 3D 服务。 |
| `video-to-animations` | MengTo/Skills | 依赖视频动作捕捉流程，非本阶段必要。 |
| `elevenlabs-tts` | MengTo/Skills | 需要 ElevenLabs 密钥。 |
| `pixel-game` / `pixel-game-shaders` / `animated-pixel-backgrounds` | MengTo/Skills | 2D 像素路线，与 3D 机甲竞技不符。 |
| `build-game-farming` / `build-game-cooking` / `build-game-fishing` | MengTo/Skills | 生活模拟玩法，与竞技射击无关。 |
| `build-custom-car-garages` / `model-procedural-3d-cars` / `build-japanese-driving-towns` | MengTo/Skills | 赛车/驾驶题材。 |
| `build-isometric-arpg` / `procedural-dungeons` | MengTo/Skills | 等距 ARPG / 地牢，不是三张竞技场地图。 |
| `aaa-realism-persistence` | MengTo/Skills | 与 AAA 画面技能重叠，且偏写实持久化流程。 |
| MengTo `web-design` / `illustration` / `video-editing` / `ui` 其余技能 | MengTo/Skills | 非 3D 机甲竞技射击所需。 |
| open-3d-skills 其余技能 | wasteland-boss-rush 仅保留已审过的两份 | 上游项目已筛选，只复制 `threejs-scene` 与 `site-check`。 |

## threejs-scene 与 site-check 审查结论

- 来源仓库 `wasteland-boss-rush` 的 `.cursor/skills/LICENSE.open-3d-skills` 为 MIT。
- `threejs-scene`：已读 `SKILL.md` 与四份 lighting/geometry/performance/shaders 参考；starter 五个文件均为本地程序化场景代码。唯一外网引用是 starter 演示页的 jsDelivr three r169。无凭据、无 `eval`、无子进程。
- `site-check`：已读 `SKILL.md`、`check.py`、`serve.py`。检查脚本启动本机 Chromium/WebKit，截图并写 `report.json` / `sheet.jpg`。静态服务器默认只监听本机。未发现凭据探测或不安全执行。
