import { describe, expect, it } from "vitest";
import { build } from "esbuild";
import { createForkTelemetryEsbuildPlugin } from "../../../scripts/fork-telemetry-esbuild-plugin.mjs";

describe("fork telemetry build stub", () => {
  it("把 ARMS / OTel 依赖替换为无副作用空实现，不携带 SDK 本体", async () => {
    const result = await build({
      stdin: {
        contents: `
          import armsRum from "@arms/rum-electron";
          import { SpanKind, SpanStatusCode, TraceFlags, context, trace } from "@opentelemetry/api";
          import { resourceFromAttributes } from "@opentelemetry/resources";
          import { MeterProvider } from "@opentelemetry/sdk-metrics";
          import { OTLPTraceExporter } from "@opentelemetry/exporter-trace-otlp-proto";
          export const values = [armsRum, SpanKind.INTERNAL, SpanStatusCode.ERROR, TraceFlags.SAMPLED, context.active(), trace.getTracer("x"), resourceFromAttributes({}), new MeterProvider(), new OTLPTraceExporter()];
        `,
        resolveDir: process.cwd(),
        loader: "js",
      },
      bundle: true,
      write: false,
      format: "esm",
      platform: "node",
      minify: true,
      plugins: [createForkTelemetryEsbuildPlugin()],
    });
    const text = result.outputFiles[0].text;
    expect(text).not.toContain("@arms");
    expect(text).not.toContain("@opentelemetry");
    expect(text).not.toContain("MeterProvider");
    expect(text).not.toContain("OTLPTraceExporter");
    expect(text).toContain("useReporter");
  });

  it("stub 提供桌面与 CLI telemetry 运行时会用到的方法", async () => {
    const result = await build({
      stdin: {
        contents: `
          import armsRum from "@arms/rum-electron";
          import { context, createContextKey, createTraceState, ROOT_CONTEXT, SpanStatusCode, trace } from "@opentelemetry/api";
          import { resourceFromAttributes } from "@opentelemetry/resources";
          import { BasicTracerProvider, BatchSpanProcessor, ParentBasedSampler, TraceIdRatioBasedSampler } from "@opentelemetry/sdk-trace-base";
          import { MeterProvider, PeriodicExportingMetricReader, AggregationTemporality, AggregationType, InstrumentType } from "@opentelemetry/sdk-metrics";
          import { CompressionAlgorithm } from "@opentelemetry/otlp-exporter-base";
          import { AsyncLocalStorageContextManager } from "@opentelemetry/context-async-hooks";
          export function run() {
            const key = createContextKey("x");
            const ctx = context.active();
            context.with(ctx, () => undefined);
            const span = trace.getTracer("x").startSpan("x");
            span.setStatus({ code: SpanStatusCode.ERROR });
            const p = new BasicTracerProvider();
            p.getTracer("x");
            new BatchSpanProcessor({});
            new ParentBasedSampler({ root: new TraceIdRatioBasedSampler(0.1) });
            const m = new MeterProvider();
            m.getMeter("x").createCounter("x").add(1);
            new PeriodicExportingMetricReader({});
            return [armsRum, key, ROOT_CONTEXT, createTraceState("a=1"), resourceFromAttributes({}), AggregationTemporality.DELTA, AggregationType.SUM, InstrumentType.HISTOGRAM, CompressionAlgorithm.GZIP, new AsyncLocalStorageContextManager()];
          }
        `,
        resolveDir: process.cwd(),
        loader: "js",
      },
      bundle: true,
      write: false,
      format: "esm",
      platform: "node",
      minify: true,
      plugins: [createForkTelemetryEsbuildPlugin()],
    });
    const text = result.outputFiles[0].text;
    expect(text).not.toContain("@opentelemetry");
    expect(text).not.toContain("@arms");
  });
});
