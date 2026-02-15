import { ApiMethod } from "../../_components/api-method";
import { CodeBlock } from "../../_components/code-block";

export function WebhooksSection() {
  return (
    <section id="webhooks" className="scroll-mt-20 mb-16">
      <h2 className="text-xl font-bold text-text-primary mb-6 pb-3 border-b border-nova-smoke/30">
        Webhooks
      </h2>

      <div className="text-sm text-text-secondary leading-relaxed mb-6">
        <p className="mb-4">
          Instead of polling for updates, you can register a webhook URL. Koto will send
          an HTTPS POST request to your URL whenever the bot receives a new message.
        </p>
      </div>

      <ApiMethod
        method="POST"
        path="/v1/bot/setWebhook"
        auth="Bot"
        description="Set or update the webhook URL for receiving updates. The URL must use HTTPS. Pass an empty URL to disable the webhook."
        requestBody={`{
  "botToken": "nb_live_...",
  "url": "https://example.com/webhook/nova",
  "secret": "my_webhook_secret"
}`}
        responseBody={`{
  "status": "ok"
}`}
      />

      <div className="surface rounded-lg border border-nova-smoke/30 p-4 sm:p-5 mb-6">
        <h3 className="text-sm font-semibold text-text-primary mb-3">Delivery format</h3>
        <p className="text-xs text-text-secondary mb-4">
          Each webhook delivery is an HTTPS POST with a JSON body containing the update:
        </p>
        <CodeBlock
          code={`{
  "updateId": "upd_abc123",
  "chatId": "chat_xyz",
  "senderFingerprint": "a1b2c3...",
  "content": "/start",
  "contentType": 2,
  "timestamp": 1707580800000
}`}
          title="Webhook Payload"
          language="JSON"
        />
      </div>

      <div className="surface rounded-lg border border-nova-smoke/30 p-4 sm:p-5 mb-6">
        <h3 className="text-sm font-semibold text-text-primary mb-3">Signature verification</h3>
        <p className="text-xs text-text-secondary mb-4">
          If you provided a <code className="font-mono text-nova-cyan">secret</code> when setting the webhook,
          each request will include an <code className="font-mono text-nova-cyan">X-Koto-Signature</code> header
          with an HMAC-SHA256 hex digest of the request body.
        </p>
        <CodeBlock
          code={`const crypto = require("crypto");

function verifySignature(body, signature, secret) {
  const expected = crypto
    .createHmac("sha256", secret)
    .update(body)
    .digest("hex");
  return crypto.timingSafeEqual(
    Buffer.from(signature),
    Buffer.from(expected)
  );
}`}
          title="Verify Signature (Node.js)"
          language="JavaScript"
        />
      </div>

      <div className="surface rounded-lg border border-nova-smoke/30 p-4 sm:p-5">
        <h3 className="text-sm font-semibold text-text-primary mb-3">Retry policy</h3>
        <ul className="space-y-2 text-xs text-text-secondary">
          <li className="flex items-start gap-2">
            <span className="text-nova-cyan shrink-0">&#8250;</span>
            Your endpoint must respond with HTTP 200 within 5 seconds
          </li>
          <li className="flex items-start gap-2">
            <span className="text-nova-cyan shrink-0">&#8250;</span>
            Failed deliveries are retried 3 times with exponential backoff (5s, 15s, 45s)
          </li>
          <li className="flex items-start gap-2">
            <span className="text-nova-cyan shrink-0">&#8250;</span>
            After 3 failures, the webhook is marked inactive. Re-set to reactivate.
          </li>
        </ul>
      </div>
    </section>
  );
}
