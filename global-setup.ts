import fs from 'node:fs';

// Stands in for "sign in once and save the session": every run starts from a clean saved browser state.
export default function globalSetup() {
  fs.mkdirSync('.auth', { recursive: true });
  fs.writeFileSync('.auth/shopper.json', JSON.stringify({ cookies: [], origins: [] }));
}
