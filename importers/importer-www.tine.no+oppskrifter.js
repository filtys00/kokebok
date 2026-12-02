export function name(page, { query_content }) {
    return query_content(page, 'section h1');
}
export function tags(page, { query_contents }) {
    return query_contents(page, '#main-content > section:nth-of-type(2) > div:nth-of-type(3) a');
}
export function note(page, { query_content }) {
    return query_content(page, 'section h1 ~ p', { multiline: true });
}
export function image_urls(page) {
    const el = page.querySelector('script[type="application/ld+json"]');
    const data = JSON.parse(el.innerHTML);
    return [data.image[0].url];
}
export function ingredient_groups(page, { extract_content }) {
    return [...page.querySelectorAll('.origin-top > :last-child > div')].map(el => {
        const group_name = el.children[0].tagName === 'H3'
            ? extract_content(el.children[0])
            : null;
        const ingredients = [...el.children].slice(group_name ? 1 : 0)
            .map(el => extract_content(el).replaceAll('  ', ' '))
            .join('\n');
        return { group_name, ingredients };
    });
}
export function steps(page, { query_content }) {
    const steps = []
    for (const section_el of page.querySelectorAll('#main-content :has(> ol)')) {
        const title = section_el.children.length > 1 ? query_content(section_el, 'h3') : null;

        let first = true;
        for (const step_el of section_el.querySelector('ol').children) {
            const tip = query_content(step_el, 'article h3 + *', { multiline: true });
            const text = query_content(step_el, 'label p', { multiline: true }).replace(/^\d+\. /, '');
            steps.push({ text, title: first ? title : null, tip, image_url: null });
            if (first) { first = false; }
        }
    };
    return steps;
}