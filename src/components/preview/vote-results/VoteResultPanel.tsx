"use client";

import type { CSSProperties } from "react";
import { VERDICT_PASS_COLOR, VERDICT_SMASH_COLOR } from "../../../lib/card/tokens";
import RollingVoteResult from "./RollingVoteResult";
import type { VoteResult } from "./voteResultData";
import styles from "./RollingVoteResult.module.css";

export default function VoteResultPanel({ result, resetKey }: { result: VoteResult; resetKey?: string }) {
    return (
        <section
            className={styles.panel}
            aria-label="Previous card community votes"
            style={{ "--vote-pass": VERDICT_PASS_COLOR, "--vote-smash": VERDICT_SMASH_COLOR } as CSSProperties}
        >
            <RollingVoteResult key={resetKey} result={result} />
        </section>
    );
}
