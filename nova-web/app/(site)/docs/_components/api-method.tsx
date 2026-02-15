import { CodeBlock } from "./code-block";

interface ApiMethodProps {
  method: "GET" | "POST" | "PUT" | "DELETE";
  path: string;
  auth: "User" | "Bot" | "Public";
  description: string;
  requestBody?: string;
  responseBody?: string;
}

const METHOD_COLORS: Record<string, string> = {
  GET: "bg-nova-emerald/20 text-nova-emerald",
  POST: "bg-nova-cyan/20 text-nova-cyan",
  PUT: "bg-nova-amber/20 text-nova-amber",
  DELETE: "bg-nova-red/20 text-nova-red",
};

export function ApiMethod({
  method,
  path,
  auth,
  description,
  requestBody,
  responseBody,
}: ApiMethodProps) {
  return (
    <div className="surface rounded-lg border border-nova-smoke/30 p-4 sm:p-5 mb-6">
      <div className="flex flex-wrap items-center gap-2 sm:gap-3 mb-3">
        <span
          className={`px-2 py-0.5 rounded text-xs font-mono font-bold shrink-0 ${METHOD_COLORS[method]}`}
        >
          {method}
        </span>
        <code className="text-xs sm:text-sm font-mono text-text-primary break-all">{path}</code>
        <span className="px-2 py-0.5 rounded bg-nova-smoke/30 text-xs text-text-disabled shrink-0 sm:ml-auto">
          {auth} token
        </span>
      </div>

      <p className="text-sm text-text-secondary mb-4">{description}</p>

      {requestBody && (
        <CodeBlock code={requestBody} title="Request Body" language="JSON" />
      )}
      {responseBody && (
        <CodeBlock code={responseBody} title="Response" language="JSON" />
      )}
    </div>
  );
}
