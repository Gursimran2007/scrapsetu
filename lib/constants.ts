/** Cities tracked in the daily price index (§7). */
export const PRICE_INDEX_CITIES = [
  "Delhi",
  "Mumbai",
  "Chennai",
  "Kolkata",
  "Ludhiana",
  "Ahmedabad",
  "Jaipur",
  "Hyderabad",
] as const;

export type PriceIndexCity = (typeof PRICE_INDEX_CITIES)[number];

export const INDIAN_STATES = [
  "Andhra Pradesh",
  "Arunachal Pradesh",
  "Assam",
  "Bihar",
  "Chhattisgarh",
  "Goa",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Madhya Pradesh",
  "Maharashtra",
  "Manipur",
  "Meghalaya",
  "Mizoram",
  "Nagaland",
  "Odisha",
  "Punjab",
  "Rajasthan",
  "Sikkim",
  "Tamil Nadu",
  "Telangana",
  "Tripura",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal",
  "Andaman and Nicobar Islands",
  "Chandigarh",
  "Dadra and Nagar Haveli and Daman and Diu",
  "Delhi",
  "Jammu and Kashmir",
  "Ladakh",
  "Lakshadweep",
  "Puducherry",
] as const;

export const BUSINESS_TYPES = [
  "aggregator",
  "dismantler",
  "mill",
  "foundry",
  "recycler",
  "trader",
  "foreign_exporter",
] as const;

export const ADVANCE_PCT_OPTIONS = [100, 50, 30, 0] as const;

export const QUOTE_VALIDITY_HOURS_DEFAULT = 72;

export const LISTING_EXPIRY_DAYS = 30;

export const DEFAULT_COMMISSION_RATE = 0.03;

/** Weight tolerance before a deal is auto-flagged at the weighed step (§5). */
export const WEIGHT_TOLERANCE = 0.02;
