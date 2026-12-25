import { config } from 'dotenv';
import { fileURLToPath } from 'node:url';

// The same root .env works from npm workspaces and from a direct API start.
// Explicit shell variables win; a local apps/api/.env remains supported.
config({ quiet: true });
config({ path: fileURLToPath(new URL('../../../../.env', import.meta.url)), quiet: true });
