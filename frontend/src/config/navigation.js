import {
  ArrowLeftRight,
  Banknote,
  ChartNoAxesCombined,
  FolderKanban,
  Lightbulb,
  PiggyBank,
  ReceiptText,
  Repeat,
  Settings as SettingsIcon,
  SlidersHorizontal,
  Target,
  TrendingUp,
  Users,
  WalletCards,
} from "lucide-react";

export const TOP_NAV_ITEM = {
  label: "Dashboard",
  path: "/dashboard",
  icon: ChartNoAxesCombined,
};

export const MENU_GROUPS = [
  {
    id: "cashflow",
    label: "Money & Cashflow",
    icon: ArrowLeftRight,
    items: [
      { label: "Expenses", path: "/expenses", icon: ReceiptText },
      { label: "Income", path: "/incomes", icon: Banknote },
      { label: "Recurring Bills", path: "/recurring", icon: Repeat },
    ],
  },
  {
    id: "accounts",
    label: "Wallets & Splits",
    icon: WalletCards,
    items: [
      { label: "Wallets & Cards", path: "/accounts", icon: WalletCards },
      { label: "Splits & Udhar", path: "/splits", icon: Users },
    ],
  },
  {
    id: "planning",
    label: "Planning & Insights",
    icon: TrendingUp,
    items: [
      { label: "Budgets", path: "/budgets", icon: PiggyBank },
      { label: "Savings Goals", path: "/goals", icon: Target },
      { label: "Smart Insights", path: "/insights", icon: Lightbulb },
    ],
  },
  {
    id: "organization",
    label: "Organization",
    icon: SlidersHorizontal,
    items: [
      { label: "Categories", path: "/categories", icon: FolderKanban },
      { label: "Settings", path: "/settings", icon: SettingsIcon },
    ],
  },
];

export const MOBILE_BOTTOM_TABS = [
  { label: "Overview", path: "/dashboard", icon: ChartNoAxesCombined },
  { label: "Expenses", path: "/expenses", icon: ReceiptText },
  { label: "Income", path: "/incomes", icon: Banknote },
  { label: "Budgets", path: "/budgets", icon: PiggyBank },
];

export function getRouteLabel(pathname) {
  if (pathname === TOP_NAV_ITEM.path) return TOP_NAV_ITEM.label;
  for (const group of MENU_GROUPS) {
    const match = group.items.find((item) => item.path === pathname);
    if (match) return match.label;
  }
  return "Expense Tracker";
}
