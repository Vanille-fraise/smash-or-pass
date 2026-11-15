export interface Provenance {
    pageId: number;
    revisionId: number;
    fileSha1: string;
    outputSha256: string;
    source: string;
    credit: string;
    license: 'public-domain' | 'cc0';
    licenseTemplates: string[];
    verifiedAt: string;
    validation: 'accepted';
}

export type StoredAsset =
    | { kind: 'wordmark'; src: string; width: number; height: number }
    | { kind: 'font'; format: 'truetype' | 'opentype'; bytesBase64: string; weight: number };

export interface ApprovedAsset {
    id: string;
    provenance: Provenance;
    payload: StoredAsset;
}

export interface DiscoveryResult {
    topic: string;
    wordmark?: ApprovedAsset;
    font?: ApprovedAsset;
}
