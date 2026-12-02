export function name(page, { query_content }) {
    return query_content(page, 'h1').split(' - ')[0];
}
export function tags() {
    return [];
}
export function note(page, { query_contents }) {
    return query_contents(page,
        '.recipe__ingress, .recipe__blocks > :first-child',
        { multiline: true }
    ).join('\n\n');
}
export function image_urls(page, { query_srcs }) {
    return query_srcs(page, '.recipe__head picture source');
}
export function ingredient_groups(page, { query_content, query_contents }) {
    return [...page.querySelectorAll('.ingredients-panel__ingredients-block')].map(el => {
        return {
            group_name: query_content(el, 'h3'),
            ingredients: query_contents(el, 'li').join('\n'),
        };
    });
}
export function steps(page, { extract_content, query_srcs }) {
    const steps = [];
    for (const el of page.querySelector('.recipe__blocks').children) {
        if (el.classList.contains('recipe__ad')) { continue; }
        if (el.classList.contains('block-step')) {
            steps.push({ text: '', title: null, tip: null, image_url: null });
            continue;
        }
        const image_urls = query_srcs(el, 'img');
        if (image_urls.length && steps.length) {
            steps.at(-1).image_url = image_urls.at(-1);
            continue;
        }
        if (steps.length) {
            const text = extract_content(el);
            if (steps.at(-1).text && text) { steps.at(-1).text += '\n'; }
            steps.at(-1).text += text;
        }
    }
    return steps;
}