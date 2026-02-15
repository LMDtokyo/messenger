export function OverviewSection() {
  return (
    <section id="overview" className="scroll-mt-20 mb-16">
      <h2 className="text-xl font-bold text-text-primary mb-6 pb-3 border-b border-nova-smoke/30">
        Overview
      </h2>

      <div className="space-y-6 text-sm text-text-secondary leading-relaxed">
        <p>
          Koto Bot API allows developers to build bots that interact with users inside
          Koto Messenger. Bots are identified by their <code className="text-nova-cyan font-mono text-xs">botId</code> and
          authenticated via <code className="text-nova-cyan font-mono text-xs">botToken</code>.
        </p>

        <div className="surface rounded-lg border border-nova-smoke/30 p-4 sm:p-5">
          <h3 className="text-sm font-semibold text-text-primary mb-3">Base URL</h3>
          <code className="text-xs font-mono text-nova-cyan bg-nova-obsidian/50 px-3 py-1.5 rounded block overflow-x-auto">
            https://api.koto.run/v1/bot
          </code>
        </div>

        <div className="surface rounded-lg border border-nova-smoke/30 p-4 sm:p-5">
          <h3 className="text-sm font-semibold text-text-primary mb-3">Authentication</h3>
          <p className="mb-4">
            There are two authentication contexts:
          </p>
          <div className="space-y-3">
            <div className="flex gap-3">
              <span className="px-2 py-0.5 rounded bg-nova-emerald/20 text-nova-emerald text-xs font-mono shrink-0">
                User token
              </span>
              <span className="text-xs">
                JWT obtained via Ed25519 challenge-response. Used for bot management
                (register, list, revoke) and starting conversations.
              </span>
            </div>
            <div className="flex gap-3">
              <span className="px-2 py-0.5 rounded bg-nova-cyan/20 text-nova-cyan text-xs font-mono shrink-0">
                Bot token
              </span>
              <span className="text-xs">
                Unique token returned on bot registration. Used for sending messages,
                receiving updates, and setting webhooks.
              </span>
            </div>
          </div>
        </div>

        <div className="surface rounded-lg border border-nova-smoke/30 p-4 sm:p-5">
          <h3 className="text-sm font-semibold text-text-primary mb-3">Request format</h3>
          <ul className="space-y-2 text-xs">
            <li className="flex items-start gap-2">
              <span className="text-nova-cyan shrink-0">&#8250;</span>
              All request bodies are JSON (<code className="font-mono">Content-Type: application/json</code>)
            </li>
            <li className="flex items-start gap-2">
              <span className="text-nova-cyan shrink-0">&#8250;</span>
              Authentication token is sent via <code className="font-mono">Authorization: Bearer &lt;token&gt;</code> header
            </li>
            <li className="flex items-start gap-2">
              <span className="text-nova-cyan shrink-0">&#8250;</span>
              All timestamps are Unix milliseconds
            </li>
            <li className="flex items-start gap-2">
              <span className="text-nova-cyan shrink-0">&#8250;</span>
              Requests pass through OHTTP relay — the server never sees client IP
            </li>
          </ul>
        </div>
      </div>
    </section>
  );
}
