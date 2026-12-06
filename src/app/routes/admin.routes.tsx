import type { RouteObject } from "react-router";
import { AdminLayout } from "../layout/AdminLayout";
import { ProtectedRoute } from "./ProtectedRoute";

export const adminRoutes: RouteObject[] = [
  { path: "admin/login", lazy: async () => ({ Component: (await import("../pages/admin/AdminLoginPage")).AdminLoginPage }) },
  {
    path: "admin",
    Component: ProtectedRoute,
    children: [
      {
        Component: AdminLayout,
        children: [
          { index: true, lazy: async () => ({ Component: (await import("../pages/admin/DashboardPage")).DashboardPage }) },
          { path: "orders", lazy: async () => ({ Component: (await import("../pages/admin/OrdersPage")).OrdersPage }) },
          { path: "orders/:id", lazy: async () => ({ Component: (await import("../pages/admin/OrderDetailPage")).OrderDetailPage }) },
          { path: "products", lazy: async () => ({ Component: (await import("../pages/admin/ProductsPage")).ProductsPage }) },
          { path: "products/new", lazy: async () => ({ Component: (await import("../pages/admin/NewProductPage")).NewProductPage }) },
          { path: "products/:id/edit", lazy: async () => ({ Component: (await import("../pages/admin/EditProductPage")).EditProductPage }) },
          { path: "inventory", lazy: async () => ({ Component: (await import("../pages/admin/InventoryPage")).InventoryPage }) },
          { path: "history", lazy: async () => ({ Component: (await import("../pages/admin/HistoryPage")).HistoryPage }) },
          { path: "settings", lazy: async () => ({ Component: (await import("../pages/admin/SettingsPage")).SettingsPage }) },
        ],
      },
    ],
  },
];
