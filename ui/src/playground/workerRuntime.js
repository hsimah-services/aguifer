// Loaded as text and placed at the top of the playground's Worker script, ahead of a call to startPlayground.
// Plain JavaScript because it never passes through a compiler.
function startPlayground(snippetModules, runExample) {
  const maximumOutputLines = 500;
  const maximumFailuresShown = 20;
  const maximumLineLength = 2000;
  const maximumItemsShown = 100;
  const maximumDepth = 6;

  const sendToFrame = self.postMessage.bind(self);
  let outputLineCount = 0;
  let failureCount = 0;

  function formatNested(value, ancestors) {
    if (typeof value === "string") return JSON.stringify(value);
    if (typeof value === "bigint") return `${value}n`;
    if (typeof value === "function") return `[Function ${value.name || "anonymous"}]`;
    if (typeof value !== "object" || value === null) return Object.is(value, -0) ? "-0" : String(value);
    if (value instanceof Error) return `${value.name}: ${value.message}`;
    if (value instanceof Date || value instanceof RegExp) return String(value);
    if (ancestors.includes(value)) return "[Circular]";
    if (ancestors.length >= maximumDepth) return "…";

    const format = (child) => formatNested(child, [...ancestors, value]);
    const list = (items, formatItem) => {
      const shown = items.slice(0, maximumItemsShown).map(formatItem);
      return [...shown, ...(items.length > shown.length ? [`… ${items.length - shown.length} more`] : [])].join(", ");
    };
    if (Array.isArray(value)) return `[${list(value, format)}]`;
    if (value instanceof Set) return `Set {${list([...value], format)}}`;
    if (value instanceof Map) return `Map {${list([...value], ([key, item]) => `${format(key)} => ${format(item)}`)}}`;
    const constructorName = Object.getPrototypeOf(value)?.constructor?.name ?? "";
    const prefix = constructorName === "" || constructorName === "Object" ? "" : `${constructorName} `;
    return `${prefix}{${list(Object.entries(value), ([key, item]) => `${JSON.stringify(key)}: ${format(item)}`)}}`;
  }

  function formatValue(value) {
    try {
      return typeof value === "string" ? value : formatNested(value, []);
    } catch {
      return "[value could not be displayed]";
    }
  }

  function sendOutput(level, values) {
    const text = values.map(formatValue).join(" ");
    sendToFrame({ kind: "output", level, text: text.length > maximumLineLength ? `${text.slice(0, maximumLineLength)}…` : text });
  }

  // Capped, because a loop that logs forever would otherwise flood the page with messages until the time limit.
  function writeOutput(level, values) {
    outputLineCount += 1;
    if (outputLineCount > maximumOutputLines) {
      if (outputLineCount === maximumOutputLines + 1) {
        sendOutput("warn", [`Only the first ${maximumOutputLines} lines are shown.`]);
      }
      return;
    }
    sendOutput(level, values);
  }

  // Counted apart from ordinary output, so an error after a lot of logging is still shown.
  function reportFailure(error) {
    failureCount += 1;
    if (failureCount > maximumFailuresShown) return;
    sendOutput("error", [error instanceof Error ? error : `Uncaught ${formatValue(error)}`]);
    sendToFrame({ kind: "failed" });
  }

  for (const level of ["log", "info", "debug", "warn", "error"]) {
    console[level] = (...values) => writeOutput(level, values);
  }
  self.addEventListener("unhandledrejection", (event) => {
    event.preventDefault();
    reportFailure(event.reason);
  });

  const loadedModules = new Map();
  function requireModule(specifier) {
    const matchingSpecifier = Object.keys(snippetModules).find((candidate) => candidate === specifier || candidate.replace(/\.tsx?$/, "") === specifier);
    if (matchingSpecifier === undefined) {
      throw new Error(`Cannot import "${specifier}". The playground only has ${Object.keys(snippetModules).join(", ")}.`);
    }
    if (!loadedModules.has(matchingSpecifier)) {
      const moduleExports = {};
      loadedModules.set(matchingSpecifier, moduleExports);
      snippetModules[matchingSpecifier](moduleExports, requireModule);
    }
    return loadedModules.get(matchingSpecifier);
  }

  runExample({}, requireModule).then(() => sendToFrame({ kind: "finished" }), reportFailure);
}
