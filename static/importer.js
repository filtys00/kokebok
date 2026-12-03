/**
 * @typedef Importer
 * @prop {(document: Document, functions: any) => string|null} name
 * @prop {(document: Document, functions: any) => string[]} tags
 * @prop {(document: Document, functions: any) => string|null} note
 * @prop {(document: Document, functions: any) => string[]} image_urls
 * @prop {(document: Document, functions: any) => { group_name: string|null, ingredients: string }[]} ingredient_groups
 * @prop {(document: Document, functions: any) => { text: string, title: string|null, tip: string|null, image_url: string|null }[]} steps
 *
 * @typedef Recipe
 * @prop {string|null} name
 * @prop {string[]} tags
 * @prop {string|null} note
 * @prop {File[]} images
 * @prop {{ group_name: string|null, ingredients: string }[]} ingredient_groups
 * @prop {{ text: string, title: string|null, tip: string|null, image: File|null }[]} steps
 */

function capitalize(text) {
    if (!text) { return text; }
    if (text.length === 1) { return text.toUpperCase(); }
    text = text.toLowerCase();
    return text[0].toUpperCase() + text.slice(1);
}

function join(texts, separators) {
    return texts.reduce((acc, text, i) => {
        if (i === 0) { return text }
        return acc + separators[i % separators.length] + text;
    }, '');
}

function extract_content(el, options) {
    let text = el.textContent
        .split('\n')
        .map(line => line.trim().replaceAll(/ {2,}/g, ' '))
        .filter(line => line !== '')
        .join(options?.multiline ? '\n' : ' ');
    if (options?.nbsp === false) {
        text = text.replaceAll('\u00a0', ' ');
    }
    return text;
}

function extract_src(el, options) {
    let src;
    if (el.srcset) {
        src = el.srcset
            .split('w,')
            .map(p => p.trim())
            .map(src => {
                const parts = src.split(' ');
                if (parts.length === 1) { return { size: '', src }; }
                return { size: parts.at(-1), src: parts.slice(0, -1).join(' ') };
            })
            .toSorted((a, b) => a.size.localeCompare(b.size, 'en', { numeric: true }))
            .at(-1)
            .src;
    } else if (el.src) {
        src = el.src;
    } else {
        return null;
    }
    if (options?.host && src?.startsWith('/')) {
        src = options.host + src;
    }
    return src;
}

function query_content(page, query, options) {
    let el = page.querySelector(query);
    if (el && options?.child_node !== undefined) {
        el = el.childNodes[options.child_node];
    }
    if (!el) { return null; }
    return extract_content(el, options);
}

function query_contents(page, query, options) {
    let els = [...page.querySelectorAll(query)];
    if (options?.child_node !== undefined) {
        els = els.map(el => el.childNodes[options.child_node]).filter(el => el);
    }
    return els.map(el => extract_content(el, options));
}

function query_src(page, query, options) {
    const el = page.querySelector(query);
    if (!el) { return null; }
    return extract_src(el, options);
}

function query_srcs(page, query, options) {
    const els = page.querySelectorAll(query);
    return [...els].map(el => extract_src(el, options));
}

function query_titled_contents(page, query, is_title, options) {
    const groups = [];
    let current_title = null;
    let contents = [];
    for (const el of page.querySelectorAll(query)) {
        if (is_title(el)) {
            if (contents.length > 0) { groups.push({ title: current_title, contents }); }
            current_title = extract_content(el, options);
            contents = [];
            continue;
        } else {
            contents.push(extract_content(el, options));
        }
    }
    if (contents.length > 0) { groups.push({ title: current_title, contents }); }

    return groups;
}

/** Returns a list of websites that can be imported from.
 * @returns {string[]} list of primary parts of the URL hostname */
async function supported_websites() {
    const response = await fetch('/api/importers');
    /** @type {string[]} */
    const response_json = await response.json();
    response_json.sort();
    return response_json;
}

/** Fetch a recipe from another website.
 * @param {URL} url
 * @returns {Recipe|null} the recipe or `null` if the url is not supported */
async function fetch_recipe(url) {
    /** @type {Importer} */
    let importer;
    try { importer = await import('/api/importer/' + url.href); } catch (_) { return null; }

    const response = await fetch('/api/reverseproxy/' + url.href);
    const response_text = await response.text();
    const page = Document.parseHTMLUnsafe(response_text);

    const fetch_file = async url => {
        const response = await fetch('/api/reverseproxy/' + url);
        return new File([await response.blob()], url.split('/').at(-1));
    }

    const args = [page, {
        capitalize, join,
        extract_content, extract_src,
        query_content, query_contents,
        query_src, query_srcs,
        query_titled_contents,
    }];

    return {
        name: importer.name(...args),
        tags: importer.tags(...args),
        note: importer.note(...args),
        images: await Promise.all(importer.image_urls(...args).map(fetch_file)),
        ingredient_groups: importer.ingredient_groups(...args),
        steps: await Promise.all(importer.steps(...args).map(async step => {
            step.image = step.image_url ? await fetch_file(step.image_url) : null;
            delete step.image_url;
            return step;
        })),
    };
}

export { fetch_recipe, supported_websites };
