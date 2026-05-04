import {
  RecaptchaVerifier,
  signInWithPhoneNumber,
  type ConfirmationResult,
} from 'firebase/auth';
import { auth } from './firebase';

/**
 * Production-ready Firebase Phone OTP Service
 *
 * Uses invisible reCAPTCHA for a seamless UX. The reCAPTCHA widget is
 * rendered inside a container div (#recaptcha-container) that MUST exist
 * in the DOM at all times (placed in index.html, outside React root).
 */

let appVerifier: RecaptchaVerifier | null = null;
let confirmationResult: ConfirmationResult | null = null;
let isVerifierRendered = false;

/**
 * Safely clear and destroy the existing reCAPTCHA verifier.
 */
function clearVerifier(): void {
  if (appVerifier) {
    try {
      appVerifier.clear();
    } catch {
      // verifier might already be cleared
    }
    appVerifier = null;
  }
  isVerifierRendered = false;

  // Also clear any reCAPTCHA iframes/badges left behind in the container
  const container = document.getElementById('recaptcha-container');
  if (container) {
    container.innerHTML = '';
  }
}

/**
 * Initialize and render the invisible reCAPTCHA verifier.
 * Must be called before signInWithPhoneNumber.
 * The verifier is reused across calls if still valid.
 */
async function ensureRecaptchaVerifier(): Promise<RecaptchaVerifier> {
  // If we already have a rendered verifier, reuse it
  if (appVerifier && isVerifierRendered) {
    return appVerifier;
  }

  // Clear stale state first
  clearVerifier();

  // Create a fresh verifier
  appVerifier = new RecaptchaVerifier(auth, 'recaptcha-container', {
    size: 'invisible',
    callback: () => {
      // reCAPTCHA solved — signInWithPhoneNumber will proceed
    },
    'expired-callback': () => {
      console.warn('reCAPTCHA expired. Will recreate on next attempt.');
      isVerifierRendered = false;
    },
  });

  // CRITICAL: Explicitly render the reCAPTCHA widget before using it.
  // Without this, Firebase throws "reCAPTCHA verification failed".
  try {
    await appVerifier.render();
    isVerifierRendered = true;
  } catch (renderError) {
    console.error('reCAPTCHA render failed:', renderError);
    clearVerifier();
    throw new Error('Could not initialize verification. Please refresh the page and try again.');
  }

  return appVerifier;
}

/**
 * Send OTP to the given phone number.
 * @param phoneNumber Full E.164 phone number, e.g. "+919876543210"
 */
export async function sendOTP(phoneNumber: string): Promise<void> {
  try {
    const verifier = await ensureRecaptchaVerifier();
    confirmationResult = await signInWithPhoneNumber(auth, phoneNumber, verifier);
  } catch (error: unknown) {
    // On any failure, destroy the verifier so we get a clean slate next time
    clearVerifier();

    const firebaseError = error as { code?: string; message?: string };
    const code = firebaseError.code ?? '';

    // Map Firebase error codes to user-friendly messages
    if (code === 'auth/invalid-phone-number') {
      throw new Error('Invalid phone number. Please check and try again.');
    }
    if (code === 'auth/too-many-requests') {
      throw new Error('Too many attempts. Please wait a moment and try again.');
    }
    if (code === 'auth/quota-exceeded') {
      throw new Error('SMS quota exceeded. Please try again later.');
    }
    if (code === 'auth/captcha-check-failed') {
      throw new Error('Verification check failed. Please refresh the page and try again.');
    }
    if (code === 'auth/network-request-failed') {
      throw new Error('Network error. Please check your internet connection and try again.');
    }
    if (code === 'auth/app-not-authorized') {
      throw new Error('This app is not authorized for phone authentication. Please contact support.');
    }
    if (code === 'auth/missing-phone-number') {
      throw new Error('Phone number is required. Please enter your phone number.');
    }

    // If the error message already came from our render catch, re-throw as-is
    if (firebaseError.message?.includes('Could not initialize')) {
      throw error;
    }

    throw new Error(firebaseError.message ?? 'Failed to send OTP. Please try again.');
  }
}

/**
 * Verify the OTP entered by the user.
 * @param otp The 6-digit OTP code
 * @returns The Firebase User object on success
 */
export async function verifyOTP(otp: string) {
  if (!confirmationResult) {
    throw new Error('No OTP request found. Please request a new OTP.');
  }

  try {
    const result = await confirmationResult.confirm(otp);
    // Clear state after successful verification
    confirmationResult = null;
    clearVerifier();
    return result.user;
  } catch (error: unknown) {
    const firebaseError = error as { code?: string; message?: string };
    const code = firebaseError.code ?? '';

    if (code === 'auth/invalid-verification-code') {
      throw new Error('Invalid OTP. Please check the code and try again.');
    }
    if (code === 'auth/code-expired') {
      throw new Error('OTP has expired. Please request a new one.');
    }
    if (code === 'auth/session-expired') {
      // Clear everything so user can start fresh
      confirmationResult = null;
      clearVerifier();
      throw new Error('Session expired. Please request a new OTP.');
    }

    throw new Error(firebaseError.message ?? 'OTP verification failed. Please try again.');
  }
}

/**
 * Clean up Firebase auth state (call on unmount or navigation away)
 */
export function cleanupAuth(): void {
  confirmationResult = null;
  clearVerifier();
}
