import React, { useState, useEffect, useRef } from 'react';
import PaymentTrust from '@/components/subscription/PaymentTrust';
import axios from 'axios';
import PageSOPBanner from '@/components/common/PageSOPBanner';
import { toast } from 'sonner';
import { loadRazorpay } from '../../utils/loadRazorpay';
import { useAuth } from '@/context/AuthContext';
import {
  ShieldCheck, Zap, Crown, Clock, AlertCircle, RefreshCw, Download, XCircle, CheckCircle2, Info
} from 'lucide-react';
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, Tag } from 'antd';
import PricingCard from '../../components/subscription/PricingCard';
import { buildPlanFeatures as buildSharedPlanFeatures, sortPlans } from '../../data/planFeatures';
import CheckoutModal from '../../components/subscription/CheckoutModal';
import ConfirmDialog from '@/components/shared/ConfirmDialog';
import StudentPackLine from '@/components/college/StudentPackLine';
import StudentPackRequestModal from '@/components/college/StudentPackRequestModal';

const STATUS_CONFIG = {
  completed:  { label: 'Active',       badge: 'bg-emerald-50 text-emerald-600', icon: CheckCircle2 },
  superseded: { label: 'Deactivated',  badge: 'bg-slate-50 text-slate-400',     icon: Clock },
  failed:     { label: 'Failed',       badge: 'bg-rose-50 text-rose-600',       icon: XCircle },
  pending:    { label: 'Pending',      badge: 'bg-amber-50 text-amber-600',     icon: Clock },
  cancelled:  { label: 'Cancelled',    badge: 'bg-rose-50 text-rose-400',       icon: XCircle },
};

const generateInvoiceHTML = (payment, user) => {
  const invoiceNo   = payment.razorpay_payment_id || payment._id?.slice(-8).toUpperCase();
  const orderId     = payment.razorpay_order_id   || '—';
  const date        = new Date(payment.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
  const isPayPer      = payment.paymentType === 'pay-per-feature';
  const planName      = isPayPer ? (payment.payPerFeature?.name || 'A-la-carte Feature') : (payment.plan?.name || 'Subscription Plan');
  const duration      = isPayPer ? (payment.payPerFeature?.days ? `${payment.payPerFeature.days} Days` : 'N/A') : (payment.plan?.duration || 'N/A');
  const description   = isPayPer ? 'Pay-Per Feature Unlock' : 'Velaivaaipu Premium Access';
  const method        = payment.paymentMethod || 'Razorpay';
  const statusLabel   = STATUS_CONFIG[payment.status]?.label || payment.status;
  const userName      = user?.name  || '—';
  const userEmail     = user?.email || '—';

  const baseAmt   = payment.baseAmount   || payment.amount || 0;
  const gstPct    = payment.gstPercentage || 0;
  const gstAmt    = payment.gstAmount    || 0;
  const totalAmt  = payment.amount       || 0;
  const isFree    = totalAmt === 0;

  const fmtINR = (n) => n > 0 ? `₹${Number(n).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '₹0.00';
  const amountDisplay = isFree ? '₹0 (Free)' : fmtINR(totalAmt);

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Invoice – ${invoiceNo}</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: 'Segoe UI', Arial, sans-serif; color: #1e293b; background: #fff; padding: 40px; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 40px; padding-bottom: 28px; border-bottom: 2px solid #e2e8f0; }
    .brand { display: flex; flex-direction: column; gap: 4px; }
    .brand-name { font-size: 22px; font-weight: 800; color: #10b981; letter-spacing: -0.5px; }
    .brand-sub  { font-size: 11px; color: #94a3b8; font-weight: 600; text-transform: uppercase; letter-spacing: 1.5px; }
    .invoice-label { text-align: right; }
    .invoice-label h1 { font-size: 32px; font-weight: 800; color: #f1f5f9; letter-spacing: -1px; text-transform: uppercase; }
    .invoice-label p  { font-size: 12px; color: #94a3b8; margin-top: 4px; }
    .meta { display: grid; grid-template-columns: 1fr 1fr; gap: 32px; margin-bottom: 36px; }
    .meta-block h3 { font-size: 9px; font-weight: 700; text-transform: uppercase; letter-spacing: 2px; color: #94a3b8; margin-bottom: 10px; }
    .meta-block p  { font-size: 13px; color: #334155; line-height: 1.7; }
    .meta-block p strong { font-weight: 700; color: #1e293b; }
    .table-wrap { margin-bottom: 32px; border-radius: 12px; overflow: hidden; border: 1px solid #e2e8f0; }
    table { width: 100%; border-collapse: collapse; }
    thead tr { background: #f8fafc; }
    th { padding: 12px 20px; font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 1.5px; color: #94a3b8; text-align: left; }
    th.right, td.right { text-align: right; }
    td { padding: 16px 20px; font-size: 13px; color: #334155; border-top: 1px solid #f1f5f9; }
    td strong { font-weight: 700; color: #1e293b; }
    .totals { display: flex; justify-content: flex-end; margin-bottom: 32px; }
    .totals-box { width: 280px; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden; }
    .totals-row { display: flex; justify-content: space-between; padding: 10px 20px; font-size: 13px; border-top: 1px solid #f1f5f9; }
    .totals-row:first-child { border-top: none; }
    .totals-row.total { background: #f0fdf4; font-weight: 800; font-size: 14px; color: #10b981; }
    .status-badge { display: inline-block; padding: 3px 10px; border-radius: 20px; font-size: 11px; font-weight: 700; }
    .status-completed  { background: #d1fae5; color: #059669; }
    .status-superseded { background: #f1f5f9; color: #94a3b8; }
    .status-failed     { background: #fee2e2; color: #dc2626; }
    .status-pending    { background: #fef9c3; color: #ca8a04; }
    .status-cancelled  { background: #fee2e2; color: #f87171; }
    .footer { border-top: 1px solid #e2e8f0; padding-top: 20px; display: flex; justify-content: space-between; align-items: center; }
    .footer p { font-size: 11px; color: #94a3b8; }
    .footer .thanks { font-size: 13px; font-weight: 700; color: #10b981; }
    @media print {
      body { padding: 20px; }
      @page { margin: 12mm; size: A4; }
    }
  </style>
</head>
<body>
  <div class="header">
    <div class="brand">
      <span class="brand-name">Velaivaaipu</span>
      <span class="brand-sub">Professional Hub</span>
    </div>
    <div class="invoice-label">
      <h1>Invoice</h1>
      <p>#${invoiceNo}</p>
    </div>
  </div>
  <div class="meta">
    <div class="meta-block">
      <h3>Billed To</h3>
      <p><strong>${userName}</strong></p>
      <p>${userEmail}</p>
    </div>
    <div class="meta-block" style="text-align:right">
      <h3>Invoice Details</h3>
      <p><strong>Date:</strong> ${date}</p>
      <p><strong>Order ID:</strong> ${orderId}</p>
      <p><strong>Method:</strong> ${method}</p>
      <p><strong>Status:</strong> <span class="status-badge status-${payment.status}">${statusLabel}</span></p>
      <p><strong>Total Paid:</strong> ${amountDisplay}</p>
    </div>
  </div>
  <div class="table-wrap">
    <table>
      <thead>
        <tr>
          <th>#</th>
          <th>Description</th>
          <th>Plan</th>
          <th>Duration</th>
          <th class="right">Amount</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>1</td>
          <td><strong>${isPayPer ? 'Feature' : 'Subscription'} — ${planName}</strong><br/><span style="font-size:11px;color:#94a3b8;">${description}</span></td>
          <td>${planName}</td>
          <td>${duration}</td>
          <td class="right"><strong>${isFree ? '₹0 (Free)' : fmtINR(baseAmt)}</strong></td>
        </tr>
      </tbody>
    </table>
  </div>
  <div class="totals">
    <div class="totals-box">
      <div class="totals-row"><span>Base Amount</span><span>${isFree ? '₹0' : fmtINR(baseAmt)}</span></div>
      <div class="totals-row"><span>GST (${gstPct}%)</span><span>${isFree ? '₹0' : fmtINR(gstAmt)}</span></div>
      <div class="totals-row total"><span>Total</span><span>${amountDisplay}</span></div>
    </div>
  </div>
  <div class="footer">
    <p>Velaivaaipu &bull; Professional Hub<br/>Thank you for your subscription.</p>
    <p class="thanks">Payment Verified ✓</p>
  </div>
  <script>window.onload = () => { window.print(); }</script>
</body>
</html>`;
};

const downloadInvoice = (payment, user) => {
  const html   = generateInvoiceHTML(payment, user);
  const blob   = new Blob([html], { type: 'text/html' });
  const url    = URL.createObjectURL(blob);
  const win    = window.open(url, '_blank');
  if (!win) toast.error('Allow popups to download the invoice');
  setTimeout(() => URL.revokeObjectURL(url), 10000);
};

const AutoRenewToggle = ({ enabled, onToggle, saving }) => (
  <button
    onClick={onToggle}
    disabled={saving}
    className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors focus:outline-none shrink-0 ${
      enabled ? 'bg-blue-500' : 'bg-slate-200'
    } ${saving ? 'opacity-50 cursor-wait' : 'cursor-pointer'}`}
    role="switch"
    aria-checked={enabled}
  >
    <span
      className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${
        enabled ? 'translate-x-[18px]' : 'translate-x-[3px]'
      }`}
    />
  </button>
);

const SubscriptionPage = () => {
  const { user, refreshUser } = useAuth();
  const [plans, setPlans] = useState([]);
  const [globalFeatures, setGlobalFeatures] = useState([]);
  const [gstPercentage, setGstPercentage] = useState(0);
  const [paymentsEnabled, setPaymentsEnabled] = useState(false);
  const [loading, setLoading] = useState(true);
  const [checkoutPlan, setCheckoutPlan] = useState(null);
  // Held from the moment a payment starts until Razorpay closes (or the request fails), so a
  // second click cannot start another checkout while one is already running.
  const paymentInFlight = useRef(false);
  const [autoRenew, setAutoRenew] = useState(!!user?.autoRenew);
  const [savingAutoRenew, setSavingAutoRenew] = useState(false);
  const [payments, setPayments] = useState([]);
  const [downgradePlan, setDowngradePlan] = useState(null);
  const [studentPack, setStudentPack] = useState(null);
  const [packOpen, setPackOpen] = useState(false);

  const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

  // College student pack (requested, then recorded by hand by our team; not a Razorpay checkout).
  useEffect(() => {
    if (user?.role !== 'college') return;
    const token = localStorage.getItem('token');
    axios.get(`${API_BASE_URL}/college/me/student-pack`, { headers: { Authorization: `Bearer ${token}` } })
      .then(r => setStudentPack(r.data)).catch(() => setStudentPack(null));
  }, [user?.role]);

  const packHint = (p) => {
    if (p.pending) return 'Request sent. Our team will contact you within 24 hours.';
    if (p.havePacks >= p.maxPacks) return `You already have the most packs allowed (${p.maxPacks}).`;
    if (!p.canRequest) return 'You can request a pack once your college is verified.';
    return `For one year, up to ${p.maxPacks} packs. Our team sends payment details and adds the students after payment.`;
  };

  useEffect(() => {
    const fetchData = async () => {
      try {
        const token = localStorage.getItem('token');
        const [plansRes, featuresRes, settingsRes, paymentsRes] = await Promise.all([
          axios.get(`${API_BASE_URL}/subscriptions`),
          axios.get(`${API_BASE_URL}/subscriptions/features`),
          axios.get(`${API_BASE_URL}/settings`),
          axios.get(`${API_BASE_URL}/payments/history`, {
            headers: { Authorization: `Bearer ${token}` }
          })
        ]);
        setPlans(sortPlans(plansRes.data.filter(p => p.isActive)));
        setGlobalFeatures(featuresRes.data);
        setGstPercentage(settingsRes.data.gstPercentage || 0);
        setPaymentsEnabled(settingsRes.data.paymentsEnabled === true);
        setPayments(paymentsRes.data);
      } catch {
        toast.error('Failed to load subscription plans');
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  useEffect(() => {
    const loadOrgAutoRenew = async () => {
      const token = localStorage.getItem('token');
      try {
        if (user?.role === 'college') {
          const res = await axios.get(`${API_BASE_URL}/college/profile`, { headers: { Authorization: `Bearer ${token}` } });
          setAutoRenew(!!res.data.autoRenewEnabled);
        } else if (user?.role === 'company') {
          const res = await axios.get(`${API_BASE_URL}/company/profile`, { headers: { Authorization: `Bearer ${token}` } });
          setAutoRenew(!!res.data.company?.autoRenewEnabled);
        } else {
          setAutoRenew(!!user?.autoRenew);
        }
      } catch {
        setAutoRenew(!!user?.autoRenew);
      }
    };
    if (user?.role) loadOrgAutoRenew();
  }, [user?.role, user?.autoRenew]);

  const currentPlan = user?.subscription;
  const expiry = user?.subscriptionExpiry ? new Date(user.subscriptionExpiry) : null;
  const daysLeft = expiry ? Math.max(0, Math.ceil((expiry - new Date()) / 86400000)) : null;
  const isExpiringSoon = daysLeft !== null && daysLeft <= 7 && daysLeft > 0;
  const isExpired = daysLeft !== null && daysLeft === 0;

  const handleAutoRenewToggle = async () => {
    const next = !autoRenew;
    setSavingAutoRenew(true);
    try {
      const token = localStorage.getItem('token');
      if (user?.role === 'college') {
        await axios.put(`${API_BASE_URL}/college/me/subscription/auto-renew`, { autoRenewEnabled: next }, {
          headers: { Authorization: `Bearer ${token}` },
        });
      } else if (user?.role === 'company') {
        await axios.put(`${API_BASE_URL}/company/subscription/auto-renew`, { autoRenewEnabled: next }, {
          headers: { Authorization: `Bearer ${token}` },
        });
      } else {
        await axios.patch(`${API_BASE_URL}/user/auto-renew`, { autoRenew: next }, {
          headers: { Authorization: `Bearer ${token}` },
        });
      }
      setAutoRenew(next);
      toast.success(`Auto-renewal ${next ? 'enabled' : 'disabled'}`);
      refreshUser();
    } catch {
      toast.error('Failed to update auto-renewal preference');
    } finally {
      setSavingAutoRenew(false);
    }
  };

  const isRecurringRole = (role) => role === 'college' || role === 'company';

  // Only warn when switching away from an active, paid plan to a cheaper one — a fresh
  // purchase or an expired-plan renewal isn't "downgrading" anything that was paid for.
  // Custom-priced plans (e.g. Enterprise) store price:0 as a placeholder, not an actual
  // price, so they're never comparable and can't be flagged as a downgrade.
  const isDowngrade = (plan) =>
    !isExpired && currentPlan && currentPlan.price > 0 && !plan.isCustomPrice &&
    plan._id !== currentPlan._id && plan.price < currentPlan.price;

  const handleUpgrade = (plan) => {
    if (isDowngrade(plan)) {
      setDowngradePlan(plan);
      return;
    }
    if (plan.price === 0) {
      handleProceedPayment(plan);
      return;
    }
    if (!paymentsEnabled) {
      toast('Paid plans open soon, once online payments are switched on.');
      return;
    }
    setCheckoutPlan(plan);
  };

  const handleProceedPayment = async (plan, quantity = 1, selectedAutoRenew = true, couponCode = null) => {
    if (paymentInFlight.current) return;
    paymentInFlight.current = true;
    let checkoutOpened = false; // once Razorpay is open it releases the lock when it closes
    try {
      const token = localStorage.getItem('token');

      if (plan.price === 0) {
        const res = await axios.post(`${API_BASE_URL}/payments/verify-payment`, {
          planId: plan._id,
          razorpay_payment_id: `free_plan_${Date.now()}`,
          razorpay_order_id: `free_order_${Date.now()}`,
          razorpay_signature: 'free_signature',
          isFree: true,
          quantity: 1,
          autoRenew: selectedAutoRenew,
        }, { headers: { Authorization: `Bearer ${token}` } });

        if (res.data.success) {
          toast.success('Subscription updated');
          setCheckoutPlan(null);
          refreshUser();
        }
        return;
      }

      if (isRecurringRole(plan.role)) {
        const subRes = await axios.post(`${API_BASE_URL}/payments/create-subscription`, {
          planId: plan._id,
          couponCode
        }, { headers: { Authorization: `Bearer ${token}` } });

        const { subscriptionId, keyId } = subRes.data;

        const options = {
          key: keyId || import.meta.env.VITE_RAZORPAY_KEY_ID,
          subscription_id: subscriptionId,
          name: 'Velaivaaipu',
          description: `${plan.name} — ${plan.duration} (auto-renews)`,
          handler: async (response) => {
            try {
              const verifyRes = await axios.post(`${API_BASE_URL}/payments/verify-subscription`, {
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_subscription_id: response.razorpay_subscription_id,
                razorpay_signature: response.razorpay_signature,
                planId: plan._id,
                couponCode
              }, { headers: { Authorization: `Bearer ${token}` } });

              if (verifyRes.data.success) {
                toast.success('Subscription active — it will auto-renew automatically.');
                setCheckoutPlan(null);
                setAutoRenew(true);
                refreshUser();
              }
            } catch (err) {
              toast.error(err.response?.data?.msg || 'Verification failed');
            } finally {
              paymentInFlight.current = false;
            }
          },
          modal: {
            ondismiss: () => { paymentInFlight.current = false; }
          },
          prefill: { name: user?.name, email: user?.email },
          theme: { color: '#10b981' },
        };

        if (!(await loadRazorpay())) { toast.error('Could not load the payment window. Check your internet and try again.'); return; }
const rzp = new window.Razorpay(options);
        rzp.open();
        checkoutOpened = true;
        return;
      }

      const orderRes = await axios.post(`${API_BASE_URL}/payments/create-order`, {
        planId: plan._id,
        quantity,
        couponCode
      }, { headers: { Authorization: `Bearer ${token}` } });

      const { orderId, amount, currency } = orderRes.data;

      const options = {
        key: import.meta.env.VITE_RAZORPAY_KEY_ID,
        amount,
        currency,
        name: 'Velaivaaipu',
        description: `${plan.name} — ${quantity > 1 ? `${quantity}× ` : ''}${plan.duration}`,
        order_id: orderId,
        handler: async (response) => {
          try {
            const verifyRes = await axios.post(`${API_BASE_URL}/payments/verify-payment`, {
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
              planId: plan._id,
              quantity,
              autoRenew: selectedAutoRenew,
              couponCode
            }, { headers: { Authorization: `Bearer ${token}` } });

            if (verifyRes.data.success) {
              toast.success('Subscription upgraded successfully');
              setCheckoutPlan(null);
              refreshUser();
            }
          } catch (err) {
            toast.error(err.response?.data?.msg || 'Verification failed');
          } finally {
            paymentInFlight.current = false;
          }
        },
        modal: {
          ondismiss: () => { paymentInFlight.current = false; }
        },
        prefill: { name: user?.name, email: user?.email },
        theme: { color: '#10b981' },
      };

      if (!(await loadRazorpay())) { toast.error('Could not load the payment window. Check your internet and try again.'); return; }
const rzp = new window.Razorpay(options);
      rzp.open();
      checkoutOpened = true;
    } catch (err) {
      toast.error(err.response?.data?.msg || 'Payment failed to initiate');
    } finally {
      if (!checkoutOpened) paymentInFlight.current = false;
    }
  };

  const buildFeatures = (plan, role) => buildSharedPlanFeatures(plan, role, globalFeatures);

  const defaultTab = user?.role === 'company' ? 'company' : user?.role === 'college' ? 'college' : 'recruiter';

  // A delegated team member (a recruiter added by an org admin, or an org_employee) doesn't own
  // billing for the organization — only the org admin purchases/changes the org's plan. They may
  // freely purchase a recruiter-tier plan for their own personal use (fully separate from the
  // org's plan — see `organizationSubscription`), but never see or buy an organization-tier plan.
  const isRestrictedTeamMember = (user?.role === 'recruiter' && user?.isTeamManaged) || user?.role === 'org_employee';

  return (
    <div className="max-w-7xl mx-auto flex flex-col xl:flex-row gap-10 py-6 px-4 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="flex-1 min-w-0 space-y-12">
      <PageSOPBanner pageKey={user?.role === 'college' ? 'collegeSubscription' : 'companySubscription'} />

      {/* Checkout summary modal */}
      {checkoutPlan && (
        <CheckoutModal
          plan={checkoutPlan}
          plans={plans}
          gstPercentage={gstPercentage}
          onClose={() => setCheckoutPlan(null)}
          onProceed={handleProceedPayment}
        />
      )}

      {/* Downgrade confirmation */}
      <ConfirmDialog
        open={!!downgradePlan}
        onOpenChange={(open) => { if (!open) setDowngradePlan(null); }}
        title="Downgrade your plan?"
        description={`You're switching from ${currentPlan?.name || 'your current plan'} to ${downgradePlan?.name || 'this plan'}. Refunds follow our Refund policy (10-day window, nothing used), and you'll lose access to features exclusive to your current tier once the change takes effect.`}
        confirmLabel="Downgrade Anyway"
        destructive
        onConfirm={() => {
          const plan = downgradePlan;
          setDowngradePlan(null);
          if (plan.price === 0) {
            handleProceedPayment(plan);
          } else {
            setCheckoutPlan(plan);
          }
        }}
      />

      {/* Premium Welcome Header */}
      <Card bordered={false} bodyStyle={{ padding: 0 }} style={{ background: 'linear-gradient(135deg, #1b496d 0%, #153e5e 50%, #0d2e49 100%)', borderRadius: 0 }} className="relative shadow-sm overflow-hidden group">
        <div className="p-8 sm:p-10 relative z-10">
          <div className="absolute inset-0 opacity-[0.05]" style={{ backgroundImage: 'radial-gradient(circle at 80% 50%, white 1px, transparent 1px)', backgroundSize: '32px 32px' }} />
          <div className="absolute -right-20 -top-20 w-64 h-64 bg-[#34b678]/10 blur-[80px] rounded-full transition-all duration-700" />
          
          <div className="relative z-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
            <div className="flex items-center gap-6">
              <div className="w-16 h-16 bg-[#34b678] rounded-none flex items-center justify-center border border-white/10 shrink-0">
                <Crown className="w-7 h-7 text-white" />
              </div>
              <div>
                 <div className="flex items-center gap-3 mb-2">
                   <Tag style={{ background: 'rgba(52, 182, 120, 0.2)', borderColor: 'rgba(52, 182, 120, 0.3)', color: '#34b678', fontWeight: 'bold', letterSpacing: 1, textTransform: 'uppercase', fontSize: 9, padding: '2px 8px', borderRadius: 0 }}>
                     Billing & Plans
                   </Tag>
                 </div>
                 <h2 className="text-2xl font-black text-white tracking-tight m-0">Subscription</h2>
                 <p className="text-xs text-slate-400 font-medium max-w-xl leading-relaxed mt-1 m-0">
                   Manage your account tier and monitor service utilization seamlessly.
                 </p>
              </div>
            </div>
            
            <Button
              onClick={() => document.getElementById('plans-section')?.scrollIntoView({ behavior: 'smooth' })}
              style={{ backgroundColor: '#34b678', borderColor: '#34b678', height: 44, padding: '0 24px', fontWeight: 'bold', textTransform: 'uppercase', fontSize: 11, letterSpacing: 1 }}
              className="rounded-none text-white border-none cursor-pointer flex items-center gap-2"
            >
              <Zap size={14} /> Upgrade Now
            </Button>
          </div>
        </div>
      </Card>

      {/* Current Plan Status */}
      {currentPlan ? (
        <div className={`rounded-none border p-6 flex flex-col gap-5 ${
          isExpired ? 'border-red-200 bg-red-50/50' :
          isExpiringSoon ? 'border-amber-200 bg-amber-50/50' :
          'border-blue-200 bg-blue-50/40'
        }`}>
          <div className="flex flex-col sm:flex-row sm:items-center gap-5">
            <div className={`w-12 h-12 rounded-none flex items-center justify-center shrink-0 ${
              isExpired ? 'bg-red-100' : isExpiringSoon ? 'bg-amber-100' : 'bg-blue-100'
            }`}>
              {isExpired ? <AlertCircle size={22} className="text-red-600" /> :
               isExpiringSoon ? <Clock size={22} className="text-amber-600" /> :
               <Crown size={22} className="text-blue-500" />}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2 mb-0.5">
                <p className="font-semibold text-slate-900">{currentPlan.name}</p>
                <Badge className={`text-[10px] font-semibold px-2.5 py-0.5 rounded-none border-none ${
                  isExpired ? 'bg-red-100 text-red-700' :
                  isExpiringSoon ? 'bg-amber-100 text-amber-700' :
                  'bg-blue-100 text-blue-700'
                }`}>
                  {isExpired ? 'Expired' : isExpiringSoon ? `${daysLeft}d left` : 'Active'}
                </Badge>
              </div>
              <p className="text-xs text-slate-500 font-medium">
                {expiry
                  ? `${isExpired ? 'Expired on' : 'Renews on'} ${expiry.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}`
                  : 'Lifetime access'}
              </p>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center gap-4 shrink-0">
              {payments.find(p => p.status === 'completed' && p.paymentType !== 'pay-per-feature' && (p.plan?._id?.toString() === currentPlan?._id?.toString() || p.plan?.id === currentPlan?._id?.toString())) && (
                <Button
                  onClick={() => downloadInvoice(payments.find(p => p.status === 'completed' && p.paymentType !== 'pay-per-feature' && (p.plan?._id?.toString() === currentPlan?._id?.toString() || p.plan?.id === currentPlan?._id?.toString())), user)}
                  variant="outline"
                  className="h-10 px-4 rounded-none border-[#d9d9d9] text-slate-700 hover:text-emerald-600 hover:border-emerald-600 hover:bg-white font-bold text-xs uppercase tracking-wider flex items-center gap-2 cursor-pointer transition-colors"
                >
                  <Download size={14} /> Download Invoice
                </Button>
              )}
              {(isExpired || isExpiringSoon) && (
                <Button
                  onClick={() => document.getElementById('plans-section')?.scrollIntoView({ behavior: 'smooth' })}
                  className="h-10 px-6 rounded-none bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs uppercase tracking-wider border-none cursor-pointer transition-colors"
                >
                  Renew Now
                </Button>
              )}
            </div>
          </div>

          {/* Auto-renew toggle: a plan with no end date (the Free plan) has nothing to renew */}
          {!isExpired && expiry && (
            <div className="flex items-center justify-between rounded-none bg-white border border-[#e8e8e8] px-4 py-3">
              <div className="flex items-center gap-2.5">
                <RefreshCw size={15} className={autoRenew ? 'text-blue-500' : 'text-slate-400'} />
                <div>
                  <p className="text-xs font-semibold text-slate-800 leading-tight">Auto-Renewal</p>
                  <p className="text-[10px] text-slate-500 mt-0.5">
                    {autoRenew ? 'Your plan renews automatically before expiry' : 'Your plan will not auto-renew'}
                  </p>
                </div>
              </div>
              <AutoRenewToggle enabled={autoRenew} onToggle={handleAutoRenewToggle} saving={savingAutoRenew} />
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-none border border-[#e8e8e8] bg-slate-50 p-6 flex items-center gap-5">
          <div className="w-12 h-12 rounded-none bg-slate-100 flex items-center justify-center shrink-0">
            <ShieldCheck size={22} className="text-slate-400" />
          </div>
          <div>
            <p className="font-semibold text-slate-700">Free Tier</p>
            <p className="text-xs text-slate-400 font-medium mt-0.5">Upgrade to unlock premium features below</p>
          </div>
        </div>
      )}

      {/* Plans */}
      <div id="plans-section" className="space-y-8">
        <Tabs defaultValue={defaultTab} className="w-full space-y-8">
          {user?.role !== 'recruiter' && user?.role !== 'company' && user?.role !== 'college' && user?.role !== 'org_employee' && (
            <div className="flex justify-center">
              <TabsList className="bg-slate-100 p-1 rounded-none w-fit border border-slate-200">
                <TabsTrigger value="recruiter" className="rounded-none px-8 py-2.5 text-xs font-bold uppercase tracking-wider data-[state=active]:bg-white data-[state=active]:shadow-sm data-[state=active]:text-emerald-600 transition-colors">
                  Recruiters
                </TabsTrigger>
                <TabsTrigger value="company" className="rounded-none px-8 py-2.5 text-xs font-bold uppercase tracking-wider data-[state=active]:bg-white data-[state=active]:shadow-sm data-[state=active]:text-emerald-600 transition-colors">
                  Organizations
                </TabsTrigger>
              </TabsList>
            </div>
          )}

          {loading ? (
            <div className="flex flex-col items-center py-16">
              <div className="w-8 h-8 border-2 border-[#39c884]/30 border-t-[#39c884] rounded-full animate-spin mb-4" />
              <p className="text-slate-400 text-sm font-medium">Loading plans...</p>
            </div>
          ) : (
            <>
              <TabsContent value="recruiter" className="m-0">
                {isRestrictedTeamMember && user?.organizationSubscription && (
                  <div className="mb-5 rounded-none border border-[#e8e8e8] bg-slate-50 px-4 py-3 flex items-start gap-2.5">
                    <Info size={16} className="text-slate-400 shrink-0 mt-0.5" />
                    <p className="text-xs text-slate-600 font-medium">
                      Your organization ({user.employerCompanyName || 'your company'}) is on the <span className="font-semibold">{user.organizationSubscription.name}</span> plan — that's managed by your organization admin. The plans below are separate: buy one for your own personal use.
                    </p>
                  </div>
                )}
                {plans.filter(p => p.role === 'recruiter').length === 0 ? (
                  <div className="text-center py-16 rounded-none border border-dashed border-[#e8e8e8]">
                    <Zap size={32} className="text-slate-200 mx-auto mb-3" />
                    <p className="text-slate-500 font-medium">No recruiter plans available</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl mx-auto">
                    {plans.filter(p => p.role === 'recruiter').map((plan) => (
                      <PricingCard
                        key={plan._id}
                        plan={plan}
                        features={buildFeatures(plan, 'recruiter')}
                        currentPlanId={isExpired ? plans.find(p => p.price === 0 && p.role === plan.role)?._id : currentPlan?._id}
                        onAction={handleUpgrade}
                        paymentsEnabled={paymentsEnabled}
                        gstPercentage={gstPercentage}
                      />
                    ))}
                  </div>
                )}
              </TabsContent>

              <TabsContent value="company" className="m-0">
                {plans.filter(p => p.role === 'company').length === 0 ? (
                  <div className="text-center py-16 rounded-none border border-dashed border-[#e8e8e8]">
                    <Zap size={32} className="text-slate-200 mx-auto mb-3" />
                    <p className="text-slate-500 font-medium">No organization plans available</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl mx-auto">
                    {plans.filter(p => p.role === 'company').map((plan) => (
                      <PricingCard
                        key={plan._id}
                        plan={plan}
                        features={buildFeatures(plan, 'company')}
                        currentPlanId={isExpired ? plans.find(p => p.price === 0 && p.role === plan.role)?._id : currentPlan?._id}
                        onAction={handleUpgrade}
                        paymentsEnabled={paymentsEnabled}
                        gstPercentage={gstPercentage}
                      />
                    ))}
                  </div>
                )}
              </TabsContent>

              <TabsContent value="college" className="m-0">
                {plans.filter(p => p.role === 'college').length === 0 ? (
                  <div className="text-center py-16 rounded-none border border-dashed border-[#e8e8e8]">
                    <Zap size={32} className="text-slate-200 mx-auto mb-3" />
                    <p className="text-slate-500 font-medium">No campus plans available</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl mx-auto">
                    {plans.filter(p => p.role === 'college').map((plan) => (
                      <PricingCard
                        key={plan._id}
                        plan={plan}
                        features={buildFeatures(plan, 'college')}
                        currentPlanId={isExpired ? plans.find(p => p.price === 0 && p.role === plan.role)?._id : currentPlan?._id}
                        onAction={handleUpgrade}
                        paymentsEnabled={paymentsEnabled}
                        gstPercentage={gstPercentage}
                      />
                    ))}
                  </div>
                )}
                {user?.role === 'college' && studentPack && studentPack.studentLimit < 100000 && (
                  <StudentPackLine
                    pack={studentPack}
                    disabled={!studentPack.canRequest}
                    onRequest={() => setPackOpen(true)}
                    hint={packHint(studentPack)}
                  />
                )}
              </TabsContent>
            </>
          )}
        </Tabs>
        {user?.role === 'college' && (
          <StudentPackRequestModal
            open={packOpen}
            onClose={() => setPackOpen(false)}
            pack={studentPack}
            onSent={() => setStudentPack(p => (p ? { ...p, pending: true, canRequest: false } : p))}
          />
        )}
      </div>

      <PaymentTrust note="Instant activation" />
      </div>
    </div>
  );
};

export default SubscriptionPage;
