// Only report configuration keys and fixed messages. Never echo supplied values.
function publicOrigin(value) {
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase().replace(/\.$/, "");
    if (url.protocol !== "https:" || url.username || url.password ||
        url.pathname !== "/" || url.search || url.hash ||
        host === "localhost" || host.endsWith(".localhost") ||
        /^(127\.|0\.0\.0\.0$|\[::1\]$)/.test(host)) return null;
    return url.origin;
  } catch {
    return null;
  }
}

export function checkProduction(env) {
  const errors = [];
  const warnings = [];
  for (const key of ["DATABASE_URL", "DIRECT_URL"]) {
    const url = URL.parse(env[key] ?? "");
    if (!url?.hostname || !["postgres:", "postgresql:"].includes(url.protocol)) {
      errors.push(key + " must be a PostgreSQL connection URL");
    }
  }

  const secret = env.AUTH_SECRET ?? env.NEXTAUTH_SECRET;
  if (!secret || secret.trim().length < 32) {
    errors.push("Set AUTH_SECRET or NEXTAUTH_SECRET to a random secret of at least 32 characters");
  }
  if (env.AUTH_SECRET != null && env.NEXTAUTH_SECRET != null && env.AUTH_SECRET !== env.NEXTAUTH_SECRET) {
    errors.push("Conflicting AUTH_SECRET and NEXTAUTH_SECRET");
  }

  const origin = publicOrigin(env.NEXTAUTH_URL || env.AUTH_URL);
  if (!origin) errors.push("NEXTAUTH_URL or AUTH_URL must be a public HTTPS origin");
  for (const key of ["NEXTAUTH_URL", "AUTH_URL", "NEXT_PUBLIC_SITE_URL"]) {
    if (env[key] && publicOrigin(env[key]) !== origin) errors.push(key + " must match the application origin");
  }

  if (env.ALLOW_DEMO_SEED === "yes") errors.push("Remove ALLOW_DEMO_SEED from production");
  const groups = [
    ["Google sign-in", ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"]],
    ["Email and password recovery", ["RESEND_API_KEY", "EMAIL_FROM"]],
    ["Photo uploads", ["NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME", "CLOUDINARY_API_KEY", "CLOUDINARY_API_SECRET"]],
  ];
  for (const [feature, keys] of groups) {
    const missing = keys.filter(key => !env[key]?.trim());
    if (missing.length === keys.length) warnings.push("Disabled feature " + feature);
    else if (missing.length) errors.push(feature + " requires " + missing.join(", "));
  }
  if (env.EMAIL_FROM && /@resend\.dev>?\s*$/i.test(env.EMAIL_FROM)) {
    warnings.push("EMAIL_FROM uses the Resend test domain. Verify the sender before launch");
  }
  return { errors, warnings };
}

export function verifyProduction(env) {
  const { errors, warnings } = checkProduction(env);
  for (const warning of warnings) console.warn("[configuration] " + warning);
  if (errors.length) throw new Error(errors.join("\n"));
}
