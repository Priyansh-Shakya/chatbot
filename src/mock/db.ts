import { buildSeed } from "./seed";

/** The one in-memory database shared by the mock handler and the mock stream. */
export const db = buildSeed();
