// Single command that runs the dev server AND exposes it over a Cloudflare
// NAMED tunnel (`smashmaker-local-dev`), so the app can be tested on a phone
// over HTTPS (which iOS requires for device orientation / motion) at a STABLE
// URL instead of a random trycloudflare.com address.
//
// The tunnel is dashboard-managed, so we run its connector with a token
// (`cloudflared tunnel run`, token passed via TUNNEL_TOKEN) and the
// hostname->port ingress lives in the Cloudflare dashboard. That ingress
// forwards to a fixed local port, so we bind `next dev` to that same port and
// DO NOT detect or fall back to another one: if the port is busy we stop with a
// clear message. Both children run in their own process groups and are torn
// down together on Ctrl-C, or if either one exits.
//
// Requires in .env.local:
//   CLOUDFLARE_TUNNEL_TOKEN     the connector token (secret)
//   CLOUDFLARE_TUNNEL_HOSTNAME  the public hostname to print (optional)
//
// Usage: npm run dev:tunnel

import { spawn, type ChildProcess } from "node:child_process";
import { connect as tcpConnect } from "node:net";
import { config } from "dotenv";

config({ path: ".env.local" });

// Fixed local port the dev server binds and the dashboard Public Hostname
// forwards to (its Service URL must be http://localhost:DEV_PORT).
const DEV_PORT = 3005;
// Covers `db:setup` + `migrate` + the first Next compile before the port
// accepts connections; Next prints its banner before it is necessarily serving,
// so we confirm with a real TCP connect rather than trusting the log.
const DEV_READY_TIMEOUT_MS = 180_000;
const TUNNEL_NAME = "smashmaker-local-dev";
// cloudflared logs this once the connector has attached to the edge.
const TUNNEL_READY_RE = /Registered tunnel connection/;

const token = process.env.CLOUDFLARE_TUNNEL_TOKEN;
const hostname = process.env.CLOUDFLARE_TUNNEL_HOSTNAME;

let dev: ChildProcess | null = null;
let tunnel: ChildProcess | null = null;
let tunnelStarted = false;
let shuttingDown = false;

// Children are spawned detached (own process group) so `npm run dev`'s whole
// tree (db-setup -> migrate -> next dev) and npx's cloudflared binary can be
// signalled together via the negative pid.
function killGroup(child: ChildProcess | null, signal: NodeJS.Signals = "SIGTERM"): void {
    if (!child || child.pid === undefined) return;
    try {
        process.kill(-child.pid, signal);
    } catch {
        try {
            child.kill(signal);
        } catch {
            /* already gone */
        }
    }
}

function shutdown(code: number): void {
    if (shuttingDown) return;
    shuttingDown = true;
    killGroup(tunnel);
    killGroup(dev);
    // Give them a beat to exit gracefully, then force-kill and leave.
    setTimeout(() => {
        killGroup(tunnel, "SIGKILL");
        killGroup(dev, "SIGKILL");
        process.exit(code);
    }, 400);
}

process.on("SIGINT", () => {
    process.stdout.write("\n[dev-tunnel] Interrupted, shutting down…\n");
    shutdown(0);
});
process.on("SIGTERM", () => shutdown(0));

// Resolve true once `port` accepts a TCP connection (next dev is really
// listening), false if it doesn't within timeoutMs or we start shutting down.
function waitForPort(port: number, timeoutMs: number): Promise<boolean> {
    const deadline = Date.now() + timeoutMs;
    return new Promise((resolve) => {
        const attempt = (): void => {
            if (shuttingDown || Date.now() > deadline) {
                resolve(false);
                return;
            }
            const socket = tcpConnect({ port, host: "127.0.0.1" });
            const finish = (ok: boolean): void => {
                socket.destroy();
                if (ok) resolve(true);
                else setTimeout(attempt, 400);
            };
            socket.setTimeout(1000);
            socket.once("connect", () => finish(true));
            socket.once("timeout", () => finish(false));
            socket.once("error", () => finish(false));
        };
        attempt();
    });
}

// Resolve true if something already accepts connections on `port` (i.e. busy).
function isPortInUse(port: number): Promise<boolean> {
    return new Promise((resolve) => {
        const socket = tcpConnect({ port, host: "127.0.0.1" });
        const finish = (inUse: boolean): void => {
            socket.destroy();
            resolve(inUse);
        };
        socket.setTimeout(1000);
        socket.once("connect", () => finish(true));
        socket.once("timeout", () => finish(false));
        socket.once("error", () => finish(false));
    });
}

function startTunnel(): void {
    if (tunnelStarted || shuttingDown) return;
    tunnelStarted = true;
    process.stdout.write(
        `\n[dev-tunnel] Dev server is reachable on port ${DEV_PORT}; starting Cloudflare tunnel "${TUNNEL_NAME}"…\n\n`
    );

    // Token via env (not argv) keeps the secret out of the process list;
    // cloudflared maps TUNNEL_TOKEN to its --token flag.
    tunnel = spawn("npx", ["--yes", "cloudflared", "tunnel", "run"], {
        detached: true,
        stdio: ["ignore", "pipe", "pipe"],
        env: { ...process.env, TUNNEL_TOKEN: token },
    });

    let buf = "";
    let shown = false;
    const onData = (chunk: Buffer): void => {
        const text = chunk.toString();
        process.stderr.write(text); // cloudflared logs on stderr; forward verbatim
        if (shown) return;
        buf = (buf + text).slice(-4000);
        if (!TUNNEL_READY_RE.test(buf)) return;
        shown = true;
        if (hostname) {
            const url = `https://${hostname}`;
            const bar = "=".repeat(url.length + 6);
            process.stdout.write(
                `\n${bar}\n   ${url}\n${bar}\n   Open on your phone — HTTPS, so iOS motion/tilt works.\n   Stable URL: same every run, no random trycloudflare link to retype.\n\n`
            );
        } else {
            const msg = `Connector registered for "${TUNNEL_NAME}".`;
            const bar = "=".repeat(msg.length + 6);
            process.stdout.write(
                `\n${bar}\n   ${msg}\n${bar}\n   Open the Public Hostname you configured in the Cloudflare dashboard.\n   Tip: set CLOUDFLARE_TUNNEL_HOSTNAME in .env.local to print the exact URL here.\n\n`
            );
        }
    };
    tunnel.stdout?.on("data", onData);
    tunnel.stderr?.on("data", onData);
    tunnel.on("exit", (code) => {
        if (shuttingDown) return;
        process.stderr.write(`\n[dev-tunnel] Tunnel exited (code ${code}); shutting down.\n`);
        shutdown(code ?? 0);
    });
}

function startDev(): void {
    process.stdout.write(
        `[dev-tunnel] Starting \`npm run dev\` on port ${DEV_PORT} (db setup → migrate → next dev)…\n`
    );
    // `next dev` honors PORT, so it binds the fixed port the dashboard Public
    // Hostname forwards to.
    dev = spawn("npm", ["run", "dev"], {
        detached: true,
        stdio: ["ignore", "pipe", "pipe"],
        env: { ...process.env, PORT: String(DEV_PORT) },
    });

    const onData = (chunk: Buffer): void => {
        process.stdout.write(chunk); // forward dev output verbatim
    };
    dev.stdout?.on("data", onData);
    dev.stderr?.on("data", onData);

    dev.on("exit", (code) => {
        if (shuttingDown) return;
        process.stderr.write(`\n[dev-tunnel] Dev server exited (code ${code}); shutting down.\n`);
        shutdown(code ?? 0);
    });

    void waitForPort(DEV_PORT, DEV_READY_TIMEOUT_MS).then((ok) => {
        if (shuttingDown) return;
        if (ok) {
            startTunnel();
        } else {
            process.stderr.write(
                `\n[dev-tunnel] Dev server never became reachable on port ${DEV_PORT} within ${DEV_READY_TIMEOUT_MS / 1000}s; shutting down.\n`
            );
            shutdown(1);
        }
    });
}

async function main(): Promise<void> {
    if (!token) {
        process.stderr.write(
            `[dev-tunnel] Missing CLOUDFLARE_TUNNEL_TOKEN in .env.local.\n` +
                `   Copy the connector token from the Cloudflare Zero Trust dashboard:\n` +
                `   Networks → Tunnels → ${TUNNEL_NAME} → the "cloudflared tunnel run --token eyJ…" command.\n` +
                `   Then add CLOUDFLARE_TUNNEL_TOKEN=eyJ… to .env.local and re-run.\n`
        );
        process.exit(1);
    }

    if (await isPortInUse(DEV_PORT)) {
        process.stderr.write(
            `[dev-tunnel] Port ${DEV_PORT} is already in use.\n` +
                `   Stop the other server first — only one \`next dev\` can run per project.\n` +
                `   Run \`npm run dev:tunnel\` INSTEAD of \`npm run dev\`, not alongside it.\n`
        );
        process.exit(1);
    }

    startDev();
}

void main();
