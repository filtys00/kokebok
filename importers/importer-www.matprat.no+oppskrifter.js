export function name(page, { query_content }) {
    return query_content(page, 'h1');
}
export function tags(page, { query_contents }) {
    return [...query_contents(page, 'h1 + div dd:first-of-type, a.caption--S')];
}
export function note(page, { query_content }) {
    let note = query_content(page, 'h1 ~ div p', { multiline: true });
    let tip = query_content(page, '#instructions ol + div p');
    if (tip) { note += '\n\n' + tip; }
    return note;
}
export function image_urls(page, { query_srcs }) {
    return query_srcs(page, ':has(> h1) + div img');
}
export function ingredient_groups(page, { extract_content }) {
    const els = page.querySelectorAll('#ingredients li:has(> ul)');
    return [...els].map(el => {
        const group_name = el.children[0].tagName === 'H3'
            ? extract_content(el.children[0]).slice(0, -1)
            : null;
        const ingredients = [...el.children[el.children.length - 1].children]
            .map(el => extract_content(el))
            .join('\n');
        return { group_name, ingredients };
    });
}
export function steps(page, { query_content }) {
    return [...page.querySelector('#instructions ol').children].map(el => {
        return {
            text: query_content(el, 'label > span:last-child > span:last-child', { multiline: true }),
            title: null,
            tip: query_content(el, 'label + div', { multiline: true }),
            image_url: null,
        };
    });
}