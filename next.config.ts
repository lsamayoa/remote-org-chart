import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const config: NextConfig = { poweredByHeader: false, turbopack: { root: import.meta.dirname } };

export default createNextIntlPlugin()(config);
