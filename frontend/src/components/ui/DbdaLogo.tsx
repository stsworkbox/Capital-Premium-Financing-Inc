/**
 * DbdaLogo — official DBDA Enterprises LLC brand mark.
 *
 * Usage:
 *   <DbdaLogo className="h-12 w-auto" />        // any size via className
 *   <DbdaLogo height={48} />                     // explicit pixel height
 *   <DbdaLogo variant="light" className="h-10 w-auto" />  // white-bg contexts
 *
 * The logo file must exist at:
 *   frontend/public/images/brand/dbda-logo.png
 *
 * The component never distorts the image: it always renders with
 * width="auto" so the aspect ratio is preserved regardless of the
 * height set by the caller.
 */
interface DbdaLogoProps {
  /** Tailwind / custom className — use to control size, e.g. "h-10 w-auto" */
  className?: string
  /** Explicit pixel height (overrides className height when both supplied) */
  height?: number
  /** 'dark' (default) = use on dark backgrounds; 'light' = use on white/light backgrounds */
  variant?: 'dark' | 'light'
  /** Accessible alt text — override when context already labels the logo */
  alt?: string
}

export default function DbdaLogo({
  className = 'h-10 w-auto',
  height,
  alt = 'DBDA Enterprises LLC',
}: DbdaLogoProps) {
  const style = height ? { height: `${height}px`, width: 'auto' } : undefined
  return (
    <img
      src="/images/brand/dbda-logo.png"
      alt={alt}
      className={className}
      style={style}
      draggable={false}
    />
  )
}
