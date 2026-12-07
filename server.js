/**
 * Dummy Apple Pay Merchant Site — Server
 * ---------------------------------------
 * This implements the real server-side shape of an Apple Pay web integration,
 * following Apple's Merchant Integration Guide lifecycle:
 *
 *   1. Serve the domain-association file (proves you control the domain)
 *   2. /validate-merchant  — called when the browser opens the payment sheet.
 *      The REAL version calls Apple's merchant session endpoint over mutual
 *      TLS using your Merchant Identity Certificate. That call is stubbed
 *      here (see validateMerchantWithApple below) because it requires a
 *      real Apple Developer account + cert — but the request/response shape
 *      is exactly right, so you can swap in the real call later.
 *   3. /process-payment    — receives the encrypted PKPaymentToken from the
 *      browser after the user authenticates. In production this payload
 *      gets handed to your PSP (Stripe, Adyen, etc.) for decryption +
 *      authorization — a PSP never lets you see raw card data. Here we just
 *      log the token shape so you can see what a real one looks like.
 *
 * To go live, see README.md — you need:
 *   - An Apple Developer Program account ($99/yr)
 *   - A domain you control, served over HTTPS
 *   - A registered Merchant ID (merchant.com.yourdomain.whatever)
 *   - A Merchant Identity Certificate (RSA 2048) — used for step 2
 *   - A Payment Processing Certificate (ECC P-256) — used by your PSP for step 3
 */

const express = require("express");
const path = require("path");
const https = require("https");

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

// ---------------------------------------------------------------------------
// STEP 0: Domain verification
// Apple requires a file at this exact path, downloaded from the Apple
// Developer portal when you register your domain against your Merchant ID.
// It proves you control the domain before Apple will let it request sessions.
// ---------------------------------------------------------------------------
app.get("/.well-known/apple-developer-merchantid-domain-association", (req, res) => {
  res.type("text/plain").send(
    "# PLACEHOLDER — replace this file's contents with the exact file Apple\n" +
    "# generates for you in the Developer portal under\n" +
    "# Certificates, Identifiers & Profiles > Merchant IDs > <your merchant ID> > \n" +
    "# Merchant Domains > Add Domain. It's a signed blob, not something you write by hand."
  );
});

// ---------------------------------------------------------------------------
// STEP 1: Merchant validation
// The browser calls this the moment the user taps the Apple Pay button and
// Safari needs to confirm you're a legitimate, registered merchant before
// showing the payment sheet.
// ---------------------------------------------------------------------------
app.post("/validate-merchant", async (req, res) => {
  const { validationURL } = req.body;
  console.log("[validate-merchant] Apple asked us to validate against:", validationURL);

  try {
    const merchantSession = await validateMerchantWithApple(validationURL);
    res.json(merchantSession);
  } catch (err) {
    console.error("[validate-merchant] failed:", err.message);
    res.status(500).json({ error: err.message });
  }
});

/**
 * The REAL implementation of this function does an HTTPS POST to the
 * validationURL Apple gives you (a one-time-use URL, different every
 * session), authenticating the TLS connection with your Merchant Identity
 * Certificate (mutual TLS — Apple checks your cert, not a header or token).
 *
 * Real request body sent to Apple:
 *   {
 *     "merchantIdentifier": "merchant.com.yourdomain.whatever",
 *     "displayName": "Dummy Merchant Co",
 *     "initiative": "web",
 *     "initiativeContext": "yourdomain.com"
 *   }
 *
 * Real response from Apple (the "merchant session") gets passed straight
 * back to the browser's completeMerchantValidation() call unmodified.
 *
 * Uncomment and fill in CERT_PATH / KEY_PATH once you have a real
 * Merchant Identity Certificate to flip this from simulated to live.
 */
async function validateMerchantWithApple(validationURL) {
  const USE_REAL_APPLE_CALL = false; // flip to true once certs/merchant-id.pem exists

  if (!USE_REAL_APPLE_CALL) {
    // Simulated response — same shape Apple would actually return, so your
    // front-end code and error handling can be built/tested against it now.
    return {
      epochTimestamp: Date.now(),
      expiresAt: Date.now() + 1000 * 60 * 5,
      merchantSessionIdentifier: "SIMULATED." + Math.random().toString(36).slice(2),
      nonce: Math.random().toString(36).slice(2),
      merchantIdentifier: "merchant.com.example.dummy",
      domainName: "example.com",
      displayName: "Dummy Merchant Co (SIMULATED — not a real Apple session)",
      signature: "SIMULATED_SIGNATURE",
    };
  }

  // --- Real version (needs certs/merchant-id.pem + certs/merchant-id.key) ---
  const fs = require("fs");
  const agent = new https.Agent({
    cert: fs.readFileSync(path.join(__dirname, "certs", "merchant-id.pem")),
    key: fs.readFileSync(path.join(__dirname, "certs", "merchant-id.key")),
  });

  const body = JSON.stringify({
    merchantIdentifier: "merchant.com.yourdomain.whatever", // your real Merchant ID
    displayName: "Dummy Merchant Co",
    initiative: "web",
    initiativeContext: "yourdomain.com", // your real, verified domain
  });

  const url = new URL(validationURL);
  return new Promise((resolve, reject) => {
    const reqOut = https.request(
      {
        hostname: url.hostname,
        path: url.pathname,
        method: "POST",
        agent,
        headers: {
          "Content-Type": "application/json",
          "Content-Length": Buffer.byteLength(body),
        },
      },
      (resApple) => {
        let data = "";
        resApple.on("data", (chunk) => (data += chunk));
        resApple.on("end", () => {
          try {
            resolve(JSON.parse(data));
          } catch (e) {
            reject(new Error("Could not parse Apple's response: " + data));
          }
        });
      }
    );
    reqOut.on("error", reject);
    reqOut.write(body);
    reqOut.end();
  });
}

// ---------------------------------------------------------------------------
// STEP 2: Payment authorization
// Fires once the user approves with Face ID / Touch ID / watch double-click.
// The browser hands you an encrypted PKPaymentToken — this is the payload
// your PSP decrypts using the Payment Processing Certificate's private key.
// You (the merchant) never see raw card data; it passes through encrypted.
// ---------------------------------------------------------------------------
app.post("/process-payment", (req, res) => {
  const { payment } = req.body;

  console.log("[process-payment] Received PKPaymentToken shape:");
  console.log(JSON.stringify(payment, null, 2));

  // In production: hand `payment.token.paymentData` to your PSP's API
  // (e.g. Stripe's `sources` API with Apple Pay, or Adyen's /payments
  // endpoint) along with your Payment Processing Certificate context.
  // The PSP decrypts, runs authorization against the network/issuer, and
  // returns an approve/decline — THAT'S what determines STATUS_SUCCESS vs
  // STATUS_FAILURE below in a real integration.

  const simulatedApproval = true;
  res.json({ status: simulatedApproval ? "success" : "failure" });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Dummy Apple Pay merchant site running at http://localhost:${PORT}`);
  console.log(`Note: the real Apple Pay button only activates on HTTPS + a`);
  console.log(`domain registered with your Merchant ID — see README.md.`);
});
