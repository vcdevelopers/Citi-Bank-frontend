export interface ModuleItem {
  key: string;
  label: string;
  defaultChecked: boolean;
  starred?: boolean;
}

export interface ModuleSection {
  id: string;
  title: string;
  defaultOpen: boolean;
  items: ModuleItem[];
}

export const MODULE_ACCESS_SECTIONS: ModuleSection[] = [
  {
    id: "dashboard",
    title: "Dashboard",
    defaultOpen: true,
    items: [
      { key: "reports:dashboard", label: "Overview", defaultChecked: true },
    ],
  },
  {
    id: "procurement",
    title: "Procurement",
    defaultOpen: true,
    items: [
      { key: "procurement:indents", label: "Indents", defaultChecked: true },
      { key: "procurement:indents_create", label: "Create Indent", defaultChecked: true },
      { key: "procurement:indents_my", label: "My Requests", defaultChecked: true },
      { key: "procurement:rfqs", label: "RFQs", defaultChecked: true },
      { key: "procurement:auctions", label: "Auctions", defaultChecked: true },
      { key: "procurement:rfqs_comparison", label: "Quotation Comparison", defaultChecked: true },
      { key: "procurement:rfqs_vendor", label: "Tendering & Bidding", defaultChecked: true },
      { key: "procurement:rfqs_quote", label: "Submit Quotation", defaultChecked: true },
      { key: "procurement:orders", label: "Purchase Orders", defaultChecked: true },
      { key: "procurement:vendors", label: "Vendors", defaultChecked: true },
      { key: "procurement:contracts", label: "Rate Contracts", defaultChecked: true },
      { key: "procurement:approvals", label: "Approvals", defaultChecked: true },
    ],
  },
  {
    id: "inventory",
    title: "Inventory",
    defaultOpen: true,
    items: [
      { key: "procurement:items", label: "Item Master", defaultChecked: true },
      { key: "procurement:inventory_master", label: "Inventory Settings", defaultChecked: true },
      { key: "procurement:inventory", label: "Stock Ledger", defaultChecked: true },
      { key: "procurement:inspections", label: "Quality Inspection", defaultChecked: true },
      { key: "procurement:grn", label: "GRN Entry", defaultChecked: true },
      { key: "procurement:inventory_issue", label: "Issue To Site (GDN)", defaultChecked: true },
      { key: "procurement:inventory_gdn", label: "GDN Entry", defaultChecked: true },
      { key: "procurement:inventory_transfer", label: "Stock Transfer", defaultChecked: true },
      { key: "procurement:inventory_disposal", label: "Scrap Disposal", defaultChecked: true },
      { key: "procurement:inventory_rtv", label: "Return To Vendor", defaultChecked: true },
    ],
  },
  {
    id: "qc_execution",
    title: "QC & Execution",
    defaultOpen: true,
    items: [
      { key: "procurement:qc_checklists", label: "Quality Inspection", defaultChecked: true },
    ],
  },
  {
    id: "finance_billing",
    title: "Finance & Billing",
    defaultOpen: true,
    items: [
      { key: "procurement:billing", label: "Invoices", defaultChecked: true },
      { key: "procurement:billing_approvals", label: "Finance Approvals", defaultChecked: true },
      { key: "procurement:payment_proposals", label: "Payment Proposals", defaultChecked: true },
      { key: "procurement:payments", label: "Payments", defaultChecked: true },
      { key: "procurement:budgets", label: "Budgets", defaultChecked: true },
      { key: "procurement:expenses", label: "Expense Management", defaultChecked: true },
    ],
  },
  {
    id: "reports_analytics",
    title: "Reports & Analytics",
    defaultOpen: true,
    items: [
      { key: "reports:reports", label: "Spend Analytics", defaultChecked: true },
      { key: "reports:inventory_reports", label: "Inventory Reports", defaultChecked: true },
      { key: "reports:invoice_reports", label: "Invoice Reports", defaultChecked: true },
      { key: "reports:audit_reports", label: "Audit Reports", defaultChecked: true },
      { key: "reports:ai", label: "AI Recommendations", defaultChecked: true },
    ],
  },
  {
    id: "setup_admin",
    title: "Setup & Administration",
    defaultOpen: true,
    items: [
      { key: "core:branding", label: "Branding", defaultChecked: true },
      { key: "core:tendering_settings", label: "Tendering & Auction Settings", defaultChecked: true },
      { key: "core:users", label: "Users & Roles", defaultChecked: true },
      { key: "core:settings", label: "Role Permissions", defaultChecked: true },
      { key: "core:workflows", label: "Approval Workflows", defaultChecked: true },
      { key: "core:departments", label: "Departments", defaultChecked: true },
      { key: "core:documentation", label: "System Config", defaultChecked: true },
    ],
  },
];

export const MODULE_KEY_TO_FEATURE: Record<string, string> = {};
MODULE_ACCESS_SECTIONS.forEach(sec => {
  sec.items.forEach(item => {
    const fullKey = item.key.includes(':') ? item.key : `${sec.id}:${item.key}`;
    const featureName = item.key.includes(':') ? item.key.split(':', 1)[1] || item.key : item.key;
    MODULE_KEY_TO_FEATURE[fullKey] = featureName;
  });
});

export const FEATURE_TO_MODULE_KEY: Record<string, string> = Object.entries(MODULE_KEY_TO_FEATURE).reduce((acc, [moduleKey, feature]) => {
  acc[feature] = moduleKey;
  return acc;
}, {} as Record<string, string>);

export function buildInitialModuleState(): Record<string, boolean> {
  const state: Record<string, boolean> = {};
  MODULE_ACCESS_SECTIONS.forEach((sec) => {
    sec.items.forEach((item) => {
      const fullKey = item.key.includes(':') ? item.key : `${sec.id}:${item.key}`;
      state[fullKey] = item.defaultChecked;
    });
  });
  return state;
}

export function allModuleKeys(): string[] {
  const keys: string[] = [];
  MODULE_ACCESS_SECTIONS.forEach((sec) => {
    sec.items.forEach((item) => {
      const fullKey = item.key.includes(':') ? item.key : `${sec.id}:${item.key}`;
      keys.push(fullKey);
    });
  });
  return keys;
}
