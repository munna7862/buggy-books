// Forces POST /api/checkout/process to fail with 500 stochastic payment timeout.
// Runs inside Maestro's JavaScript engine.
const response = http.post(BACKEND_URL + CONFIG_PATH, {
  headers: { 'Content-Type': 'application/json', 'x-bypass-rate-limit': 'true' },
  body: '{"checkoutFailureRate":1.0}',
});
if (response.status !== 200) {
  throw new Error('Setting checkout failure rate failed with HTTP ' + response.status + ': ' + response.body);
}
