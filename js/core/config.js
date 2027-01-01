export const SUPABASE_URL = 'https://auxitikjqgvqxfgmfghp.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_YW2gDRBEAiQzc0KR1Y4wsQ_CZFunFXw'; // safe to be public

// Current donation page, for testing only. Replace before launch.
export const DONATE_URL = 'https://www.icfc.org/donate';

// Stripe Payment Links from the board, e.g. 'once-2500': 'https://buy.stripe.com/...'
export const STRIPE_LINKS = {};

// Two-factor sign-in for staff. To turn it back on: set true AND run supabase/enable_2fa.sql
export const REQUIRE_2FA = false;
