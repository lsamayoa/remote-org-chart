import { getRequestConfig } from "next-intl/server";
import messages from "../../messages/en.json";

declare module "next-intl" {
  /** Makes an unknown message key a type error. */
  interface AppConfig {
    Messages: typeof messages;
  }
}

/** One language for now. British formats put the day first with the month as a word, which reads the same everywhere. */
export default getRequestConfig(async () => ({ locale: "en-GB", timeZone: "UTC", messages }));
