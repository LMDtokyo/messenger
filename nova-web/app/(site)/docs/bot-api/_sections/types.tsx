import { TypeTable } from "../../_components/type-table";

export function TypesSection() {
  return (
    <section id="types" className="scroll-mt-20 mb-16">
      <h2 className="text-xl font-bold text-text-primary mb-6 pb-3 border-b border-nova-smoke/30">
        Types
      </h2>

      <TypeTable
        name="BotInfo"
        fields={[
          { name: "botId", type: "string", description: "Unique bot identifier (ends with _bot)" },
          { name: "ownerId", type: "string", description: "Fingerprint of the bot owner" },
          { name: "displayName", type: "string", description: "Bot display name (3-32 characters)" },
          { name: "description", type: "string", description: "Bot description (up to 256 characters)" },
          { name: "avatarUrl", type: "string", description: "URL of bot avatar image" },
          { name: "createdAt", type: "number", description: "Unix timestamp of bot creation" },
          { name: "active", type: "boolean", description: "Whether the bot is active" },
        ]}
      />

      <TypeTable
        name="BotUpdate"
        fields={[
          { name: "updateId", type: "string", description: "Unique update identifier" },
          { name: "chatId", type: "string", description: "Chat where the message was sent" },
          { name: "senderFingerprint", type: "string", description: "Fingerprint of the user who sent the message" },
          { name: "content", type: "string", description: "Message text content" },
          { name: "contentType", type: "number", description: "Content type (1 = text, 2 = command)" },
          { name: "timestamp", type: "number", description: "Unix timestamp of the message" },
          { name: "type", type: "UpdateType", description: "Update type — MESSAGE or CALLBACK" },
          { name: "callbackData", type: "string", description: "Callback data from inline button (only for CALLBACK type)", optional: true },
          { name: "messageId", type: "string", description: "ID of the message containing the pressed button (only for CALLBACK type)", optional: true },
        ]}
      />

      <TypeTable
        name="UpdateType"
        fields={[
          { name: "MESSAGE", type: "0", description: "Regular text message from user" },
          { name: "CALLBACK", type: "1", description: "Inline button callback (contains callbackData and messageId)" },
        ]}
      />

      <TypeTable
        name="BotCommand"
        fields={[
          { name: "command", type: "string", description: "Command string starting with / (e.g. /help)" },
          { name: "description", type: "string", description: "Human-readable description of what the command does" },
        ]}
      />

      <TypeTable
        name="InlineButton"
        fields={[
          { name: "text", type: "string", description: "Button label shown to user" },
          { name: "callbackData", type: "string", description: "Data sent back to bot when button is pressed" },
        ]}
      />

      <TypeTable
        name="BotReply"
        fields={[
          { name: "content", type: "string", description: "Reply message text" },
          { name: "inlineButtons", type: "InlineButton[]", description: "Optional inline keyboard buttons", optional: true },
        ]}
      />

      <TypeTable
        name="Webhook"
        fields={[
          { name: "url", type: "string", description: "HTTPS URL to receive updates" },
          { name: "secret", type: "string", description: "HMAC-SHA256 secret for payload signature", optional: true },
          { name: "active", type: "boolean", description: "Whether webhook is currently active" },
        ]}
      />
    </section>
  );
}
