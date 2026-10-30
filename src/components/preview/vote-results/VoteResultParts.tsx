"use client";

import Image from "next/image";
import Text from "../../Text";
import { motion, type MotionValue } from "framer-motion";
import { CARD_ASPECT_RATIO } from "../../../lib/card/tokens";
import { formatExactVotes, getVoteStats, type VoteResult } from "./voteResultData";
import styles from "./RollingVoteResult.module.css";

export type ResultProps = { result: VoteResult };
const PORTRAIT_WIDTH = 96;

export function Portrait({ result }: ResultProps) {
    return <Image className={styles.portrait} src={result.card.imageSrc} alt="" width={PORTRAIT_WIDTH} height={PORTRAIT_WIDTH / CARD_ASPECT_RATIO} unoptimized />;
}

export function Count({ result, verdict, displayValue }: ResultProps & { verdict: "pass" | "smash"; displayValue: MotionValue<string> }) {
    const count = formatExactVotes(verdict === "smash" ? result.smashes : result.passes);
    const label = `${count} ${verdict} votes`;
    return <Text variant="label" className={styles.count} data-verdict={verdict} tabIndex={0} title={label} aria-label={label}><motion.span aria-hidden="true">{displayValue}</motion.span></Text>;
}

export function ResultStatus({ result }: ResultProps) {
    const { total } = getVoteStats(result);
    return <p className={styles.srOnly} role="status">{result.card.name}: {formatExactVotes(result.passes)} pass votes and {formatExactVotes(result.smashes)} smash votes. {total === 0 ? "No community votes yet." : ""}</p>;
}
