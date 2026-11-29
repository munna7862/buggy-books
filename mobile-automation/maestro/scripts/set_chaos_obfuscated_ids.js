const response = http.post(BACKEND_URL + CONFIG_PATH, {
  headers: { 'Content-Type': 'application/json', 'x-bypass-rate-limit': 'true' },
  body: '{"mobileObfuscatedIds":true}',
});
if (response.status !== 200) {
  throw new Error('Setting mobileObfuscatedIds failed with HTTP ' + response.status + ': ' + response.body);
}
