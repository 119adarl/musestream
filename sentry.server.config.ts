/**
 * Sentry server-side configuration.
 * This file is loaded by the Sentry Next.js SDK on the server.
 */

import { initSentry } from "./src/lib/observability/sentry";

initSentry();
