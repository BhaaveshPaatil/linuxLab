import { lookup } from "node:dns/promises";
import { BlockList, isIPv4 } from "node:net";
import { destination } from "../../../shared/destination.js";

// Conservative IPv4-only policy. Never pass the hostname to SSH after validation.
const blocked = new BlockList();
for (const range of [
  "0.0.0.0/8",
  "10.0.0.0/8",
  "100.64.0.0/10",
  "127.0.0.0/8",
  "169.254.0.0/16",
  "172.16.0.0/12",
  "192.0.0.0/24",
  "192.0.2.0/24",
  "192.31.196.0/24",
  "192.52.193.0/24",
  "192.88.99.0/24",
  "192.168.0.0/16",
  "192.175.48.0/24",
  "198.18.0.0/15",
  "198.51.100.0/24",
  "203.0.113.0/24",
  "224.0.0.0/3",
  "168.63.129.16/32",
]) {
  const [ip, bits] = range.split("/");
  blocked.addSubnet(ip, Number(bits));
}

async function addresses(host: string) {
  return (await lookup(host, { all: true, family: 4 })).map((r) => r.address);
}
export async function publicDestination(
  command: string,
  fingerprint = "",
  resolve = addresses,
) {
  if (
    typeof command !== "string" ||
    command.length > 1024 ||
    typeof fingerprint !== "string" ||
    (fingerprint !== "" && !/^SHA256:[A-Za-z0-9+/]{43}$/.test(fingerprint))
  )
    throw Error("Check the SSH command and trusted SHA256 host fingerprint.");
  const { host, port, username } = destination(command);
  if (
    port !== 22 ||
    username.toLowerCase() === "root" ||
    (!isIPv4(host) &&
      !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i.test(host))
  )
    throw Error(
      "Use a public IPv4 address or full DNS name, a non-root user and port 22.",
    );
  const ips = await resolve(host).catch(() => []);
  if (!ips.length || ips.some((ip) => !isIPv4(ip) || blocked.check(ip)))
    throw Error(
      "Destination unavailable. Only public IPv4 destinations are permitted.",
    );
  return { host, port, username, fingerprint, address: ips[0] };
}
