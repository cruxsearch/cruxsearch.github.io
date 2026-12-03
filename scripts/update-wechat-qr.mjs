import { createCipheriv, randomBytes } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";

const imagePath = process.argv[2];
if (!imagePath) throw new Error("Usage: node scripts/update-wechat-qr.mjs <cropped-qr.png>");

const png = readFileSync(imagePath);
if (png.subarray(0, 8).toString("hex") !== "89504e470d0a1a0a") {
  throw new Error("Expected a PNG image");
}

const opener = readFileSync(new URL("../community/open.js", import.meta.url), "utf8");
const [, key] = opener.match(/community\/#([a-f0-9]{64})/);
const iv = randomBytes(12);
const cipher = createCipheriv("aes-256-gcm", Buffer.from(key, "hex"), iv);
const packed = Buffer.concat([iv, cipher.update(png), cipher.final(), cipher.getAuthTag()]);
writeFileSync(new URL("../community/invite.bin", import.meta.url), packed);
