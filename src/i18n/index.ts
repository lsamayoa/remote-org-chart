import { en } from "./en";

/** What every language must provide. A missing message is a type error. */
export type Messages = typeof en;

/** The language in use. To offer a choice, pick it here from the page address instead. */
export const t: Messages = en;
