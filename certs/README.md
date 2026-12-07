# Certificates go here

This folder is where `merchant-id.pem` and `merchant-id.key` would live once
you have a real Apple Merchant Identity Certificate. Never commit real
certificates or private keys to source control — this folder is a local-only
placeholder.

To generate the real ones (once you have an Apple Developer account):

1. Apple Developer portal → Certificates, Identifiers & Profiles → Identifiers
   → Merchant IDs → **+** → create `merchant.com.yourdomain.whatever`.
2. On your Mac, open **Keychain Access** → Certificate Assistant → Request a
   Certificate From a Certificate Authority → save a CSR file to disk.
3. Back in the portal, under your new Merchant ID → **Create Certificate**
   next to "Merchant Identity Certificate" → upload the CSR.
4. Download the resulting `.cer` file, double-click to install it into
   Keychain Access, then export it as a `.p12` (right-click → Export).
5. Convert the `.p12` into the PEM/key pair this server expects:
   ```
   openssl pkcs12 -in MerchantIdentity.p12 -clcerts -nokeys -out merchant-id.pem
   openssl pkcs12 -in MerchantIdentity.p12 -nocerts -nodes -out merchant-id.key
   ```
6. Drop both files in this folder, then flip `USE_REAL_APPLE_CALL = true` in
   `server.js`.

The **Payment Processing Certificate** (the other one, ECC P-256) is
generated the same way but is normally handed to your PSP, not kept on your
own server — they're the ones decrypting the payment token, not you.
