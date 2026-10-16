import assert from "node:assert/strict";
import test from "node:test";
import {
    paletteCacheKey,
    readCachedPalette,
    rememberPalette,
    resolveAmbientPalette,
} from "../src/lib/ambientPalette";
import { DEFAULT_BACKGROUND_COLORS } from "../src/lib/constants";

const HOSTED = "https://pub-1.r2.dev/thumb-hosted.webp";
const LOCAL = "data:image/webp;base64,AAAA";

test("explicit colors win over a thumbnail and round-trip through the key", () => {
    const key = paletteCacheKey(["#123456", "#654321"], HOSTED);
    assert.deepEqual(resolveAmbientPalette(key), {
        kind: "palette",
        colors: ["#123456", "#654321"],
    });
});

test("no source at all resolves to the default palette", () => {
    assert.equal(paletteCacheKey(null, null), "");
    assert.deepEqual(resolveAmbientPalette(""), {
        kind: "palette",
        colors: DEFAULT_BACKGROUND_COLORS,
    });
});

test("an uncached thumbnail asks for extraction rather than falling back to default", () => {
    const unseen = "https://pub-2.r2.dev/unseen.webp";
    assert.deepEqual(resolveAmbientPalette(paletteCacheKey(null, unseen)), {
        kind: "extract",
        url: unseen,
    });
});

test("a remembered thumbnail resolves synchronously", () => {
    rememberPalette(HOSTED, ["#111111", "#222222", "#333333"]);
    assert.deepEqual(resolveAmbientPalette(paletteCacheKey(null, HOSTED)), {
        kind: "palette",
        colors: ["#111111", "#222222", "#333333"],
    });
});

test("a failed extraction is not remembered, so the next visit retries", () => {
    const url = "https://pub-3.r2.dev/cors-failed.webp";
    rememberPalette(url, []);
    assert.equal(readCachedPalette(url), null);
    assert.deepEqual(resolveAmbientPalette(paletteCacheKey(null, url)), { kind: "extract", url });
});

test("data URLs bypass the cache entirely", () => {
    rememberPalette(LOCAL, ["#111111"]);
    assert.equal(readCachedPalette(LOCAL), null);
    assert.deepEqual(resolveAmbientPalette(paletteCacheKey(null, LOCAL)), {
        kind: "extract",
        url: LOCAL,
    });
});
