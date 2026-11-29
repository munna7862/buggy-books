const response = http.post(BACKEND_URL + CONFIG_PATH, {
  headers: { 'Content-Type': 'application/json', 'x-bypass-rate-limit': 'true' },
  body: '{"mobileSimulatedOffline":true}',
});
if (response.status !== 200) {
  throw new Error('Setting mobileSimulatedOffline failed with HTTP ' + response.status + ': ' + response.body);
}
