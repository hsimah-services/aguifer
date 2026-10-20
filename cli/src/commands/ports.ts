import { parseArgs } from "node:util";
import { loadEntries } from "../core/loader.ts";
import { listPorts, type PortStatus } from "../core/ports.ts";
import { resolveRepositoryRoot } from "../core/repository.ts";

export const portsUsage = `agua ports [--status <missing|stale|current|native>] [--json]

Lists the porting work queue: for every portable entry and every language in portableTo, whether the
implementation is missing, stale (conformsTo behind the entry version), current, or native.
By default shows only missing and stale rows. --json prints an array of
{ id, language, status, entryVersion, implementationVersion?, conformsTo? }.`;

const allStatuses: readonly PortStatus[] = ["missing", "stale", "current", "native"];

export function runPorts(argumentList: string[]): number {
  const { values } = parseArgs({
    args: argumentList,
    options: {
      status: { type: "string", multiple: true },
      json: { type: "boolean", default: false },
    },
  });

  const requestedStatuses = values.status ?? ["missing", "stale"];
  const unknownStatus = requestedStatuses.find((status) => !(allStatuses as readonly string[]).includes(status));
  if (unknownStatus !== undefined) {
    console.error(`Unknown status "${unknownStatus}". Use one of: ${allStatuses.join(", ")}.`);
    return 1;
  }

  const { entries } = loadEntries(resolveRepositoryRoot());
  const reports = listPorts(entries).filter((report) => requestedStatuses.includes(report.status));

  if (values.json) {
    console.log(JSON.stringify(reports, null, 2));
    return 0;
  }
  if (reports.length === 0) {
    console.log(`Nothing to do for status: ${requestedStatuses.join(", ")}.`);
    return 0;
  }
  for (const report of reports) {
    const detail = report.status === "stale" ? ` (${report.language}@${report.implementationVersion} conforms to ${report.conformsTo}, entry is ${report.entryVersion})` : "";
    console.log(`${report.status.padEnd(7)} ${report.id} ${report.language}${detail}`);
  }
  return 0;
}
