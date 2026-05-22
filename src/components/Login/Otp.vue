<template>
  <div class="space-y-4">
    <div>
      <div class="text-lg font-semibold text-slate-900">Verify</div>
      <div class="text-sm text-slate-600">
        Enter the OTP sent to
        <span class="font-medium text-slate-900">{{ phone }}</span>
      </div>
    </div>
    <div class="mt-2 space-y-4">
      <ion-input-otp v-model="otp" size="medium" length="6" />
      <div class="flex items-center justify-between text-sm">
        <span class="text-slate-600">Didn't get a code?</span>
        <button
          type="button"
          class="font-medium"
          :class="resendSeconds > 0 ? 'text-slate-400 cursor-not-allowed' : 'text-primary'"
          :disabled="resendSeconds > 0"
          @click="onResend"
        >
          {{ resendSeconds > 0 ? `Resend in ${formatCountdown(resendSeconds)}` : 'Resend OTP' }}
        </button>
      </div>
      <ion-button expand="block" class="mt-1 markit-cta" @click="submitOtp">
        Submit
      </ion-button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { IonButton, IonInputOtp } from '@ionic/vue'
import { ref } from 'vue'

defineProps<{
  phone?: string
  resendSeconds?: number
}>()

const emit = defineEmits<{
  (e: 'submitClicked', payload: { otp: string }): void
  (e: 'resend'): void
}>()

const otp = ref('')

const submitOtp = () => {
  emit('submitClicked', { otp: otp.value })
}

const onResend = () => {
  emit('resend')
}

function formatCountdown(total: number): string {
  const m = Math.floor(total / 60)
  const s = total % 60
  return m > 0 ? `${m}:${String(s).padStart(2, '0')}` : `${s}s`
}
</script>
