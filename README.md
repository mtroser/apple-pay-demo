# Dummy Apple Pay Merchant Site

A working, runnable demo of the Apple Pay on the Web integration — built so
you can read and talk through every step of the real flow (the exact thing
Christian floated as something worth trying yourself). It runs today with
simulated responses standing in for Apple's live endpoints; the README below
is the roadmap for swapping those out for the real thing if you decide to
take it further.

## What's actually real here vs. simulated

| Piece | Status |
|---|---|
| Client-side Apple Pay JS integration (button, `ApplePaySession`, event handlers) | **Real** — this is the actual API surface, feature-detected correctly, same code you'd ship in production |
| Server routes (`/validate-merchant`, `/process-payment`, domain-association file) | **Real shape**, simulated contents — same request/response structure Apple expects, but no real network call to Apple yet |
| Merchant session validation (mutual TLS to Apple using your cert) | **Stubbed** — `server.js` has the real implementation written and commented out, behind a `USE_REAL_APPLE_CALL` flag |
| Payment decryption / authorization | **Not implemented** — in a real integration this is your PSP's job (Stripe, Adyen, etc.), not something you build yourself |

## Running it now

```bash
npm install
npm start
```

Then open `http://localhost:3000`. On a non-Safari browser (or Safari
without a device/card that supports Apple Pay) you'll see a fallback
message — that's expected and correct behavior, not a bug. The point of
running it locally first is to read the code and the flow log, not to
trigger a real payment sheet yet.

## What it would take to make the button actually work

Apple Pay on the web has three hard requirements that can't be worked
around — this is why the button won't render a real payment sheet from
`localhost`:

1. **An Apple Developer Program account** ($99/year) — needed to register a
   Merchant ID and generate certificates.
2. **A domain you control, served over HTTPS** — Apple Pay refuses to run
   over plain HTTP, and the domain has to be explicitly registered and
   verified against your Merchant ID (the `.well-known` file this server
   already serves a placeholder for).
3. **A Merchant Identity Certificate** — used for the mutual-TLS call to
   Apple's merchant-session endpoint. See `certs/README.md` for the exact
   steps to generate one.

Rough path, if you want to go all the way to a live button:

1. Buy a cheap domain (or use a subdomain of one you already own) and point
   it at a host that gives you free HTTPS — Vercel, Render, Railway, or
   Netlify all do this with zero config for a static+Node app like this one.
2. Sign up for the Apple Developer Program.
3. Register a Merchant ID, generate the Merchant Identity Certificate
   (steps in `certs/README.md`), and register your domain against it.
4. Download the real domain-association file from the portal and replace
   the placeholder this server currently serves at
   `/.well-known/apple-developer-merchantid-domain-association`.
5. Flip `USE_REAL_APPLE_CALL = true` in `server.js` and point it at your
   real cert files.
6. Deploy, open the live URL in Safari on an iPhone or Mac with a card in
   Wallet, and tap the button for real.

You will **not** need a real PSP relationship to get this far — the
merchant-validation step (steps 1–4 of Apple's lifecycle) works on its own.
You'd only need a PSP if you wanted `/process-payment` to actually decrypt
and authorize a transaction rather than just log the token shape, which is
not necessary for what this exercise is for (being able to speak to the
flow credibly, not processing real money).

## Why this is worth doing before the Dec 17 call

Christian has twice gone deeper than expected on topics he raises casually
(the certificate pairing, the debugging-depth question). Having actually
run this — even just locally, even with the simulated merchant-session
response — means you can describe `onvalidatemerchant`, the mutual-TLS
handshake, and the merchant-session handoff from firsthand experience
building it, not just from reading the Merchant Integration Guide. That's a
noticeably different register in a conversation with someone who lives in
this stuff daily.
