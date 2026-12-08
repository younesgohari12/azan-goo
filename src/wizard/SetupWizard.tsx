import { useState } from 'react'
import '../styles/admin.css'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Check, MessageSquare, Sparkles } from 'lucide-react'
import { Badge, Button, useToast } from '../components/ui'
import { StepMessenger } from './StepMessenger'
import { StepBot } from './StepBot'
import { StepReceive } from './StepReceive'
import { StepStaff } from './StepStaff'
import { StepTest } from './StepTest'
import { initialWizardState, wizardSteps, type WizardState } from './types'
import { faNum } from '../lib/format'

const hints = [
  'برای ادامه، پیام‌رسان بله را انتخاب کنید.',
  'برای ادامه، توکن ربات را وارد و اتصال را تأیید کنید.',
  'برای ادامه، اتصال را با موفقیت بررسی کنید.',
  'برای ادامه، کد تأیید دریافتی در بله را وارد کنید.',
  'برای پایان راه‌اندازی، ابتدا یک پیام آزمایشی موفق بفرستید.',
]

export function SetupWizard() {
  const navigate = useNavigate()
  const { toast } = useToast()
  const [state, setState] = useState<WizardState>(initialWizardState)
  const [step, setStep] = useState(0)
  const [maxStep, setMaxStep] = useState(0)

  const readiness = [
    state.messenger !== null,
    state.bot !== null,
    state.receiveVerified,
    state.staffConnected,
    state.testSuccess,
  ]
  const canProceed = readiness[step]
  const isLast = step === wizardSteps.length - 1

  const goTo = (next: number) => {
    setStep(next)
    setMaxStep((prev) => Math.max(prev, next))
  }

  const finish = () => {
    toast({
      title: 'راه‌اندازی کامل شد',
      description: 'از این پس اعلان سفارش‌ها از طریق بله ارسال می‌شود.',
      tone: 'success',
    })
    navigate('/admin/overview')
  }

  return (
    <div className="wom-wizard">
      <header className="wom-wizard__top">
        <div className="wom-wizard__brand">
          <span className="wom-brandmark" aria-hidden="true">
            <MessageSquare />
          </span>
          <div>
            <div>راه‌اندازی افزونه</div>
            <div style={{ fontSize: 10.5, color: 'var(--wom-text-faint)', fontWeight: 400 }}>Woo Order Messenger</div>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Badge tone="neutral">نسخه ۱.۰.۰</Badge>
          <Button variant="ghost" size="sm" onClick={() => navigate('/admin/overview')}>
            خروج از راه‌اندازی
          </Button>
        </div>
      </header>

      <main className="wom-wizard__main">
        <div className="wom-stepper" role="list" aria-label="مراحل راه‌اندازی">
          {wizardSteps.map((label, index) => {
            const done = index < step || (readiness[index] && index !== step)
            const active = index === step
            return (
              <div
                key={label}
                role="listitem"
                className={`wom-step${active ? ' wom-step--active' : ''}${done ? ' wom-step--done' : ''}`}
              >
                {index > 0 && <span className="wom-step__line" aria-hidden="true" />}
                <button
                  type="button"
                  className="wom-step__dot"
                  style={{ cursor: index <= maxStep ? 'pointer' : 'default' }}
                  onClick={() => index <= maxStep && setStep(index)}
                  aria-current={active ? 'step' : undefined}
                  aria-label={`مرحله ${index + 1}: ${label}`}
                  disabled={index > maxStep}
                >
                  {done && !active ? <Check aria-hidden="true" /> : faNum(index + 1)}
                </button>
                <span className="wom-step__label">{label}</span>
              </div>
            )
          })}
        </div>

        <div className="wom-wizard__card">
          <div className="wom-wizard__head">
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
              <div>
                <div className="wom-wizard__title">
                  {step === 0 && 'کدام پیام‌رسان را فعال کنیم؟'}
                  {step === 1 && 'ربات را به افزونه متصل کنید'}
                  {step === 2 && 'پیام‌ها چطور دریافت شوند؟'}
                  {step === 3 && 'حساب مدیر را متصل کنید'}
                  {step === 4 && 'یک پیام آزمایشی بفرستید'}
                </div>
                <div className="wom-wizard__desc">
                  {step === 0 && 'در این نسخه، بله پشتیبانی می‌شود. پیام‌رسان‌های دیگر به‌زودی اضافه می‌شوند.'}
                  {step === 1 && 'توکن ربات را از BotFather بگیرید؛ کمتر از یک دقیقه زمان می‌برد.'}
                  {step === 2 && 'روش دریافت پیام را انتخاب کنید. گزینه پیشنهادی برای بیشتر فروشگاه‌ها مناسب است.'}
                  {step === 3 && 'اعلان سفارش‌ها به حساب بله مدیر فروشگاه ارسال می‌شود.'}
                  {step === 4 && 'با ارسال یک پیام واقعی، از درست بودن همه تنظیمات مطمئن شوید.'}
                </div>
              </div>
              <Badge tone="neutral">
                مرحله {faNum(step + 1)} از {faNum(wizardSteps.length)}
              </Badge>
            </div>
          </div>

          <div className="wom-wizard__body">
            {step === 0 && (
              <StepMessenger value={state.messenger} onChange={(messenger) => setState({ ...state, messenger })} />
            )}
            {step === 1 && (
              <StepBot
                apiTier={state.apiTier}
                onApiTierChange={(apiTier) => setState({ ...state, apiTier })}
                bot={state.bot}
                onConnected={(bot) => setState({ ...state, bot })}
              />
            )}
            {step === 2 && (
              <StepReceive
                mode={state.receiveMode}
                onModeChange={(receiveMode) => setState({ ...state, receiveMode, receiveVerified: false })}
                verified={state.receiveVerified}
                onVerified={() => setState({ ...state, receiveVerified: true })}
              />
            )}
            {step === 3 && (
              <StepStaff
                connected={state.staffConnected}
                onConnected={() => setState({ ...state, staffConnected: true })}
                botUsername={state.bot?.username ?? 'shop_sample_bot'}
              />
            )}
            {step === 4 && (
              <StepTest
                bot={state.bot}
                mode={state.receiveMode}
                staffConnected={state.staffConnected}
                onResult={(testSuccess) => setState((prev) => ({ ...prev, testSuccess }))}
              />
            )}
          </div>

          <div className="wom-wizard__foot">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Button variant="ghost" disabled={step === 0} onClick={() => setStep((s) => Math.max(0, s - 1))} icon={<ArrowRight aria-hidden="true" />}>
                مرحله قبل
              </Button>
              {!canProceed && <span className="wom-hint">{hints[step]}</span>}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              {isLast ? (
                <Button variant="primary" disabled={!state.testSuccess} onClick={finish} iconEnd={<Check aria-hidden="true" />}>
                  پایان راه‌اندازی
                </Button>
              ) : (
                <Button
                  variant="primary"
                  disabled={!canProceed}
                  onClick={() => goTo(step + 1)}
                  iconEnd={<ArrowLeft aria-hidden="true" />}
                >
                  ادامه
                </Button>
              )}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 18, fontSize: 11.5, color: 'var(--wom-text-faint)' }}>
          <Sparkles size={13} aria-hidden="true" />
          هر مرحله فقط پس از موفقیت واقعی فعال می‌شود؛ راه‌اندازی نیمه‌کاره تکمیل‌شده نمایش داده نمی‌شود.
        </div>
      </main>
    </div>
  )
}
