/** Prints only the message for expected errors; no stack trace noise in the terminal. */
export function runCli(main: () => Promise<void>): void {
  main().catch((error: unknown) => {
    console.error(`\nError: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  });
}

/** Sample questions recorded by `npm run record`, so `npm run search` works in demo mode. */
export const SAMPLE_QUESTIONS = [
  "Do we sell to companies under 50 employees?",
  "How much does the Growth plan cost?",
  "Can we sell to a crypto exchange in Malta?",
  "Which ERP systems are supported?",
  "What is the capital of France?",
];
