import { AnimatePresence } from 'framer-motion'
import { ApplicationProvider, useApplication } from '@/context/ApplicationContext'
import WizardShell from '@/components/application/WizardShell'
import Step1Welcome     from './Step1Welcome'
import Step2Personal    from './Step2Personal'
import Step3Address     from './Step3Address'
import Step4Employment  from './Step4Employment'
import Step5Income      from './Step5Income'
import Step6LoanDetails from './Step6LoanDetails'
import Step7Banking     from './Step7Banking'
import Step8References  from './Step8References'
import Step9IdentityVerification from './Step9IdentityVerification'
import Step10Documents  from './Step10Documents'
import Step11Review     from './Step11Review'
import Step12Submit     from './Step12Submit'

// ─── Router — picks the right step component ──────────────────────────────────
function WizardStepRouter() {
  const { currentStep } = useApplication()

  return (
    <AnimatePresence mode="wait">
      {currentStep === 1  && <Step1Welcome     key="s1" />}
      {currentStep === 2  && <Step2Personal    key="s2" />}
      {currentStep === 3  && <Step3Address     key="s3" />}
      {currentStep === 4  && <Step4Employment  key="s4" />}
      {currentStep === 5  && <Step5Income      key="s5" />}
      {currentStep === 6  && <Step6LoanDetails key="s6" />}
      {currentStep === 7  && <Step7Banking     key="s7" />}
      {currentStep === 8  && <Step8References  key="s8" />}
      {currentStep === 9  && <Step9IdentityVerification key="s9" />}
      {currentStep === 10 && <Step10Documents  key="s10" />}
      {currentStep === 11 && <Step11Review     key="s11" />}
      {currentStep === 12 && <Step12Submit     key="s12" />}
    </AnimatePresence>
  )
}

// ─── Wizard wrapped with context ─────────────────────────────────────────────
function WizardWithContext() {
  return (
    <WizardShell>
      <WizardStepRouter />
    </WizardShell>
  )
}

export default function LoanApplicationWizard() {
  return (
    <ApplicationProvider>
      <WizardWithContext />
    </ApplicationProvider>
  )
}
