// Doorgeefluik voor de website: schrijft statussen, notities en wijken in de iCloud-database
// van de Huizenjacht-app met de server-to-server-sleutel, zodat niemand met een Apple ID hoeft in te loggen.
// Alleen eigen web-records van de vier huisgenoten; woningen zelf kunnen hier niet worden aangeraakt.
// Omgevingsvariabelen (Vercel): CK_KEY_ID, CK_KEY_PEM.
const crypto = require("crypto");

const CONTAINER = "iCloud.com.maxba.huizenjacht";
const ENV = process.env.CK_ENV || "production";
const NAMEN = ["max", "tessel", "guus", "matthijs"];
const TYPES = {
  Oordeel: ["woning", "s", "reden", "naam", "at", "melden", "melding"],
  Notitie: ["woning", "tekst", "naam", "at"],
  Wijken: ["p1", "p2", "naam", "at"],
};
const ORIGINS = ["https://maxba-ai.github.io", "https://huizenjacht-web.vercel.app"];

function check(body) {
  const ops = body && body.operations;
  if (!Array.isArray(ops) || ops.length !== 1) return "precies één wijziging per keer";
  const op = ops[0], r = op.record || {};
  if (op.operationType !== "forceReplace") return "alleen forceReplace";
  const allowed = TYPES[r.recordType];
  if (!allowed) return "recordtype niet toegestaan";
  const m = /^(.+)~web-([a-z]+)$/.exec(r.recordName || "");
  if (!m || !NAMEN.includes(m[2])) return "recordnaam niet toegestaan";
  const woning = r.recordType === "Notitie" ? (m[1].startsWith("notitie~") ? m[1].slice(8) : null) : m[1];
  if (r.recordType === "Wijken" ? m[1] !== "wijken" : !woning || woning.length > 64 || woning.includes("~")) return "recordnaam niet toegestaan";
  const f = r.fields || {};
  for (const k of Object.keys(f)) if (!allowed.includes(k)) return "veld niet toegestaan: " + k;
  if (r.recordType !== "Wijken" && (f.woning || {}).value !== woning) return "woning klopt niet met recordnaam";
  if ((f.naam || {}).value && (f.naam.value || "").toLowerCase() !== m[2]) return "naam klopt niet met recordnaam";
  if (f.melden && ![0, 1].includes(f.melden.value)) return "melden moet 0 of 1 zijn";
  if (f.melding && (typeof f.melding.value !== "string" || f.melding.value.length > 200)) return "melding te lang";
  if (f.melding && (f.melden || {}).value !== 1) return "melding alleen samen met melden 1";
  if (JSON.stringify(body).length > 20000) return "te groot";
  return null;
}

module.exports = async (req, res) => {
  const origin = req.headers.origin || "";
  if (ORIGINS.includes(origin)) res.setHeader("Access-Control-Allow-Origin", origin);
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") return res.status(405).json({ reason: "alleen POST" });

  let body = req.body;
  if (typeof body === "string") { try { body = JSON.parse(body); } catch { body = null; } }
  const err = check(body);
  if (err) return res.status(400).json({ reason: err });

  const clean = { operations: body.operations, atomic: false };
  const data = JSON.stringify(clean);
  const sub = `/database/1/${CONTAINER}/${ENV}/public/records/modify`;
  const date = new Date().toISOString().replace(/\.\d+Z$/, "Z");
  const hash = crypto.createHash("sha256").update(data).digest("base64");
  const sig = crypto.sign("sha256", Buffer.from(`${date}:${hash}:${sub}`), process.env.CK_KEY_PEM.replace(/\\n/g, "\n")).toString("base64");
  const r = await fetch("https://api.apple-cloudkit.com" + sub, {
    method: "POST", body: data,
    headers: { "Content-Type": "application/json", "X-Apple-CloudKit-Request-KeyID": process.env.CK_KEY_ID,
      "X-Apple-CloudKit-Request-ISO8601Date": date, "X-Apple-CloudKit-Request-SignatureV1": sig },
  });
  const text = await r.text();
  res.status(r.status).setHeader("Content-Type", "application/json");
  return res.send(text);
};
