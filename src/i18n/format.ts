type PluralForms = Partial<Record<Intl.LDMLPluralRule, string>> & { other: string };

/** Everything that depends on a language's rules rather than its words. Uses only what browsers and Node provide. */
export function formatters(locale: string) {
  const numbers = new Intl.NumberFormat(locale);
  const plurals = new Intl.PluralRules(locale);
  const lists = new Intl.ListFormat(locale, { type: "unit", style: "short" });
  const names = new Intl.Collator(locale);
  // A fixed time zone, so the server and the browser show the same text.
  const times = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" });

  const number = (value: number) => numbers.format(value);
  return {
    number,
    /** Picks the form a language needs and puts the number in place of `#`. Some languages have up to six forms. */
    plural: (count: number, forms: PluralForms) => (forms[plurals.select(count)] ?? forms.other).replace("#", () => number(count)),
    list: (items: string[]) => lists.format(items),
    dateTime: (iso: string) => `${times.format(new Date(iso))} UTC`,
    compareNames: names.compare,
  };
}
