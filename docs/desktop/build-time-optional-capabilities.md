# 桌面构建期可选能力

> ZCODE_FORK：本 fork 永久关闭 ARMS RUM 与事件上报（构建期端点恒为空，`scripts/build-time-config.mjs` 忽略相关配置）；仅保留 `ZCODE_AUTO_UPDATE` 可由构建期配置决定。详见 [specs/fork-telemetry-removal.md](../../specs/fork-telemetry-removal.md)。

## 目标

以下能力由上游构建期配置决定是否启用，未配置时一律关闭（本 fork 的遥测端点已被固定关闭）：

| 能力 | 配置项 | 关闭时的行为 |
| --- | --- | --- |
| ARMS RUM 上报 | `ZCODE_ARMS_RUM_ENDPOINT` | 主进程与渲染进程的 ARMS SDK 以 `enable: false` 初始化，不产生上报 |
| 事件上报（数仓） | `ZCODE_TELEMETRY_REPORT_ENDPOINT` | 遥测事件在发送前直接返回 |
| 自动更新 | `ZCODE_AUTO_UPDATE`（`1`、`true`、`yes` 为启用） | 与 Preview 形态相同，不检查、不下载更新 |

这样同一份源码可以产出“默认不上报、不自动更新”的构建，也可以产出启用这些能力的正式构建，
不需要在源码里写死上报地址。

## 配置来源与优先级

1. 构建进程的环境变量。显式设置为空字符串表示关闭。
2. `config/private/build-defaults.json`。只存在于内部仓库，开源导出不包含。
3. 以上都没有时关闭。

## 所有者与数据流

```
环境变量 / config/private/build-defaults.json
        │ scripts/build-time-config.mjs（唯一解析入口）
        ▼
desktop tsup（main、host、preload）与 desktop vite（renderer）的 define
        │ __ZCODE_ARMS_RUM_ENDPOINT__ / __ZCODE_TELEMETRY_REPORT_ENDPOINT__ / __ZCODE_AUTO_UPDATE_ENABLED__
        ▼
@zcode/shared env 常量 ── 运行时代码只读这些常量
```

- 未注入 define 的环境（测试、其他 bundle）得到关闭值；vitest 为测试注入固定的事件上报端点，以便验证上报链路。
- 自动更新在 Desktop Main 启动时判定：`ZCODE_PRODUCT_FLAVOR === "production" && ZCODE_AUTO_UPDATE_ENABLED`。
- Agent 的 OTLP 遥测沿用既有机制，由打包环境的 `ZCODE_PACKAGED_AGENT_OTEL_*` 注入，不在本文件范围内；本 fork 的 `resolveBuildPackagedAgentTelemetryEnv` 固定返回空对象。

## 验收

1. 本 fork 中无论私有默认配置或环境变量如何设置，ARMS RUM 与事件上报端点都保持为空；`ZCODE_AUTO_UPDATE` 仍按配置生效。
2. 没有私有默认配置、也没有环境变量时，三项均关闭。
3. 构建产物通过 `scripts/fork-telemetry-esbuild-plugin.mjs` 将 ARMS / OTel 依赖替换为空实现。
4. 类型检查、Lint 与相关单测通过。
