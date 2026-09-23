export type Category =
  "Travel" | "Vehicle" | "Education" | "Home" | "Technology" | "Other";
export type Goal = {
  id: string;
  name: string;
  category: Category;
  target: number;
  saved: number;
  months: number;
  priority: number;
  annualRate: number;
  extras: number;
};
export type Profile = {
  income: number;
  living: number;
  commitments: number;
  mobility: number;
  wellbeing: number;
  reserve: number;
};
export type Plan = { profile: Profile; goals: Goal[] };
export const money = (n: number) =>
  `Rs ${Math.round(n).toLocaleString("en-US")}`;
export const seed: Plan = {
  profile: {
    income: 55000,
    living: 10000,
    commitments: 16000,
    mobility: 4500,
    wellbeing: 2500,
    reserve: 4000,
  },
  goals: [
    {
      id: "g1",
      name: "A little escape to Japan",
      category: "Travel",
      target: 180000,
      saved: 63000,
      months: 18,
      priority: 2,
      annualRate: 3,
      extras: 0,
    },
    {
      id: "g2",
      name: "My first electric car",
      category: "Vehicle",
      target: 650000,
      saved: 195000,
      months: 36,
      priority: 3,
      annualRate: 2,
      extras: 35000,
    },
    {
      id: "g3",
      name: "Invest in my next chapter",
      category: "Education",
      target: 95000,
      saved: 57000,
      months: 12,
      priority: 1,
      annualRate: 3,
      extras: 5000,
    },
  ],
};
