import { addUsage, runAdd } from "./commands/add.ts";
import { buildUsage, runBuild } from "./commands/build.ts";
import { outdatedUsage, runOutdated } from "./commands/outdated.ts";
import { portsUsage, runPorts } from "./commands/ports.ts";
import { proposeUsage, runPropose } from "./commands/propose.ts";
import { runSearch, searchUsage } from "./commands/search.ts";
import { runShow, showUsage } from "./commands/show.ts";
import { runTest, testUsage } from "./commands/test.ts";

const commands: Record<string, { run: (argumentList: string[]) => number; usage: string }> = {
  search: { run: runSearch, usage: searchUsage },
  show: { run: runShow, usage: showUsage },
  add: { run: runAdd, usage: addUsage },
  outdated: { run: runOutdated, usage: outdatedUsage },
  propose: { run: runPropose, usage: proposeUsage },
  test: { run: runTest, usage: testUsage },
  ports: { run: runPorts, usage: portsUsage },
  build: { run: runBuild, usage: buildUsage },
};

function printHelp(): void {
  console.log("agua — aguifer reference library (Agentic Generic Utility Assistance)\n");
  console.log("Usage: agua <command> [options]\n");
  for (const { usage } of Object.values(commands)) {
    console.log(`${usage}\n`);
  }
}

/** Dispatches a command and returns the process exit code: 0 ok, 1 usage or not found, 2 validation failure. */
export async function runCli(argumentList: string[]): Promise<number> {
  const [commandName, ...commandArguments] = argumentList;

  if (commandName === undefined || commandName === "help" || commandName === "--help" || commandName === "-h") {
    printHelp();
    return commandName === undefined ? 1 : 0;
  }

  const command = commands[commandName];
  if (command === undefined) {
    console.error(`Unknown command "${commandName}".\n`);
    printHelp();
    return 1;
  }

  try {
    return command.run(commandArguments);
  } catch (error) {
    console.error(`agua ${commandName}: ${(error as Error).message}`);
    return 1;
  }
}
