'use client'

interface Column<T> {
  header: string
  render: (row: T) => React.ReactNode
  align?: 'left' | 'right'
}

interface DataTableProps<T> {
  columns: Column<T>[]
  rows: T[]
  keyFn: (row: T, index: number) => string
}

export default function DataTable<T>({ columns, rows, keyFn }: DataTableProps<T>) {
  return (
    <div className="overflow-x-auto rounded-lg border border-neutral-200 bg-surface shadow-sm">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-neutral-200 bg-neutral-50">
            {columns.map((c) => (
              <th
                key={c.header}
                className={`px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-neutral-600 ${
                  c.align === 'right' ? 'text-right' : 'text-left'
                }`}
              >
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={keyFn(row, i)} className="border-b border-neutral-100 last:border-0 hover:bg-neutral-50">
              {columns.map((c) => (
                <td
                  key={c.header}
                  className={`px-4 py-2.5 text-neutral-900 ${c.align === 'right' ? 'text-right' : 'text-left'}`}
                >
                  {c.render(row)}
                </td>
              ))}
            </tr>
          ))}
          {rows.length === 0 && (
            <tr>
              <td colSpan={columns.length} className="px-4 py-8 text-center text-neutral-600">
                No data available
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  )
}
