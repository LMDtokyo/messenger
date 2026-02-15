interface Field {
  name: string;
  type: string;
  description: string;
  optional?: boolean;
}

interface TypeTableProps {
  name: string;
  fields: Field[];
}

export function TypeTable({ name, fields }: TypeTableProps) {
  return (
    <div className="mb-6">
      <h4 className="text-sm font-semibold text-text-primary font-mono mb-3">
        {name}
      </h4>
      <div className="surface rounded-lg border border-nova-smoke/30 overflow-x-auto">
        <table className="w-full text-xs min-w-[480px]">
          <thead>
            <tr className="border-b border-nova-smoke/30 bg-nova-obsidian/50">
              <th className="text-left px-3 sm:px-4 py-2.5 text-text-secondary font-medium whitespace-nowrap">Field</th>
              <th className="text-left px-3 sm:px-4 py-2.5 text-text-secondary font-medium whitespace-nowrap">Type</th>
              <th className="text-left px-3 sm:px-4 py-2.5 text-text-secondary font-medium">Description</th>
            </tr>
          </thead>
          <tbody>
            {fields.map((f) => (
              <tr key={f.name} className="border-b border-nova-smoke/20 last:border-0">
                <td className="px-3 sm:px-4 py-2.5 font-mono text-nova-cyan whitespace-nowrap">
                  {f.name}
                  {f.optional && (
                    <span className="text-text-disabled ml-1">?</span>
                  )}
                </td>
                <td className="px-3 sm:px-4 py-2.5 font-mono text-nova-amber whitespace-nowrap">
                  {f.type}
                </td>
                <td className="px-3 sm:px-4 py-2.5 text-text-secondary">
                  {f.description}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
