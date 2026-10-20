import type { PortReport } from "../../../cli/src/core/ports.ts";

const statusLabels: Record<PortReport["status"], string> = {
  current: "current",
  stale: "stale",
  missing: "not ported",
  native: "native",
};

export function PortBadge({ status }: { status: PortReport["status"] }) {
  return <span className={`badge badge-${status}`}>{statusLabels[status]}</span>;
}

export function LanguageChips({ languages }: { languages: readonly string[] }) {
  return (
    <ul className="chips" aria-label="Implemented languages">
      {languages.map((language) => (
        <li key={language} className="chip">{language}</li>
      ))}
    </ul>
  );
}
