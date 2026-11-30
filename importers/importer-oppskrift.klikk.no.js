export function name(page, { query_content }) {
    return query_content(page, 'h1');
}
export function tags(page, { query_contents }) {
    return query_contents(page, 'h1 ~ div > a');
}
export function note(page, { query_content }) {
    const note = query_content(page, 'h1 ~ p:not(.sr-only)', true);
    const author = query_content(page, 'h1 ~ a');
    return `Oppskrift av ${author}\n\n${note}`;
}
export function image_urls(page, { query_srcs }) {
    return query_srcs(page, 'article img')
        .map(url => decodeURIComponent(url.slice('/_next/image?url='.length)));
}
export function ingredient_groups(page, { extract_content }) {
    const container_el = page.querySelector('[data-slot="card-content"] > div > div:last-child');
    const groups = [];
    let group = { group_name: null, ingredients: '' };
    for (const el of container_el.children) {
        if (el.tagName === 'H3') {
            groups.push(group);
            group = { group_name: extract_content(el)?.slice(0, -1), ingredients: '' }
        }
        if (group.ingredients) { group.ingredients += '\n'; }
        group.ingredients += [...el.children].map(el => extract_content(el)).join(' ');
    }
    groups.push(group);
    return groups;
}
export function steps(page, { query_contents }) {
    return query_contents(page, 'h2 + div [role="button"]').map(text => {
        return { text, title: null, tip: null, image_url: null }
    });
}