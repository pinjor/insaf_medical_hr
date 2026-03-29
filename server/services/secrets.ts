import crypto from "crypto";

const PREFIX = "enc:v1:";
const ALGO = "aes-256-gcm";
const IV_LENGTH = 12;

const getKey = (): Buffer => {
  const raw = process.env.MACHINE_SECRET_KEY || process.env.JWT_SECRET || "";
  return crypto.createHash("sha256").update(raw).digest();
};

const isEncrypted = (value: string): boolean => value.startsWith(PREFIX);

export const encryptSecret = (value: string): string => {
  if (!value) return value;
  if (isEncrypted(value)) return value;

  const key = getKey();
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGO, key, iv);
  const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();

  return `${PREFIX}${iv.toString("base64")}:${tag.toString("base64")}:${encrypted.toString("base64")}`;
};

export const decryptSecret = (value: string | null | undefined): string | null => {
  if (!value) return null;
  if (!isEncrypted(value)) return value;

  try {
    const encoded = value.slice(PREFIX.length);
    const [ivB64, tagB64, dataB64] = encoded.split(":");
    if (!ivB64 || !tagB64 || !dataB64) return null;

    const key = getKey();
    const iv = Buffer.from(ivB64, "base64");
    const tag = Buffer.from(tagB64, "base64");
    const data = Buffer.from(dataB64, "base64");

    const decipher = crypto.createDecipheriv(ALGO, key, iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([decipher.update(data), decipher.final()]);
    return decrypted.toString("utf8");
  } catch {
    return null;
  }
};

