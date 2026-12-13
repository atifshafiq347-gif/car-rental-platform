import { loadStripe } from "@stripe/stripe-js";

const publishableKey = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY;

/**
 * Stripe is optional. Only initialise it when a real publishable test key is
 * configured; the checkout falls back to the sandbox gateway otherwise.
 */
export const stripePromise =
  publishableKey?.startsWith("pk_test_") && !/replace/i.test(publishableKey)
    ? loadStripe(publishableKey)
    : null;

export default stripePromise;
