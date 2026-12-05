import { useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'

interface PropertyImageLightboxProps {
  images: string[]
  initialIndex: number
  title: string
  onClose: () => void
}

export default function PropertyImageLightbox({ images, initialIndex, title, onClose }: PropertyImageLightboxProps) {
  const [activeIndex, setActiveIndex] = useState(initialIndex)

  useEffect(() => {
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
      if (images.length > 1 && event.key === 'ArrowLeft') {
        setActiveIndex(index => (index - 1 + images.length) % images.length)
      }
      if (images.length > 1 && event.key === 'ArrowRight') {
        setActiveIndex(index => (index + 1) % images.length)
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = previousOverflow
    }
  }, [images.length, onClose])

  if (images.length === 0) return null

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${title} image gallery`}
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/90 p-4"
      onClick={onClose}
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Close image"
        className="absolute right-4 top-4 z-10 rounded-full bg-white/10 p-2 text-white hover:bg-white/20"
      >
        <X size={24} />
      </button>
      {images.length > 1 && (
        <button
          type="button"
          onClick={event => {
            event.stopPropagation()
            setActiveIndex(index => (index - 1 + images.length) % images.length)
          }}
          aria-label="Previous image"
          className="absolute left-3 top-1/2 z-10 -translate-y-1/2 rounded-full bg-white/10 p-2 text-white hover:bg-white/20 md:left-6"
        >
          <ChevronLeft size={28} />
        </button>
      )}
      <img
        src={images[activeIndex]}
        alt={`${title} image ${activeIndex + 1}`}
        className="max-h-full max-w-full object-contain"
        onClick={event => event.stopPropagation()}
      />
      {images.length > 1 && (
        <>
          <button
            type="button"
            onClick={event => {
              event.stopPropagation()
              setActiveIndex(index => (index + 1) % images.length)
            }}
            aria-label="Next image"
            className="absolute right-3 top-1/2 z-10 -translate-y-1/2 rounded-full bg-white/10 p-2 text-white hover:bg-white/20 md:right-6"
          >
            <ChevronRight size={28} />
          </button>
          <span className="absolute bottom-4 rounded-full bg-black/60 px-3 py-1 text-sm text-white">
            {activeIndex + 1} / {images.length}
          </span>
        </>
      )}
    </div>
  )
}
