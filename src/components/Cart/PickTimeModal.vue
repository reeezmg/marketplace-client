<script setup lang="ts">
import { ref, computed } from 'vue'
import { IonModal, IonButton, IonIcon } from '@ionic/vue'
import { flashOutline, calendarOutline, checkmark } from 'ionicons/icons'
import SelectSlot from '@/components/Cart/SelectSlot.vue'

defineProps({
  isOpen: Boolean,
})

const emit = defineEmits(['close', 'proceed'])

const selectedOption = ref('')
const selectedSlot = ref<Date | null>(null)
const isSelectSlotOpen = ref(false)

const openSelectSlot = () => {
  isSelectSlotOpen.value = true
}

const getSelectedSlot = (slot: Date) => {
  selectedSlot.value = slot
  emit('proceed', { type: 'later', slot })
  close()
}

const close = () => {
  isSelectSlotOpen.value = false
  selectedOption.value = ''
  emit('close')
}

const buttonText = computed(() => {
  if (!selectedOption.value) return 'Select an option'
  if (selectedOption.value === 'later') return 'Pick a slot'
  return 'Continue'
})

const buttonDisabled = computed(() => selectedOption.value === '')

function onAction() {
  if (selectedOption.value === 'instant') {
    emit('proceed', { type: 'instant', slot: new Date() })
    close()
  } else if (selectedOption.value === 'later') {
    openSelectSlot()
  }
}
</script>

<template>
  <IonModal
    :is-open="isOpen"
    @didDismiss="close"
    breakpoints="[0, 1]"
    initialBreakpoint="1"
    :handle-behavior="'cycle'"
    :can-dismiss="true"
    :backdrop-dismiss="true"
    show-backdrop
    swipe-to-close
  >
    <div v-if="!isSelectSlotOpen" class="pick-time-shell">
      <header class="pick-time-header">
        <h2 class="pick-time-title">When should we deliver?</h2>
        <p class="pick-time-subtitle">Choose how you'd like to receive your trial bag</p>
      </header>

      <div class="pick-time-options">
        <button
          type="button"
          class="pick-time-option"
          :class="{ 'is-active': selectedOption === 'instant' }"
          @click="selectedOption = 'instant'"
        >
          <span class="pick-time-icon">
            <IonIcon :icon="flashOutline" />
          </span>

          <span class="pick-time-body">
            <span class="pick-time-option-title">Instant delivery</span>
            <span class="pick-time-option-subtitle">Arrives in about 60 minutes</span>
            <span class="pick-time-meta">Available 9:30 AM – 8:00 PM</span>
          </span>

          <span class="pick-time-check" aria-hidden="true">
            <IonIcon :icon="checkmark" class="pick-time-check-icon" />
          </span>
        </button>

        <button
          type="button"
          class="pick-time-option"
          :class="{ 'is-active': selectedOption === 'later' }"
          @click="selectedOption = 'later'"
        >
          <span class="pick-time-icon">
            <IonIcon :icon="calendarOutline" />
          </span>

          <span class="pick-time-body">
            <span class="pick-time-option-title">Schedule for later</span>
            <span class="pick-time-option-subtitle">Pick your preferred day &amp; time</span>
          </span>

          <span class="pick-time-check" aria-hidden="true">
            <IonIcon :icon="checkmark" class="pick-time-check-icon" />
          </span>
        </button>
      </div>

      <div class="pick-time-action">
        <IonButton
          :disabled="buttonDisabled"
          expand="block"
          class="pick-time-button"
          @click="onAction"
        >
          {{ buttonText }}
        </IonButton>
      </div>
    </div>

    <SelectSlot v-else @confirm="getSelectedSlot" />
  </IonModal>
</template>

<style scoped>
ion-modal {
  --height: auto;
  --backdrop-opacity: 0.28;
}

ion-modal::part(content) {
  background: transparent;
  border-bottom-left-radius: 0;
  border-bottom-right-radius: 0;
}

ion-modal::part(handle) {
  width: 42px;
  height: 5px;
  border-radius: 999px;
  background: rgba(100, 116, 139, 0.35);
}

.pick-time-shell {
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.98) 0%, rgba(248, 250, 249, 0.96) 100%);
  border-top-left-radius: var(--markit-radius-xl);
  border-top-right-radius: var(--markit-radius-xl);
  border-bottom-left-radius: 0;
  border-bottom-right-radius: 0;
  border: 1px solid var(--markit-glass-border);
  border-bottom: 0;
  box-shadow:
    inset 0 1px 0 var(--markit-glass-highlight),
    0 -10px 32px rgba(15, 23, 42, 0.08);
  backdrop-filter: blur(22px) saturate(160%);
  -webkit-backdrop-filter: blur(22px) saturate(160%);
  color: var(--markit-text);
  padding: 20px 18px calc(var(--markit-bottom-inset) + 18px);
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.pick-time-header {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding-top: 4px;
}

.pick-time-title {
  font-size: 1.15rem;
  line-height: 1.3;
  font-weight: 800;
  color: var(--markit-text);
  margin: 0;
  letter-spacing: -0.1px;
}

.pick-time-subtitle {
  font-size: 0.86rem;
  line-height: 1.4;
  color: var(--markit-text-muted);
  margin: 0;
}

.pick-time-options {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.pick-time-option {
  display: flex;
  align-items: center;
  gap: 14px;
  width: 100%;
  text-align: left;
  padding: 14px;
  border: 1px solid var(--markit-border);
  border-radius: var(--markit-radius-lg);
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.98) 0%, rgba(248, 250, 249, 0.94) 100%);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.82),
    0 1px 2px rgba(15, 23, 42, 0.04);
  transition:
    border-color 0.2s ease,
    background 0.2s ease,
    box-shadow 0.2s ease,
    transform 0.2s ease;
  cursor: pointer;
  appearance: none;
  font: inherit;
  color: inherit;
}

.pick-time-option:active {
  transform: scale(0.995);
}

.pick-time-option.is-active {
  border-color: var(--ion-color-primary);
  background: linear-gradient(180deg, color-mix(in srgb, var(--ion-color-primary) 8%, #ffffff) 0%, #ffffff 100%);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.75),
    0 8px 20px rgba(83, 129, 108, 0.14);
}

.pick-time-icon {
  flex: 0 0 auto;
  width: 42px;
  height: 42px;
  border-radius: 14px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: color-mix(in srgb, var(--ion-color-primary) 10%, #ffffff);
  color: var(--ion-color-primary);
  font-size: 22px;
  transition: background 0.2s ease, color 0.2s ease;
}

.pick-time-option.is-active .pick-time-icon {
  background: color-mix(in srgb, var(--ion-color-primary) 18%, #ffffff);
}

.pick-time-body {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  flex: 1;
}

.pick-time-option-title {
  font-size: 0.98rem;
  font-weight: 700;
  color: var(--markit-text);
  line-height: 1.25;
}

.pick-time-option-subtitle {
  font-size: 0.84rem;
  line-height: 1.35;
  color: var(--markit-text-muted);
}

.pick-time-meta {
  font-size: 0.76rem;
  line-height: 1.3;
  color: var(--markit-text-muted);
  margin-top: 4px;
  opacity: 0.85;
}

.pick-time-check {
  flex: 0 0 auto;
  width: 22px;
  height: 22px;
  border-radius: 999px;
  border: 1.5px solid var(--markit-border-strong);
  background: #ffffff;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  transition: background 0.2s ease, border-color 0.2s ease;
}

.pick-time-check-icon {
  font-size: 14px;
  color: #ffffff;
  opacity: 0;
  transition: opacity 0.15s ease;
}

.pick-time-option.is-active .pick-time-check {
  background: var(--ion-color-primary);
  border-color: var(--ion-color-primary);
}

.pick-time-option.is-active .pick-time-check-icon {
  opacity: 1;
}

.pick-time-action {
  margin-top: 6px;
}

.pick-time-button {
  --background: var(--ion-color-primary);
  --background-hover: var(--ion-color-primary);
  --background-activated: var(--ion-color-primary);
  --color: #ffffff;
  --border-radius: var(--markit-btn-radius);
  --box-shadow: none;
  width: 100%;
  max-width: none;
  min-height: 50px;
  font-weight: 700;
  letter-spacing: 0.1px;
}

.pick-time-button::part(native) {
  width: 100%;
}

.pick-time-button[disabled] {
  --background: var(--markit-surface-muted);
  --color: var(--markit-text-muted);
  opacity: 1 !important;
}
</style>
