# Phase 7 · Personal SSH workspace

Each person runs a separate companion under their own OS account. The hosted Live SSH page gives setup instructions. It cannot open a tunnel or accept a PEM through the app. There is no shared cloud relay, account database or server list. No Vercel, Gemini, GitHub login or AWS API keys are needed for SSH. Retire any old SSH environment variables and restrict access to previous deployments if you previously enabled a hosted gateway.

## Install on each computer

Use a trusted checkout, Node.js 24 and a private browser profile without extensions. Review the code and dependencies before running them with access to your files. For a new checkout run these commands once.

```sh
git clone https://github.com/BhaaveshPaatil/linuxLab.git
cd linuxLab
npm ci
```

From the project folder start a workspace.

```sh
npm run ssh
```

On Windows use npm.cmd if PowerShell blocks npm.ps1. The command builds the client and starts the companion on a random loopback port. The build needs development dependencies. Do not run this on a shared server, tunnel its port, redirect its console to a log or share its pairing code.

1. Open the printed http://127.0.0.1 address including the port and /?ssh. Type the pairing code there. It is private for that process and changes on restart.
2. Paste the SSH command from your instance's **Connect → SSH client** panel. For example, `ssh -i "lab.pem" student@your.public.hostname`. Only a non-root username, public IPv4 destination and port 22 are supported. The parser extracts fields without executing the pasted string. The filename grants no file access.
3. Leave the fingerprint blank for automatic detection or paste a trusted SHA256 fingerprint for an exact match. Click **Review destination**. Discovery uses a separate SSH handshake without login credentials. On first use, compare the displayed fingerprint with an independent source. In the trusted EC2 console open **Actions → Monitor and troubleshoot → Get system log**. Find **BEGIN SSH HOST KEY FINGERPRINTS** and copy the complete SHA256 host fingerprint, preferably ED25519. This is separate from the login key pair. If absent, obtain it from a trusted administrator or authenticated console. See [AWS connection prerequisites](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/connection-prereqs-general.html).
4. Review the username, resolved IP and expected fingerprint. Select the PEM or OpenSSH key from your computer, enter its passphrase if encrypted, and choose **Trust & Connect** for a new automatically detected host, or **Connect to live server** for a matching manual or remembered fingerprint. The SSH handshake must match the pinned fingerprint before login. On mismatch stop and independently verify the offered host key and algorithm. Never disable verification.
5. Click **Disconnect** when finished. Close the local tab and press Ctrl+C in the companion console to end all connections and invalidate the pairing code. Clear your clipboard and terminal scrollback on a shared screen.

## Remembered fingerprints

After successful authentication, the companion remembers the SHA256 fingerprint under `~/.linuxlab/known-hosts/` in your OS account. The file name is a hash of the normalized hostname and port. Its contents are only the fingerprint. Different hostnames and IP addresses have separate entries. A different login name for the same host uses the same entry. Restarting the companion does not clear trust. The PEM and passphrase must be supplied for every login.

First use cannot detect an impersonator without an independent comparison. An unexpected change blocks login even with a matching manual override. Stop and verify the change through a trusted channel. Only after confirming a legitimate rotation, stop the companion and move the specific file named in the warning out of the known-hosts directory. Restart and enter the independently verified new fingerprint. Never clear all entries to bypass a warning.

## Security review and boundaries

- The local page reads the selected key and sends it to the local Node process over a loopback WebSocket. The companion uses it in memory for SSH authentication. The remote host receives proof of key possession. LinuxLab does not intentionally persist the key, passphrase or terminal transcript. The hosted app, Gemini and other companions receive none of these through this flow.
- The browser and local process must be trusted. JavaScript cannot guarantee immediate memory erasure. Malware, extensions, local debugging, crash dumps, swap, clipboard history or a compromised build can expose secrets. The remote machine may retain shell history or audit logs. Prefer native OpenSSH with hardware-backed credentials for privileged production work.
- A fresh 256-bit pairing secret, exact Host and Origin checks, loopback binding, restrictive content policy and per-socket SSH clients separate workspaces. Use separate OS accounts. Anyone with local access and the pairing code can open sessions with their own credentials. There is no centralized identity or revocation service.
- Public IPv4 checks reject private, link-local, metadata and reserved destinations. DNS results are checked and a single numeric address is used for the handshake. These checks only constrain the first connection. They cannot limit commands, network access or AWS permissions inside a remote shell.
- Maximum five concurrent sockets and twenty connection attempts per minute per process. Idle timeout is ten minutes, absolute limit one hour. Disconnecting closes the channel. Background tasks may continue. Paste requires review and blocks multiline or control-character input. Review every command before sending it.
- The older Vite fixed-destination test mode remains local only. The companion does not use those environment variables. Never put a key in this repository, chat, environment settings or web hosting.

## EC2 cost controls

Use a dedicated training account and a low-privilege OS user without sudo. Default image users may have unrestricted sudo. Allow inbound TCP 22 only from your current trusted public IP. Use a separate key for each learner and remove access when training ends. Keep AWS credentials off the host. Avoid an instance role for shell practice and [disable metadata access](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/ec2-instance-metadata-options.html) if your workload allows it.

Set [AWS Budgets alerts](https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-managing-costs.html) and a separate automatic stop schedule for training instances. Alerts can lag and do not cap spending. Disconnecting does not stop an instance. Check [EC2 lifecycle charges](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/ec2-instance-lifecycle.html) and review storage, snapshots, public addresses and other resources separately. LinuxLab does not provision, stop or terminate AWS resources.

## Verification

Run `npm test`, `npm run build`, `node tests/browser.mjs` and `npm run test:live` with Chrome installed. Tests use generated keys and a disposable local SSH fixture. The companion browser test redirects its test SSH transport to the fixture in the test process only. No live AWS account is exercised.
