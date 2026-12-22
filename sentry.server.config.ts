import * as Sentry from "@sentry/nextjs";
import { scrubSentryEvent } from "@/lib/telemetry-scrub";

Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  tracesSampleRate: 0.1,
  debug: false,
  beforeSend: scrubSentryEvent,
  beforeSendTransaction: scrubSentryEvent,
  beforeBreadcrumb: scrubSentryEvent,
  // Routes that catch a failure and serve fallback data only log it. Report those
  // logs, or an outage behind a fallback stays invisible.
  integrations: [Sentry.captureConsoleIntegration({ levels: ["error"] })],
});
