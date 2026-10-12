"use client";

import React from "react";
import styles from "./GoatMedal.module.css";

// The GOAT medal: the minority-verdict marker shown at the top-right of a
// recap card whose opinion the crowd disagrees with. Clicking it replays a
// jump-and-spin; the click never reaches the card's own pin toggle.
export default function GoatMedal({ label }: { label: string }) {
    const [spinKey, setSpinKey] = React.useState(0);
    return (
        <button
            type="button"
            aria-label={label}
            title={label}
            onClick={(event) => {
                // The medal sits inside the card's click-to-pin surface.
                event.stopPropagation();
                setSpinKey((key) => key + 1);
            }}
            className="pointer-events-auto absolute right-2 top-2 z-[40] cursor-pointer"
        >
            {/* Remounting per click restarts the keyframes from 0%. */}
            <span key={spinKey} className={`block ${spinKey > 0 ? styles.spin : ""}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/goat-medal.png" alt="" className={styles.medal} />
            </span>
        </button>
    );
}
