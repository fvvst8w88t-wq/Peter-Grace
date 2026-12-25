import { useState } from 'react'
import { Heart } from 'lucide-react'

interface BrandLogoProps {
  className?: string
  imgClassName?: string
  alt?: string
}

/** Shows /logo.png from public/ and gracefully falls back to a heart mark if it fails to load. */
export default function BrandLogo({
  className = 'h-20 w-20',
  imgClassName = '',
  alt = 'Peter & Grace',
}: BrandLogoProps) {
  const [failed, setFailed] = useState(false)

  return (
    <div
      className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-[28px] bg-linear-to-br from-matcha-soft via-[var(--surface-3)] to-blush-soft ring-1 ring-line ${className}`}
    >
      {failed ? (
        <Heart
          role="img"
          aria-label={alt}
          className="h-1/2 w-1/2 text-rose"
          fill="currentColor"
          strokeWidth={1.2}
        />
      ) : (
        <img
          src="/logo.png"
          alt={alt}
          onError={() => setFailed(true)}
          className={`h-full w-full object-contain ${imgClassName}`}
          draggable={false}
        />
      )}
    </div>
  )
}
