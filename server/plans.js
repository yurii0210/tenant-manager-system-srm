// Limits for each subscription plan. Change the numbers here to change your business model.
export const PLANS = {
  free: { propertyLimit: 3, reminders: false },
  pro: { propertyLimit: 20, reminders: true },
  agency: { propertyLimit: Infinity, reminders: true },
};

export const planOf = (user) => PLANS[user.plan] || PLANS.free;

export function publicUser(u) {
  const plan = planOf(u);
  return {
    id: u.id,
    email: u.email,
    name: u.name,
    language: u.language,
    currency: u.currency,
    plan: PLANS[u.plan] ? u.plan : 'free',
    propertyLimit: plan.propertyLimit === Infinity ? null : plan.propertyLimit,
    canRemind: plan.reminders,
    hasSubscription: Boolean(u.stripe_subscription_id),
  };
}
