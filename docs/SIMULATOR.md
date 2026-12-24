# Virtual machine guide

Each Ubuntu or generic Linux tab has an independent TypeScript machine and virtual disk. Restarting a shell preserves machine state. Closing a tab, refreshing the page or resetting the tab discards it. No simulation command calls the operating system, a real network or a package registry.

## Web service walkthrough

Run these lines in a fresh tab.

```bash
sudo apt update
apt list --upgradable
sudo apt upgrade
sudo apt install nginx
sudo systemctl enable --now nginx
systemctl status nginx
ps aux
ss -ltnp
curl -I http://localhost
journalctl -u nginx
bash /lab/check.sh
sudo systemctl stop nginx
sudo apt remove nginx
```

The virtual package index includes nginx, apache2, redis-server, coreutils, curl, wget, dnsutils, iputils-ping and net-tools. Versions are illustrative. Both profiles use this repository. Services start stopped. Enablement and running state are tracked separately. Enabling records boot intent, but restarting the shell does not reboot the virtual machine. Starting a unit allocates a process and a TCP listener. Nginx and Apache compete for port 80. Redis listens on loopback port 6379. Killing the main process marks its service failed. Use `sudo service nginx restart` or `sudo systemctl restart nginx` to recover it.

The simulator accepts sudo only for selected administrative commands. No password is requested. The journal retains the last 300 simulated events. CPU and memory values are teaching examples. `top` takes a snapshot. `df` measures an 8 MiB virtual disk. Individual files are limited to one million characters.

## Network exercises

Use `ip addr`, `ip route`, `nslookup repo.lab`, `ping -c 2 repo.lab`, `curl localhost`, and `wget -O ~/page https://example.com`. Hostnames and replies come from fixed fixtures. Only localhost, linuxlab, repo.lab, example.com and their simulated addresses are recognized. HTTP supports the root and index.html paths. The local web response requires a running web service. There is no outbound traffic.

Use `sudo ip link set eth0 down` to simulate an outage. Try reaching the mirror and loopback separately. Recover with `sudo ip link set eth0 up`.

## Script editor

Open **Script editor** in the terminal toolbar. Enter a virtual .sh path, load an existing file or edit the starter script, then save. Saving never runs code. Example for ~/demo.sh follows.

```bash
#!/bin/bash
i=0
while [ "$i" -lt 3 ]; do
  echo "Attempt $i"
  i=$((i+1))
done
if test -f ~/welcome.txt; then
  echo "$1 is ready"
else
  exit 1
fi
```

Run `bash ~/demo.sh student`. Alternatively run `chmod +x ~/demo.sh` followed by `~/demo.sh student`. Use `source ~/demo.sh` to keep changes to variables and the current directory.

The interpreter supports a limited Bash-like grammar with line breaks, quotes, pipelines, redirection, conditional chaining, variables, positional arguments, simple binary integer arithmetic, test expressions, if/else, explicit-list for loops, while loops and exit codes. It limits script size, execution steps, nested calls and output. It does not implement command substitution, functions, background tasks, full Bash expansion or interactive programs. Use one line per command in the editor. The terminal treats pasted newlines as spaces.

## Debugging

Choose **Debug** and open an incident. The app creates a new tab with a reproducible fault. Repair the system using the terminal. The checklist reads the virtual state after each command. Retry opens a fresh copy. The progress dashboard counts the seven cases separately from the 24 course activities. Static reports under /lab remain available for the original file-processing exercises.
