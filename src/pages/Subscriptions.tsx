import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Check, Star, Zap, Crown, Loader2, X, Upload, RefreshCw, AlertTriangle, ShieldCheck, Clock, ArrowLeft, Smartphone } from 'lucide-react';
import { toast } from 'sonner';
import { Capacitor } from '@capacitor/core';
import { Browser } from '@capacitor/browser';
import { useAuthStore } from '@/store/authStore';
import { useSubscriptionStore } from '@/store/subscriptionStore';
import { API_BASE_URL } from '@/config/api';
import { lockBodyScroll } from '@/lib/scrollLock';
import MobileQrPayment from '@/components/MobileQrPayment';
import axios from 'axios';

interface Plan {
  type: string;
  name: string;
  price: number;
  monthly_price?: number;
  yearly_price?: number;
  duration_days?: number;
  features?: string[];
}

interface SubscriptionStatus {
  has_subscription?: boolean;
  has_pending?: boolean;
  is_verified_premium?: boolean;
  is_trial?: boolean;
  subscription?: {
    id?: number;
    plan_type: string;
    billing_period?: string;
    days_remaining: number;
    price?: number;
    status?: string;
    start_date?: string;
    end_date?: string;
    is_cancelled?: boolean;
    cancelled_at?: string;
    cancel_reason?: string;
    is_trial?: boolean;
  };
  pending_subscription?: {
    id: number;
    plan_type: string;
    billing_period?: string;
    price: number;
    status: string;
    payment_reference?: string;
    screenshot_uploaded?: boolean;
    created_at?: string;
  };
}

interface PaymentDetails {
  subscription_id: number;
  amount: number;
  currency: string;
  payment_reference: string;
  mobile_payment_link: string;
  web_qr_code_url: string;
  instructions: string[];
}

export default function Subscriptions() {
  const { t } = useTranslation();
  const { user, profile, session, isLoading: isAuthLoading } = useAuthStore();
  const { checkSubscription } = useSubscriptionStore();
  const navigate = useNavigate();
  const [plans, setPlans] = useState<Plan[]>([]);
  const [status, setStatus] = useState<SubscriptionStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [subscribing, setSubscribing] = useState<string | null>(null);
  const [billingPeriod, setBillingPeriod] = useState<'monthly' | 'yearly'>('monthly');
  const [paymentModal, setPaymentModal] = useState<{ open: boolean; planType: string | null; details: PaymentDetails | null }>({
    open: false,
    planType: null,
    details: null,
  });
  const [paymentStep, setPaymentStep] = useState<'pay' | 'upload'>('pay');
  const [payReturnPrompt, setPayReturnPrompt] = useState(false);
  const leftForPaymentAt = useRef<number | null>(null);
  const [confirmingPayment, setConfirmingPayment] = useState(false);
  const [screenshot, setScreenshot] = useState<File | null>(null);
  const [screenshotPreview, setScreenshotPreview] = useState<string | null>(null);
  const [paymentReference, setPaymentReference] = useState('');

  // Cancel & Restore modal state
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancelTarget, setCancelTarget] = useState<'active' | 'pending' | 'trial'>('active');
  const [cancelReason, setCancelReason] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const [resuming, setResuming] = useState(false);
  const [restoring, setRestoring] = useState(false);

  const token = session?.access_token;
  const role = profile?.role_type || profile?.role;

  // Lock body scroll whenever a modal is open
  useEffect(() => {
    if (!paymentModal.open && !cancelModalOpen && !payReturnPrompt) return;
    return lockBodyScroll();
  }, [paymentModal.open, cancelModalOpen, payReturnPrompt]);

  // Generate preview URL for selected screenshot
  useEffect(() => {
    if (!screenshot) {
      setScreenshotPreview(null);
      return;
    }
    const url = URL.createObjectURL(screenshot);
    setScreenshotPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [screenshot]);

  // Detect return from YOOPAY on mobile/native so user can tap straight into screenshot upload
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState !== 'visible' || !leftForPaymentAt.current) return;
      const awayMs = Date.now() - leftForPaymentAt.current;
      leftForPaymentAt.current = null;
      if (awayMs > 2000 && paymentModal.open && paymentStep === 'pay') {
        setPayReturnPrompt(true);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    let browserHandle: { remove: () => Promise<void> } | null = null;
    if (Capacitor.isNativePlatform()) {
      Browser.addListener('browserFinished', () => {
        if (leftForPaymentAt.current && paymentModal.open && paymentStep === 'pay') {
          leftForPaymentAt.current = null;
          setPayReturnPrompt(true);
        }
      }).then((h) => {
        browserHandle = h;
      }).catch(() => {});
    }

    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      browserHandle?.remove().catch(() => {});
    };
  }, [paymentModal.open, paymentStep]);

  useEffect(() => {
    // Wait for auth store to finish hydrating before deciding to redirect
    if (isAuthLoading) return;
    if (!user || !token || !role) {
      navigate('/login');
      return;
    }
    fetchData();
  }, [user, token, role, isAuthLoading]);

  const fetchData = async () => {
    try {
      setLoadError(false);
      const targetRole = role === 'organizer' ? 'business' : role;
      const [plansRes, statusRes] = await Promise.all([
        axios.get(`${API_BASE_URL}/subscriptions/plans?role=${targetRole}`, {
          headers: { Authorization: `Bearer ${token}` }
        }),
        axios.get(`${API_BASE_URL}/subscriptions/my-subscription`, {
          headers: { Authorization: `Bearer ${token}` }
        })
      ]);
      setPlans(plansRes.data.plans);
      setStatus(statusRes.data);
    } catch {
      setLoadError(true);
      toast.error(t('subscriptions.failedToLoadData'));
    } finally {
      setLoading(false);
    }
  };

  const openPaymentModalForSubscription = async (subscriptionId: number, planType: string) => {
    const paymentRes = await axios.get(
      `${API_BASE_URL}/subscriptions/payment/${subscriptionId}`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    setScreenshot(null);
    setPaymentReference('');
    setPaymentStep('pay');
    setPayReturnPrompt(false);
    setPaymentModal({
      open: true,
      planType,
      details: paymentRes.data as PaymentDetails,
    });
  };

  const handleOpenPendingPayment = async (pending: NonNullable<SubscriptionStatus['pending_subscription']>) => {
    if (!token) return;
    setSubscribing(pending.plan_type);
    try {
      await openPaymentModalForSubscription(pending.id, pending.plan_type);
    } catch (err) {
      if (axios.isAxiosError(err)) {
        toast.error((err.response?.data as { detail?: string })?.detail || t('subscriptions.failedToSubscribe'));
      } else {
        toast.error(t('subscriptions.failedToSubscribe'));
      }
    } finally {
      setSubscribing(null);
    }
  };

  const handleSubscribe = async (planType: string) => {
    if (!token || !role) return;
    if (status?.pending_subscription) {
      await handleOpenPendingPayment(status.pending_subscription);
      return;
    }
    setSubscribing(planType);
    try {
      const res = await axios.post(
        `${API_BASE_URL}/subscriptions/subscribe`,
        { plan_type: planType, billing_period: billingPeriod },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const subscriptionId = res.data?.subscription_id;
      if (!subscriptionId) {
        toast.error(t('subscriptions.failedToSubscribe'));
        return;
      }

      await openPaymentModalForSubscription(subscriptionId, planType);
      fetchData();
      checkSubscription(token);
    } catch (err) {
      if (axios.isAxiosError(err)) {
        toast.error((err.response?.data as { detail?: string })?.detail || t('subscriptions.failedToSubscribe'));
      } else {
        toast.error(t('subscriptions.failedToSubscribe'));
      }
    } finally {
      setSubscribing(null);
    }
  };

  const closePaymentModal = () => {
    setPaymentModal({ open: false, planType: null, details: null });
    setPaymentStep('pay');
    setPayReturnPrompt(false);
    setScreenshot(null);
    setPaymentReference('');
  };

  const handleManualConfirmPayment = async () => {
    if (!paymentModal.details || !screenshot) {
      if (!screenshot) toast.error(t('eventDetail.uploadPaymentScreenshot'));
      return;
    }
    
    setConfirmingPayment(true);
    try {
      const formData = new FormData();
      formData.append('payment_screenshot', screenshot);
      if (paymentReference.trim()) {
        formData.append('payment_reference', paymentReference.trim());
      }

      await axios.post(
        `${API_BASE_URL}/subscriptions/payment/${paymentModal.details.subscription_id}/confirm`,
        formData,
        { headers: { 
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'multipart/form-data'
        } }
      );
      toast.success(t('subscriptions.paymentConfirmed'));
      closePaymentModal();
      fetchData();
      if (token) checkSubscription(token);
    } catch (err) {
      if (axios.isAxiosError(err)) {
        toast.error((err.response?.data as { detail?: string })?.detail || t('subscriptions.failedToConfirmPayment'));
      } else {
        toast.error(t('subscriptions.failedToConfirmPayment'));
      }
    } finally {
      setConfirmingPayment(false);
    }
  };

  const handleOpenCancelModal = (target: 'active' | 'pending' | 'trial') => {
    setCancelTarget(target);
    setCancelReason('');
    setCancelModalOpen(true);
  };

  const handleConfirmCancel = async () => {
    if (!token) return;
    setCancelling(true);
    try {
      const res = await axios.post(
        `${API_BASE_URL}/subscriptions/cancel`,
        { reason: cancelReason },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const action = res.data?.action;
      if (action === 'withdrawn') {
        toast.success(t('subscriptions.withdrawSuccess'));
      } else {
        toast.success(t('subscriptions.cancelSuccess'));
      }
      setCancelModalOpen(false);
      setCancelReason('');
      await fetchData();
    } catch (err) {
      if (axios.isAxiosError(err)) {
        toast.error((err.response?.data as { detail?: string })?.detail || 'Failed to cancel subscription');
      } else {
        toast.error('Failed to cancel subscription');
      }
    } finally {
      setCancelling(false);
    }
  };

  const handleResumeSubscription = async () => {
    if (!token) return;
    setResuming(true);
    try {
      await axios.post(
        `${API_BASE_URL}/subscriptions/resume`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      toast.success(t('subscriptions.resumeSuccess'));
      await fetchData();
    } catch (err) {
      if (axios.isAxiosError(err)) {
        toast.error((err.response?.data as { detail?: string })?.detail || 'Failed to resume subscription');
      } else {
        toast.error('Failed to resume subscription');
      }
    } finally {
      setResuming(false);
    }
  };

  const handleRestorePurchases = async () => {
    if (!token) return;
    setRestoring(true);
    try {
      const res = await axios.post(
        `${API_BASE_URL}/subscriptions/restore-purchases`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      toast.success(res.data?.message || t('subscriptions.restorePurchases'));
      await fetchData();
    } catch (err) {
      if (axios.isAxiosError(err)) {
        toast.error((err.response?.data as { detail?: string })?.detail || 'Failed to restore purchases');
      } else {
        toast.error('Failed to restore purchases');
      }
    } finally {
      setRestoring(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-dvh bg-[#000000] flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-[#b81104] animate-spin" />
      </div>
    );
  }

  const activeSub = status?.has_subscription ? status.subscription : null;
  const pendingSub = status?.pending_subscription;
  const isLifetime = activeSub?.billing_period === 'lifetime' || status?.is_verified_premium;
  const isCancelled = activeSub?.is_cancelled;
  const formattedEndDate = activeSub?.end_date ? new Date(activeSub.end_date).toLocaleDateString() : '';

  return (
    <div className="bg-[#000000] px-4 pt-4 pb-12 sm:pt-8 lg:py-10">
      <div className="max-w-6xl mx-auto">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-8">
          <div>
            <h1 className="text-3xl sm:text-4xl font-bold text-white mb-2">
              {t('subscriptions.title')} <span className="text-[#b81104]">{t('subscriptions.titleHighlight')}</span>
            </h1>
            <p className="text-white/60">{t('subscriptions.subtitle')}</p>
          </div>

          {/* Restore Purchase Button */}
          <button
            onClick={handleRestorePurchases}
            disabled={restoring}
            className="self-start md:self-auto inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white text-sm font-semibold hover:bg-white/10 hover:border-white/20 transition-all disabled:opacity-50"
            title={t('subscriptions.restorePurchases')}
          >
            {restoring ? (
              <Loader2 className="w-4 h-4 text-[#b81104] animate-spin" />
            ) : (
              <RefreshCw className="w-4 h-4 text-[#b81104]" />
            )}
            <span>{restoring ? t('subscriptions.restoringPurchases') : t('subscriptions.restorePurchases')}</span>
          </button>
        </div>

        {loadError ? (
          <div className="text-center py-16 bg-white/5 rounded-2xl border border-white/10">
            <p className="text-white font-semibold mb-6">{t('subscriptions.failedToLoadData')}</p>
            <button
              onClick={() => { setLoading(true); fetchData(); }}
              className="px-8 py-3 bg-[#b81104] text-[#fffacd] font-bold rounded-xl hover:bg-[#960e03] transition-all"
            >
              {t('common.retry')}
            </button>
          </div>
        ) : plans.length === 0 ? (
          <div className="text-center py-16 bg-white/5 rounded-2xl border border-white/10">
            <Crown className="w-12 h-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-xl font-semibold text-white mb-2">{t('subscriptions.noSubscriptions')}</h3>
            <p className="text-white/60 mb-6">{t('subscriptions.noSubscriptionsDescription')}</p>
            <button
              onClick={() => { setLoading(true); fetchData(); }}
              className="px-8 py-3 bg-[#b81104] text-[#fffacd] font-bold rounded-xl hover:bg-[#960e03] transition-all"
            >
              {t('subscriptions.viewPlans')}
            </button>
          </div>
        ) : (
          <>
            {/* Trial Expired Alert Banner */}
            {(status as any)?.is_trial_expired && !activeSub && (
              <div className="mb-8 p-5 rounded-2xl border border-amber-500/40 bg-gradient-to-r from-[#211105] via-[#2a1708] to-[#1c0c03] text-white shadow-xl">
                <div className="flex items-start gap-3.5">
                  <div className="p-2.5 rounded-xl shrink-0 bg-amber-500/20 text-amber-400 border border-amber-500/30">
                    <AlertTriangle className="w-6 h-6" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-white font-bold text-lg">Your 1-Month Free Trial Has Ended</span>
                      <span className="text-xs px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40 uppercase font-bold tracking-wider">
                        Action Required
                      </span>
                    </div>
                    <p className="text-gray-300 text-sm mt-1.5 leading-relaxed">
                      Feature limits are now active. Select a plan below to restore full access to unlimited event creation, table reservations, booking deposits, and listings.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Active Subscription Banner */}
            {activeSub && (
              <div className={`mb-8 p-5 rounded-2xl border backdrop-blur-sm ${
                isCancelled
                  ? 'bg-amber-500/10 border-amber-500/30'
                  : 'bg-green-500/10 border-green-500/30'
              }`}>
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <div className={`p-2.5 rounded-xl shrink-0 ${isCancelled ? 'bg-amber-500/20 text-amber-400' : 'bg-green-500/20 text-[#b81104]'}`}>
                      {isCancelled ? <Clock className="w-6 h-6" /> : <ShieldCheck className="w-6 h-6" />}
                    </div>
                    <div>
                      <p className="text-white font-semibold text-lg flex items-center gap-2">
                        <span>{t('subscriptions.activePlan')}:</span>
                        <span className="text-[#b81104] capitalize font-bold">{activeSub.plan_type}</span>
                        {activeSub.billing_period && activeSub.billing_period !== 'monthly' && (
                          <span className="text-white/60 text-xs px-2 py-0.5 rounded-full bg-white/10 border border-white/10 uppercase">
                            {activeSub.billing_period}
                          </span>
                        )}
                        {activeSub.is_trial && (
                          <span className="text-[#b81104] text-xs px-2.5 py-0.5 rounded-full bg-[#b81104]/15 border border-[#b81104]/30 font-bold uppercase tracking-wider">
                            1-Month Free Trial
                          </span>
                        )}
                      </p>
                      <p className="text-white/60 text-sm mt-1">
                        {isLifetime
                          ? (t('subscriptions.lifetimeAccess') || 'Lifetime access')
                          : isCancelled
                          ? t('subscriptions.cancelledNotice', { date: formattedEndDate })
                          : `${activeSub.days_remaining} ${t('subscriptions.daysRemaining')} (valid until ${formattedEndDate})`}
                      </p>
                    </div>
                  </div>

                  {/* Action button: Cancel / Resume */}
                  {!isLifetime && (
                    <div className="flex items-center gap-2 self-end md:self-center">
                      {isCancelled ? (
                        <button
                          onClick={handleResumeSubscription}
                          disabled={resuming}
                          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#b81104] text-[#fffacd] font-bold text-sm hover:bg-[#960e03] transition-all disabled:opacity-50"
                        >
                          {resuming ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
                          <span>{resuming ? t('subscriptions.resuming') : t('subscriptions.resumeSubscription')}</span>
                        </button>
                      ) : (
                        <button
                          onClick={() => handleOpenCancelModal(activeSub.is_trial ? 'trial' : 'active')}
                          className="px-4 py-2 rounded-xl border border-red-500/40 text-red-400 hover:bg-red-500/10 transition-all text-sm font-semibold"
                        >
                          {t('subscriptions.cancelSubscription')}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Pending Subscription Banner */}
            {!activeSub && pendingSub && (
              <div className="mb-8 p-5 rounded-2xl bg-[#b81104]/10 border border-[#b81104]/30 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className="p-2.5 rounded-xl bg-[#b81104]/20 text-[#b81104] shrink-0">
                    <Clock className="w-6 h-6" />
                  </div>
                  <div>
                    <p className="text-white font-semibold flex items-center gap-2 flex-wrap">
                      <span>{t('subscriptions.pendingPayment')}:</span>
                      <span className="text-[#b81104] capitalize font-bold">{pendingSub.plan_type}</span>
                      <span className="text-white/60 text-xs px-2 py-0.5 rounded-full bg-white/10 border border-white/10 uppercase">
                        ¥{pendingSub.price} / {pendingSub.billing_period}
                      </span>
                    </p>
                    <p className="text-white/60 text-sm mt-1">
                      {pendingSub.screenshot_uploaded
                        ? t('subscriptions.paymentProofSubmitted')
                        : t('subscriptions.pendingApprovalNotice')}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end md:self-center flex-wrap">
                  {!pendingSub.screenshot_uploaded && (
                    <button
                      onClick={() => handleOpenPendingPayment(pendingSub)}
                      disabled={subscribing === pendingSub.plan_type}
                      className="px-4 py-2 rounded-xl bg-[#b81104] text-[#fffacd] font-bold text-sm hover:bg-[#960e03] transition-all disabled:opacity-50"
                    >
                      {t('subscriptions.completePayment')}
                    </button>
                  )}
                  <button
                    onClick={() => handleOpenCancelModal('pending')}
                    className="px-4 py-2 rounded-xl border border-white/20 text-white/70 hover:text-white hover:bg-white/5 transition-all text-sm font-semibold"
                  >
                    {t('subscriptions.cancelPendingRequest')}
                  </button>
                </div>
              </div>
            )}

            {/* Monthly / Yearly billing toggle */}
            <div className="flex justify-center mb-8 px-2">
              <div className="inline-flex max-w-full items-center bg-white/5 rounded-xl p-1 border border-white/10">
                <button
                  onClick={() => setBillingPeriod('monthly')}
                  className={`px-4 sm:px-6 py-2.5 rounded-lg text-sm font-semibold whitespace-nowrap transition-colors ${billingPeriod === 'monthly' ? 'bg-[#b81104] text-[#fffacd]' : 'text-white/60 hover:text-white'}`}
                >
                  {t('subscriptions.monthly')}
                </button>
                <button
                  onClick={() => setBillingPeriod('yearly')}
                  className={`px-4 sm:px-6 py-2.5 rounded-lg text-sm font-semibold whitespace-nowrap inline-flex items-center gap-1.5 transition-colors ${billingPeriod === 'yearly' ? 'bg-[#b81104] text-[#fffacd]' : 'text-white/60 hover:text-white'}`}
                >
                  <span>{t('subscriptions.yearly')}</span>
                  <span className={`text-[0.6875rem] px-1.5 py-0.5 rounded-full font-bold ${billingPeriod === 'yearly' ? 'bg-black/15 text-black' : 'bg-[#b81104]/15 text-[#b81104]'}`}>
                    {t('subscriptions.saveBadge')}
                  </span>
                </button>
              </div>
            </div>

            <div className={`grid gap-6 ${plans.length === 1 ? 'md:grid-cols-1 max-w-md mx-auto' : 'md:grid-cols-3'}`}>
              {plans.map((plan) => {
                const isCurrent = activeSub?.plan_type === plan.type && !isCancelled;
                const monthlyPrice = plan.monthly_price ?? plan.price;
                const yearlyPrice = plan.yearly_price ?? plan.price;
                const yearlySavings = Math.max(0, Math.round(monthlyPrice * 12 - yearlyPrice));
                return (
                  <motion.div
                    key={plan.type}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className={`bg-[#141414] border rounded-2xl p-6 relative flex flex-col justify-between ${
                      isCurrent ? 'border-[#b81104] shadow-lg shadow-[#b81104]/10' : 'border-white/10'
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-3 mb-4">
                        {plan.type === 'basic' && <Star className="w-6 h-6 text-[#b81104]" />}
                        {plan.type === 'pro' && <Zap className="w-6 h-6 text-[#b81104]" />}
                        {plan.type === 'premium' && <Crown className="w-6 h-6 text-[#b81104]" />}
                        <h3 className="text-xl font-bold text-white capitalize">{plan.name}</h3>
                      </div>
                      
                      <div className="mb-6">
                        <div className="flex items-baseline gap-1">
                          <span className="text-3xl font-bold text-white">
                            ¥{billingPeriod === 'yearly' ? yearlyPrice : monthlyPrice}
                          </span>
                          <span className="text-white/60 text-sm">
                            /{billingPeriod === 'yearly' ? t('subscriptions.year') : t('subscriptions.month')}
                          </span>
                        </div>
                        {billingPeriod === 'yearly' && yearlySavings > 0 && (
                          <p className="text-[#b81104] text-xs font-medium mt-1">
                            Save ¥{yearlySavings}/{t('subscriptions.year')}
                          </p>
                        )}
                      </div>

                      <ul className="space-y-3 mb-6">
                        {(Array.isArray(plan.features) ? plan.features : []).slice(0, 6).map((feature: string, idx: number) => (
                          <li key={idx} className="flex items-start gap-2 text-white/80 text-sm">
                            <Check className="w-4 h-4 text-[#b81104] flex-shrink-0 mt-0.5" />
                            {feature}
                          </li>
                        ))}
                      </ul>
                    </div>

                    <button
                      onClick={() => handleSubscribe(plan.type)}
                      disabled={isCurrent || subscribing === plan.type}
                      className={`w-full py-3 font-bold rounded-xl transition-all disabled:opacity-50 ${
                        isCurrent
                          ? 'bg-white/10 text-white cursor-default'
                          : 'bg-[#b81104] text-[#fffacd] hover:bg-[#960e03]'
                      }`}
                    >
                      {subscribing === plan.type ? (
                        <Loader2 className="w-5 h-5 animate-spin mx-auto" />
                      ) : isCurrent ? (
                        t('subscriptions.currentPlan')
                      ) : (
                        t('subscriptions.subscribe')
                      )}
                    </button>
                  </motion.div>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* Cancel Confirmation Modal + 2-Step YOOPAY Payment Modal + Pay-Return Prompt */}
      {typeof document !== 'undefined' && createPortal(
        <>
          <AnimatePresence>
            {cancelModalOpen && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                data-modal-open="true"
                className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
                onClick={() => setCancelModalOpen(false)}
              >
                <motion.div
                  initial={{ scale: 0.95, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.95, opacity: 0 }}
                  onClick={(e) => e.stopPropagation()}
                  className="bg-[#141414] border border-white/10 rounded-2xl p-6 max-w-md w-full max-h-[88dvh] overflow-y-auto shadow-2xl"
                >
                  <div className="flex items-center gap-3 mb-4 text-amber-400">
                    <AlertTriangle className="w-6 h-6 shrink-0" />
                    <h3 className="text-xl font-bold text-white">{t('subscriptions.cancelConfirmTitle')}</h3>
                  </div>

                  <p className="text-white/70 text-sm mb-4 leading-relaxed">
                    {cancelTarget === 'pending'
                      ? t('subscriptions.cancelPendingConfirmText')
                      : cancelTarget === 'trial'
                      ? t('subscriptions.cancelTrialConfirmText')
                      : t('subscriptions.cancelConfirmText')}
                  </p>

                  {cancelTarget === 'active' && (
                    <div className="mb-4">
                      <label className="text-xs text-white/50 block mb-1.5">Optional reason</label>
                      <textarea
                        value={cancelReason}
                        onChange={(e) => setCancelReason(e.target.value)}
                        placeholder="Tell us why you are cancelling..."
                        rows={2}
                        className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-white text-sm focus:border-white/30 outline-none resize-none"
                      />
                    </div>
                  )}

                  <div className="flex gap-3 justify-end mt-6">
                    <button
                      onClick={() => setCancelModalOpen(false)}
                      disabled={cancelling}
                      className="px-4 py-2.5 rounded-xl border border-white/10 text-white text-sm font-semibold hover:bg-white/5 transition-all"
                    >
                      {t('subscriptions.keepSubscription')}
                    </button>
                    <button
                      onClick={handleConfirmCancel}
                      disabled={cancelling}
                      className="px-5 py-2.5 rounded-xl bg-red-500 text-white text-sm font-bold hover:bg-red-600 transition-all inline-flex items-center gap-2 disabled:opacity-50"
                    >
                      {cancelling && <Loader2 className="w-4 h-4 animate-spin" />}
                      <span>
                        {cancelling
                          ? t('subscriptions.cancelling')
                          : cancelTarget === 'pending'
                          ? t('subscriptions.confirmWithdraw')
                          : t('subscriptions.confirmCancel')}
                      </span>
                    </button>
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Two-step YOOPAY Payment Modal (mirrors Event QR payment flow) */}
          <AnimatePresence>
            {paymentModal.open && paymentModal.details && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                data-modal-open="true"
                className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
                onClick={closePaymentModal}
              >
                <motion.div
                  initial={{ scale: 0.95, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.95, opacity: 0 }}
                  onClick={(e) => e.stopPropagation()}
                  className="bg-[#141414] border border-white/10 rounded-2xl p-6 max-w-md w-full max-h-[88dvh] overflow-y-auto shadow-2xl"
                >
                  {paymentStep === 'pay' ? (
                    <>
                      <div className="flex items-center justify-between mb-4">
                        <h3 className="text-xl font-bold text-white">{t('subscriptions.completePayment')}</h3>
                        <button
                          onClick={closePaymentModal}
                          className="p-1.5 rounded-lg text-white/60 hover:text-white hover:bg-white/10 transition-colors"
                        >
                          <X className="w-5 h-5" />
                        </button>
                      </div>

                      <MobileQrPayment
                        amount={paymentModal.details.amount}
                        reference={paymentModal.details.payment_reference}
                        yoopayLink={paymentModal.details.mobile_payment_link || 'https://yoopay.cn/tc/603316601'}
                        yoopayQrUrl={paymentModal.details.web_qr_code_url}
                        hideYoopay={false}
                        onDeepLinkTap={() => { leftForPaymentAt.current = Date.now(); }}
                      />

                      <button
                        onClick={() => setPaymentStep('upload')}
                        className="w-full mt-5 py-3.5 bg-[#b81104] text-[#fffacd] font-bold rounded-xl hover:bg-[#960e03] transition-colors shadow-md"
                      >
                        {t('subscriptions.iHavePaid')}
                      </button>
                    </>
                  ) : (
                    <>
                      <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setPaymentStep('pay')}
                            className="p-1.5 rounded-lg text-white/60 hover:text-white hover:bg-white/10 transition-colors"
                            aria-label={t('subscriptions.backToPayment')}
                          >
                            <ArrowLeft className="w-5 h-5" />
                          </button>
                          <h3 className="text-xl font-bold text-white">{t('eventDetail.confirmPayment')}</h3>
                        </div>
                        <button
                          onClick={closePaymentModal}
                          className="p-1.5 rounded-lg text-white/60 hover:text-white hover:bg-white/10 transition-colors"
                        >
                          <X className="w-5 h-5" />
                        </button>
                      </div>

                      <p className="text-white/60 text-xs mb-4 leading-relaxed">
                        {t('subscriptions.uploadProofSubtitle')}
                      </p>

                      <div className="space-y-4">
                        <div className="flex items-center justify-between p-3 bg-white/5 rounded-xl">
                          <div>
                            <p className="text-white/50 text-xs">{t('subscriptions.paymentReference')}</p>
                            <p className="text-white font-mono text-xs mt-0.5">{paymentModal.details.payment_reference}</p>
                          </div>
                          <span className="text-lg font-bold text-[#b81104]">¥{paymentModal.details.amount}</span>
                        </div>

                        <div>
                          <label className="text-white/70 text-xs block mb-2">
                            {t('eventDetail.paymentScreenshot')} *
                          </label>
                          <label className="flex flex-col items-center justify-center w-full min-h-[140px] border-2 border-dashed border-white/15 rounded-xl cursor-pointer hover:border-[#b81104]/60 transition-colors bg-white/5 p-3">
                            {screenshotPreview ? (
                              <div className="w-full flex flex-col items-center gap-2">
                                <img
                                  src={screenshotPreview}
                                  alt="Payment screenshot preview"
                                  className="max-h-40 rounded-lg object-contain"
                                />
                                <p className="text-xs text-[#b81104] truncate max-w-full">{screenshot?.name}</p>
                              </div>
                            ) : (
                              <div className="flex flex-col items-center justify-center py-4">
                                <Upload className="w-8 h-8 text-white/30 mb-2" />
                                <p className="text-xs text-white/60 text-center">{t('eventDetail.uploadPaymentScreenshot')}</p>
                              </div>
                            )}
                            <input
                              type="file"
                              accept="image/*"
                              onChange={(e) => setScreenshot(e.target.files?.[0] || null)}
                              className="hidden"
                            />
                          </label>
                        </div>

                        <div>
                          <label className="text-white/70 text-xs block mb-2">
                            {t('eventDetail.paymentReference')}
                            <span className="ml-1 text-[#b81104]">(Optional - We will try to auto-detect)</span>
                          </label>
                          <input
                            type="text"
                            value={paymentReference}
                            onChange={(e) => setPaymentReference(e.target.value)}
                            className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white text-sm focus:border-[#b81104] outline-none"
                            placeholder={t('eventDetail.enterPaymentReference')}
                          />
                        </div>

                        <button
                          onClick={handleManualConfirmPayment}
                          disabled={confirmingPayment || !screenshot}
                          className="w-full py-3.5 bg-[#b81104] text-[#fffacd] font-bold rounded-xl hover:bg-[#960e03] transition-colors disabled:opacity-50"
                        >
                          {confirmingPayment ? (
                            <Loader2 className="w-5 h-5 animate-spin mx-auto" />
                          ) : (
                            t('subscriptions.submitPaymentProof')
                          )}
                        </button>
                      </div>
                    </>
                  )}
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Pay-return prompt when returning from YOOPAY */}
          <AnimatePresence>
            {payReturnPrompt && paymentModal.open && paymentModal.details && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                data-modal-open="true"
                className="fixed inset-0 z-[110] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
              >
                <motion.div
                  initial={{ scale: 0.95, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.95, opacity: 0 }}
                  className="bg-[#141414] border border-white/10 rounded-2xl p-6 max-w-sm w-full text-center shadow-2xl"
                >
                  <div className="w-16 h-16 bg-[#b81104]/20 rounded-full flex items-center justify-center mx-auto mb-4">
                    <Smartphone className="w-8 h-8 text-[#b81104]" />
                  </div>
                  <h3 className="text-xl font-semibold text-white mb-2">{t('subscriptions.payReturnTitle')}</h3>
                  <p className="text-white/60 text-sm mb-4">{t('subscriptions.payReturnBody')}</p>
                  <div className="p-3 bg-white/5 rounded-xl mb-4">
                    <span className="text-white/60 text-sm">{t('subscriptions.amount')}</span>
                    <p className="text-xl font-bold text-[#b81104]">¥{paymentModal.details.amount}</p>
                  </div>
                  <div className="flex flex-col gap-3">
                    <button
                      onClick={() => {
                        setPayReturnPrompt(false);
                        setPaymentStep('upload');
                      }}
                      className="w-full bg-[#b81104] text-[#fffacd] py-3 rounded-xl font-bold hover:bg-[#960e03] transition-colors"
                    >
                      {t('subscriptions.payReturnYes')}
                    </button>
                    <button
                      onClick={() => setPayReturnPrompt(false)}
                      className="w-full bg-white/10 text-white py-3 rounded-xl font-medium hover:bg-white/15 transition-colors"
                    >
                      {t('subscriptions.payReturnNo')}
                    </button>
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>
        </>,
        document.body
      )}
    </div>
  );
}
