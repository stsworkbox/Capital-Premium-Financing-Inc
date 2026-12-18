import { ArrowLeftIcon, ArrowRightIcon, BookmarkIcon } from '@heroicons/react/24/outline'
import { useApplication } from '@/context/ApplicationContext'
import { cn } from '@/lib/utils'

interface Props {
  onNext?: () => void
  nextLabel?: string
  nextDisabled?: boolean
  loading?: boolean
  hidePrev?: boolean
  className?: string
}

export default function WizardNavButtons({
  onNext, nextLabel = 'Continue', nextDisabled = false,
  loading = false, hidePrev = false, className,
}: Props) {
  const { prevStep, nextStep, saveProgress } = useApplication()

  return (
    <div className={cn('flex items-center justify-between gap-4 pt-2', className)}>
      {/* Back */}
      {!hidePrev ? (
        <button type="button" onClick={prevStep}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-gray-200 text-gray-600 text-sm font-semibold bg-white hover:bg-gray-50 hover:border-gray-300 transition-all duration-200 active:scale-[0.97]">
          <ArrowLeftIcon className="h-4 w-4"/>Back
        </button>
      ) : <div/>}

      <div className="flex items-center gap-3">
        {/* Save & exit */}
        <button type="button" onClick={saveProgress}
          className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-medium text-gray-500 hover:text-brand-950 hover:bg-gray-100 transition-colors">
          <BookmarkIcon className="h-4 w-4"/>Save & Exit
        </button>

        {/* Continue */}
        <button type="button" onClick={onNext ?? nextStep}
          disabled={nextDisabled || loading}
          className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-bold text-white disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 active:scale-[0.97] shadow-navy hover:shadow-navy-lg"
          style={{ background: loading || nextDisabled ? undefined : 'linear-gradient(135deg, #0f1f4d, #1e3a8a)', backgroundColor: loading || nextDisabled ? '#1e3a8a' : undefined }}>
          {loading ? (
            <>
              <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"/>
              </svg>
              Please wait…
            </>
          ) : (
            <>{nextLabel}<ArrowRightIcon className="h-4 w-4"/></>
          )}
        </button>
      </div>
    </div>
  )
}
