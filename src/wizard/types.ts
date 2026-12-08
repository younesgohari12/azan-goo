import type { ApiTier, BotInfo, ReceiveMode } from '../data/types'

export interface WizardState {
  messenger: string | null
  apiTier: ApiTier
  bot: BotInfo | null
  receiveMode: ReceiveMode
  receiveVerified: boolean
  staffConnected: boolean
  testSuccess: boolean
}

export const initialWizardState: WizardState = {
  messenger: null,
  apiTier: 'business',
  bot: null,
  receiveMode: 'auto',
  receiveVerified: false,
  staffConnected: false,
  testSuccess: false,
}

export const wizardSteps = [
  'انتخاب پیام‌رسان',
  'اتصال ربات',
  'دریافت پیام',
  'اتصال مدیر',
  'ارسال آزمایشی',
]
