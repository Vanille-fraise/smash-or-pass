import assert from "node:assert/strict";
import test from "node:test";
import {
    mixPalette,
    normalizePalette,
    paletteCacheKey,
    readCachedPalette,
    rememberPalette,
    resolveAmbientPalette,
} from "../src/lib/ambientPalette";

const HOSTED = "https://pub-1.r2.dev/thumb-hosted.webp";
const LOCAL = "data:image/webp;base64,AAAA";

test("explicit colors win over a thumbnail and round-trip through the key", () => {
    const key = paletteCacheKey(["#123456", "#654321"], HOSTED);
    assert.deepEqual(resolveAmbientPalette(key), {
        kind: "palette",
        colors: ["#123456", "#654321"],
    });
});

test("no source at all holds whatever is already on screen", () => {
    assert.equal(paletteCacheKey(null, null), "");
    assert.deepEqual(resolveAmbientPalette(""), { kind: "hold" });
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

test("a palette is padded to the three slots the mesh reads", () => {
    assert.deepEqual(normalizePalette([]), []);
    assert.deepEqual(normalizePalette(["#aaaaaa"]), ["#aaaaaa", "#aaaaaa", "#aaaaaa"]);
    assert.deepEqual(normalizePalette(["#aaaaaa", "#bbbbbb"]), ["#aaaaaa", "#bbbbbb", "#aaaaaa"]);
    assert.deepEqual(
        normalizePalette(["#aaaaaa", "#bbbbbb", "#cccccc", "#dddddd"]),
        ["#aaaaaa", "#bbbbbb", "#cccccc"]
    );
});

test("mixing at the ends of the blend returns each palette unchanged", () => {
    const from = ["#100000", "#200000"];
    const to = ["#300000", "#400000", "#500000"];
    assert.deepEqual(mixPalette(from, to, 0), normalizePalette(from));
    assert.deepEqual(mixPalette(from, to, 1), to);
});

test("mixing halfway blends every slot channel by channel", () => {
    assert.deepEqual(mixPalette(["#000000"], ["#ffffff"], 0.5), [
        "#808080",
        "#808080",
        "#808080",
    ]);
    assert.deepEqual(mixPalette(["#000000"], ["#ffffff"], 0.25), [
        "#404040",
        "#404040",
        "#404040",
    ]);
});

test("palettes of different lengths still line up slot by slot", () => {
    assert.deepEqual(mixPalette(["#100000", "#200000"], ["#300000"], 1), [
        "#300000",
        "#300000",
        "#300000",
    ]);
    assert.deepEqual(mixPalette([], ["#300000"], 0.5), ["#300000", "#300000", "#300000"]);
});

test("a color that is not hex falls back to the target instead of corrupting the gradient", () => {
    assert.deepEqual(mixPalette(["rgb(1,2,3)"], ["#123456"], 0.5), [
        "#123456",
        "#123456",
        "#123456",
    ]);
    assert.deepEqual(mixPalette(["#123456"], ["oops"], 0.5), ["oops", "oops", "oops"]);
});
