import { useRef } from 'react'
import DishPhoto from '../../DishPhoto'
import { CameraIcon, TrashIcon } from '../../icons'
import { PHOTO_TYPES, type PhotoUpload } from './usePhotoUpload'

export default function PhotoField({ photo }: { photo: PhotoUpload }) {
  const input = useRef<HTMLInputElement>(null)
  const pick = useRef<HTMLButtonElement>(null)
  return (
    <div role="group" id="dish-photo" tabIndex={-1} aria-labelledby="photo-label" aria-describedby={photo.error ? 'photo-error' : undefined} className="scroll-mt-4 rounded-[14px]">
      <p id="photo-label" className="mb-2 font-bold">Photo</p>
      <div className="flex items-center gap-4">
        <div className="relative w-28 shrink-0">
          <DishPhoto key={photo.shown} url={photo.shown} alt="" size={112} eager className="rounded-[20px]" />
          {photo.uploading && (
            <span className="absolute inset-0 flex items-center justify-center rounded-[20px] bg-black/55">
              <span className="h-9 w-9 animate-spin rounded-full border-4 border-cream/35 border-t-cream" />
            </span>
          )}
        </div>
        <div className="flex min-w-0 flex-wrap gap-2">
          <button ref={pick} type="button" onClick={() => input.current?.click()} className="btn btn-secondary px-5!"><CameraIcon />{photo.shown ? 'Replace' : 'Choose a photo'}</button>
          {photo.shown && <button type="button" onClick={photo.remove} aria-label="Remove the photo" className="icon-btn h-12 w-12 border-[1.5px] border-border"><TrashIcon /></button>}
          <input
            ref={input} type="file" accept={PHOTO_TYPES.join()} hidden aria-label="Photo file"
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (file) photo.choose(file)
              e.target.value = '' // so the same file can be picked again
            }}
          />
        </div>
      </div>
      <p role="status" className="mt-2 text-text-secondary">{photo.uploading ? 'Uploading the photo' : !photo.error && 'Square photos taken from above look best.'}</p>
      {photo.error && (
        <p id="photo-error" role="alert" className="mt-1 font-semibold text-tomato">{photo.error}</p>
      )}
      {photo.failed && (
        <div className="flex flex-wrap gap-x-5 font-bold text-accent-fg">
          <button type="button" onClick={photo.retry} className="min-h-11 underline underline-offset-4">Try again</button>
          <button type="button" onClick={() => { photo.drop(); pick.current?.focus() }} className="min-h-11 underline underline-offset-4">{photo.url ? 'Keep the current photo' : 'Go without a photo'}</button>
        </div>
      )}
    </div>
  )
}
