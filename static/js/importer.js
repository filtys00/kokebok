export { fetch_recipe, supported_websites };

function extract_content(el, multiline) {
    return el.textContent
        .split('\n')
        .map(line => line.trim())
        .filter(line => line !== '')
        .join(multiline ? '\n' : ' ');
}

function extract_src(el) {
    if (el.srcset) {
        const src = el.srcset
            .split(', ')
            .map(src => {
                const parts = src.split(' ');
                if (parts.length === 1) { return { size: '', src }; }
                return { size: parts.at(-1), src: parts.slice(0, -1).join(' ') };
            })
            .toSorted((a, b) => a.size.localeCompare(b.size, 'en', { numeric: true }))
            .at(-1)
            .src;
        return src;
    } else if (el.src) {
        return el.src;
    } else {
        return null;
    }
}

/**
 * @typedef Source
 * @prop {() => string|null} name
 * @prop {() => string[]} tags
 * @prop {() => string|null} note
 * @prop {() => string[]} image_urls
 * @prop {() => { group_name: string|null, ingredients: string }[]} ingredient_groups
 * @prop {() => { text: string, title: string|null, tip: string|null, image_url: string|null }[]} steps
 */

/** @type {Source[]} */
const SOURCES = [
    { host: 'www.nrk.no', path: '/mat/',
        name() {
            const el = this.page.querySelector('h1.title');
            return el ? extract_content(el) : null;
        },
        tags() {
            const els = this.page.querySelectorAll('.recipe-list-meta > li');
            return [...els].map(el => extract_content(el));
        },
        note() {
            const el = this.page.querySelector('.article-preamble');
            return el ? extract_content(el, true) : null;
        },
        image_urls() {
            const els = this.page.querySelectorAll('.image.rich img');
            return [...els].map(el => extract_src(el));
        },
        ingredient_groups() {
            const els = this.page.querySelectorAll('.recipe-meta-title, .recipe-list:not(.recipe-list-meta)');
            let group_name = null;
            return [...els].map(el => {
                if (el.tagName === 'H4') { group_name = extract_content(el); return null; }
                const value = { group_name, ingredients: extract_content(el, true) };
                group_name = null;
                return value;
            }).filter(v => v);
        },
        steps() {
            const els = this.page.querySelectorAll('.text-body > :is(h2, p)');
            let title = null;
            return [...els].map(el => {
                if (el.tagName === 'H2') { title = extract_content(el); return null; }
                const value = {
                    text: extract_content(el, true),
                    title,
                    tip: null,
                    image_url: null,
                };
                title = null;
                return value;
            }).filter(v => v);
        },
    },
    { host: 'www.detsoteliv.no', path: '/oppskrift/',
        name() {
            const el = this.page.querySelector('.node-title-details');
            return el ? extract_content(el) : null;
        },
        tags() {
            const els = this.page.querySelectorAll('.bottom * + .field__item');
            return [...els].map(el => extract_content(el));
        },
        note() {
            const el = this.page.querySelector('.field--name-field-tips > .field__item');
            return el ? extract_content(el, true).replaceAll(/^♥[  ]/ugm, '') : null;
        },
        image_urls() {
            const els = this.page.querySelectorAll('.details img');
            return [...els].map(el => extract_src(el));
        },
        ingredient_groups() {
            const els = this.page.querySelectorAll('.field--name-field-ingredients > .field__item > p');
            return [...els].map(el => {
                const lines = extract_content(el, true).split('\n');
                const group_name = lines.at(0).endsWith(':') ? lines.at(0).slice(0, -1) : null;
                const ingredients = group_name ? lines.slice(1).join('\n') : lines.join('\n');
                return { group_name, ingredients: ingredients.replaceAll(/^♥[  ]/ugm, '') };
            });
        },
        steps() {
            const els = this.page.querySelectorAll('.field--name-field-instructions > .field__item > p');
            return [...els].map(el => {
                const title = el.children.length > 0 && el.children[0].tagName === 'EM'
                    ? extract_content(el.children[0]).slice(0, -1)
                    : null;
                let text = extract_content(el, true);
                if (title) { text = text.split('\n').slice(1).join('\n'); }
                return { title, text, tip: null, image_url: null };
            });
        },
    },
    { host: 'www.godt.no', path: '/oppskrifter/',
        name() {
            const el = this.page.querySelector('h1');
            return el ? extract_content(el) : null;
        },
        tags() {
            const els = this.page.querySelectorAll('a[variant="tag"]');
            return [...els].map(el => extract_content(el));
        },
        note() {
            const el = this.page.querySelector(':has(> h1) p');
            return el ? extract_content(el, true) : null;
        },
        image_urls() {
            const els = this.page.querySelectorAll('figure img');
            return [...els].map(el => extract_src(el));
        },
        ingredient_groups() {
            const els = this.page.querySelectorAll('div:has(> #addIngredients) :is(h3, ul)');
            let title = null;
            return [...els].map(el => {
                if (el.tagName === 'H3') { title = extract_content(el); return null; }
                const ingredients = [...el.children].map(el => extract_content(el)).join('\n');
                const value = { group_name: title, ingredients };
                title = null;
                return value;
            }).filter(v => v);
        },
        steps() {
            const els = this.page.querySelectorAll('article button + span');
            return [...els].map(el => {
                return { text: extract_content(el, true), title: null, tip: null, image_url: null };
            });
        },
    },
    { host: 'www.matprat.no', path: '/oppskrifter/',
        name() {
            const el = this.page.querySelector('h1');
            return el ? extract_content(el) : null;
        },
        tags() {
            const els = this.page.querySelectorAll('a.caption--S');
            return [...els].map(el => extract_content(el));
        },
        note() {
            const el = this.page.querySelector('h1 ~ div p');
            return el ? extract_content(el, true) : null;
        },
        image_urls() {
            const els = this.page.querySelectorAll(':has(> h1) + div img');
            return [...els].map(el => extract_src(el));
        },
        ingredient_groups() {
            const els = this.page.querySelectorAll('#ingredients li:has(> ul)');
            return [...els].map(el => {
                const group_name = el.children[0].tagName === 'H3'
                    ? extract_content(el.children[0]).slice(0, -1)
                    : null;
                const ingredients = [...el.children[el.children.length - 1].children]
                    .map(el => extract_content(el))
                    .join('\n');
                return { group_name, ingredients };
            });
        },
        steps() {
            const el = this.page.querySelector('#instructions ol');
            return [...el.children].map(el => {
                const text_el = el.querySelector('label > span:last-child > span:last-child');
                const tip_el = el.querySelector('label + div');
                return {
                    text: extract_content(text_el, true),
                    title: null,
                    tip: tip_el ? extract_content(tip_el, true) : null,
                    image_url: null,
                };
            });
        },
    },
    { host: 'www.tine.no', path: '/oppskrifter/',
        name() {
            const el = this.page.querySelector('section h1');
            return el ? extract_content(el) : null;
        },
        tags() {
            const els = this.page.querySelectorAll('#main-content > section:nth-of-type(2) > div:nth-of-type(3) a');
            return [...els].map(el => extract_content(el));
        },
        note() {
            const el = this.page.querySelector('section h1 ~ p');
            return el ? extract_content(el, true) : null;
        },
        image_urls() {
            const el = this.page.querySelector('script[type="application/ld+json"]');
            const data = JSON.parse(el.innerText);
            return [data.image[0].url];
        },
        ingredient_groups() {
            const els = this.page.querySelectorAll('.origin-top > div:nth-child(3) > div');
            return [...els].map(el => {
                const group_name = el.children[0].tagName === 'H3'
                    ? extract_content(el.children[0])
                    : null;
                const ingredients = [...el.children].slice(group_name ? 1 : 0)
                    .map(el => extract_content(el).replaceAll('  ', ' '))
                    .join('\n');
                return { group_name, ingredients };
            });
        },
        steps() {
            const steps = []
            const main_el = this.page.querySelector('#main-content > section:nth-of-type(2) > div:nth-child(2)');
            for (const titled_el of main_el.children) {
                const title_el = titled_el.querySelector('h3');
                const title = titled_el.children.length > 1 && title_el ? extract_content(title_el) : null;

                let first = true;
                for (const step_el of titled_el.querySelector('ol').children) {
                    const tip_el = step_el.querySelector('article h3 + *');
                    const tip = tip_el ? extract_content(tip_el, true) : null;
                    const text_el = step_el.querySelector('label p');
                    const text = extract_content(text_el, true).replace(/^\d+\. /, '');
                    steps.push({ text, title: first ? title : null, tip, image_url: null });
                    if (first) { first = false; }
                }
            };
            return steps;
        },
    },
    { host: 'meny.no', path: '/oppskrifter/',
        name() {
            const el = this.page.querySelector('h1');
            return el ? extract_content(el) : null;
        },
        tags() { return []; },
        note() {
            const el = this.page.querySelector('header p');
            return el ? extract_content(el, true) : null;
        },
        image_urls() {
            const els = this.page.querySelectorAll('header img');
            return [...els].map(el => extract_src(el));
        },
        ingredient_groups() {
            const el = this.page.querySelector('script[type="application/ld+json"]');
            const data = JSON.parse(el.innerText);
            return [{ group_name: null, ingredients: data.recipeIngredient.join('\n') }];
        },
        steps() {
            const step_els = this.page.querySelectorAll('h2 + ol > li > ol > li');
            return [...step_els].map(step_el => {
                const text_el = step_el.querySelector('div > span');
                let text = extract_content(text_el, true);
                let title = null;
                if (text_el.children.length > 0 && text_el.children[0].tagName === 'STRONG' && text_el.children[0].innerText.endsWith(':')) {
                    title = extract_content(text_el.children[0]).slice(0, -1);
                    text = text.slice(title.length + 2);
                }
                const img_el = step_el.querySelector('picture img');
                const tip_el = step_el.querySelector('strong + p');
                return { text, title,
                    tip: tip_el ? extract_content(tip_el, true) : null,
                    image_url: img_el ? extract_src(img_el) : null,
                };
            });
        },
    },
];

/**
 * @typedef Recipe
 * @prop {string|null} name
 * @prop {string[]} tags
 * @prop {string|null} note
 * @prop {File[]} images
 * @prop {{ group_name: string|null, ingredients: string }[]} ingredient_groups
 * @prop {{ text: string, title: string|null, tip: string|null, image: File|null }[]} steps
 */

/** Returns a list of websites that can be imported from.
 * @returns {string[]} list of the two last parts of the URL hostname */
function supported_websites() {
    return SOURCES.map(source => source.host.split('.').slice(-2).join('.')).toSorted();
}

/** Fetch a recipe from another website.
 * @param {URL} url
 * @returns {Recipe|null} the recipe or `null` if the url is not supported */
async function fetch_recipe(url) {
    const response = await fetch('/api/reverseproxy/' + url.href);
    const response_text = await response.text();
    const page = Document.parseHTMLUnsafe(response_text);

    let source = SOURCES.find(source => url.hostname === source.host && url.pathname.startsWith(source.path));
    if (!source) { return null; }
    source = { ...source, page }; // Create a new object to avoid modifying the original

    const fetch_file = async url => {
        const response = await fetch('/api/reverseproxy/' + url);
        return new File([await response.blob()], url.split('/').at(-1));
    }

    return {
        name: source.name(),
        tags: source.tags(),
        note: source.note(),
        images: await Promise.all(source.image_urls().map(fetch_file)),
        ingredient_groups: source.ingredient_groups(),
        steps: await Promise.all(source.steps().map(async step => {
            step.image = step.image_url ? await fetch_file(step.image_url) : null;
            delete step.image_url;
            return step;
        })),
    };
}
