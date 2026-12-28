import type { ReactNode } from "react";
import { BarberShell } from "@/components/barber/BarberShell";
import { requirePageRole } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function BarberLayout({
  children,
}: {
  children: ReactNode;
}) {
  const session = await requirePageRole("BARBER");
  return <BarberShell user={session}>{children}</BarberShell>;
}
