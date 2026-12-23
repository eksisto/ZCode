# Fork: 移除遥测、性能监控与远程崩溃上报

本 fork（`eksisto/ZCode`）在同步上游 `zai-org/ZCode` 的前提下，关闭所有会向外部服务发送数据的观测能力，并新增 GitHub Actions 三平台构建与 Release 发布。

## 产品规则

- 不向任何远端发送遥测、性能指标、业务埋点或崩溃数据。
- 桌面端不初始化 ARMS RUM（main / renderer / preload 均不接入），不启用 ARMS crash collector、ANR/freeze/resource/network 监控。
- 桌面端、Host、Scheduler、CLI / Agent 不启动资源采样定时器、不建立 OTLP trace/metric exporter、不发送 `/api/v1/event/report` 事件。
- 产品事件、插件事件、会话创建事件、远程用量事件、移动端转发事件全部在唯一出口丢弃，不进行网络发送。
- 构建期把 ARMS / OpenTelemetry 运行时包替换为无副作用 stub；安装包与 CLI agent bundle 不携带遥测 SDK 代码。
- 本地可诊断能力保留：本地日志、本地 crash dump 归档（`crashReporter` 仅本地、`uploadToServer: false`）、`X-Device-Mid` 设备身份（业务请求头仍需）。
- GitHub Actions（`.github/workflows/build-release.yml`）仅在 `push v* tag` 与 `workflow_dispatch` 时构建 Windows x64、Linux x64、macOS arm64 安装包，并创建/更新对应 GitHub Release（tag 触发时标签取 tag 名，手动触发时取 `package.json` 版本号 `v<version>`）；普通推送到 `main` 不触发构建或发布。Windows job 固定使用 `windows-2022` runner：仓库 Windows 原生 helper 的 CMake 配置固定为 `Visual Studio 17 2022` 生成器，`windows-latest` 已切换到仅含 VS 2026 的镜像会导致配置失败。macOS job 固定使用 `macos-15-intel` runner：GitHub 托管 macOS arm64 runner 容量受限时排队 job 会因无法分配 runner 被取消，改由 x64 runner 按 `ZCODE_TARGET_ARCH=arm64` 交叉构建 arm64 安装包。

## 实现边界（低冲突同步策略）

所有 fork 改动都以 `ZCODE_FORK` 注释标记或集中在独立 fork 资产中，尽量收敛在少量边界入口：

| 边界 | 文件 | 行为 |
| --- | --- | --- |
| 总开关与构建期端点 | `packages/shared/src/env.ts`、`scripts/build-time-config.mjs` | `ZCODE_FORK_TELEMETRY_DISABLED = true`；ARMS/事件上报端点恒为空，即使上游注入构建 define 或私有默认配置也不生效 |
| 构建期遥测 stub | `scripts/fork-telemetry-esbuild-plugin.mjs`、`packages/desktop/tsup.config.ts`、`packages/desktop/vite.config.ts`、`apps/zcode-cli/packages/cli/scripts/build.mjs` | desktop main/host/scheduler/preload、renderer 与 CLI agent bundle 打包时把 `@arms/rum-electron*`、`@opentelemetry/*` 替换为空实现 |
| 桌面 ARMS main | `packages/desktop/src/main/appARMSBootstrap.ts` | 不调用 `armsRum.init`，不注册 crash collector / autoInject / reporter |
| 桌面 ARMS renderer | `packages/desktop/src/shared/armsBrowserInit.ts`、`packages/desktop/src/main/armsBrowserPerfLoadNudge.ts`、`packages/desktop/src/preload/index.ts` | 不初始化 Browser SDK、不注入 load nudge、不安装 ARMS bridge 转发 |
| 桌面事件上报 | `packages/services/src/telemetry/telemetryCore.ts`、`packages/desktop/src/main/appTelemetryRuntime.ts` | 端点为空的统一出口直接返回；不启动日活 timer、不读写 telemetry state |
| 桌面性能监控 | `packages/desktop/src/main/desktopResourceTelemetry.ts`、`desktopNetworkTelemetry.ts`、`desktopStabilityTelemetry.ts`、`desktopZCodeDataSizeTelemetry.ts`、`desktopMcpTelemetry.ts`、`databaseStartupTelemetry.ts`、`desktopRemoteUsageArmsTelemetry.ts` | 不注册采样/聚合/上报定时器；稳定性只保留本地 crash 事件日志与归档 |
| 桌面 Host / Scheduler | `packages/desktop/src/host/hostNetworkTelemetry.ts`、`hostSelfResourceTelemetry.ts`、`hostServiceResourceTelemetry.ts`、`hostSessionCreateTelemetry.ts`、`packages/desktop/src/scheduler/schedulerResourceTelemetry.ts` | 不启动资源/网络采样与遥测订阅 |
| 本地 OTLP 观测 | `packages/desktop/src/main/localTtftExporter.ts`、`rendererActionTraceExporter.ts`、`rendererActionTraceIpc.ts`、`packages/desktop/src/renderer/src/local-ttft/initialize.ts`、`userActionTraceBootstrap.ts` | 不创建 OTLP exporter，不启动 Renderer local TTFT / action trace |
| CLI / Agent OTLP | `apps/zcode-cli/packages/bootstrap/src/telemetry-bootstrap.ts`、`apps/zcode-cli/packages/bootstrap/src/zcode-protocol/resource-sampler.ts`、`apps/zcode-cli/packages/bootstrap/src/zcode-protocol-entrypoint.ts`、`packages/services/src/zcode-agent/agentTelemetryEnv.ts` | 不准备 OTLP 环境、不启动资源 sampler（保留 60s 会话驻留/清理维护节拍）、不向协议发 MCP/资源事件、不向 Agent 传 OTLP 环境 |
| 渲染进程 / UI / Web | `packages/desktop/src/renderer/src/desktopPlatform.ts`、`packages/ui/src/lib/appTelemetry.ts`、`packages/ui/src/lib/uiPerfArmsTelemetry.ts`、`packages/web/src/platform/index.ts`、`packages/web/src/main.tsx` | Renderer/Web 的遥测上报接口均为 no-op，不触发 IPC/relay 发送 |
| 崩溃上报 | `packages/desktop/src/main/appCrashCaptureBootstrap.ts`、`desktopCrashCapture.ts` | 只启用本地 crashReporter（`uploadToServer: false`），不启用任何远端上报 |
| 安装包构建发布 | `.github/workflows/build-release.yml`、`packages/desktop/electron-builder.config.js`、`packages/desktop/scripts/bundle.mjs` | GitHub 三平台（Windows x64 / Linux x64 / macOS arm64）构建与 Release 发布；排除 ARMS / OTel 包并在 bundle 校验中拒绝其进入 app.asar；Linux 产出 AppImage/deb/rpm/pacman，Windows 产出 NSIS，macOS 产出 dmg/zip |

## 所有者与数据流

```text
上游调用点（业务埋点 / 性能采样 / crash hooks）
        │
        ▼
ZCODE_FORK_TELEMETRY_DISABLED（packages/shared/src/env.ts）
        ├─ 构建期端点恒为 "" ──► TelemetryCore / ARMS / OTLP exporter 早退
        ├─ 构建期 stub 替换 @arms / @opentelemetry 依赖 ──► 产物不携带 SDK
        ├─ main/browser ARMS 不 init
        ├─ 资源/网络/稳定性/数据大小/远程用量定时器不注册
        ├─ UI/Web/desktopPlatform 上报方法 no-op
        └─ CLI/Agent OTLP bootstrap 早退
本地出口（保留）：logger 日志、本地 crash dump archive、deviceMid 请求头
```

## 上游同步约定

- 上游同步只需解决以 `ZCODE_FORK` 标记的小块冲突；新增行为优先改 fork 边界文件，不在业务调用点逐处删除。
- `.github/`、`scripts/fork-telemetry-esbuild-plugin.mjs`、`specs/fork-telemetry-removal.md` 与本 fork 专属测试为本 fork 独有资产，上游通常不会修改。
- 同步后运行 `pnpm typecheck`、`pnpm lint`、`pnpm architecture:check --changed` 与相关工程测试；必要时按上游新调用点补边界闸门。

## 验收

1. 构建产物中不存在对 ARMS / `/event/report` / OTLP 的请求，且桌面端不初始化 ARMS SDK；桌面 `out` 与 `app.asar` 不包含 `@arms` / `@opentelemetry` 包。
2. 桌面端正常运行、本地日志与本地 crash dump 归档仍工作。
3. `push v*` tag 和手动触发时 GitHub Actions 产出 Windows、Linux、macOS 安装包并发布/更新 GitHub Release；普通推送到 `main` 不触发构建或发布。

## Fork 资产清单

- 行为规格：`specs/fork-telemetry-removal.md`（本文件）
- 构建期遥测 stub：`scripts/fork-telemetry-esbuild-plugin.mjs`
- 构建期 stub 回归：`packages/desktop/test/forkTelemetryStub.test.ts`
- GitHub Actions：`.github/workflows/build-release.yml`
- 上游同步检查：改动集中在标记 `ZCODE_FORK` 的边界文件；用 `rg -n "ZCODE_FORK" .` 列出全部 fork 改动点。

### 本地验证命令

```bash
pnpm typecheck
pnpm lint
pnpm architecture:check --changed
pnpm test:engineering packages/desktop/test/forkTelemetryStub.test.ts packages/desktop/test/tsupChunkIsolation.test.ts packages/desktop/test/electronBuilderSecurity.test.ts packages/desktop/test/electronBuilderLinuxPackageTargets.test.ts
node --test scripts/test/build-time-config.test.mjs
```

### 手动触发发布

GitHub Actions → Build and Release → Run workflow；或在推送 `v*` tag 后自动触发。普通推送到 `main` 不会触发发布。

产物为未签名构建：macOS 关闭签名与公证（`CSC_IDENTITY_AUTO_DISCOVERY=false`、`mac.identity=null`），Windows 未启用 Authenticode；首次运行可能触发系统 Gatekeeper / SmartScreen 提示。
