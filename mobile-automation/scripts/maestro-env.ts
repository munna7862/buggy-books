import {
  API_ROUTES,
  MOBILE_APP_ID,
  MOBILE_TEST_IDS,
  SEEDED_BOOKS,
  SEEDED_USERS,
  bookRowTestId,
  cartItemRemoveTestId,
  cartItemRowTestId,
  wishlistItemMoveDownTestId,
  wishlistItemMoveToCartTestId,
  wishlistItemMoveUpTestId,
  wishlistItemPriorityTestId,
  wishlistItemRemoveTestId,
  wishlistItemRowTestId,
} from '@buggybooks/contracts';

/** Converts camelCase to UPPER_SNAKE_CASE, e.g. bookCount -> BOOK_COUNT. */
function toEnvKey(...parts: string[]): string {
  return parts.map((p) => p.replace(/([a-z0-9])([A-Z])/g, '$1_$2').toUpperCase()).join('_');
}

/**
 * Builds the variables the Maestro flows use, all from @buggybooks/contracts:
 * LOGIN_USERNAME, CATALOG_WELCOME, USER_TESTUSER_PASSWORD, RESET_PATH, ...
 */
export function maestroEnv(backendUrl: string): Record<string, string> {
  const env: Record<string, string> = {
    APP_ID: MOBILE_APP_ID,
    BACKEND_URL: backendUrl,
    RESET_PATH: API_ROUTES.testReset.path,
    CONFIG_PATH: API_ROUTES.updateTestConfig.path,
  };

  for (const [screen, ids] of Object.entries(MOBILE_TEST_IDS)) {
    for (const [name, id] of Object.entries(ids)) env[toEnvKey(screen, name)] = id;
  }
  for (const [key, user] of Object.entries(SEEDED_USERS)) {
    env[toEnvKey('user', key, 'username')] = user.username;
    env[toEnvKey('user', key, 'password')] = user.password;
  }
  for (const { id, title } of SEEDED_BOOKS) {
    env[toEnvKey('book', 'row', id)] = bookRowTestId(id);
    env[toEnvKey('book', 'title', id)] = title;
    env[toEnvKey('cart', 'item', id)] = cartItemRowTestId(id);
    env[toEnvKey('cart', 'item', 'remove', id)] = cartItemRemoveTestId(id);
    env[toEnvKey('wishlist', 'item', id)] = wishlistItemRowTestId(id);
    env[toEnvKey('wishlist', 'item', 'priority', id)] = wishlistItemPriorityTestId(id);
    env[toEnvKey('wishlist', 'item', 'up', id)] = wishlistItemMoveUpTestId(id);
    env[toEnvKey('wishlist', 'item', 'down', id)] = wishlistItemMoveDownTestId(id);
    env[toEnvKey('wishlist', 'item', 'move', 'to', 'cart', id)] = wishlistItemMoveToCartTestId(id);
    env[toEnvKey('wishlist', 'item', 'remove', id)] = wishlistItemRemoveTestId(id);
  }
  return env;
}

export function maestroEnvArgs(backendUrl: string): string[] {
  return Object.entries(maestroEnv(backendUrl)).flatMap(([key, value]) => ['-e', `${key}=${value}`]);
}

// `npm run maestro:env` prints the variables, one KEY=value per line.
if (require.main === module) {
  const env = maestroEnv(process.env.BACKEND_URL ?? 'http://localhost:4000');
  for (const [key, value] of Object.entries(env)) {
    process.stdout.write(`${key}=${key.startsWith('USER_') && key.endsWith('_PASSWORD') ? '***' : value}\n`);
  }
}
