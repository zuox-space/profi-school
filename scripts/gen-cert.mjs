/**
 * Генерирует самоподписанный сертификат для dev-сервера с текущим IP в локальной сети.
 * Нужен, чтобы телефон открывал https://<LAN-IP>:3000 без ERR_CERT_COMMON_NAME_INVALID.
 *
 * Запуск: pnpm cert:lan
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { networkInterfaces } from "node:os";
import { join } from "node:path";

const OPENSSL_CANDIDATES = [
  "C:\\Program Files\\Git\\usr\\bin\\openssl.exe",
  "C:\\Program Files\\OpenSSL-Win64\\bin\\openssl.exe",
  "/usr/bin/openssl",
  "/usr/local/bin/openssl",
];

function findOpenssl() {
  for (const candidate of OPENSSL_CANDIDATES) {
    if (existsSync(candidate)) return candidate;
  }
  return "openssl";
}

function lanAddresses() {
  const found = new Set();
  for (const list of Object.values(networkInterfaces())) {
    for (const item of list ?? []) {
      if (item.family !== "IPv4" || item.internal) continue;
      if (item.address.startsWith("169.254.")) continue;
      found.add(item.address);
    }
  }
  return [...found];
}

const addresses = lanAddresses();
if (addresses.length === 0) {
  console.error("Не нашёл ни одного IPv4-адреса в локальной сети.");
  process.exit(1);
}

const dir = join(process.cwd(), "certificates");
mkdirSync(dir, { recursive: true });

const sanEntries = [
  ...addresses.map((address) => `IP:${address}`),
  "IP:127.0.0.1",
  "IP:0.0.0.0",
  "DNS:localhost",
].join(", ");

const config = `[req]
distinguished_name = dn
x509_extensions = v3
prompt = no
[dn]
CN = ${addresses[0]}
O = Kurpoints dev
[v3]
subjectAltName = ${sanEntries}
basicConstraints = CA:FALSE
keyUsage = digitalSignature, keyEncipherment
extendedKeyUsage = serverAuth
`;

const configPath = join(dir, "openssl.cnf");
writeFileSync(configPath, config, "utf8");

const openssl = findOpenssl();
execFileSync(
  openssl,
  [
    "req",
    "-x509",
    "-newkey",
    "rsa:2048",
    "-nodes",
    "-keyout",
    join(dir, "lan-key.pem"),
    "-out",
    join(dir, "lan-cert.pem"),
    "-days",
    "365",
    "-config",
    configPath,
  ],
  { stdio: "inherit" },
);

console.log(`\nГотово. Сертификат для: ${addresses.join(", ")}`);
console.log(`Откройте с телефона: https://${addresses[0]}:3000`);
