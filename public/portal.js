const form = document.getElementById("payment-form");
const statusMsg = document.getElementById("status-msg");

// Read clientMac and clientIp from the URL if present (e.g., ?clientMac=...&clientIp=...)
const urlParams = new URLSearchParams(window.location.search);
const clientMac = urlParams.get("clientMac") || "00:00:00:00:00:00";
const clientIp = urlParams.get("clientIp") || "";

form.addEventListener("submit", async function (event) {
  event.preventDefault();

  const selectedBundle = document.querySelector('input[name="bundle"]:checked').value;
  const phone = document.getElementById("phone").value;
  const provider = document.getElementById("provider").value;

  statusMsg.textContent = "Processing payment...";

  try {
    const response = await fetch("/api/pay", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        phone,
        provider,
        bundle: selectedBundle,
        clientMac,
        clientIp
      })
    });

    const data = await response.json();

    if (data.success) {
      statusMsg.textContent = `${data.message} IP: ${data.session.ip} | Expires: ${new Date(data.session.expires_at).toLocaleString()}`;
      form.reset();
    } else {
      statusMsg.textContent = "Payment failed. Please try again.";
    }
  } catch (error) {
    statusMsg.textContent = "Could not connect to server. Make sure node server.js is running.";
  }
});