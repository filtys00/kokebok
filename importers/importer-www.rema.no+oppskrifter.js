export function name(page, { query_content }) {
    return query_content(page, 'h1');
}
export function tags(page, { query_content, query_contents }) {
    return [
        query_content(page, ':has(> h1) + div li:has(> svg > circle) > span'),
        ...query_contents(page, 'h2 + ul a'),
    ];
}
export function note(page, { query_content }) {
    return query_content(page, 'h1 ~ p');
}
export function image_urls(page, { query_srcs }) {
    return query_srcs(page, 'header img').map(path => 'https://www.rema.no' + path);
}
export function ingredient_groups(page, { query_content, query_contents }) {
    return [...page.querySelectorAll('div > aside details > div:has(button > span) > div')].map(el => {
        const group_name = query_content(el, 'p');
        const ingredients = query_contents(el, 'button > span:not([aria-hidden])')
            .reduce((acc, text, i) => acc + (text === '' ? '' : i % 2 === 0 ? '\n' : ', ') + text);
        return { group_name, ingredients };
    });
}
export function steps(page, { query_content, query_contents }) {
    const steps = query_contents(page, 'h2 + ol > li p').map(text => {
        return { text, title: null, tip: null, image_url: null };
    });
    if (query_content(page, 'aside p:has(+ div p)') === 'Tips') {
        const tip = query_contents(page, 'aside p + div p').join('\n\n');
        if (tip && steps.length) { steps.at(-1).tip = tip; }
    }
    return steps;
}