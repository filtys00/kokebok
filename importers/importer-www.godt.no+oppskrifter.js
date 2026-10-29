export function name(page, { query_content })    { return  query_content(page, 'h1'); }
export function tags(page, { query_contents })   { return query_contents(page, 'a[variant="tag"]'); }
export function note(page, { query_content })    { return  query_content(page, ':has(> h1) p', true); }
export function image_urls(page, { query_srcs }) { return     query_srcs(page, 'figure img'); }

export function ingredient_groups(page, { extract_content }) {
    const els = page.querySelectorAll('div:has(> #addIngredients) :is(h3, ul)');
    let title = null;
    return [...els].map(el => {
        if (el.tagName === 'H3') { title = extract_content(el); return null; }
        const ingredients = [...el.children].map(el => extract_content(el)).join('\n');
        const value = { group_name: title, ingredients };
        title = null;
        return value;
    }).filter(v => v);
}

export function steps(page, { extract_content }) {
    const els = page.querySelectorAll('article button + span');
    return [...els].map(el => {
        return { text: extract_content(el, true), title: null, tip: null, image_url: null };
    });
}
