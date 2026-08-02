import {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  type ReactNode,
} from 'react'
import type { WizardFormData } from '@/types/application'
import { initialFormData } from '@/types/application'
import { loanService, wizardToPayload } from '@/services/loanService'

const STORAGE_KEY = 'cpf_loan_application_draft'
const APP_ID_KEY  = 'cpf_application_id'

interface ApplicationContextValue {
  currentStep: number
  formData: WizardFormData
  lastSaved: Date | null
  applicationId: string | null
  setStep: (step: number) => void
  nextStep: () => void
  prevStep: () => void
  updateStep1: (data: Partial<WizardFormData['step1']>) => void
  updateStep2: (data: Partial<WizardFormData['step2']>) => void
  updateStep3: (data: Partial<WizardFormData['step3']>) => void
  updateStep4: (data: Partial<WizardFormData['step4']>) => void
  updateStep5: (data: Partial<WizardFormData['step5']>) => void
  updateStep6: (data: Partial<WizardFormData['step6']>) => void
  updateStep7: (data: Partial<WizardFormData['step7']>) => void
  updateStep8: (data: Partial<WizardFormData['step8']>) => void
  updateStep9: (data: Partial<WizardFormData['step9']>) => void
  updateStep10: (data: Partial<WizardFormData['step10']>) => void
  saveProgress: () => void
  clearDraft: () => void
  hasDraft: boolean
  submitApplication: () => Promise<string>
}

const ApplicationContext = createContext<ApplicationContextValue | null>(null)

function loadDraft(): { step: number; data: WizardFormData } | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    return JSON.parse(raw) as { step: number; data: WizardFormData }
  } catch {
    return null
  }
}

function saveDraft(step: number, data: WizardFormData) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ step, data }))
  } catch {
    // storage unavailable — fail silently
  }
}

export function ApplicationProvider({ children }: { children: ReactNode }) {
  const draft = loadDraft()
  const [currentStep, setCurrentStep] = useState(draft?.step ?? 1)
  const [formData, setFormData] = useState<WizardFormData>(draft?.data ?? initialFormData)
  const [lastSaved, setLastSaved] = useState<Date | null>(draft ? new Date() : null)
  const [hasDraft, setHasDraft] = useState(!!draft)
  const [applicationId, setApplicationId] = useState<string | null>(
    localStorage.getItem(APP_ID_KEY)
  )

  // Autosave locally (debounced)
  useEffect(() => {
    const timer = setTimeout(() => {
      saveDraft(currentStep, formData)
      setLastSaved(new Date())
      setHasDraft(true)
    }, 800)
    return () => clearTimeout(timer)
  }, [currentStep, formData])

  const setStep = useCallback((step: number) => setCurrentStep(step), [])
  const nextStep = useCallback(() => setCurrentStep((s) => Math.min(s + 1, 12)), [])
  const prevStep = useCallback(() => setCurrentStep((s) => Math.max(s - 1, 1)), [])

  const updateStep1  = useCallback((data: Partial<WizardFormData['step1']>)  => { setFormData((f) => ({ ...f, step1:  { ...f.step1,  ...data } })) }, [])
  const updateStep2  = useCallback((data: Partial<WizardFormData['step2']>)  => { setFormData((f) => ({ ...f, step2:  { ...f.step2,  ...data } })) }, [])
  const updateStep3  = useCallback((data: Partial<WizardFormData['step3']>)  => { setFormData((f) => ({ ...f, step3:  { ...f.step3,  ...data } })) }, [])
  const updateStep4  = useCallback((data: Partial<WizardFormData['step4']>)  => { setFormData((f) => ({ ...f, step4:  { ...f.step4,  ...data } })) }, [])
  const updateStep5  = useCallback((data: Partial<WizardFormData['step5']>)  => { setFormData((f) => ({ ...f, step5:  { ...f.step5,  ...data } })) }, [])
  const updateStep6  = useCallback((data: Partial<WizardFormData['step6']>)  => { setFormData((f) => ({ ...f, step6:  { ...f.step6,  ...data } })) }, [])
  const updateStep7  = useCallback((data: Partial<WizardFormData['step7']>)  => { setFormData((f) => ({ ...f, step7:  { ...f.step7,  ...data } })) }, [])
  const updateStep8  = useCallback((data: Partial<WizardFormData['step8']>)  => { setFormData((f) => ({ ...f, step8:  { ...f.step8,  ...data } })) }, [])
  const updateStep9  = useCallback((data: Partial<WizardFormData['step9']>)  => { setFormData((f) => ({ ...f, step9:  { ...f.step9,  ...data } })) }, [])
  const updateStep10 = useCallback((data: Partial<WizardFormData['step10']>) => { setFormData((f) => ({ ...f, step10: { ...f.step10, ...data } })) }, [])

  // Save to backend and localStorage
  const saveProgress = useCallback(() => {
    saveDraft(currentStep, formData)
    setLastSaved(new Date())
    setHasDraft(true)
    // Best-effort backend save — don't block on it
    loanService.saveDraft(wizardToPayload(formData, applicationId))
      .then((app) => {
        setApplicationId(app.id)
        localStorage.setItem(APP_ID_KEY, app.id)
      })
      .catch(() => { /* offline — local save is enough */ })
  }, [currentStep, formData, applicationId])

  // Submit the completed application
  const submitApplication = useCallback(async (): Promise<string> => {
    // First persist latest data
    const app = await loanService.saveDraft(wizardToPayload(formData, applicationId))
    const submitted = await loanService.submitApplication(app.id)
    setApplicationId(submitted.id)
    localStorage.setItem(APP_ID_KEY, submitted.id)
    return submitted.reference
  }, [formData, applicationId])

  const clearDraft = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY)
    localStorage.removeItem(APP_ID_KEY)
    setFormData(initialFormData)
    setCurrentStep(1)
    setLastSaved(null)
    setHasDraft(false)
    setApplicationId(null)
  }, [])

  return (
    <ApplicationContext.Provider
      value={{
        currentStep,
        formData,
        lastSaved,
        applicationId,
        setStep,
        nextStep,
        prevStep,
        updateStep1,
        updateStep2,
        updateStep3,
        updateStep4,
        updateStep5,
        updateStep6,
        updateStep7,
        updateStep8,
        updateStep9,
        updateStep10,
        saveProgress,
        clearDraft,
        hasDraft,
        submitApplication,
      }}
    >
      {children}
    </ApplicationContext.Provider>
  )
}

export function useApplication() {
  const ctx = useContext(ApplicationContext)
  if (!ctx) throw new Error('useApplication must be used within ApplicationProvider')
  return ctx
}
