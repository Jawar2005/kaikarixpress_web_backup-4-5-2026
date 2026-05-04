import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router';
import { motion } from 'motion/react';
import { ArrowRight, Leaf, Lock, Phone, RotateCcw, ShieldCheck } from 'lucide-react';
import { useStore } from '../store';
import { apiService, setAuthToken, setBackendUserId } from '../services/api';
import { sendOTP, verifyOTP, cleanupAuth } from '../services/firebaseAuth';

const OTP_RESEND_COOLDOWN = 30; // seconds

export function Login() {
  const navigate = useNavigate();
  const { setUser, returnUrl, setReturnUrl } = useStore();
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [resendTimer, setResendTimer] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Cleanup Firebase auth state on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      cleanupAuth();
    };
  }, []);

  // Resend countdown timer
  useEffect(() => {
    if (resendTimer > 0) {
      timerRef.current = setInterval(() => {
        setResendTimer((prev) => {
          if (prev <= 1) {
            if (timerRef.current) clearInterval(timerRef.current);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);

      return () => {
        if (timerRef.current) clearInterval(timerRef.current);
      };
    }
  }, [resendTimer]);

  // ── Step 1: Send OTP via Firebase ────────────────────────
  const handleSendOTP = async () => {
    if (phone.length !== 10) return;
    setIsSubmitting(true);
    setErrorMessage('');

    try {
      // Firebase requires E.164 format: +919876543210
      const e164Phone = `+91${phone}`;
      await sendOTP(e164Phone);

      setStep('otp');
      setResendTimer(OTP_RESEND_COOLDOWN);
    } catch (error: unknown) {
      const err = error as Error;
      setErrorMessage(err.message || 'Failed to send OTP. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // ── Resend OTP ──────────────────────────────────────────
  const handleResendOTP = async () => {
    if (resendTimer > 0 || isSubmitting) return;
    setIsSubmitting(true);
    setErrorMessage('');
    setOtp('');

    try {
      const e164Phone = `+91${phone}`;
      await sendOTP(e164Phone);
      setResendTimer(OTP_RESEND_COOLDOWN);
    } catch (error: unknown) {
      const err = error as Error;
      setErrorMessage(err.message || 'Failed to resend OTP. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // ── Step 2: Verify OTP with Firebase → Sync with backend ──
  const handleVerifyOTP = async () => {
    if (otp.length !== 6) return;
    setIsSubmitting(true);
    setErrorMessage('');

    try {
      // 1. Verify OTP with Firebase (returns Firebase User object)
      const firebaseUser = await verifyOTP(otp);

      // 2. Cache the Firebase ID token (for future use if needed)
      const idToken = await firebaseUser.getIdToken();
      setAuthToken(idToken);

      // 3. Sync with backend: POST /api/user/profile
      //    Backend finds or creates the user by phone number (no JWT verification)
      const e164Phone = `+91${phone}`;
      const syncResult = await apiService.syncUserByPhone(
        e164Phone,
        firebaseUser.displayName || 'Veggie Lover',
        firebaseUser.email || `user${phone.slice(-4)}@karixpress.app`,
      );

      if (syncResult.ok && syncResult.data) {
        const userData = syncResult.data;

        // Store the backend user ID for order/address operations
        setBackendUserId(userData.id);

        // Set user in Zustand store
        setUser({
          id: String(userData.id),
          name: userData.name || 'Veggie Lover',
          email: userData.email || `user${phone.slice(-4)}@karixpress.app`,
          phone: userData.phone_number || e164Phone,
          joinedAt: userData.created_at,
        });

        if (userData.is_new_user) {
          console.log('[Login] New user registered:', userData.id);
        } else {
          console.log('[Login] Existing user synced:', userData.id);
        }
      } else {
        // Backend sync failed — create local profile as fallback
        console.warn('[Login] Backend sync failed, using local profile:', syncResult.error);
        setUser({
          id: firebaseUser.uid,
          name: 'Veggie Lover',
          email: `user${phone.slice(-4)}@karixpress.app`,
          phone,
          joinedAt: new Date().toISOString(),
        });
      }

      // Navigate to return URL or home
      if (returnUrl) {
        const url = returnUrl;
        setReturnUrl(null);
        navigate(url);
      } else {
        navigate('/');
      }
    } catch (error: unknown) {
      const err = error as Error;
      setErrorMessage(err.message || 'OTP verification failed. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleChangeNumber = () => {
    setStep('phone');
    setOtp('');
    setErrorMessage('');
    setResendTimer(0);
    if (timerRef.current) clearInterval(timerRef.current);
    cleanupAuth();
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-gradient-to-br from-[#f0fdf4] via-white to-[#ecfdf5] px-4 py-12">
      {/* Decorative */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -right-32 -top-32 h-96 w-96 rounded-full bg-[#22c55e]/5" />
        <div className="absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-[#22c55e]/5" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
        className="relative w-full max-w-sm"
      >
        <div className="rounded-3xl border border-green-100 bg-white p-6 shadow-xl shadow-green-100/40 sm:p-8">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#22c55e] text-white">
              <Leaf size={20} />
            </div>
            <div>
              <h1 className="text-xl font-black text-gray-900">KaikariXpress</h1>
              <p className="text-xs text-gray-500">Fresh veggies, lightning delivery</p>
            </div>
          </div>

          <p className="mt-6 text-lg font-black text-gray-900">
            {step === 'phone' ? 'Login or Sign Up' : 'Verify your number'}
          </p>
          <p className="mt-1 text-sm text-gray-500">
            {step === 'phone' ? 'Enter your phone to get started' : `We sent a 6-digit OTP to +91 ${phone}`}
          </p>

          <div className="mt-6">
            {step === 'phone' ? (
              <div className="space-y-4">
                <div className="flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-3 py-3 focus-within:border-green-300 focus-within:bg-white">
                  <span className="text-sm font-bold text-gray-600">+91</span>
                  <input
                    type="tel" value={phone} maxLength={10}
                    onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
                    placeholder="9876543210"
                    className="flex-1 bg-transparent text-sm font-semibold text-gray-900 outline-none placeholder:text-gray-400"
                    autoFocus
                  />
                  <Phone size={16} className="text-gray-400" />
                </div>
                <button
                  onClick={handleSendOTP} disabled={phone.length !== 10 || isSubmitting}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#22c55e] py-3 text-sm font-bold text-white shadow-lg shadow-green-200 transition-colors hover:bg-[#16a34a] disabled:bg-green-200"
                >
                  {isSubmitting ? (
                    <span className="flex items-center gap-2">
                      <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                      Sending OTP...
                    </span>
                  ) : (
                    <>Continue <ArrowRight size={16} /></>
                  )}
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-3 py-3 focus-within:border-green-300 focus-within:bg-white">
                  <Lock size={16} className="text-gray-400" />
                  <input
                    type="text" value={otp} maxLength={6}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                    placeholder="Enter 6-digit OTP"
                    className="flex-1 bg-transparent text-center text-lg font-black tracking-[0.3em] text-gray-900 outline-none placeholder:text-sm placeholder:tracking-normal"
                    autoFocus
                  />
                </div>

                <button
                  onClick={handleVerifyOTP} disabled={otp.length !== 6 || isSubmitting}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#22c55e] py-3 text-sm font-bold text-white shadow-lg shadow-green-200 transition-colors hover:bg-[#16a34a] disabled:bg-green-200"
                >
                  {isSubmitting ? (
                    <span className="flex items-center gap-2">
                      <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                      Verifying...
                    </span>
                  ) : (
                    <>Verify & continue <ArrowRight size={16} /></>
                  )}
                </button>

                {/* Resend OTP + Change number */}
                <div className="flex items-center justify-between">
                  <button
                    onClick={handleChangeNumber}
                    className="text-xs font-semibold text-gray-500 hover:text-green-700"
                  >
                    ← Change number
                  </button>
                  <button
                    onClick={handleResendOTP}
                    disabled={resendTimer > 0 || isSubmitting}
                    className="flex items-center gap-1 text-xs font-semibold text-[#22c55e] disabled:text-gray-400"
                  >
                    <RotateCcw size={12} />
                    {resendTimer > 0 ? `Resend in ${resendTimer}s` : 'Resend OTP'}
                  </button>
                </div>
              </div>
            )}

            {errorMessage && (
              <motion.p
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-600"
              >
                {errorMessage}
              </motion.p>
            )}
          </div>

          <div className="mt-6 flex items-center gap-2 rounded-xl bg-green-50 px-3 py-2 text-xs text-green-700">
            <ShieldCheck size={14} /> Your data is safe and secure with us.
          </div>
        </div>
      </motion.div>
    </div>
  );
}
