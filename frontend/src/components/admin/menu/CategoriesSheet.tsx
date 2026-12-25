import { useRef, useState, type FormEvent } from 'react'
import { motion } from 'framer-motion'
import { useMutation } from '@apollo/client/react'
import { useToast } from '../../../context/ToastContext'
import { CREATE_CATEGORY, DELETE_CATEGORY, UPDATE_CATEGORY } from '../../../graphql/mutations'
import { SPRING } from '../../../lib/motion'
import type { Category } from '../../../types'
import Sheet from '../../Sheet'
import { ChevronIcon, PencilIcon, TrashIcon } from '../../icons'
import ConfirmSheet from '../ConfirmSheet'
import { problemFrom, staffError, type Problem } from '../staffError'
import { NAME_LIMIT } from './dishForm'
import { useRefreshMenu } from './useDishActions'

interface Props {
  open: boolean
  onClose: () => void
  categories: Category[]
}

const dishCount = ({ menuItems }: Category) => (menuItems.length === 0 ? 'No dishes' : menuItems.length === 1 ? '1 dish' : `${menuItems.length} dishes`)

export default function CategoriesSheet({ open, onClose, categories }: Props) {
  const [create] = useMutation<unknown, { name: string }>(CREATE_CATEGORY)
  const [update] = useMutation<unknown, { id: string; name?: string; sortOrder?: number }>(UPDATE_CATEGORY)
  const [destroy] = useMutation<unknown, { id: string }>(DELETE_CATEGORY)
  const refresh = useRefreshMenu()
  const { toast } = useToast()
  const [newName, setNewName] = useState('')
  const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null)
  const [deleting, setDeleting] = useState<Category | null>(null)
  const [problem, setProblem] = useState<Problem | null>(null)
  const [busy, setBusy] = useState(false)
  const { ordered, move, announcement } = useReorder(categories, (id, sortOrder) => update({ variables: { id, sortOrder } }))

  const refused = !!problem?.refused

  async function run(action: () => Promise<unknown>, onError = ({ message }: Problem) => toast(message, { tone: 'error' })) {
    setBusy(true)
    try {
      await action()
      await refresh()
      return true
    } catch (err) {
      onError(problemFrom(err))
      return false
    } finally {
      setBusy(false)
    }
  }

  async function add(e: FormEvent) {
    e.preventDefault()
    const name = newName.trim()
    if (!name || busy) return
    if (await run(() => create({ variables: { name } }))) {
      setNewName('')
      toast(`${name} added. Customers see it once it has a dish.`, { duration: 4500 })
    }
  }

  async function rename(e: FormEvent) {
    e.preventDefault()
    if (!renaming?.name.trim() || busy) return
    const { id, name } = renaming
    if (await run(() => update({ variables: { id, name: name.trim() } }))) setRenaming(null)
  }

  async function confirmDelete() {
    if (!deleting) return
    if (await run(() => destroy({ variables: { id: deleting.id } }), setProblem)) {
      toast(`${deleting.name} is deleted`)
      setDeleting(null)
    }
  }

  return (
    <>
      <Sheet open={open} onClose={onClose} title="Categories" width="sm:max-w-lg">
        <div className="relative px-5 pb-8 sm:px-6">
          <p className="text-text-secondary">The menu shows them in this order.</p>
          <p className="sr-only" aria-live="polite">{announcement}</p>
          <ul className="mt-2">
            {ordered.map((category, i) => (
              <motion.li key={category.id} layout="position" transition={SPRING} className="border-b border-border py-2">
                {renaming?.id === category.id ? (
                  <form onSubmit={rename} className="flex flex-wrap items-center gap-2 py-1">
                    <input
                      autoFocus aria-label={`New name for ${category.name}`} value={renaming.name} maxLength={NAME_LIMIT} className="input-field min-w-0 flex-1 basis-44"
                      onChange={(e) => setRenaming({ id: category.id, name: e.target.value })}
                      onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setRenaming(null) } }}
                    />
                    <button type="submit" disabled={busy || !renaming.name.trim()} className="btn btn-primary px-5!">Save</button>
                    <button type="button" onClick={() => setRenaming(null)} className="btn btn-secondary px-5!">Cancel</button>
                  </form>
                ) : (
                  <div className="flex items-center gap-1">
                    <div className="min-w-0 flex-1">
                      <h3 className="break-words font-bold leading-tight">{category.name}</h3>
                      <p className="text-sm text-text-secondary">{dishCount(category)}</p>
                    </div>
                    {/* aria-disabled, not disabled: reaching the end of the list must not drop the focus. */}
                    <button type="button" aria-disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move ${category.name} up`} className="icon-btn aria-disabled:opacity-30"><ChevronIcon className="-rotate-90" /></button>
                    <button type="button" aria-disabled={i === ordered.length - 1} onClick={() => move(i, 1)} aria-label={`Move ${category.name} down`} className="icon-btn aria-disabled:opacity-30"><ChevronIcon className="rotate-90" /></button>
                    <button type="button" onClick={() => setRenaming({ id: category.id, name: category.name })} aria-label={`Rename ${category.name}`} className="icon-btn"><PencilIcon /></button>
                    <button type="button" onClick={() => { setProblem(null); setDeleting(category) }} aria-label={`Delete ${category.name}`} className="icon-btn"><TrashIcon /></button>
                  </div>
                )}
              </motion.li>
            ))}
          </ul>
          <form onSubmit={add} className="mt-6">
            <label htmlFor="new-category" className="mb-2 block font-bold">New category</label>
            <div className="flex gap-2">
              <input id="new-category" value={newName} maxLength={NAME_LIMIT} autoComplete="off" onChange={(e) => setNewName(e.target.value)} className="input-field min-w-0 flex-1" />
              <button type="submit" disabled={busy || !newName.trim()} className="btn btn-primary">Add</button>
            </div>
          </form>
        </div>
      </Sheet>

      <ConfirmSheet
        open={!!deleting} onClose={() => setDeleting(null)} busy={busy} title={refused ? 'It can’t be deleted yet' : 'Delete this category?'}
        keepLabel={refused ? 'Close' : 'Keep it'} confirmLabel={refused ? undefined : 'Delete the category'} onConfirm={confirmDelete}
      >
        {!refused && <p>{deleting?.name} disappears from the menu for good.</p>}
        {problem && (refused
          ? <p role="alert">{problem.message}. Move its dishes to another category first, or delete them.</p>
          : <p role="alert" className="font-semibold text-tomato">{problem.message}</p>)}
      </ConfirmSheet>
    </>
  )
}

/**
 * Moves a row at once and saves behind it. Taps made while a save is under way
 * are picked up by the same loop, so ten quick taps never race each other.
 */
function useReorder(categories: Category[], saveOrder: (id: string, sortOrder: number) => Promise<unknown>) {
  const refresh = useRefreshMenu()
  const { toast } = useToast()
  const [order, setOrder] = useState<string[] | null>(null)
  const [announcement, setAnnouncement] = useState('')
  const wanted = useRef<string[]>([])
  const saving = useRef(false)

  const byId = new Map(categories.map((c) => [c.id, c]))
  const ordered = order ? order.flatMap((id) => byId.get(id) ?? []) : categories

  async function save() {
    if (saving.current) return
    saving.current = true
    const saved = new Map(categories.map((c) => [c.id, c.sortOrder]))
    try {
      for (let done = false; !done;) {
        const change = wanted.current.map((id, i) => ({ id, sortOrder: i + 1 })).find((c) => saved.get(c.id) !== c.sortOrder)
        if (change) {
          await saveOrder(change.id, change.sortOrder)
          saved.set(change.id, change.sortOrder)
        } else {
          await refresh()
          done = wanted.current.every((id, i) => saved.get(id) === i + 1)
        }
      }
    } catch (err) {
      toast(`The new order was not saved. ${staffError(err)}`, { tone: 'error' })
      await refresh()
    } finally {
      saving.current = false
      setOrder(null)
    }
  }

  function move(index: number, step: -1 | 1) {
    const to = index + step
    if (to < 0 || to >= ordered.length) return
    const next = ordered.map((c) => c.id)
    ;[next[index], next[to]] = [next[to], next[index]]
    wanted.current = next
    setOrder(next)
    setAnnouncement(`${ordered[index].name} is now ${to + 1} of ${next.length}`)
    void save()
  }

  return { ordered, move, announcement }
}
