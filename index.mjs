// index.mjs — чат на LightPush + Filter с никнеймом
import {
  createLightNode,
  waitForRemotePeer,
  createEncoder,
  createDecoder,
  Protocols,
} from "@waku/sdk";
import readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";

const ROOM = process.argv[2] || "general";
const contentTopic = `/chat/${ROOM}/1/proto`;
const enc = new TextEncoder();
const dec = new TextDecoder();

async function main() {
  console.log("🚀 Запускаем light-node Waku...");

  // создаём интерфейс для ввода
  const rl = readline.createInterface({ input, output });

  // спросим ник
  const username = await rl.question("Введите свой ник: ");
  console.log(`👋 Привет, ${username}! Подключаемся к сети...`);

  // создаём light node
  const node = await createLightNode({ defaultBootstrap: true });
  await node.start();

  // ждём peer'ов для Filter и LightPush
  await waitForRemotePeer(node, [Protocols.Filter, Protocols.LightPush]);

  console.log(`✅ Подключён к Waku. Комната: "${ROOM}"`);
  console.log("🗨️ Печатай сообщение и жми Enter. Ctrl+C — выход.");

  // подписка (Filter)
  const decoder = createDecoder(contentTopic);
  await node.filter.subscribe([decoder], (msg) => {
    if (!msg?.payload) return;
    const text = dec.decode(msg.payload);
    const ts = new Date().toLocaleTimeString();
    process.stdout.write(`\n[${ts}] ${text}\n> `);
  });

  // интерфейс ввода сообщений
  rl.setPrompt("> ");
  rl.prompt();

  const encoder = createEncoder({ contentTopic });

  rl.on("line", async (line) => {
    const msg = line.trim();
    if (!msg) return rl.prompt();
    const fullMsg = `<${username}> ${msg}`;
    try {
      await node.lightPush.send(encoder, { payload: enc.encode(fullMsg) });
    } catch (err) {
      console.error("❌ Ошибка при отправке:", err);
    }
    rl.prompt();
  });

  process.on("SIGINT", async () => {
    console.log("\n⏹ Отключаемся...");
    await node.stop();
    process.exit(0);
  });
}

main().catch((err) => {
  console.error("Ошибка запуска:", err);
  process.exit(1);
});
