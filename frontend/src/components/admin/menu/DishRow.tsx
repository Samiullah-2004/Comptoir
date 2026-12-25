import { memo } from 'react'
import { formatPKR } from '../../../lib/pricing'
import type { MenuItem } from '../../../types'
import DishPhoto from '../../DishPhoto'
import { DishTraits } from '../../home/DishCard'
import { PencilIcon } from '../../icons'
import Switch from '../Switch'

interface Props {
  dish: MenuItem
  categoryId: string
  onAvailable: (dish: MenuItem, available: boolean) => void
  onEdit: (dish: MenuItem, categoryId: string) => void
}

const DishRow = memo(function DishRow({ dish, categoryId, onAvailable, onEdit }: Props) {
  const { available } = dish
  return (
    <li className="flex items-center gap-3 border-b border-border py-3 sm:gap-4">
      <div className="w-14 shrink-0 sm:w-16"><DishPhoto url={dish.imageUrl} alt="" size={64} className="rounded-[14px]" imgClassName={available ? '' : 'opacity-50 grayscale'} /></div>
      <div className="min-w-0 flex-1">
        <h3 className={`break-words font-bold leading-tight sm:text-[17px] ${available ? '' : 'text-text-secondary'}`}>{dish.name}</h3>
        <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <span className="font-semibold text-accent-fg">{formatPKR(dish.price)}</span>
          <DishTraits dish={dish} />
          {dish.featured && <span className="text-sm font-semibold text-text-secondary">Featured</span>}
        </p>
      </div>
      <Switch
        checked={available} onChange={(next) => onAvailable(dish, next)} label={`${dish.name} is available`}
        className="shrink-0 flex-col-reverse justify-center gap-1! px-1 sm:flex-row sm:gap-2.5!"
      >
        <span className={`text-[13px] font-bold leading-none sm:w-[4.5rem] sm:text-right sm:text-[15px] ${available ? 'text-success' : 'text-text'}`}>{available ? 'Available' : 'Sold out'}</span>
      </Switch>
      <button type="button" onClick={() => onEdit(dish, categoryId)} aria-label={`Edit ${dish.name}`} className="flex h-11 w-11 shrink-0 items-center justify-center gap-2 rounded-full font-bold hover:bg-raised sm:w-auto sm:bg-raised sm:px-4 sm:hover:bg-border">
        <PencilIcon /><span className="max-sm:hidden">Edit</span>
      </button>
    </li>
  )
})

export default DishRow
