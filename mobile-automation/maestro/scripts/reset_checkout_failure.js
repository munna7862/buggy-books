// Restores POST /api/checkout/process failure rate to 0.
// Runs inside Maestro's JavaScript engine.
const response = http.post(BACKEND_URL + CONFIG_PATH, {
  headers: { 'Content-Type': 'application/json', 'x-bypass-rate-limit': 'true' },
  body: '{"checkoutFailureRate":0}',
});
if (response.status !== 200) {
  throw new Error('Resetting checkout failure rate failed with HTTP ' + response.status + ': ' + response.body);
}
