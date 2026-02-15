import { ApiMethod } from "../../_components/api-method";

export function GettingUpdatesSection() {
  return (
    <section id="getting-updates" className="scroll-mt-20 mb-16">
      <h2 className="text-xl font-bold text-text-primary mb-6 pb-3 border-b border-nova-smoke/30">
        Getting Updates
      </h2>

      <div className="text-sm text-text-secondary leading-relaxed mb-6">
        <p className="mb-4">
          If you prefer polling over webhooks, use the <code className="text-nova-cyan font-mono text-xs">getUpdates</code> method.
          This uses long-polling — the server holds the connection open until new updates arrive
          or the timeout expires.
        </p>
        <div className="surface rounded-lg border border-nova-smoke/30 p-4 sm:p-5 mb-6">
          <h3 className="text-sm font-semibold text-text-primary mb-3">Important</h3>
          <ul className="space-y-2 text-xs">
            <li className="flex items-start gap-2">
              <span className="text-nova-amber shrink-0">&#8250;</span>
              You cannot use getUpdates and webhooks at the same time
            </li>
            <li className="flex items-start gap-2">
              <span className="text-nova-amber shrink-0">&#8250;</span>
              Setting a webhook automatically disables getUpdates
            </li>
            <li className="flex items-start gap-2">
              <span className="text-nova-amber shrink-0">&#8250;</span>
              Set webhook to empty URL to switch back to getUpdates
            </li>
          </ul>
        </div>
      </div>

      <ApiMethod
        method="GET"
        path="/v1/bot/getUpdates?offset=0&limit=100&timeout=30"
        auth="Bot"
        description="Fetch new updates via long-polling. The server waits up to `timeout` seconds for new updates before returning an empty array."
        responseBody={`{
  "updates": [
    {
      "updateId": "upd_abc123",
      "chatId": "chat_xyz",
      "senderFingerprint": "a1b2c3...",
      "content": "Hello bot!",
      "contentType": 1,
      "timestamp": 1707580800000
    }
  ]
}`}
      />

      <div className="surface rounded-lg border border-nova-smoke/30 p-4 sm:p-5">
        <h3 className="text-sm font-semibold text-text-primary mb-3">Query parameters</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-xs min-w-[420px]">
            <thead>
              <tr className="border-b border-nova-smoke/30">
                <th className="text-left py-2 text-text-secondary font-medium">Parameter</th>
                <th className="text-left py-2 text-text-secondary font-medium">Type</th>
                <th className="text-left py-2 text-text-secondary font-medium">Default</th>
                <th className="text-left py-2 text-text-secondary font-medium">Description</th>
              </tr>
            </thead>
            <tbody className="text-text-secondary">
              <tr className="border-b border-nova-smoke/20">
                <td className="py-2 font-mono text-nova-cyan">offset</td>
                <td className="py-2 font-mono">number</td>
                <td className="py-2">0</td>
                <td className="py-2">Identifier of the first update to return</td>
              </tr>
              <tr className="border-b border-nova-smoke/20">
                <td className="py-2 font-mono text-nova-cyan">limit</td>
                <td className="py-2 font-mono">number</td>
                <td className="py-2">100</td>
                <td className="py-2">Max number of updates (1-100)</td>
              </tr>
              <tr>
                <td className="py-2 font-mono text-nova-cyan">timeout</td>
                <td className="py-2 font-mono">number</td>
                <td className="py-2">30</td>
                <td className="py-2">Long-polling timeout in seconds (0-60)</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
