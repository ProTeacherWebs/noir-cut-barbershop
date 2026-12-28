import { getTelegramBot } from "@/bot/bot";

async function main() {
  const bot = getTelegramBot();
  if (!bot) {
    console.error("TELEGRAM_BOT_TOKEN is missing in .env");
    process.exit(1);
  }

  await bot.api.deleteWebhook({ drop_pending_updates: false });
  const me = await bot.api.getMe();
  console.log(`@${me.username} (id=${me.id}) polling started`);

  await bot.start({
    onStart: () => {
      console.log(`Telegram bot @${me.username} is ready for messages`);
    },
  });
}

main().catch((error) => {
  console.error("Bot polling error:", error);
  process.exit(1);
});
