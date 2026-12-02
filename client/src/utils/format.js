/**
 * Formats a numeric amount in Nepali Rupees (e.g. "Rs. 1,250.00").
 */
export const formatRs = (amount) => {
  const num = Number(amount || 0);
  return `Rs. ${num.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};

export const KIRANA_CATEGORIES = [
  'Rice & Grains',
  'Pulses & Dal',
  'Oil & Ghee',
  'Spices & Masala',
  'Snacks & Noodles',
  'Beverages',
  'Dairy',
  'Personal Care',
  'Household',
  'General',
];
