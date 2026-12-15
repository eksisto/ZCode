import { logger } from "./logger.js";
import { initializeCrashCapture, type CrashCapturePaths } from "./desktopCrashCapture.js";

// 须在 appARMSBootstrap 之前完成：先由 desktopEarlyDataBaseDirBootstrap 注入 dataBaseDir，再配置 crashDumps。
// ZCODE_FORK: 关闭远程崩溃上报，启动仅本地的 crashReporter（uploadToServer: false）并保留本地归档。
export const crashCapturePaths: CrashCapturePaths = initializeCrashCapture(logger, false);
