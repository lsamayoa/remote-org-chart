import { NextIntlClientProvider, type Messages } from "next-intl";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import en from "../messages/en.json";

/** Draws a component with its text. A missing message or value fails the test. */
export const render = (view: ReactNode, messages: Messages = en) =>
  renderToStaticMarkup(
    <NextIntlClientProvider locale="en-GB" timeZone="UTC" messages={messages} onError={(error) => { throw error; }}>
      {view}
    </NextIntlClientProvider>,
  );
