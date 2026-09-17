// Single command that runs the dev server AND exposes it over a Cloudflare
// quick tunnel, so the app can be tested on a phone over HTTPS (which iOS
// requires for device orientation / motion).
//
// `next dev` binds 3000 by default but silently moves to the next free port
// when 3000 is busy, so we never hardcode a port: we watch the dev server's
// own output for the real "http://localhost:<port>" it reports, wait for it,
// and only then tunnel that exact port. Both children run in their own process
// groups and are torn down together on Ctrl-C, or if either one exits.
//
// The quick-tunnel URL is random each run, so we also start a tiny fixed-port
// redirect server (REDIRECT_PORT). Bookmark its LAN address on your phone once;
// it 302-redirects to the current trycloudflare URL, so you never retype it.
// The app still loads over HTTPS through the tunnel — only the redirect hop is
// plain HTTP, reachable only from the same Wi-Fi/LAN as this machine.
//
// Usage: npm run dev:tunnel

import { spawn, type ChildProcess } from "node:child_process";
import { connect as tcpConnect } from "node:net";
import { createServer, type Server } from "node:http";
import { hostname as osHostname, networkInterfaces } from "node:os";

const DEV_READY_TIMEOUT_MS = 180_000;
// After Next reports its URL we still confirm the port accepts connections
// before tunnelling: Next prints the banner before it is necessarily serving
// (and can still bail on the .next/dev lock), so the URL alone is not proof.
const READY_POLL_TIMEOUT_MS = 30_000;
// Fixed LAN port for the redirect server; the phone bookmark points here.
const REDIRECT_PORT = 4000;
// Next prints e.g. "- Local:  http://localhost:3000"; the URL stays contiguous
// even when colorized, so no ANSI stripping is needed to match it.
const LOCAL_URL_RE = /https?:\/\/localhost:(\d+)/;
const TUNNEL_URL_RE = /https:\/\/[a-z0-9-]+\.trycloudflare\.com/i;

let dev: ChildProcess | null = null;
let tunnel: ChildProcess | null = null;
let redirect: Server | null = null;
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
    redirect?.close();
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

// Best-effort LAN IPv4 so the phone can reach the redirect server on the same Wi-Fi.
function lanIPv4(): string | null {
    for (const addrs of Object.values(networkInterfaces())) {
        for (const addr of addrs ?? []) {
            if (addr.family === "IPv4" && !addr.internal) return addr.address;
        }
    }
    return null;
}

// Tiny fixed-port server that 302-redirects every request to the current
// (random) trycloudflare URL, so the phone bookmark never has to change.
function startRedirectServer(target: string): void {
    if (redirect) return;
    const base = target.replace(/\/+$/, "");
    const server = createServer((req, res) => {
        const to = base + (req.url ?? "/");
        res.writeHead(302, { Location: to });
        res.end(`<a href="${to}">Open app</a>`);
    });
    server.on("error", (err: Error) => {
        if (redirect === server) redirect = null;
        process.stderr.write(
            `\n[dev-tunnel] Redirect server failed on port ${REDIRECT_PORT} (${err.message}); open the trycloudflare URL above directly.\n`
        );
    });
    server.listen(REDIRECT_PORT, "0.0.0.0", () => {
        const local = osHostname().replace(/\.local$/i, "");
        const urls = [`http://${local}.local:${REDIRECT_PORT}`];
        const ip = lanIPv4();
        if (ip) urls.push(`http://${ip}:${REDIRECT_PORT}`);
        process.stdout.write(
            `\n   Bookmark on your phone (same Wi-Fi as this Mac) — it always\n` +
                `   redirects to the current tunnel URL, so you never retype it:\n` +
                urls.map((u) => `     ${u}`).join("\n") +
                `\n\n`
        );
    });
    redirect = server;
}

function startTunnel(port: number): void {
    if (tunnelStarted || shuttingDown) return;
    tunnelStarted = true;
    process.stdout.write(
        `\n[dev-tunnel] Dev server is reachable on port ${port}; starting Cloudflare tunnel…\n\n`
    );

    tunnel = spawn(
        "npx",
        ["--yes", "cloudflared", "tunnel", "--url", `http://localhost:${port}`],
        { detached: true, stdio: ["ignore", "pipe", "pipe"], env: process.env }
    );

    let buf = "";
    let shown = false;
    const onData = (chunk: Buffer): void => {
        const text = chunk.toString();
        process.stderr.write(text); // cloudflared logs on stderr; forward verbatim
        if (shown) return;
        buf = (buf + text).slice(-4000);
        const match = buf.match(TUNNEL_URL_RE);
        if (match) {
            shown = true;
            const url = match[0];
            const bar = "=".repeat(url.length + 6);
            process.stdout.write(
                `\n${bar}\n   ${url}\n${bar}\n   Open on your phone — HTTPS, so iOS motion/tilt works.\n   Temporary URL: it changes each run and dies when this command stops.\n`
            );
            startRedirectServer(url);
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
        "[dev-tunnel] Starting `npm run dev` (db setup → migrate → next dev)…\n"
    );
    dev = spawn("npm", ["run", "dev"], {
        detached: true,
        stdio: ["ignore", "pipe", "pipe"],
        env: process.env,
    });

    let buf = "";
    let port: number | null = null;
    const timer = setTimeout(() => {
        if (port === null) {
            process.stderr.write(
                `\n[dev-tunnel] Timed out after ${DEV_READY_TIMEOUT_MS / 1000}s waiting for the dev server URL; shutting down.\n`
            );
            shutdown(1);
        }
    }, DEV_READY_TIMEOUT_MS);

    const onData = (chunk: Buffer): void => {
        const text = chunk.toString();
        process.stdout.write(text); // forward dev output verbatim
        if (port !== null) return;
        buf = (buf + text).slice(-4000);
        const match = buf.match(LOCAL_URL_RE);
        if (!match) return;
        const detectedPort = Number(match[1]);
        port = detectedPort;
        clearTimeout(timer);
        process.stdout.write(
            `\n[dev-tunnel] Detected dev server on port ${detectedPort}; waiting for it to accept connections…\n`
        );
        void waitForPort(detectedPort, READY_POLL_TIMEOUT_MS).then((ok) => {
            if (shuttingDown) return;
            if (ok) {
                startTunnel(detectedPort);
            } else {
                process.stderr.write(
                    `\n[dev-tunnel] Port ${detectedPort} never became reachable; shutting down.\n`
                );
                shutdown(1);
            }
        });
    };
    dev.stdout?.on("data", onData);
    dev.stderr?.on("data", onData);

    dev.on("exit", (code) => {
        clearTimeout(timer);
        if (shuttingDown) return;
        process.stderr.write(`\n[dev-tunnel] Dev server exited (code ${code}); shutting down.\n`);
        shutdown(code ?? 0);
    });
}

startDev();
