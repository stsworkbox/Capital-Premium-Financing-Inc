import { ArrowLeftIcon, ArrowRightIcon } from '@heroicons/react/24/outline'
import { useApplication } from '@/context/ApplicationContext'
import { cn } from '@/lib/utils'

interface Props {
  onNext?: () => void          // override to trigger validation before advancing
  nextLabel?: string
  nextDisabled?: boolean
  loading?: boolean
  hidePrev?: boolean
  className?: string
}

export default function WizardNavButtons({
  onNext,
  nextLabel = 'Continue',
  nextDisabled = false,
  loading = false,
  hidePrev = false,
  className,
}: Props) {
  const { prevStep, nextStep, saveProgress } = useApplication()

  const handleNext = () => {
    if (onNext) {
      onNext()
    } else {
      nextStep()
    }
  }

  return (
    <div className={cn('flex items-center justify-between gap-4 pt-2', className)}>
      {/* Back */}
      {!hidePrev ? (
        <button
          type="button"
          onClick={prevStep}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border-2 border-gray-200 text-gray-600 font-semibold text-sm hover:border-brand-300 hover:text-brand-700 hover:bg-brand-50 transition-all duration-200"
        >
          <ArrowLeftIcon className="h-4 w-4" />
          Back
        </button>
      ) : (
        <div /> /* spacer */
      )}

      <div className="flex items-center gap-3">
        {/* Save & exit */}
        <button
          type="button"
          onClick={saveProgress}
          className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-medium text-gray-500 hover:text-brand-700 hover:bg-brand-50 transition-colors"
        >
          Save & Exit
        </button>

        {/* Continue */}
        <button
          type="button"
          onClick={handleNext}
          disabled={nextDisabled || loading}
          className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-brand-700 hover:bg-brand-800 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold text-sm shadow-premium transition-all duration-200"
        >
          {loading ? (
            <>
              <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
              </svg>
              Please wait…
            </>
          ) : (
            <>
              {nextLabel}
              <ArrowRightIcon className="h-4 w-4" />
            </>
          )}
        </button>
      </div>
    </div>
  )
}
