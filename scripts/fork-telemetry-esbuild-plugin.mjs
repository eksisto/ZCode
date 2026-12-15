/**
 * ZCODE_FORK: 构建期遥测 stub。
 *
 * fork 永久关闭遥测、性能监控与远程崩溃上报。源码层仍在边界处保留上游代码与 ZCODE_FORK
 * 判断，便于同步上游；本插件只让打包器把 ARMS / OpenTelemetry 运行时依赖替换为无副作用的
 * 空实现，避免把 SDK 本体与静态 import 带进安装包或 CLI agent bundle。
 *
 * 行为规格：specs/fork-telemetry-removal.md。
 */

const ARMS_STUB = `
const noop = () => {};
const client = {
  useReporter: noop,
  useCollectors: noop,
  useProcessors: noop,
  init: noop,
  sendEvent: noop,
  getContext: () => ({}),
};
const api = {
  init: async () => api,
  registerSession: async () => api,
  sendEvent: noop,
  sendCustom: noop,
  processEvents: noop,
  getConfig: () => ({}),
  setConfig: noop,
  instrumentTRPC: (value) => value,
  client,
};
export default api;
`;

const OTEL_API_STUB = `
const n = () => {};
const span = {
  setAttribute() { return this; },
  setAttributes() { return this; },
  addEvent() { return this; },
  addLink() { return this; },
  setStatus() { return this; },
  updateName() { return this; },
  end() {},
  recordException() {},
  isRecording() { return false; },
  spanContext() { return { traceId: "00000000000000000000000000000000", spanId: "0000000000000000", traceFlags: 0 }; },
};
const tracer = {
  startSpan() { return span; },
  startActiveSpan(_name, a, b, c) {
    const callback = [a, b, c].find((value) => typeof value === "function");
    return callback ? callback(span) : span;
  },
};
const emptyContext = {
  getValue() { return undefined; },
  setValue(_key, value) { return value; },
  deleteValue() { return undefined; },
};
const ctx = {
  active() { return emptyContext; },
  with(_context, callback) { return callback(); },
  bind(_context, callback) { return callback; },
  setValue(context) { return context; },
  getValue() { return undefined; },
  deleteValue(context) { return context; },
  setGlobalContextManager() { return true; },
  disable() {},
};
const tr = {
  getTracer() { return tracer; },
  getActiveSpan() { return undefined; },
  setSpan(context) { return context; },
  getSpan() { return undefined; },
  setSpanContext(context) { return context; },
  wrapSpanContext(value) { return value; },
  deleteSpan(context) { return context; },
};
const metric = { record: n, add: n };
const meter = {
  createHistogram() { return metric; },
  createCounter() { return metric; },
  createGauge() { return metric; },
  createUpDownCounter() { return metric; },
  createObservableGauge() { return { addCallback: n }; },
  createObservableCounter() { return { addCallback: n }; },
  createObservableUpDownCounter() { return { addCallback: n }; },
  createObservableInstrument() { return { addCallback: n }; },
};
const mtr = { getMeter() { return meter; } };
const diag = { debug: n, info: n, warn: n, error: n, createComponentLogger() { return diag; } };
const co = {
  debug: n,
  info: n,
  warn: n,
  error: n,
  createComponentLogger() { return co; },
};
const SK = { INTERNAL: 0, SERVER: 1, CLIENT: 2, PRODUCER: 3, CONSUMER: 4 };
const SS = { UNSET: 0, OK: 1, ERROR: 2 };
const TF = { NONE: 0, SAMPLED: 1 };
const RC = {};
const ck = (description) => Symbol(description);
const ts = (value) => ({
  serialize() { return value ?? ""; },
  get() { return undefined; },
  set() { return this; },
  unset() { return this; },
  delete() { return this; },
});
export {
  ctx as context,
  tr as trace,
  mtr as metrics,
  diag,
  co as logs,
  SK as SpanKind,
  SS as SpanStatusCode,
  TF as TraceFlags,
  RC as ROOT_CONTEXT,
  ck as createContextKey,
  ts as createTraceState,
  n as isSpanContextValid,
};
`;

const OTEL_RESOURCES_STUB = `
const r = (attributes = {}) => ({ attributes });
export {
  r as resourceFromAttributes,
  r as defaultResource,
  r as emptyResource,
  r as detectResources,
  r as resourceFromDetectedResource,
};
`;

const OTEL_SDK_METRICS_STUB = `
class MP {
  getMeter() {
    const metric = { record() {}, add() {} };
    return {
      createHistogram() { return metric; },
      createCounter() { return metric; },
      createGauge() { return metric; },
      createUpDownCounter() { return metric; },
      createObservableGauge() { return { addCallback() {} }; },
      createObservableCounter() { return { addCallback() {} }; },
      createObservableUpDownCounter() { return { addCallback() {} }; },
      createObservableInstrument() { return { addCallback() {} }; },
    };
  }
  async shutdown() {}
  async forceFlush() {}
}
class PE {
  constructor() {}
  async shutdown() {}
  async forceFlush() {}
}
class MR {
  constructor() {}
  async shutdown() {}
  async forceFlush() {}
}
class ACE {
  constructor() {}
  async shutdown() {}
  async forceFlush() {}
}
const AT = { DELTA: 1, CUMULATIVE:2, LOWMEMORY: 0 };
const AG = { DEFAULT: 0, DELTA: 1, CUMULATIVE: 2, EXPLICIT_BUCKET_HISTOGRAM: 3, EXPONENTIAL_HISTOGRAM: 4, DROP: 5, SUM: 6, LAST_VALUE: 7 };
const IT = { COUNTER: 0, GAUGE: 1, HISTOGRAM: 2, UP_DOWN_COUNTER: 3, OBSERVABLE_COUNTER: 4, OBSERVABLE_GAUGE: 5, OBSERVABLE_UP_DOWN_COUNTER: 6 };
export {
  MP as MeterProvider,
  PE as PeriodicExportingMetricReader,
  MR as MetricReader,
  ACE as ConsoleMetricExporter,
  AT as AggregationTemporality,
  AG as AggregationType,
  IT as InstrumentType,
};
`;

const OTEL_SDK_TRACE_STUB = `
const n = () => {};
const span = {
  setAttribute() { return this; },
  setAttributes() { return this; },
  addEvent() { return this; },
  addLink() { return this; },
  setStatus() { return this; },
  updateName() { return this; },
  end() {},
  recordException() {},
  isRecording() { return false; },
  spanContext() { return { traceId: "00000000000000000000000000000000", spanId: "0000000000000000", traceFlags: 0 }; },
};
const tracer = {
  startSpan() { return span; },
  startActiveSpan(_name, a, b, c) {
    const callback = [a, b, c].find((value) => typeof value === "function");
    return callback ? callback(span) : span;
  },
};
class TP {
  constructor() {}
  getTracer() { return tracer; }
  async shutdown() {}
  async forceFlush() {}
}
class Pr {
  constructor() {}
  onStart() {}
  onEnd() {}
  async shutdown() {}
  async forceFlush() {}
}
class Smp {
  constructor() {}
  shouldSample() { return { decision: 1, attributes: {} }; }
  toString() { return "Sampler"; }
}
const Sd = { NOT_RECORD: 0, RECORD: 1, RECORD_AND_SAMPLED: 2 };
export {
  TP as BasicTracerProvider,
  Pr as BatchSpanProcessor,
  Pr as SimpleSpanProcessor,
  Pr as NoopSpanProcessor,
  Smp as ParentBasedSampler,
  Smp as TraceIdRatioBasedSampler,
  Smp as AlwaysOnSampler,
  Smp as AlwaysOffSampler,
  Sd as SamplingDecision,
  n as isSpanContextValid,
};
`;

const OTEL_EXPORTER_STUB = `
class Ex {
  constructor() {}
  export(_items, callback) { callback?.({ code: 0 }); }
  async shutdown() {}
  async forceFlush() {}
}
export {
  Ex as OTLPTraceExporter,
  Ex as OTLPMetricExporter,
  Ex as ConsoleSpanExporter,
  Ex as ConsoleMetricExporter,
  Ex as InMemorySpanExporter,
};
`;

const OTEL_OTLP_BASE_STUB = `
const CA = { NONE: 0, GZIP: 1 };
class OB {
  constructor() {}
  async export() {}
  async shutdown() {}
  async forceFlush() {}
}
export { CA as CompressionAlgorithm, OB as OTLPExporterBase };
`;

const OTEL_CONTEXT_STUB = `
class CM {
  enable() { return this; }
  disable() {}
  active() { return {}; }
  with(_context, callback) { return callback(); }
  bind(_context, callback) { return callback; }
}
export { CM as AsyncLocalStorageContextManager };
`;

const OTEL_API_LOGS_STUB = `
const n = () => {};
const logger = { emit: n, verbose: n, debug: n, info: n, warn: n, error: n };
const logs = {
  getLogger() { return logger; },
  setGlobalLoggerProvider() { return true; },
  getLoggerProvider() { return undefined; },
};
const SN = { UNSPECIFIED: 0, TRACE: 1, DEBUG: 5, INFO: 9, WARN: 13, ERROR: 17, FATAL: 21 };
export { logs, SN as SeverityNumber };
`;

function sourceFor(specifier) {
  if (specifier.startsWith("@arms/rum-electron")) return ARMS_STUB;
  if (specifier === "@opentelemetry/api") return OTEL_API_STUB;
  if (specifier === "@opentelemetry/api-logs") return OTEL_API_LOGS_STUB;
  if (specifier === "@opentelemetry/resources") return OTEL_RESOURCES_STUB;
  if (specifier === "@opentelemetry/sdk-metrics") return OTEL_SDK_METRICS_STUB;
  if (specifier === "@opentelemetry/sdk-trace-base") return OTEL_SDK_TRACE_STUB;
  if (specifier === "@opentelemetry/context-async-hooks") return OTEL_CONTEXT_STUB;
  if (specifier === "@opentelemetry/otlp-exporter-base") return OTEL_OTLP_BASE_STUB;
  if (
    specifier === "@opentelemetry/exporter-trace-otlp-proto" ||
    specifier === "@opentelemetry/exporter-metrics-otlp-proto" ||
    specifier.startsWith("@opentelemetry/exporter-")
  ) {
    return OTEL_EXPORTER_STUB;
  }
  return "export default {};\nexport const context = {};\nexport const trace = {};\nexport const logs = {};\n";
}

export function forkTelemetryStubSource(specifier) {
  return sourceFor(specifier);
}

export function isForkTelemetryStubbedSpecifier(specifier) {
  return specifier.startsWith("@arms/rum-electron") || specifier.startsWith("@opentelemetry/");
}

/**
 * esbuild/tsup 插件：把 ARMS 与 OTel 运行时包替换成无副作用 stub。
 * 运行时代码仍保留 ZCODE_FORK 边界判断；打包产物不再携带遥测 SDK 本体。
 */
export function createForkTelemetryEsbuildPlugin() {
  let nextId = 0;
  const ids = new Map();
  return {
    name: "zcode-fork-telemetry-stub",
    setup(build) {
      build.onResolve({ filter: /^(?:@arms\/rum-electron|@opentelemetry\/)/ }, (args) => {
        const key = `${nextId++}:${args.path}`;
        ids.set(key, args.path);
        return { path: key, namespace: "zcode-fork-telemetry" };
      });
      build.onLoad({ filter: /.*/, namespace: "zcode-fork-telemetry" }, (args) => {
        const specifier = ids.get(args.path) ?? "@opentelemetry/api";
        return { contents: sourceFor(specifier), loader: "js" };
      });
    },
  };
}

/** Rollup/Vite 版本：供 renderer 构建同样替换为无副作用 stub。 */
export function createForkTelemetryRollupPlugin() {
  let nextId = 0;
  const ids = new Map();
  const filter = /^(?:@arms\/rum-electron|@opentelemetry\/)/;
  return {
    name: "zcode-fork-telemetry-stub",
    enforce: "pre",
    resolveId(source) {
      if (!filter.test(source)) return null;
      const key = `\0zcode-fork-telemetry:${nextId++}:${source}`;
      ids.set(key, source);
      return key;
    },
    load(id) {
      if (!id.startsWith("\0zcode-fork-telemetry:")) return null;
      return sourceFor(ids.get(id) ?? "@opentelemetry/api");
    },
  };
}
