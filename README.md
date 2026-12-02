# Sealix

**Private AI agents behind closed doors.** → [sealix.dev](https://sealix.dev)

Give an AI agent work nobody else should see. Your task is sealed in your browser, the agent opens it inside an attested Intel TDX enclave, and only you can read the answer. Every run comes with a receipt signed inside the enclave that anyone can check.

This repository is the website. Everything you see on it is read live from the enclave while the page is open.

## Pages

- **Home**: the enclave answering fresh challenges, the path of one task, and every verified confidential GPU session
- **Seal**: type anything and watch it get sealed to the enclave's key, in your tab
- **Verify**: send the enclave a random challenge and check its hardware report yourself
- **App**: sign in with a wallet, start sealed runs, reopen them, check receipts, use agent templates, make API keys
- **Docs**: the exact sealing and verification steps

## How it works

1. Your browser fetches the enclave's attestation with a fresh random challenge and checks it: key fingerprint, freshness, the Intel TDX quote, debug mode off, key expiry.
2. It seals your task to the enclave's X25519 key (HKDF-SHA256, AES-256-GCM, Phala E2EE v2).
3. The gateway only forwards sealed requests. It refuses plain text.
4. The agent runs inside the enclave on a confidential GPU and seals the answer back to a key that exists only in your browser.
5. The enclave signs a receipt (ed25519) that binds what went in and what came out.

The enclave is Phala Confidential AI on Intel TDX. Intel's signature on the hardware quote needs Intel's certificate chain, so the Verify page lets you copy the quote and check it with any independent DCAP verifier.

## Links

- Website: [sealix.dev](https://sealix.dev)
- X: [@sealix_dev](https://x.com/sealix_dev)
- Code: [sealix-dev/sealix](https://github.com/sealix-dev/sealix)
