export type Problem = {
  severity: "error" | "warning";
  /** Entry id, or a path when the problem predates a readable id. */
  location: string;
  message: string;
};

export function errorAt(location: string, message: string): Problem {
  return { severity: "error", location, message };
}

export function warningAt(location: string, message: string): Problem {
  return { severity: "warning", location, message };
}

export function formatProblem(problem: Problem): string {
  return `${problem.severity === "error" ? "error" : "warning"}: ${problem.location}: ${problem.message}`;
}

export function hasErrors(problems: readonly Problem[]): boolean {
  return problems.some((problem) => problem.severity === "error");
}
