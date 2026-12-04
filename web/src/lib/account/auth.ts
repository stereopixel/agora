/** better-auth's browser client (email codes and passkeys), loaded only when someone signs in. */
import { createAuthClient } from 'better-auth/client';
import { emailOTPClient } from 'better-auth/client/plugins';
import { passkeyClient } from '@better-auth/passkey/client';

export const authClient = createAuthClient({
	basePath: '/api/auth',
	plugins: [emailOTPClient(), passkeyClient()]
});
