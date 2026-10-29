/** Start both tasks before awaiting either; SEO cannot gate Modal's completion callback. */
export async function runIndependentTasks(modal: () => Promise<unknown>, seo: () => Promise<unknown>) {
    const start = async (task: () => Promise<unknown>) => { await task(); };
    const modalTask = start(modal);
    const seoTask = start(seo);
    return Promise.allSettled([modalTask, seoTask]);
}
