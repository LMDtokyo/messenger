export function KotoFatherSection() {
  return (
    <section id="novafather" className="scroll-mt-20 mb-16">
      <h2 className="text-xl font-bold text-text-primary mb-6 pb-3 border-b border-nova-smoke/30">
        KotoFather
      </h2>

      <div className="text-sm text-text-secondary leading-relaxed space-y-4 mb-8">
        <p>
          <strong className="text-text-primary">KotoFather</strong> is a built-in system bot
          for managing your bots. Start a conversation with KotoFather in the messenger
          to create and manage bots interactively.
        </p>
      </div>

      <div className="surface rounded-lg border border-nova-smoke/30 p-4 sm:p-5 mb-6">
        <h3 className="text-sm font-semibold text-text-primary mb-4">Commands</h3>
        <div className="space-y-3">
          {[
            { cmd: "/newbot", desc: "Create a new bot. KotoFather will ask for a display name and generate a unique bot ID." },
            { cmd: "/mybots", desc: "List all your bots with their status and token info." },
            { cmd: "/revoke", desc: "Revoke a bot token. Select which bot to deactivate." },
            { cmd: "/help", desc: "Show available commands." },
          ].map((item) => (
            <div key={item.cmd} className="flex gap-3">
              <code className="text-xs font-mono text-nova-cyan shrink-0 w-20">
                {item.cmd}
              </code>
              <span className="text-xs text-text-secondary">{item.desc}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="surface rounded-lg border border-nova-smoke/30 p-4 sm:p-5 mb-6">
        <h3 className="text-sm font-semibold text-text-primary mb-4">Bot creation flow</h3>
        <ol className="space-y-3 text-xs text-text-secondary">
          <li className="flex items-start gap-3">
            <span className="text-nova-cyan font-mono shrink-0 w-5">1.</span>
            Send <code className="font-mono text-nova-cyan">/newbot</code> to KotoFather
          </li>
          <li className="flex items-start gap-3">
            <span className="text-nova-cyan font-mono shrink-0 w-5">2.</span>
            Enter a display name for your bot (3-32 characters)
          </li>
          <li className="flex items-start gap-3">
            <span className="text-nova-cyan font-mono shrink-0 w-5">3.</span>
            KotoFather generates a bot ID (lowercase, ending with <code className="font-mono">_bot</code>)
          </li>
          <li className="flex items-start gap-3">
            <span className="text-nova-cyan font-mono shrink-0 w-5">4.</span>
            You receive a bot token (<code className="font-mono">nb_live_...</code>) — store it securely
          </li>
          <li className="flex items-start gap-3">
            <span className="text-nova-cyan font-mono shrink-0 w-5">5.</span>
            Your bot is now active and can receive messages
          </li>
        </ol>
      </div>

      <div className="surface rounded-lg border border-nova-amber/30 bg-nova-amber/5 p-4 sm:p-5">
        <h3 className="text-sm font-semibold text-nova-amber mb-3">Bot ID rules</h3>
        <ul className="space-y-2 text-xs text-text-secondary">
          <li className="flex items-start gap-2">
            <span className="text-nova-amber shrink-0">&#8250;</span>
            Must end with <code className="font-mono">_bot</code>
          </li>
          <li className="flex items-start gap-2">
            <span className="text-nova-amber shrink-0">&#8250;</span>
            Lowercase alphanumeric and underscores only
          </li>
          <li className="flex items-start gap-2">
            <span className="text-nova-amber shrink-0">&#8250;</span>
            3-32 characters total (including <code className="font-mono">_bot</code> suffix)
          </li>
          <li className="flex items-start gap-2">
            <span className="text-nova-amber shrink-0">&#8250;</span>
            Must be globally unique across all Koto bots
          </li>
        </ul>
      </div>
    </section>
  );
}
