// ZERO RECHARGE – site defaults.
// Most of these are now managed from the Admin Panel (stored in the database as site settings);
// the values below are only the fallback used when the database cannot be reached.
// Never put a secret key in this file – it is public. Only the public anon key belongs here.

export const CONFIG = {
  brand: {
    name: 'ZERO RECHARGE',
    tagline: 'FIRST RECHARGE FREE!',
    footerTagline: 'Recharge Smart, Live Better',
    description:
      'ZERO RECHARGE is a digital services platform for mobile recharge, bill payments and ticket bookings. The platform is currently in test mode.',
  },
  hero: {
    heading: 'First Recharge',
    highlight: 'Free!',
    subheading: 'Recharge, Pay & Book – All in One Place.',
    cta: 'Join Now & Get Your First Free Recharge!',
    note: '*Terms and conditions apply.',
  },
  offerBanners: null, // Admin → Offer Banners; null = built-in banners
  slides: null, // set from Admin → Home Slider; null = built-in default slides
  testbar: { enabled: true, text: 'demo platform only. No real recharge, payment or booking is processed yet.' },
  contact: { email: '', phone: '', address: '', hours: '' },
  social: { Facebook: '', YouTube: '', Telegram: '', Instagram: '' },
  services: [
    { key: 'mobile', enabled: true }, { key: 'dth', enabled: true }, { key: 'electricity', enabled: true },
    { key: 'water', enabled: true }, { key: 'movie', enabled: true }, { key: 'bus', enabled: true },
    { key: 'train', enabled: true }, { key: 'more', enabled: true },
  ],

  // Public values – safe to be visible in the browser.
  supabase: {
    url: 'https://vkfgdyjktdeiwrgmawja.supabase.co',
    anonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZrZmdkeWprdGRlaXdyZ21hd2phIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU4NjQzNjIsImV4cCI6MjExMTQ0MDM2Mn0.hiuWeSfWcQ4I5-m7Rnc5hVmCJAf9i8lj6FfHAs3ijjM',
  },
};

// Merge settings loaded from the database over the defaults above.
export function applySettings(s) {
  if (!s) return;
  const merge = (k, target) => { if (s[k] && typeof s[k] === 'object' && !Array.isArray(s[k])) Object.assign(target, s[k]); };
  merge('site.brand', CONFIG.brand);
  merge('site.hero', CONFIG.hero);
  merge('site.testbar', CONFIG.testbar);
  merge('site.contact', CONFIG.contact);
  merge('site.social', CONFIG.social);
  if (Array.isArray(s['site.home_slides']) && s['site.home_slides'].length) CONFIG.slides = s['site.home_slides'];
  if (Array.isArray(s['site.offer_banners']) && s['site.offer_banners'].length) CONFIG.offerBanners = s['site.offer_banners'];
  if (Array.isArray(s['site.services'])) CONFIG.services = s['site.services'];
}
