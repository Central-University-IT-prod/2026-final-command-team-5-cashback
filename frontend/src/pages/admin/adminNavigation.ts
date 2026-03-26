export type AdminSection = "overview" | "categories" | "periods" | "analytics";

export interface AdminCategoryDetailLocationState {
  backTo?: "/admin" | "/admin/categories";
  fromAdminSection?: Extract<AdminSection, "overview" | "categories">;
  period?: string;
}
