// ZERO RECHARGE – site settings.
// Change values here; no other file needs editing for contact details or social links.
// Leave a value as '' (empty) and it will simply not be shown on the website.

export const CONFIG = {
  brand: {
    name: 'ZERO RECHARGE',
    tagline: 'FIRST RECHARGE FREE!',
    footerTagline: 'Recharge Smart, Live Better',
    description:
      'ZERO RECHARGE is a digital services platform for mobile recharge, bill payments and ticket bookings. The platform is currently in test mode.',
  },

  // While true, a notice bar tells visitors that nothing real is processed yet.
  testMode: true,

  contact: {
    email: '',        // e.g. 'support@yourdomain.com'
    phone: '',        // e.g. '+91 00000 00000'
    address: '',      // office / registered address
    supportHours: '', // e.g. 'Mon–Sat, 10:00–18:00'
  },

  // Full URLs only, e.g. 'https://facebook.com/yourpage'. Empty = hidden.
  social: {
    Facebook: '',
    YouTube: '',
    Telegram: '',
    Instagram: '',
  },

  // Filled in during Phase 2 (Supabase). The anon/publishable key is safe to be public;
  // NEVER put the service-role key here.
  supabase: {
    url: '',
    anonKey: '',
  },
};
