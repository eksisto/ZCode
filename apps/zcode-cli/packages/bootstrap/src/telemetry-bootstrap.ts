import { ZCODE_FORK_TELEMETRY_DISABLED, getCapturedZCodeAgentTelemetryEnv } from "@zcode/shared";
import {
  prepareModelTelemetryEnv,
  shutdownPreparedModelTelemetry,
  type PrepareModelTelemetryOptions,
} from "@zcode/telemetry";

/**
 * 官方 CLI 异步入口在创建同步 App 之前调用；只把准备出的 device MID 放回业务 env，
 * OTLP Header 等私密配置仍保留在进程内捕获区，不进入 Tool/MCP 子进程环境。
 */
export async function prepareZCodeTelemetryEnv(
  env: NodeJS.ProcessEnv = process.env,
  options: PrepareModelTelemetryOptions = {},
): Promise<NodeJS.ProcessEnv> {
  // ZCODE_FORK: 遥测关闭时不准备 OTLP Owner、不生成 telemetry 身份，也不导入 OTel SDK；
  // 同时剥离所有 OTLP/遥测环境变量，避免被其它子进程或下游库再次读取。
  if (ZCODE_FORK_TELEMETRY_DISABLED) {
    const sanitized: NodeJS.ProcessEnv = { ...env };
    for (const key of Object.keys(sanitized)) {
      if (
        key.startsWith("OTEL_") ||
        key.startsWith("ZCODE_TELEMETRY_") ||
        key === "ZCODE_MODEL_TELEMETRY_ENABLED"
      ) {
        delete sanitized[key];
      }
    }
    return sanitized;
  }
  const prepared = await prepareModelTelemetryEnv({
    ...getCapturedZCodeAgentTelemetryEnv(),
    ...env,
  }, {
    ...options,
    productVersion: options.productVersion ?? env.ZCODE_APP_VERSION,
  });
  const deviceMid = prepared.ZCODE_TELEMETRY_DEVICE_MID;
  return deviceMid ? { ...env, ZCODE_TELEMETRY_DEVICE_MID: deviceMid } : env;
}

/**
 * 与 prepareZCodeTelemetryEnv 对称地关闭当前进程持有的 Telemetry Owner。
 * 单个 App/Session 只允许 flush；只有最外层可执行入口可以调用本函数。
 */
export async function shutdownZCodeTelemetry(): Promise<void> {
  if (ZCODE_FORK_TELEMETRY_DISABLED) return;
  await shutdownPreparedModelTelemetry();
}
