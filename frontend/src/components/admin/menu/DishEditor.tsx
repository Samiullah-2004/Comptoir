import { useState, type FormEvent, type ReactNode } from 'react'
import { useToast } from '../../../context/ToastContext'
import type { Category, MenuItem } from '../../../types'
import DishCard from '../../home/DishCard'
import Sheet from '../../Sheet'
import { ChiliIcon } from '../../icons'
import ConfirmSheet from '../ConfirmSheet'
import Switch from '../Switch'
import type { Problem } from '../staffError'
import { changedValues, checkDraft, DESCRIPTION_LIMIT, draftFrom, NAME_LIMIT, valuesFrom, type DishDraft, type DraftErrors } from './dishForm'
import type { EditTarget } from './editTarget'
import PhotoField from './PhotoField'
import { useAvailability, useDishEditing } from './useDishActions'
import { usePhotoUpload } from './usePhotoUpload'

const SPICE = ['Not spicy', 'Mild', 'Spicy', 'Very spicy']
const ignore = () => {}

interface Props {
  target: EditTarget | null
  categories: Category[]
  onClose: () => void
}

export default function DishEditor({ target, ...rest }: Props) {
  // Keep the last dish so the sheet has content while it slides away.
  const [last, setLast] = useState(target)
  if (target && target !== last) setLast(target)
  const shown = target ?? last
  return shown && <Editor key={shown.key} target={shown} open={!!target} {...rest} />
}

function Editor({ target, open, categories, onClose }: Props & { target: EditTarget; open: boolean }) {
  const { dish } = target
  const [initial] = useState(() => draftFrom(dish, target.categoryId))
  const [draft, setDraft] = useState(initial)
  const [errors, setErrors] = useState<DraftErrors>({})
  const [asking, setAsking] = useState<'discard' | 'delete' | null>(null)
  const [problem, setProblem] = useState<Problem | null>(null)
  const photo = usePhotoUpload(dish?.imageUrl ?? null)
  const { busy, add, save, remove } = useDishEditing()
  const setAvailable = useAvailability()
  const { toast } = useToast()

  const dirty = photo.shown !== (dish?.imageUrl ?? null) || (Object.keys(initial) as (keyof DishDraft)[]).some((k) => draft[k] !== initial[k])
  const values = valuesFrom(draft, dish, photo.url)
  const categoryName = categories.find((c) => c.id === draft.categoryId)?.name ?? ''

  function change(values: Partial<DishDraft>) {
    const next = { ...draft, ...values }
    setDraft(next)
    // Once a mistake has been pointed out, clear it the moment it is fixed.
    if (Object.keys(errors).length) setErrors(checkDraft(next, dish))
  }

  function requestClose() {
    if (dirty && !busy) setAsking('discard')
    else if (!busy) onClose()
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (busy || photo.uploading) return
    const found = checkDraft(draft, dish)
    setErrors(found)
    const first = photo.failed ? 'photo' : Object.keys(found)[0]
    if (first) {
      document.getElementById(`dish-${first}`)?.focus()
      return
    }
    const changes = dish && changedValues(valuesFrom(initial, dish, dish.imageUrl), values)
    if (changes && Object.keys(changes).length === 0) {
      onClose()
      return
    }
    const failure = await (dish && changes ? save(dish.id, changes) : add(values))
    if (failure) {
      toast(failure.message, { tone: 'error' })
      return
    }
    toast(dish ? 'Changes saved' : `${values.name} is on the menu`)
    onClose()
  }

  async function confirmDelete() {
    if (!dish) return
    const failure = await remove(dish.id)
    if (failure) {
      setProblem(failure)
      return
    }
    setAsking(null)
    onClose()
    toast(`${dish.name} is deleted`)
  }

  const refused = !!problem?.refused
  const preview: MenuItem = { ...values, id: 'preview', name: values.name || 'Dish name', price: values.price || 0, imageUrl: photo.shown, available: true }

  return (
    <>
      <Sheet
        open={open} onClose={requestClose} title={dish ? `Edit ${dish.name}` : 'Add a dish'} width="sm:max-w-[560px] lg:max-w-[880px]"
        footer={
          <div className="flex gap-3">
            <button type="button" onClick={requestClose} className="btn btn-secondary">Cancel</button>
            <button type="submit" form="dish-form" disabled={busy || photo.uploading} className="btn btn-primary flex-1">
              {photo.uploading ? 'Waiting for the photo' : busy ? 'Saving' : dish ? 'Save changes' : 'Add to the menu'}
            </button>
          </div>
        }
      >
        {/* relative: the visually hidden radios must scroll with the form, not stretch the sheet. */}
        <div className="relative grid gap-8 px-5 pb-8 sm:px-6 lg:grid-cols-[1fr_260px]">
          <form id="dish-form" noValidate onSubmit={submit} className="min-w-0 space-y-6">
            <PhotoField photo={photo} />

            <Field id="dish-name" label="Name" error={errors.name}>
              {(props) => <input {...props} value={draft.name} maxLength={NAME_LIMIT} autoComplete="off" onChange={(e) => change({ name: e.target.value })} className="input-field" />}
            </Field>

            <div className="grid gap-6 sm:grid-cols-2">
              <Field id="dish-price" label="Price in rupees" error={errors.price}>
                {(props) => <input {...props} value={draft.price} inputMode="numeric" autoComplete="off" onChange={(e) => change({ price: e.target.value })} className="input-field tabular-nums" />}
              </Field>
              <Field id="dish-categoryId" label="Category" error={errors.categoryId}>
                {(props) => (
                  <select {...props} value={draft.categoryId} onChange={(e) => change({ categoryId: e.target.value })} className="input-field">
                    <option value="" disabled>Choose a category</option>
                    {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                )}
              </Field>
            </div>

            <div>
              <div className="mb-2 flex items-baseline justify-between gap-3">
                <label htmlFor="dish-description" className="font-bold">Description</label>
                <span id="description-count" className="text-sm tabular-nums text-text-secondary">{draft.description.length} of {DESCRIPTION_LIMIT}</span>
              </div>
              <textarea
                id="dish-description" aria-describedby="description-count" rows={3} maxLength={DESCRIPTION_LIMIT} value={draft.description}
                onChange={(e) => change({ description: e.target.value })} placeholder="What is in it, in one or two short sentences" className="input-field resize-none"
              />
            </div>

            <fieldset>
              <legend className="mb-2 font-bold">Spice level</legend>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {SPICE.map((label, level) => (
                  <label key={label} className="relative flex h-12 cursor-pointer items-center justify-center gap-1 rounded-full border-[1.5px] border-border text-[15px] font-semibold transition-colors hover:border-accent-fg has-checked:border-accent has-checked:bg-accent has-checked:text-on-accent has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-accent-fg">
                    <input type="radio" name="spice" value={level} checked={draft.spiceLevel === level} onChange={() => change({ spiceLevel: level })} className="sr-only" />
                    {level > 0 && <ChiliIcon className="h-[18px] w-[18px]" />}{label}
                  </label>
                ))}
              </div>
            </fieldset>

            <div className="divide-y divide-border border-y border-border">
              <Switch checked={draft.vegetarian} onChange={(vegetarian) => change({ vegetarian })} label="Vegetarian" className="w-full justify-between rounded-none! py-3 text-left">
                <span className="min-w-0"><span className="block font-bold">Vegetarian</span><span className="block text-text-secondary">Shows a green leaf next to the price.</span></span>
              </Switch>
              <Switch checked={draft.featured} onChange={(featured) => change({ featured })} label="Featured" className="w-full justify-between rounded-none! py-3 text-left">
                <span className="min-w-0"><span className="block font-bold">Featured</span><span className="block text-text-secondary">Its photo stands for {categoryName || 'the category'} at the top of the menu.</span></span>
              </Switch>
            </div>

            {dish && <button type="button" onClick={() => { setProblem(null); setAsking('delete') }} className="min-h-11 font-bold text-tomato underline decoration-1 underline-offset-4">Delete this dish</button>}
          </form>

          <section aria-label="Preview">
            <div className="rounded-[24px] bg-bg p-5 lg:sticky lg:top-0">
              <p className="mb-4 font-bold">On the menu</p>
              <div inert className="mx-auto max-w-[220px]">
                <DishCard dish={preview} quantity={0} compact={/drink/i.test(categoryName)} onOpen={ignore} onAdd={ignore} onQuantity={ignore} />
              </div>
            </div>
          </section>
        </div>
      </Sheet>

      <ConfirmSheet
        open={asking === 'discard'} onClose={() => setAsking(null)} title="Leave without saving?" keepLabel="Keep editing" confirmLabel="Discard changes"
        onConfirm={() => { setAsking(null); onClose() }}
      >
        <p>Your changes to {draft.name.trim() || 'this dish'} will be lost.</p>
      </ConfirmSheet>

      {dish && (
        <ConfirmSheet
          open={asking === 'delete'} onClose={() => setAsking(null)} busy={busy} title={refused ? `${dish.name} can’t be deleted` : `Delete ${dish.name}?`} keepLabel={refused ? 'Close' : 'Keep it'}
          confirmLabel={!refused ? 'Delete the dish' : dish.available ? 'Mark it sold out' : undefined}
          onConfirm={!refused ? confirmDelete : () => { setAsking(null); onClose(); void setAvailable(dish, false) }}
        >
          {!refused && <p>It disappears from the menu for good. If you have only run out, mark it sold out instead.</p>}
          {problem && <p role="alert" className={refused ? '' : 'font-semibold text-tomato'}>{problem.message}</p>}
        </ConfirmSheet>
      )}
    </>
  )
}

interface FieldProps {
  id: string
  label: string
  error?: string
  children: (props: { id: string; 'aria-invalid': boolean; 'aria-describedby': string | undefined }) => ReactNode
}

function Field({ id, label, error, children }: FieldProps) {
  return (
    <div>
      <label htmlFor={id} className="mb-2 block font-bold">{label}</label>
      {children({ id, 'aria-invalid': !!error, 'aria-describedby': error ? `${id}-error` : undefined })}
      {error && <p id={`${id}-error`} className="mt-1.5 font-semibold text-tomato">{error}</p>}
    </div>
  )
}
