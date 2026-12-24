# Live SSH and EC2

Live SSH opens a separate page at `/?ssh`. The simulator, AI tutor, progress tracking and reset controls are absent there. Commands typed into a connected terminal run on the actual server. Use an authorized, least-privilege test account.

## Configure a local gateway

1. Use Node 24, run `npm ci`, and create `.env` from `.env.example` only if it is missing. Preserve existing keys.
2. In EC2, select your running instance. Copy the hostname and login username from **Connect → SSH client**. Ubuntu images usually use `ubuntu`. Amazon Linux usually uses `ec2-user`. Only allow SSH from the gateway's own trusted network address.
3. From **Actions → Monitor and troubleshoot → Get system log**, find `BEGIN SSH HOST KEY FINGERPRINTS`. Copy the entire SHA256 value for the ED25519 host key when available. The host key identifies the machine. The login key pair has a different fingerprint. If there is a mismatch, stop and independently confirm which host key the server offers. See [AWS connection prerequisites](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/connection-prereqs-general.html).
4. For the shortest setup, paste your EC2 command into `SSH_COMMAND` and leave SSH_HOST and SSH_USERNAME blank. For example, use `SSH_COMMAND=ssh -i "my-key.pem" ubuntu@ec2-192-0-2-10.example.com`. This sets the host, username and port (default 22). Only the destination is used. You still need SSH_ORIGIN, SSH_HOST_KEY_SHA256 and SSH_ACCESS_TOKEN.

Alternatively, leave SSH_COMMAND blank and set these variables separately. Replace example values and keep the file private.

```dotenv
SSH_ORIGIN=http://localhost:5173
SSH_HOST=ec2-192-0-2-10.example.com
SSH_PORT=22
SSH_USERNAME=ubuntu
SSH_HOST_KEY_SHA256=SHA256:REPLACE_WITH_TRUSTED_HOST_FINGERPRINT
SSH_ACCESS_TOKEN=REPLACE_WITH_A_RANDOM_64_CHARACTER_HEX_TOKEN
```

Generate a token if the field is empty with `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"` in your own private terminal. Use a different token per environment. Never use AWS API credentials or an SSH private key as the gateway token. Keep private key files outside the repository.

5. Restart `npm run dev`. Use the exact origin shown in your browser, without a trailing slash. If the port changes, update SSH_ORIGIN and restart again. Local HTTP is limited to loopback. A remote deployment requires HTTPS.
6. Click **Live SSH** in the toolbar. Enter the gateway token, then verify the displayed server. Optionally paste the EC2 connection line, such as `ssh -i "my-key.pem" ubuntu@ec2-192-0-2-10.example.com`. Only the destination, -p and -i fields are parsed. No shell is invoked. The destination must match the configured target.
7. Choose the actual .pem or OpenSSH private key file using the browser file picker. A pasted filename cannot grant access to that file. Enter a passphrase only for an encrypted key. Click **Connect to live server** and check the live warning. Use **Disconnect** when done.

## Trust and deployment

The gateway authenticates the operator with the token and accepts one configured host, port and username. It receives the key and optional passphrase in memory, verifies the SSH host key and requests a PTY using public-key authentication. Use only a trusted gateway you control. The browser and Node process handle the credentials in memory. LinuxLab does not intentionally save them to disk, localStorage or a database. Avoid body logging, session recording or third-party analytics on this route. Never share the token, private key or passphrase in chat.

Each socket has a separate SSH client. The gateway closes idle sessions after ten minutes without terminal input. Shell output does not reset this timer. It limits concurrent sockets and connection attempts per process. Closing the session does not guarantee that remote jobs have stopped.

Vite development and preview run the gateway locally. The optional Vercel function in `api/ssh.ts` requires [WebSocket support with Fluid compute](https://vercel.com/docs/functions/websockets) and the same variables with SSH_ORIGIN set to the exact HTTPS production origin. Configure only in a trusted environment. Function duration limits can end live sessions. If the gateway cannot reach the instance over an approved network path, keep Live SSH local. Avoid opening SSH to the whole internet. Keep these variables unset to disable hosted SSH. A static build alone cannot host the gateway.

Run `npm test`, `npm run build`, then `node tests/live-browser.mjs` with Chrome installed. Tests generate disposable keys and a local SSH echo service. They do not connect to AWS.
