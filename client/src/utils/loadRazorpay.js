// Loads Razorpay's checkout script the first time a payment page needs it (it used to load on every page).
let pending = null;
export const loadRazorpay = () => {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);
  if (!pending) {
    pending = new Promise((resolve) => {
      const el = document.createElement('script');
      el.src = 'https://checkout.razorpay.com/v1/checkout.js';
      el.async = true;
      el.onload = () => resolve(true);
      el.onerror = () => { pending = null; resolve(false); };
      document.body.appendChild(el);
    });
  }
  return pending;
};
