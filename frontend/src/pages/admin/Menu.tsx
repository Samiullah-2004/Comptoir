import { useCallback, useDeferredValue, useMemo, useState, type ReactNode } from 'react'
import { useQuery } from '@apollo/client/react'
import AdminLayout from '../../components/admin/AdminLayout'
import DishEditor from '../../components/admin/menu/DishEditor'
import DishRow from '../../components/admin/menu/DishRow'
import { editTarget, type EditTarget } from '../../components/admin/menu/editTarget'
import MenuActions from '../../components/admin/menu/MenuActions'
import { useAvailability } from '../../components/admin/menu/useDishActions'
import { staffError } from '../../components/admin/staffError'
import { ErrorState, ListSkeleton, SlowLoadingHint } from '../../components/StatusViews'
import { PlusIcon, SearchIcon, XIcon } from '../../components/icons'
import { useAuth } from '../../context/AuthContext'
import { GET_CATEGORIES } from '../../graphql/queries'
import { useMediaQuery } from '../../hooks/useMediaQuery'
import { usePageTitle } from '../../hooks/usePageTitle'
import { useSocketEvent } from '../../hooks/useSocket'
import { searchMenu } from '../../lib/search'
import type { Category, MenuItem } from '../../types'

type Filter = 'all' | 'soldOut' | 'featured'

const NO_CATEGORIES: Category[] = []
const KEEP: Record<Filter, (dish: MenuItem) => boolean> = {
  all: () => true,
  soldOut: (dish) => !dish.available,
  featured: (dish) => dish.featured,
}

export default function AdminMenu() {
  const { user } = useAuth()
  const isAdmin = user?.role === 'ADMIN'
  usePageTitle('Manage the menu')
  // The list keeps its state to itself, so typing in search never re-renders the sticky header.
  return (
    <AdminLayout title="Menu" actions={isAdmin && <MenuActions />}>
      {isAdmin && <DishList />}
    </AdminLayout>
  )
}

function DishList() {
  const { data: current, previousData, loading, error, refetch } = useQuery<{ categories: Category[] }>(GET_CATEGORIES, { fetchPolicy: 'cache-and-network' })
  const data = current ?? previousData
  const [query, setQuery] = useState('')
  const deferredQuery = useDeferredValue(query)
  const [filter, setFilter] = useState<Filter>('all')
  const [editing, setEditing] = useState<EditTarget | null>(null)
  const setAvailable = useAvailability()
  const wide = useMediaQuery('(min-width: 768px)')
  const refresh = useCallback(() => { refetch().catch(() => { /* shown through `error` */ }) }, [refetch])
  useSocketEvent('menuUpdated', refresh)

  const categories = data?.categories ?? NO_CATEGORIES
  const dishes = useMemo(() => categories.flatMap((c) => c.menuItems), [categories])
  const count = { all: dishes.length, soldOut: dishes.filter(KEEP.soldOut).length, featured: dishes.filter(KEEP.featured).length }
  const plain = filter === 'all' && !deferredQuery.trim()
  const shown = useMemo(() => searchMenu(categories, deferredQuery)
    .map((c) => ({ ...c, menuItems: c.menuItems.filter(KEEP[filter]) }))
    // An empty category is only worth showing to someone looking at everything.
    .filter((c) => plain || c.menuItems.length > 0), [categories, deferredQuery, filter, plain])
  const shownCount = shown.reduce((n, c) => n + c.menuItems.length, 0)
  const edit = useCallback((dish: MenuItem | null, categoryId: string) => setEditing(editTarget(dish, categoryId)), [])

  if (!data) {
    return error && !loading
      ? <ErrorState title="The menu didn’t load" error={new Error(staffError(error))} onRetry={refresh} />
      : <><SlowLoadingHint /><ListSkeleton rows={8} className="h-20" /></>
  }

  const filters = (
    <div role="group" aria-label="Show" className="flex gap-1.5">
      <FilterButton on={filter === 'all'} onClick={() => setFilter('all')}>All</FilterButton>
      <FilterButton on={filter === 'soldOut'} onClick={() => setFilter('soldOut')}>Sold out <span className="tabular-nums">{count.soldOut}</span></FilterButton>
      <FilterButton on={filter === 'featured'} onClick={() => setFilter('featured')}>Featured <span className="tabular-nums">{count.featured}</span></FilterButton>
    </div>
  )

  return (
    <>
      <p className="-mt-4 mb-2 text-text-secondary">{count.all} {count.all === 1 ? 'dish' : 'dishes'}, {count.soldOut === 0 ? 'none' : count.soldOut} sold out</p>

      <div className="sticky top-16 z-20 -mx-4 flex h-16 items-center gap-4 bg-bg px-4 sm:-mx-6 sm:px-6">
        <div className="relative w-full md:w-80">
          <SearchIcon className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-text-secondary" />
          <input
            type="search" aria-label="Search dishes" placeholder="Search dishes" value={query} onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Escape') setQuery('') }}
            className="input-field rounded-full! pl-12! pr-12! [&::-webkit-search-cancel-button]:hidden"
          />
          {query && <button type="button" onClick={() => setQuery('')} aria-label="Clear the search" className="icon-btn absolute right-0.5 top-0.5"><XIcon className="h-4 w-4" /></button>}
        </div>
        {wide && filters}
      </div>
      {!wide && <div className="pb-1">{filters}</div>}
      <p className="sr-only" aria-live="polite">{plain ? '' : `${shownCount} ${shownCount === 1 ? 'dish' : 'dishes'} shown`}</p>

      {shown.length === 0 ? (
        <NothingShown
          text={deferredQuery.trim() ? `No dish matches “${deferredQuery.trim()}”${filter === 'all' ? '' : ' in this list'}.` : EMPTY[filter]}
          onReset={count.all > 0 ? () => { setQuery(''); setFilter('all') } : undefined}
        />
      ) : shown.map((category) => {
        const soldOut = category.menuItems.filter(KEEP.soldOut).length
        return (
          <section key={category.id} aria-labelledby={`dishes-${category.id}`} className="pb-8">
            <div className="sticky top-32 z-10 -mx-4 flex min-h-13 items-center gap-3 bg-bg px-4 sm:-mx-6 sm:px-6">
              <h2 id={`dishes-${category.id}`} className="min-w-0 truncate text-xl font-extrabold">{category.name}</h2>
              <p className="hidden shrink-0 text-text-secondary sm:block">{category.menuItems.length} {category.menuItems.length === 1 ? 'dish' : 'dishes'}{soldOut > 0 && filter !== 'soldOut' && `, ${soldOut} sold out`}</p>
              <span className="flex-1" />
              <button type="button" onClick={() => edit(null, category.id)} aria-label={`Add a dish to ${category.name}`} className="icon-btn"><PlusIcon /></button>
            </div>
            {category.menuItems.length === 0
              ? <p className="py-3 text-text-secondary">No dishes yet, so customers don’t see this category.</p>
              : (
                <ul className="grid gap-x-12 border-t border-border xl:grid-cols-2">
                  {category.menuItems.map((dish) => <DishRow key={dish.id} dish={dish} categoryId={category.id} onAvailable={setAvailable} onEdit={edit} />)}
                </ul>
              )}
          </section>
        )
      })}

      <DishEditor target={editing} categories={categories} onClose={() => setEditing(null)} />
    </>
  )
}

const EMPTY: Record<Filter, string> = {
  all: 'The menu is empty. Add a category first, then your dishes.',
  soldOut: 'Nothing is sold out. Every dish can be ordered.',
  featured: 'No dish is featured. Edit a dish to feature it.',
}

function FilterButton({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick} className={`flex h-11 items-center gap-1.5 whitespace-nowrap rounded-full px-4 text-[15px] font-semibold transition-colors ${on ? 'bg-accent text-on-accent' : 'bg-raised hover:bg-border'}`}>
      {children}
    </button>
  )
}

function NothingShown({ text, onReset }: { text: string; onReset?: () => void }) {
  return (
    <div className="py-20 text-center">
      <p className="mb-6 text-xl font-bold">{text}</p>
      {onReset && <button type="button" onClick={onReset} className="btn btn-primary">Show all dishes</button>}
    </div>
  )
}
