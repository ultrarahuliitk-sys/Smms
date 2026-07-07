'use strict';

const APPS_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbx73ZOIG2fhTs2usY_yeJLNTEPybMxtIP_abn-zfCyWzTy7MDmccGfSyLOFBM33udX5/exec';
const DIAGNOSTIC_DURATION = 20000;
const LIVECHAT_LICENSE = 19123816;

let activeModal = null;
let lastFocusedElement = null;
let diagnosticTimer = null;

const focusableSelector = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

const leadModal = document.getElementById('leadModal');
const diagnosticModal = document.getElementById('diagnosticModal');
const leadForm = document.getElementById('leadForm');
const heroSearch = document.getElementById('heroSearch');
const printerSearch = document.getElementById('printerSearch');
const printerModel = document.getElementById('printerModel');
const phoneNumber = document.getElementById('phoneNumber');
const formStatus = document.getElementById('formStatus');
const progressBar = document.getElementById('progressBar');
const progressPercent = document.getElementById('progressPercent');
const scanScreen = document.getElementById('scanScreen');
const resultScreen = document.getElementById('resultScreen');
const restartButton = document.getElementById('restartButton');
const chatButton = document.getElementById('chatButton');
const steps = Array.from(document.querySelectorAll('#diagnosticSteps li'));

function loadLiveChat() {
  window.__lc = window.__lc || {};
  window.__lc.license = LIVECHAT_LICENSE;
  window.__lc.integration_name = 'manual_onboarding';
  window.__lc.product_name = 'livechat';

  const lc = document.createElement('script');
  lc.async = true;
  lc.src = 'https://cdn.livechatinc.com/tracking.js';
  document.head.appendChild(lc);
}

function openModal(modal) {
  lastFocusedElement = document.activeElement;
  activeModal = modal;
  modal.classList.add('is-open');
  modal.setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';
  const firstFocusable = modal.querySelector(focusableSelector);
  if (firstFocusable) firstFocusable.focus();
}

function closeModal(modal) {
  if (!modal || modal === diagnosticModal) return;
  modal.classList.remove('is-open');
  modal.setAttribute('aria-hidden', 'true');
  document.body.style.overflow = '';
  activeModal = null;
  if (lastFocusedElement) lastFocusedElement.focus();
}

function trapFocus(event) {
  if (!activeModal || event.key !== 'Tab') return;
  const focusable = Array.from(activeModal.querySelectorAll(focusableSelector));
  if (!focusable.length) return;
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

function setError(id, message) {
  document.getElementById(id).textContent = message;
}

function validateForm() {
  const data = new FormData(leadForm);
  const name = String(data.get('name') || '').trim();
  const phone = String(data.get('phone') || '').trim();
  const brand = String(data.get('brand') || '').trim();
  const model = String(data.get('model') || '').trim();
  let valid = true;

  setError('nameError', '');
  setError('phoneError', '');
  setError('brandError', '');
  setError('modelError', '');

  if (!name) { setError('nameError', 'Full name is required.'); valid = false; }
  if (!/^\d{10,15}$/.test(phone)) { setError('phoneError', 'Enter 10 to 15 digits only.'); valid = false; }
  if (!brand) { setError('brandError', 'Printer brand is required.'); valid = false; }
  if (!model) { setError('modelError', 'Printer model is required.'); valid = false; }

  return valid;
}

function resetDiagnostic() {
  clearInterval(diagnosticTimer);
  scanScreen.classList.remove('is-fading');
  scanScreen.hidden = false;
  resultScreen.hidden = true;
  progressBar.style.width = '0%';
  progressPercent.textContent = '0%';
  steps.forEach(step => step.className = '');
}

function updateSteps(percent) {
  const activeIndex = Math.min(steps.length - 1, Math.floor(percent / 20));
  steps.forEach((step, index) => {
    step.classList.toggle('is-done', index < activeIndex || percent === 100);
    step.classList.toggle('is-active', index === activeIndex && percent < 100);
  });
}

function startDiagnostic() {
  closeModal(leadModal);
  resetDiagnostic();
  diagnosticModal.classList.add('is-open');
  diagnosticModal.setAttribute('aria-hidden', 'false');
  activeModal = diagnosticModal;
  document.body.style.overflow = 'hidden';

  const started = Date.now();
  diagnosticTimer = setInterval(() => {
    const elapsed = Date.now() - started;
    const percent = Math.min(100, Math.round((elapsed / DIAGNOSTIC_DURATION) * 100));
    progressBar.style.width = `${percent}%`;
    progressPercent.textContent = `${percent}%`;
    updateSteps(percent);

    if (percent >= 100) {
      clearInterval(diagnosticTimer);
      setTimeout(showResults, 500);
    }
  }, 200);
}

function showResults() {
  scanScreen.classList.add('is-fading');
  setTimeout(() => {
    scanScreen.hidden = true;
    resultScreen.hidden = false;
    chatButton.focus();
  }, 430);
}

async function submitLead(event) {
  event.preventDefault();
  if (!validateForm()) return;

  const submitButton = leadForm.querySelector('button[type="submit"]');
  submitButton.disabled = true;
  formStatus.textContent = 'Submitting details securely...';

  const payload = new FormData(leadForm);
  payload.set('phone', phoneNumber.value.trim());
  payload.append('page', window.location.href);
  payload.append('userAgent', navigator.userAgent);
  payload.append('timestamp', new Date().toISOString());

  try {
    await fetch(APPS_SCRIPT_URL, { method: 'POST', mode: 'no-cors', body: payload });
    formStatus.textContent = 'Details received. Starting diagnosis...';
    setTimeout(startDiagnostic, 500);
  } catch (error) {
    formStatus.textContent = 'We could not submit the form. The diagnosis will still continue.';
    setTimeout(startDiagnostic, 900);
  } finally {
    submitButton.disabled = false;
  }
}

function openLiveChat() {
  if (window.LiveChatWidget && typeof window.LiveChatWidget.call === 'function') {
    window.LiveChatWidget.call('maximize');
    return;
  }
  const retry = setInterval(() => {
    if (window.LiveChatWidget && typeof window.LiveChatWidget.call === 'function') {
      clearInterval(retry);
      window.LiveChatWidget.call('maximize');
    }
  }, 250);
  setTimeout(() => clearInterval(retry), 5000);
}

document.querySelectorAll('.js-open-form').forEach(button => {
  button.addEventListener('click', () => openModal(leadModal));
});

document.querySelectorAll('[data-close-modal]').forEach(control => {
  control.addEventListener('click', () => closeModal(leadModal));
});

heroSearch.addEventListener('submit', event => {
  event.preventDefault();
  printerModel.value = printerSearch.value.trim();
  openModal(leadModal);
});

phoneNumber.addEventListener('input', () => {
  phoneNumber.value = phoneNumber.value.replace(/\D/g, '').slice(0, 15);
});

leadForm.addEventListener('submit', submitLead);
restartButton.addEventListener('click', startDiagnostic);
chatButton.addEventListener('click', openLiveChat);

document.addEventListener('keydown', event => {
  if (event.key === 'Escape') closeModal(activeModal);
  trapFocus(event);
});

loadLiveChat();
