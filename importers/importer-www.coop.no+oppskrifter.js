function capitalize(name) {
    if (!name) { return name; }
    if (name.length <= 1) { return name.toUpperCase(); }
    name = name.toLowerCase();
    return name[0].toUpperCase() + name.slice(1);
}

export function name(page, { query_content  }) { return  query_content(page, 'h1'); }

export function tags(page, { query_content, query_contents }) {
    return [
        capitalize(query_content(page, 'span:has(~ div > h1)')),
        query_contents(page, 'p [aria-hidden] ~ span')
            .find(s => s.startsWith('Vanskelighetsgrad: '))
            ?.slice(19),
    ];
}

export function note(page, { query_content }) { return query_content(page, 'h1 ~ p'); }

export function image_urls(page, { query_srcs }) {
    return query_srcs(page, 'main > article img').map(path => 'https://www.coop.no' + path);
}

export function ingredient_groups(page, { query_content, query_contents }) {
    return [...page.querySelectorAll('h2 ~ :has(> p)')].map(el => {
        const concat = parent_node => {
            let text = '';
            for (const node of parent_node.childNodes) {
                if (node.nodeName === 'STYLE') { continue; }
                if (node.ariaHidden) { continue; }

                if (text) { text += ' '; }
                text += node.childNodes.length ? concat(node) : node.textContent.trim();
            }
            return text;
        }

        let ingredients = '';
        for (const item_el of el.children) {
            if (item_el.tagName !== 'P') { continue; }
            if (ingredients) { ingredients += '\n'; }
            ingredients += concat(item_el)
        }

        return { group_name: query_content(el, 'h4')?.slice(0, -1) ?? null, ingredients };
    });
}

export function steps(page, { extract_content }) {
    const steps = [];
    let title = null;
    for (const el of page.querySelectorAll('h2 ~ div:has(> label, > h3:last-child) :is(span, h3)')) {
        if (el.tagName === 'H3') {
            title = extract_content(el);
            continue;
        }
        steps.push({ text: extract_content(el), title, tip: null, image_url: null });
        title = null;
    }
    return steps;
}
