import { z } from "zod";
import type { JsonGenerator, JsonRequest, Usage } from "./openai";

export interface ValidatedGeneration<T> {
  /** Undefined when every attempt failed validation. */
  data: T | undefined;
  attempts: number;
  validFirstTry: boolean;
  errors: string[];
  usage: Usage;
}

/**
 * Calls the model, parses JSON and validates with Zod. On failure, retries once with the
 * validation error appended, which usually fixes it. The number of attempts is recorded
 * so evals can report "JSON valid on first try".
 */
export async function generateValidated<S extends z.ZodType>(
  generate: JsonGenerator,
  request: JsonRequest & { schema: S },
  maxAttempts = 2,
): Promise<ValidatedGeneration<z.infer<S>>> {
  const errors: string[] = [];
  const usage: Usage = { input_tokens: 0, output_tokens: 0 };
  let user = request.user;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const result = await generate({ ...request, user });
    usage.input_tokens += result.usage.input_tokens;
    usage.output_tokens += result.usage.output_tokens;

    const error = validate(request.schema, result.text);
    if (error === undefined) {
      const data = request.schema.parse(JSON.parse(result.text)) as z.infer<S>;
      return { data, attempts: attempt, validFirstTry: attempt === 1, errors, usage };
    }
    errors.push(error);
    user = `${request.user}\n\nYour previous answer was invalid: ${error}\nReturn only JSON that matches the schema.`;
  }

  return { data: undefined, attempts: maxAttempts, validFirstTry: false, errors, usage };
}

/** Returns an error message, or undefined when the text is valid JSON matching the schema. */
function validate(schema: z.ZodType, text: string): string | undefined {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return `not valid JSON (${text.length === 0 ? "empty response" : `starts with ${JSON.stringify(text.slice(0, 40))}`})`;
  }
  const parsed = schema.safeParse(json);
  return parsed.success ? undefined : z.prettifyError(parsed.error).replace(/\s+/g, " ");
}
