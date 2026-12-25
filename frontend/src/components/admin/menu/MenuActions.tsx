import { useState } from 'react'
import { useQuery } from '@apollo/client/react'
import { GET_CATEGORIES } from '../../../graphql/queries'
import type { Category } from '../../../types'
import { PlusIcon } from '../../icons'
import CategoriesSheet from './CategoriesSheet'
import DishEditor from './DishEditor'
import { editTarget, type EditTarget } from './editTarget'

/** The two buttons beside the page title, with the sheets they open. */
export default function MenuActions() {
  const { data } = useQuery<{ categories: Category[] }>(GET_CATEGORIES)
  const [adding, setAdding] = useState<EditTarget | null>(null)
  const [managing, setManaging] = useState(false)
  const categories = data?.categories ?? []
  return (
    <>
      <div className="flex gap-2">
        <button type="button" disabled={!data} onClick={() => setManaging(true)} className="btn btn-secondary px-5!">Categories</button>
        <button type="button" disabled={!data} onClick={() => setAdding(editTarget(null, ''))} className="btn btn-primary px-5!"><PlusIcon />Add dish</button>
      </div>
      <CategoriesSheet open={managing} onClose={() => setManaging(false)} categories={categories} />
      <DishEditor target={adding} categories={categories} onClose={() => setAdding(null)} />
    </>
  )
}
