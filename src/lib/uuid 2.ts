const UUID_BYTE_LENGTH = 16;
const UUID_VERSION_INDEX = 6;
const UUID_VARIANT_INDEX = 8;
const UUID_VERSION_MASK = 0x0f;
const UUID_VERSION_4 = 0x40;
const UUID_VARIANT_MASK = 0x3f;
const UUID_VARIANT_RFC4122 = 0x80;
const BYTE_HEX_PAD_LENGTH = 2;
const BYTE_TO_HEX = Array.from({ length: 256 }, (_, value) =>
  value.toString(16).padStart(BYTE_HEX_PAD_LENGTH, "0")
);

function fillRandomBytes(bytes: Uint8Array): Uint8Array {
  const webCrypto = globalThis.crypto;

  if (webCrypto?.getRandomValues) {
    return webCrypto.getRandomValues(bytes);
  }

  for (let index = 0; index < bytes.length; index += 1) {
    bytes[index] = Math.floor(Math.random() * 256);
  }

  return bytes;
}

function formatUuid(bytes: Uint8Array): string {
  return [
    BYTE_TO_HEX[bytes[0]],
    BYTE_TO_HEX[bytes[1]],
    BYTE_TO_HEX[bytes[2]],
    BYTE_TO_HEX[bytes[3]],
    "-",
    BYTE_TO_HEX[bytes[4]],
    BYTE_TO_HEX[bytes[5]],
    "-",
    BYTE_TO_HEX[bytes[6]],
    BYTE_TO_HEX[bytes[7]],
    "-",
    BYTE_TO_HEX[bytes[8]],
    BYTE_TO_HEX[bytes[9]],
    "-",
    BYTE_TO_HEX[bytes[10]],
    BYTE_TO_HEX[bytes[11]],
    BYTE_TO_HEX[bytes[12]],
    BYTE_TO_HEX[bytes[13]],
    BYTE_TO_HEX[bytes[14]],
    BYTE_TO_HEX[bytes[15]],
  ].join("");
}

export function generateUuid(): string {
  const webCrypto = globalThis.crypto;

  if (webCrypto?.randomUUID) {
    return webCrypto.randomUUID();
  }

  const bytes = fillRandomBytes(new Uint8Array(UUID_BYTE_LENGTH));
  bytes[UUID_VERSION_INDEX] = (bytes[UUID_VERSION_INDEX] & UUID_VERSION_MASK) | UUID_VERSION_4;
  bytes[UUID_VARIANT_INDEX] = (bytes[UUID_VARIANT_INDEX] & UUID_VARIANT_MASK) | UUID_VARIANT_RFC4122;

  return formatUuid(bytes);
}
