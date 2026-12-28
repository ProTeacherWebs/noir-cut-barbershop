import type { ReactNode } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { requirePageRole } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function AdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  const session = await requirePageRole("ADMIN");
  return <AdminShell user={session}>{children}</AdminShell>;
}
