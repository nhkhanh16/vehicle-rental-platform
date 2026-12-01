import { randomBytes } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";

const envFile = new URL("../backend/.env", import.meta.url);
const envTemplate = new URL("../backend/.env.example", import.meta.url);

function readExistingEnv() {
  try {
    return readFileSync(envFile, "utf8");
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  }
}

const existingEnv = readExistingEnv();
const isNew = existingEnv === null;
const source = existingEnv ?? readFileSync(envTemplate, "utf8");
const newline = source.includes("\r\n") ? "\r\n" : "\n";
const lines = source.split(/\r?\n/);
const generatedFields = [];

function fillSecret(name, generate, templateValue = "") {
  const assignment = new RegExp("^\\s*" + name + "\\s*=(.*)$");
  const index = lines.findLastIndex((line) => assignment.test(line));

  if (index !== -1) {
    const value = lines[index].match(assignment)[1].trim();
    if (value && !(isNew && value === templateValue)) return;

    lines[index] = name + "=" + generate();
  } else {
    const insertionIndex = lines.at(-1) === "" ? lines.length - 1 : lines.length;
    lines.splice(insertionIndex, 0, name + "=" + generate());
  }

  generatedFields.push(name);
}

fillSecret("POSTGRES_PASSWORD", () => randomBytes(24).toString("base64url"), "your_password_here");
fillSecret("JWT_SECRET", () => randomBytes(32).toString("base64"));

if (isNew) {
  fillSecret("DEMO_SEED_PASSWORD", () => randomBytes(18).toString("base64url"));
}

if (isNew || generatedFields.length > 0) {
  writeFileSync(envFile, lines.join(newline), { flag: isNew ? "wx" : "w", mode: 0o600 });
}

if (generatedFields.length > 0) {
  console.log("Đã sinh " + generatedFields.join(", ") + " trong backend/.env.");
} else {
  console.log("Cấu hình backend/.env đã sẵn sàng.");
}

console.log("Xem mật khẩu đăng nhập mẫu ở dòng DEMO_SEED_PASSWORD trong backend/.env.");

