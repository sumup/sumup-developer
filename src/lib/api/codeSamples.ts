import type { ApiCodeSampleView } from "@cloudflare/nimbus-docs/api";
import cli from "../../codesamples/cli.json";
import dotnet from "../../codesamples/dotnet.json";
import go from "../../codesamples/go.json";
import java from "../../codesamples/java.json";
import php from "../../codesamples/php.json";
import python from "../../codesamples/python.json";
import ruby from "../../codesamples/ruby.json";
import rust from "../../codesamples/rust.json";
import typescript from "../../codesamples/typescript.json";

type Catalog = {
  language: string;
  samples: {
    operationId: string;
    example?: string;
    eventType?: string;
    sample: string;
  }[];
};
const catalogs: readonly [string, Catalog][] = [
  ["CLI", cli],
  ["JavaScript", typescript],
  [".NET", dotnet],
  ["Java", java],
  ["Python", python],
  ["PHP", php],
  ["Go", go],
  ["Rust", rust],
  ["Ruby", ruby],
];

/** Named examples and webhook handlers may roll out one SDK at a time. */
export function getSdkCodeSamples(
  operationId: string,
  { example, eventType }: { example?: string; eventType?: string } = {},
): ApiCodeSampleView[] {
  return catalogs.flatMap(([label, catalog]) => {
    const sample = catalog.samples.find(
      (sample) =>
        sample.operationId === operationId &&
        sample.eventType === eventType &&
        (!example || sample.example === example),
    );
    if (!sample) {
      if (example || eventType) return [];
      throw new Error(`Missing ${label} sample for ${operationId}`);
    }
    return [
      {
        id: label === "CLI" ? "cli" : catalog.language,
        lang: catalog.language,
        label,
        source: sample.sample,
      },
    ];
  });
}
