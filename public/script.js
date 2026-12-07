/**
 * Dummy Apple Pay Merchant Site — Client
 * ---------------------------------------
 * This is the real Apple Pay JS integration pattern, following the lifecycle
 * from Apple's own ApplePaySession API:
 *
 *   1. Feature-detect with ApplePaySession.canMakePayments()
 *   2. Build a PaymentRequest (amount, merchant capabilities, supported networks)
 *   3. session.begin() opens the sheet
 *   4. onvalidatemerchant  -> call our server -> server calls Apple -> pass
 *      the merchant session back with session.completeMerchantValidation()
 *   5. onpaymentauthorized -> call our server to "process" the payment ->
 *      tell the sheet success/failure with session.completePayment()
 */

const container = document.getElementById("apple-pay-container");
const log = document.getElementById("flow-log");

function logStep(text, type = "pending") {
  const li = document.createElement("li");
  li.textContent = text;
  li.className = type;
  log.appendChild(li);
  log.scrollTop = log.scrollHeight;
}

function canUseApplePay() {
  // Safari throws InvalidAccessError if canMakePayments() is called from a
  // non-HTTPS document (plain http://localhost does NOT count as secure
  // enough for this specific API, unlike most other browser APIs) — so this
  // has to be wrapped in a try/catch or the whole script dies silently.
  try {
    return !!(window.ApplePaySession && ApplePaySession.canMakePayments());
  } catch (err) {
    console.warn("ApplePaySession.canMakePayments() threw — treating Apple Pay as unavailable:", err.message);
    return false;
  }
}

if (canUseApplePay()) {
  const button = document.createElement("div");
  button.className = "apple-pay-button";
  button.setAttribute("role", "button");
  button.setAttribute("aria-label", "Pay with Apple Pay");
  button.addEventListener("click", startApplePaySession);
  container.appendChild(button);
} else {
  const fallback = document.createElement("div");
  fallback.className = "fallback-message";
  fallback.textContent =
    "Apple Pay isn't available here. Either this isn't Safari, or — just as " +
    "likely even in Safari — this page isn't served over real HTTPS yet: " +
    "Safari refuses to even check for Apple Pay support on plain " +
    "http://localhost (confirmed via an InvalidAccessError in the console), " +
    "unlike most browser APIs that treat localhost as secure. The flow log " +
    "below still shows you the server-side shape either way.";
  container.appendChild(fallback);
}

function startApplePaySession() {
  log.innerHTML = "";
  logStep("Building PaymentRequest…");

  // This structure matches what Apple's docs call a "PaymentRequest" —
  // amount, line items, supported card networks, and what contact info
  // you're requesting from the user.
  const paymentRequest = {
    countryCode: "US",
    currencyCode: "USD",
    supportedNetworks: ["visa", "masterCard", "amex", "discover"],
    merchantCapabilities: ["supports3DS"],
    total: {
      label: "Dummy Merchant Co.",
      amount: "49.00",
    },
    requiredBillingContactFields: ["postalAddress"],
  };

  const session = new ApplePaySession(3, paymentRequest);

  session.onvalidatemerchant = async (event) => {
    logStep("onvalidatemerchant fired — asking our server to validate with Apple…");
    try {
      const response = await fetch("/validate-merchant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ validationURL: event.validationURL }),
      });
      const merchantSession = await response.json();
      logStep("Got merchant session back, completing validation.", "done");
      session.completeMerchantValidation(merchantSession);
    } catch (err) {
      logStep("Merchant validation failed: " + err.message, "error");
      session.abort();
    }
  };

  session.onpaymentauthorized = async (event) => {
    logStep("onpaymentauthorized fired — user approved with Face ID/Touch ID/Watch.");
    try {
      const response = await fetch("/process-payment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ payment: event.payment }),
      });
      const result = await response.json();

      if (result.status === "success") {
        logStep("Server confirmed payment processed. Completing sheet.", "done");
        session.completePayment(ApplePaySession.STATUS_SUCCESS);
      } else {
        logStep("Server reported failure. Completing sheet as failed.", "error");
        session.completePayment(ApplePaySession.STATUS_FAILURE);
      }
    } catch (err) {
      logStep("Payment processing failed: " + err.message, "error");
      session.completePayment(ApplePaySession.STATUS_FAILURE);
    }
  };

  session.oncancel = () => {
    logStep("User cancelled the sheet.", "error");
  };

  logStep("Calling session.begin() — the sheet should appear now.");
  session.begin();
}
