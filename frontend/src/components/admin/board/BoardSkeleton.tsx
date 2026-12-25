import { COLUMNS } from './flow'

export default function BoardSkeleton() {
  return (
    <div role="status" aria-label="Loading orders" className="grid gap-4 md:grid-cols-3 lg:gap-6">
      {COLUMNS.map(({ status }, i) => (
        <div key={status} className={i > 0 ? 'hidden md:block' : ''}>
          <div className="skeleton mb-5 h-8 w-32 rounded-full" />
          <div className="space-y-4">
            {Array.from({ length: 3 - i }, (_, n) => <div key={n} className="skeleton h-72 rounded-[20px]" />)}
          </div>
        </div>
      ))}
    </div>
  )
}
