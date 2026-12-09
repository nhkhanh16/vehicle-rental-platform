import { randomBytes } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";

function readExistingEnv(envFile) {
  try {
    return readFileSync(envFile, "utf8");
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  }
}

function prepareEnv(path, secrets, templatePath = path + ".example") {
  const envFile = new URL("../" + path, import.meta.url);
  const existingEnv = readExistingEnv(envFile);
  const isNew = existingEnv === null;
  const source = existingEnv ?? readFileSync(new URL("../" + templatePath, import.meta.url), "utf8");
  const newline = source.includes("\r\n") ? "\r\n" : "\n";
  const lines = source.split(/\r?\n/);
  const generated = [];

  for (const { name, encoding = "base64url", bytes = 24, templateValue, initialOnly } of secrets) {
    if (initialOnly && !isNew) continue;
    const assignment = new RegExp("^\\s*" + name + "\\s*=(.*)$");
    const index = lines.findLastIndex((line) => assignment.test(line));
    const value = index < 0 ? "" : lines[index].match(assignment)[1].trim();
    if (value && !(isNew && value === templateValue)) continue;

    const line = name + "=" + randomBytes(bytes).toString(encoding);
    if (index >= 0) {
      lines[index] = line;
    } else {
      const insertionIndex = lines.at(-1) === "" ? lines.length - 1 : lines.length;
      lines.splice(insertionIndex, 0, line);
    }
    generated.push(name);
  }

  if (isNew || generated.length > 0) {
    writeFileSync(envFile, lines.join(newline), { flag: isNew ? "wx" : "w", mode: 0o600 });
  }
  console.log(generated.length > 0
    ? "Đã sinh " + generated.join(", ") + " trong " + path + "."
    : "Cấu hình " + path + " đã sẵn sàng.");
}

prepareEnv("backend/.env", [
  { name: "POSTGRES_PASSWORD", templateValue: "your_password_here" },
  { name: "JWT_SECRET", bytes: 32, encoding: "base64" },
  { name: "DEMO_SEED_PASSWORD", bytes: 18, initialOnly: true },
]);
prepareEnv(".env", [
  { name: "RABBITMQ_PASSWORD" },
  { name: "NOTIFICATION_DB_PASSWORD" },
  { name: "NOTIFICATION_DB_ROOT_PASSWORD" },
]);
prepareEnv("frontend/.env.local", [], "frontend/.env.example");

console.log("Nếu dùng tài khoản mẫu, xem DEMO_SEED_PASSWORD trong backend/.env.");

