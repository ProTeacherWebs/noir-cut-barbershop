import { MiniAppClient } from "@/components/tg/MiniAppClient";
import { getPublicBookingData } from "@/lib/public-data";

export const dynamic = "force-dynamic";

export default async function TelegramMiniAppPage() {
  const { categories, services, barbers } = await getPublicBookingData();
  return (
    <MiniAppClient
      categories={categories}
      services={services}
      barbers={barbers}
    />
  );
}
