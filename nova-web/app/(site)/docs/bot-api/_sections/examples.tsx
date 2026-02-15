"use client";

import { useState } from "react";
import { CodeBlock } from "../../_components/code-block";

const CURL_EXAMPLE = `# Register a new bot
curl -X POST https://api.koto.run/v1/bot/register \\
  -H "Authorization: Bearer <user_jwt>" \\
  -H "Content-Type: application/json" \\
  -d '{"displayName": "MyBot", "description": "Test bot"}'

# Send a message
curl -X POST https://api.koto.run/v1/bot/send \\
  -H "Content-Type: application/json" \\
  -d '{
    "botToken": "nb_live_...",
    "recipientFingerprint": "a1b2c3...",
    "content": "Hello from bot!",
    "contentType": 1
  }'

# Get updates (long-polling)
curl "https://api.koto.run/v1/bot/getUpdates?timeout=30" \\
  -H "Authorization: Bearer nb_live_..."`;

const JS_EXAMPLE = `const BOT_TOKEN = "nb_live_...";
const BASE = "https://api.koto.run/v1/bot";

async function sendMessage(recipientFp, text) {
  const res = await fetch(\`\${BASE}/send\`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      botToken: BOT_TOKEN,
      recipientFingerprint: recipientFp,
      content: text,
      contentType: 1,
    }),
  });
  return res.json();
}

async function pollUpdates() {
  let offset = 0;
  while (true) {
    const res = await fetch(
      \`\${BASE}/getUpdates?offset=\${offset}&timeout=30\`,
      { headers: { Authorization: \`Bearer \${BOT_TOKEN}\` } }
    );
    const { updates } = await res.json();
    for (const update of updates) {
      console.log(\`[\${update.chatId}] \${update.content}\`);
      await sendMessage(update.senderFingerprint, "Echo: " + update.content);
      offset = Math.max(offset, parseInt(update.updateId) + 1);
    }
  }
}

pollUpdates();`;

const PYTHON_EXAMPLE = `import requests
import time

BOT_TOKEN = "nb_live_..."
BASE = "https://api.koto.run/v1/bot"
HEADERS = {"Authorization": f"Bearer {BOT_TOKEN}"}

def send_message(recipient_fp: str, text: str):
    return requests.post(f"{BASE}/send", json={
        "botToken": BOT_TOKEN,
        "recipientFingerprint": recipient_fp,
        "content": text,
        "contentType": 1,
    }).json()

def poll_updates():
    offset = 0
    while True:
        resp = requests.get(
            f"{BASE}/getUpdates",
            params={"offset": offset, "timeout": 30},
            headers=HEADERS,
            timeout=35,
        ).json()
        for update in resp.get("updates", []):
            print(f"[{update['chatId']}] {update['content']}")
            send_message(update["senderFingerprint"], "Echo: " + update["content"])
            offset = max(offset, int(update["updateId"]) + 1)

poll_updates()`;

const TABS = [
  { id: "curl", label: "cURL", code: CURL_EXAMPLE, lang: "bash" },
  { id: "js", label: "JavaScript", code: JS_EXAMPLE, lang: "javascript" },
  { id: "python", label: "Python", code: PYTHON_EXAMPLE, lang: "python" },
] as const;

export function ExamplesSection() {
  const [activeTab, setActiveTab] = useState("curl");

  const current = TABS.find((t) => t.id === activeTab)!;

  return (
    <section id="examples" className="scroll-mt-20 mb-16">
      <h2 className="text-xl font-bold text-text-primary mb-6 pb-3 border-b border-nova-smoke/30">
        Examples
      </h2>

      <div className="flex gap-1 mb-4">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-3 py-1.5 rounded text-xs font-medium transition-colors ${
              activeTab === tab.id
                ? "bg-nova-cyan/20 text-nova-cyan"
                : "text-text-secondary hover:text-text-primary"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <CodeBlock code={current.code} title={current.label} language={current.lang} />
    </section>
  );
}
