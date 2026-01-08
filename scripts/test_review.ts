
const { saveReview, updateReviewMetadata, getReview } = require('../src/lib/smashLists');

async function test() {
    try {
        console.log("Creating review...");
        const review = await saveReview({
            listId: "test-list-id",
            listVersion: 1,
            userId: "test-user-id",
            cards: [],
            privacy: "public"
        });
        console.log("Created review:", review.id);

        console.log("Updating privacy to private...");
        const updated = await updateReviewMetadata(review.id, { privacy: "private" });

        if (!updated) {
            console.error("Update failed: returned null");
        } else if (updated.privacy === "private") {
            console.log("Update success!");
        } else {
            console.error("Update failed: privacy mismatch", updated.privacy);
        }

    } catch (e) {
        console.error("Test failed with error:", e);
    }
}

test();
