const monthlyEquivalent = (subscription) => {
  const amount = Number(subscription.amount) || 0;
  const cycle = subscription.billingCycle;
  if (cycle === 'Weekly') return amount * 52 / 12;
  if (cycle === 'Quarterly') return amount / 3;
  if (cycle === 'Half-Yearly') return amount / 6;
  if (cycle === 'Yearly') return amount / 12;
  return amount;
};

const daysRemaining = (date) => {
  const today = new Date();
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const target = new Date(date);
  const targetStart = new Date(target.getUTCFullYear(), target.getUTCMonth(), target.getUTCDate());
  return Math.ceil((targetStart - start) / 86400000);
};

const nextRenewalDate = (date, cycle) => {
  const d = new Date(date);
  if (cycle === 'Weekly') d.setUTCDate(d.getUTCDate() + 7);
  const months = { Monthly: 1, Quarterly: 3, 'Half-Yearly': 6, Yearly: 12 }[cycle];
  if (months) {
    const day = d.getUTCDate();
    const targetMonth = d.getUTCMonth() + months;
    const targetYear = d.getUTCFullYear() + Math.floor(targetMonth / 12);
    const normalizedMonth = targetMonth % 12;
    const lastDay = new Date(Date.UTC(targetYear, normalizedMonth + 1, 0)).getUTCDate();
    const sourceLastDay = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
    const desiredDay = day === sourceLastDay ? lastDay : Math.min(day, lastDay);
    d.setUTCDate(1);
    d.setUTCFullYear(targetYear, normalizedMonth, desiredDay);
  }
  return d;
};

const budgetUtilization = (monthly, budget) => budget > 0 ? (monthly / budget) * 100 : 0;

module.exports = { monthlyEquivalent, daysRemaining, nextRenewalDate, budgetUtilization };
