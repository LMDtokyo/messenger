import { ApiMethod } from "../../_components/api-method";

export function MethodsSection() {
  return (
    <section id="methods" className="scroll-mt-20 mb-16">
      <h2 className="text-xl font-bold text-text-primary mb-6 pb-3 border-b border-nova-smoke/30">
        Methods
      </h2>

      <h3 className="text-base font-semibold text-text-primary mb-4">
        Bot Management
      </h3>

      <ApiMethod
        method="POST"
        path="/v1/bot/register"
        auth="User"
        description="Register a new bot. Returns bot info and a unique bot token. Store the token securely — it cannot be retrieved later."
        requestBody={`{
  "displayName": "MyBot",
  "description": "A helpful assistant bot"
}`}
        responseBody={`{
  "bot": {
    "botId": "mybot_bot",
    "ownerId": "a1b2c3...",
    "displayName": "MyBot",
    "description": "A helpful assistant bot",
    "avatarUrl": "",
    "createdAt": 1707580800000,
    "active": true
  },
  "botToken": "nb_live_..."
}`}
      />

      <ApiMethod
        method="GET"
        path="/v1/bot/list"
        auth="User"
        description="List all bots owned by the authenticated user."
        responseBody={`{
  "bots": [
    {
      "botId": "mybot_bot",
      "displayName": "MyBot",
      "active": true,
      ...
    }
  ]
}`}
      />

      <ApiMethod
        method="GET"
        path="/v1/bot/{botId}"
        auth="User"
        description="Get detailed information about a specific bot."
        responseBody={`{
  "bot": {
    "botId": "mybot_bot",
    "ownerId": "a1b2c3...",
    "displayName": "MyBot",
    "description": "A helpful assistant bot",
    "avatarUrl": "",
    "createdAt": 1707580800000,
    "active": true
  }
}`}
      />

      <ApiMethod
        method="POST"
        path="/v1/bot/revoke"
        auth="User"
        description="Revoke a bot token and deactivate the bot. This action is irreversible."
        requestBody={`{
  "botId": "mybot_bot"
}`}
        responseBody={`{
  "status": "ok"
}`}
      />

      <h3 className="text-base font-semibold text-text-primary mb-4 mt-10">
        Messaging
      </h3>

      <ApiMethod
        method="POST"
        path="/v1/bot/send"
        auth="Bot"
        description="Send a message from the bot to a user. Supports text and inline buttons."
        requestBody={`{
  "botToken": "nb_live_...",
  "recipientFingerprint": "a1b2c3...",
  "content": "Hello! Choose an option:",
  "contentType": 1
}`}
        responseBody={`{
  "messageId": "msg_abc123",
  "timestamp": 1707580800000
}`}
      />

      <ApiMethod
        method="POST"
        path="/v1/bot/conversation/start"
        auth="User"
        description="Start a conversation with a bot. Creates the chat if it doesn't exist and triggers the bot's /start handler."
        requestBody={`{
  "botId": "mybot_bot"
}`}
        responseBody={`{
  "status": "ok"
}`}
      />

      <ApiMethod
        method="POST"
        path="/v1/bot/user-message"
        auth="User"
        description="Send a message from a user to a bot. The bot may return a synchronous reply."
        requestBody={`{
  "botId": "mybot_bot",
  "content": "/help"
}`}
        responseBody={`{
  "messageId": "msg_def456",
  "timestamp": 1707580800000,
  "botReply": {
    "content": "Available commands:\\n/start — Begin\\n/help — Show help",
    "inlineButtons": [
      { "text": "Getting Started", "callbackData": "help_start" }
    ]
  }
}`}
      />
      <h3 className="text-base font-semibold text-text-primary mb-4 mt-10">
        Callbacks
      </h3>

      <ApiMethod
        method="POST"
        path="/v1/bot/callback"
        auth="User"
        description="Send a callback when the user presses an inline button. The bot receives a BotUpdate with type CALLBACK."
        requestBody={`{
  "botId": "mybot_bot",
  "messageId": "msg_abc123",
  "callbackData": "help_start"
}`}
        responseBody={`{
  "callbackId": "cb_xyz789",
  "timestamp": 1707580800000
}`}
      />

      <h3 className="text-base font-semibold text-text-primary mb-4 mt-10">
        Media
      </h3>

      <ApiMethod
        method="POST"
        path="/v1/bot/sendMedia"
        auth="Bot"
        description="Request a presigned upload URL for sending media to a user. After uploading the file, call confirmMedia to finalize."
        requestBody={`{
  "botToken": "nb_live_...",
  "recipientFingerprint": "a1b2c3...",
  "sizeBytes": 1048576,
  "contentType": "image/png",
  "caption": "Screenshot"
}`}
        responseBody={`{
  "mediaId": "med_abc123",
  "uploadUrl": "https://minio.nova.internal/..."
}`}
      />

      <ApiMethod
        method="POST"
        path="/v1/bot/confirmMedia"
        auth="Bot"
        description="Confirm that a media file has been uploaded. Returns the message ID and a download URL for the recipient."
        requestBody={`{
  "botToken": "nb_live_...",
  "mediaId": "med_abc123"
}`}
        responseBody={`{
  "messageId": "msg_med456",
  "timestamp": 1707580800000,
  "downloadUrl": "https://minio.nova.internal/..."
}`}
      />

      <h3 className="text-base font-semibold text-text-primary mb-4 mt-10">
        Commands
      </h3>

      <ApiMethod
        method="POST"
        path="/v1/bot/setMyCommands"
        auth="Bot"
        description="Set the list of commands for the bot. Up to 30 commands, each must start with /. Replaces any previously set commands."
        requestBody={`{
  "botToken": "nb_live_...",
  "commands": [
    { "command": "/start", "description": "Begin interaction" },
    { "command": "/help", "description": "Show available commands" },
    { "command": "/settings", "description": "Bot settings" }
  ]
}`}
        responseBody={`{
  "status": "ok"
}`}
      />

      <ApiMethod
        method="GET"
        path="/v1/bot/{botId}/commands"
        auth="Public"
        description="Get the list of commands registered for a bot. Used by the frontend to populate the command menu."
        responseBody={`{
  "commands": [
    { "command": "/start", "description": "Begin interaction" },
    { "command": "/help", "description": "Show available commands" }
  ]
}`}
      />
    </section>
  );
}
