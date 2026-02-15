export function ErrorsSection() {
  const errors = [
    { code: 400, name: "Bad Request", description: "Invalid request body or missing required fields" },
    { code: 401, name: "Unauthorized", description: "Missing or invalid authentication token" },
    { code: 403, name: "Forbidden", description: "You don't have permission for this action (e.g., revoking another user's bot)" },
    { code: 404, name: "Not Found", description: "Bot or resource not found" },
    { code: 409, name: "Conflict", description: "Resource already exists (e.g., duplicate bot ID)" },
    { code: 412, name: "Precondition Failed", description: "Bot is inactive or token has been revoked" },
    { code: 429, name: "Too Many Requests", description: "Rate limit exceeded. Retry after the period indicated in Retry-After header" },
    { code: 500, name: "Internal Server Error", description: "Unexpected server error. Contact support if persistent" },
  ];

  return (
    <section id="errors" className="scroll-mt-20 mb-16">
      <h2 className="text-xl font-bold text-text-primary mb-6 pb-3 border-b border-nova-smoke/30">
        Error Codes
      </h2>

      <div className="text-sm text-text-secondary leading-relaxed mb-6">
        <p>
          All error responses follow the same format:
        </p>
        <div className="surface rounded-lg border border-nova-smoke/30 p-4 mt-3 mb-6">
          <code className="text-xs font-mono text-text-secondary">
            {`{ "error": "description of what went wrong" }`}
          </code>
        </div>
      </div>

      <div className="surface rounded-lg border border-nova-smoke/30 overflow-x-auto">
        <table className="w-full text-xs min-w-[480px]">
          <thead>
            <tr className="border-b border-nova-smoke/30 bg-nova-obsidian/50">
              <th className="text-left px-3 sm:px-4 py-2.5 text-text-secondary font-medium w-16 sm:w-20">Code</th>
              <th className="text-left px-3 sm:px-4 py-2.5 text-text-secondary font-medium w-32 sm:w-40 whitespace-nowrap">Name</th>
              <th className="text-left px-3 sm:px-4 py-2.5 text-text-secondary font-medium">Description</th>
            </tr>
          </thead>
          <tbody>
            {errors.map((e) => (
              <tr key={e.code} className="border-b border-nova-smoke/20 last:border-0">
                <td className="px-3 sm:px-4 py-2.5 font-mono text-nova-amber font-bold">
                  {e.code}
                </td>
                <td className="px-3 sm:px-4 py-2.5 font-mono text-text-primary whitespace-nowrap">
                  {e.name}
                </td>
                <td className="px-3 sm:px-4 py-2.5 text-text-secondary">
                  {e.description}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
