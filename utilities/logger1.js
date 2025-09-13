const fs = require("fs");
const path = require("path");

const IST_TZ = "Asia/Kolkata";

function istDateStamp() {
  // YYYY-MM-DD in IST (for file name)
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: IST_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date()); // e.g. 2025-09-03
}

function istTimestamp() {
  // DD-MM-YYYY HH:mm:ss in IST
  const d = new Date();

  const day = new Intl.DateTimeFormat("en", { timeZone: IST_TZ, day: "2-digit" }).format(d);
  const month = new Intl.DateTimeFormat("en", { timeZone: IST_TZ, month: "2-digit" }).format(d);
  const year = new Intl.DateTimeFormat("en", { timeZone: IST_TZ, year: "numeric" }).format(d);

  const time = new Intl.DateTimeFormat("en-GB", {
    timeZone: IST_TZ,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(d);

  return `${day}-${month}-${year} ${time}`;
}


// -------- File helpers --------
const logDir = path.join(__dirname, "../uploads/logs");
if (!fs.existsSync(logDir)) fs.mkdirSync(logDir, { recursive: true });

function logFilePath() {
  return path.join(logDir, `${istDateStamp()}.log`);
}

// -------- Serialization (handles Error, Buffer, circular) --------
function circularReplacer() {
  const seen = new WeakSet();
  return (key, value) => {
    if (typeof value === "object" && value !== null) {
      if (seen.has(value)) return "[Circular]";
      seen.add(value);
      if (Buffer.isBuffer(value)) return `Buffer(${value.length} bytes)`;
    }
    return value;
  };
}

function serializeArg(arg) {
  if (arg instanceof Error) {

    const out = {
      name: arg.name,
      message: arg.message,
      stack: arg.stack,
    };
    if (arg.code) out.code = arg.code;
    if (arg.cause) {
      out.cause = arg.cause instanceof Error
        ? { name: arg.cause.name, message: arg.cause.message, stack: arg.cause.stack }
        : arg.cause;
    }

    try {
      Object.assign(out, arg);
    } catch {}
    return JSON.stringify(out, circularReplacer());
  }

  if (typeof arg === "object" && arg !== null) {
    try {
      return JSON.stringify(arg, circularReplacer());
    } catch {
      return "[Unserializable Object]";
    }
  }

  if (arg === undefined) return "undefined";
  return String(arg);
}

// -------- Core write (no console to avoid recursion) --------
function writeLine(level, parts) {
  const line = `${istTimestamp()}: [${level}] ${parts.map(serializeArg).join(" ")}\n`;
  try {
    fs.appendFileSync(logFilePath(), line, "utf8");
  } catch (e) {
    try {
      fs.appendFileSync(path.join(logDir, "fallback.log"), line, "utf8");
    } catch {}
  }
}


// -------- Public log APIs --------
function info(...args)  { writeLine("INFO",  args); }
function warn(...args)  { writeLine("WARN",  args); }
function error(...args) { writeLine("ERROR", args); }
function log(...args)   { writeLine("LOG",   args); }

// -------- Console hook --------
function hookConsole() {
  const original = {
    log: console.log,
    warn: console.warn,
    error: console.error,
  };
  console.log = (...a) => { writeLine("LOG",   a); original.log.apply(console, a); };
  console.warn = (...a) => { writeLine("WARN",  a); original.warn.apply(console, a); };
  console.error = (...a) => { writeLine("ERROR", a); original.error.apply(console, a); };
  return () => { // unhook if ever needed
    console.log = original.log;
    console.warn = original.warn;
    console.error = original.error;
  };
}

// -------- Request logger (adds req.id, duration) --------
function shortId() {
  return (Date.now().toString(36) + Math.random().toString(36).slice(2, 8)).toUpperCase();
}

function safeBodyPreview(req) {
  try {
    if (Buffer.isBuffer(req.body)) {
      return { type: "buffer", bytes: req.body.length };
    }

    const str = JSON.stringify(req.body ?? {}, circularReplacer());
    return str.length > 4000 ? str.slice(0, 4000) + " …[truncated]" : JSON.parse(str);
  } catch {
    return "[unavailable]";
  }
}

function requestLogger(req, res, next) {
  req.id = req.id || shortId();
  const start = process.hrtime.bigint();

  info("REQ",
    { id: req.id, method: req.method, url: req.originalUrl || req.url },
    { ip: req.ip || req.connection?.remoteAddress },
    { ua: req.headers["user-agent"] },
    { supportKey: req.headers["supportkey"] },
    { body: safeBodyPreview(req) }
  );

  res.on("finish", () => {
    const durMs = Number(process.hrtime.bigint() - start) / 1e6;
    info("RES",
      { id: req.id, status: res.statusCode, duration_ms: Math.round(durMs) }
    );
  });

  next();
}

// -------- Global process listeners --------
function captureUnhandled() {
  process.on("unhandledRejection", (reason, promise) => {
    error("UnhandledRejection", { reason, promise: "[Promise]" });
  });
  process.on("uncaughtException", (err) => {
    error("UncaughtException", err);
  });
}

module.exports = {
  log, info, warn, error,
  hookConsole,
  requestLogger,
  captureUnhandled,
};
