import { useEffect, useRef, useState } from 'react'
import { uploadToCloudinary } from '../../../lib/cloudinary'

export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const MAX_MB = 10

interface Upload { file: File; preview: string; status: 'uploading' | 'failed' }

/** Uploads as soon as a photo is picked, so saving the dish never has to wait for it. */
export function usePhotoUpload(initial: string | null) {
  const [url, setUrl] = useState(initial)
  const [upload, setUpload] = useState<Upload | null>(null)
  const [rejected, setRejected] = useState('')
  const latest = useRef(0)
  const preview = upload?.preview

  useEffect(() => {
    if (preview) return () => URL.revokeObjectURL(preview)
  }, [preview])

  async function send(file: File, shown: string) {
    const attempt = ++latest.current
    setUpload({ file, preview: shown, status: 'uploading' })
    try {
      const saved = await uploadToCloudinary(file)
      // Another photo may have been picked in the meantime.
      if (attempt !== latest.current) return
      setUrl(saved)
      setUpload(null)
    } catch {
      if (attempt === latest.current) setUpload({ file, preview: shown, status: 'failed' })
    }
  }

  function choose(file: File) {
    if (!PHOTO_TYPES.includes(file.type)) return setRejected('That file is not a photo we can use. Choose a JPG, PNG or WebP.')
    if (file.size > MAX_MB * 1024 * 1024) return setRejected(`That photo is ${Math.ceil(file.size / 1024 / 1024)} MB. Choose one under ${MAX_MB} MB.`)
    setRejected('')
    void send(file, URL.createObjectURL(file))
  }

  /** Forgets the last pick and keeps the photo from before it. */
  function drop() {
    latest.current++
    setUpload(null)
    setRejected('')
  }

  function remove() {
    drop()
    setUrl(null)
  }

  return {
    /** The saved address. Null while there is no photo. */
    url,
    /** What to show right now, uploaded or not. */
    shown: upload?.preview ?? url,
    uploading: upload?.status === 'uploading',
    failed: upload?.status === 'failed',
    error: rejected || (upload?.status === 'failed' ? 'The photo did not upload. Check the connection and try again.' : ''),
    choose,
    retry: () => { if (upload) void send(upload.file, upload.preview) },
    drop,
    remove,
  }
}

export type PhotoUpload = ReturnType<typeof usePhotoUpload>
