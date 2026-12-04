import {
  BedDouble,
  Car,
  House,
  Plane,
  Receipt,
  ShoppingBag,
  ShoppingCart,
  Ticket,
  UtensilsCrossed,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import type { Slice } from 'features/groups/statistics/slices';

/** Mirrors the backend `TransactionCategory` enum; 0 is the default. */
export enum TransactionCategory {
  Other = 0,
  FoodAndDrink = 1,
  Groceries = 2,
  Transport = 3,
  Lodging = 4,
  Rent = 5,
  Utilities = 6,
  Entertainment = 7,
  Shopping = 8,
  Travel = 9,
}

/** Picker order: the common ones first, Other last. */
export const CATEGORIES: TransactionCategory[] = [
  TransactionCategory.FoodAndDrink,
  TransactionCategory.Groceries,
  TransactionCategory.Transport,
  TransactionCategory.Lodging,
  TransactionCategory.Travel,
  TransactionCategory.Entertainment,
  TransactionCategory.Shopping,
  TransactionCategory.Rent,
  TransactionCategory.Utilities,
  TransactionCategory.Other,
];

const ICONS: Record<TransactionCategory, LucideIcon> = {
  [TransactionCategory.Other]: Receipt,
  [TransactionCategory.FoodAndDrink]: UtensilsCrossed,
  [TransactionCategory.Groceries]: ShoppingCart,
  [TransactionCategory.Transport]: Car,
  [TransactionCategory.Lodging]: BedDouble,
  [TransactionCategory.Rent]: House,
  [TransactionCategory.Utilities]: Zap,
  [TransactionCategory.Entertainment]: Ticket,
  [TransactionCategory.Shopping]: ShoppingBag,
  [TransactionCategory.Travel]: Plane,
};

export const categoryIcon = (category: TransactionCategory | undefined) => ICONS[category ?? TransactionCategory.Other] ?? Receipt;

/** i18n key in the `common` namespace, e.g. `category_FoodAndDrink`. */
export const categoryKey = (category: TransactionCategory | string) =>
  `category_${typeof category === 'string' ? category : TransactionCategory[category]}`;

export interface CategorySpending {
  category: TransactionCategory;
  amount: number;
  expenseCount: number;
}

/** Donut slices for the API's per-category totals, which already come largest first. */
export const categorySlices = (categories: CategorySpending[], labelOf: (category: TransactionCategory) => string, paletteSize: number): Slice[] =>
  categories.map((spending, index) => ({
    key: String(spending.category),
    label: labelOf(spending.category),
    value: spending.amount,
    colorIndex: index < paletteSize ? index : null,
  }));
