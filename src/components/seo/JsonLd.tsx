/**
 * Emits a JSON-LD block. Payloads contain user-authored strings (list names,
 * creator names), so `<` is escaped: an unescaped `</script>` inside a list name
 * would otherwise terminate the tag and inject markup.
 */
export function JsonLd({ data }: { data: Record<string, unknown> }) {
    const json = JSON.stringify(data).replace(/</g, '\\u003c');
    return (
        <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: json }}
        />
    );
}
