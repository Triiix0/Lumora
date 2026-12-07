function cleanSnippet(html) {
    const trimmed = html.trim();
    if (trimmed.length <= 240)
        return trimmed;
    return `${trimmed.slice(0, 237)}...`;
}
function addAttribute(html, attrName, attrValue) {
    const tagMatch = html.match(/^<([a-zA-Z0-9-]+)([^>]*?)(\/?)>/);
    if (!tagMatch)
        return html;
    const [, tag, attrs, selfClose] = tagMatch;
    if (new RegExp(`\\b${attrName}\\s*=`, 'i').test(attrs)) {
        return html;
    }
    const rest = html.slice(tagMatch[0].length);
    const slash = selfClose ? ' /' : '';
    return `<${tag}${attrs} ${attrName}="${attrValue}"${slash}>${rest}`;
}
export function buildCodeFix(ruleId, rawHtml, failureSummary) {
    const before = cleanSnippet(rawHtml);
    switch (ruleId) {
        case 'image-alt': {
            const after = addAttribute(before, 'alt', 'Descriptive image text');
            return {
                summary: 'Add a concise alt attribute describing what the image conveys, or alt="" if decorative.',
                before,
                after,
            };
        }
        case 'html-has-lang': {
            return {
                summary: 'Declare the primary document language on the root <html> element.',
                before,
                after: addAttribute(before, 'lang', 'en'),
            };
        }
        case 'document-title': {
            return {
                summary: 'Provide a descriptive, unique <title> inside <head>.',
                before: before || '<head>...</head>',
                after: '<head>\n  <title>Page Title — Site Name</title>\n</head>',
            };
        }
        case 'button-name': {
            const hasClosing = /<\/button>/i.test(before);
            const after = hasClosing
                ? addAttribute(before, 'aria-label', 'Action label')
                : addAttribute(before, 'aria-label', 'Submit');
            return {
                summary: 'Ensure the button exposes discernible text via inner text or aria-label.',
                before,
                after,
            };
        }
        case 'link-name': {
            const after = addAttribute(before, 'aria-label', 'Read more about target page');
            return {
                summary: 'Give the anchor meaningful link text or an aria-label describing its destination.',
                before,
                after,
            };
        }
        case 'label':
        case 'select-name': {
            const idMatch = before.match(/\bid=["']([^"']+)["']/i);
            const inputId = idMatch?.[1] ?? 'field-input';
            const inputWithId = idMatch ? before : addAttribute(before, 'id', inputId);
            return {
                summary: 'Associate a visible <label> via for/id or supply aria-label on the form control.',
                before,
                after: `<label for="${inputId}">Field label</label>\n${inputWithId}`,
            };
        }
        case 'color-contrast': {
            const ratioMatch = failureSummary.match(/contrast of ([0-9.]+):1/i);
            const current = ratioMatch ? `Current contrast is ${ratioMatch[1]}:1. ` : '';
            return {
                summary: `${current}Adjust foreground or background colors to meet at least 4.5:1 (normal text) or 3:1 (large text).`,
                before,
                after: `/* Ensure >= 4.5:1 contrast ratio */\ncolor: #F1F5F9;\nbackground-color: #0B1220;`,
            };
        }
        case 'meta-viewport': {
            return {
                summary: 'Remove user-scalable=no and maximum-scale=1 so users can zoom freely.',
                before,
                after: '<meta name="viewport" content="width=device-width, initial-scale=1.0" />',
            };
        }
        case 'frame-title': {
            return {
                summary: 'Add a descriptive title attribute to the iframe element.',
                before,
                after: addAttribute(before, 'title', 'Embedded content title'),
            };
        }
        case 'heading-order': {
            return {
                summary: 'Use sequential heading levels (h1 -> h2 -> h3) without skipping ranks.',
                before,
                after: before.replace(/<h([2-6])/i, '<h2').replace(/<\/h([2-6])>/i, '</h2>'),
            };
        }
        case 'landmark-one-main': {
            return {
                summary: 'Wrap the primary page content in a single <main> landmark.',
                before: '<div class="content">...</div>',
                after: '<main id="main-content">\n  ...\n</main>',
            };
        }
        case 'region': {
            return {
                summary: 'Move standalone page content inside semantic landmarks (<header>, <nav>, <main>, <footer>).',
                before,
                after: `<section aria-label="Section name">\n  ${before}\n</section>`,
            };
        }
        case 'tabindex': {
            return {
                summary: 'Avoid positive tabindex values; rely on natural DOM order or tabindex="0".',
                before,
                after: before.replace(/tabindex=["']\d+["']/i, 'tabindex="0"'),
            };
        }
        case 'aria-hidden-focus': {
            return {
                summary: 'Remove aria-hidden="true" from containers with focusable elements or set tabindex="-1" on hidden controls.',
                before,
                after: before.replace(/\saria-hidden=["']true["']/i, ''),
            };
        }
        default: {
            return {
                summary: failureSummary.replace(/^Fix (all|any) of the following:\s*/i, '').trim() || 'Update element markup to satisfy the WCAG rule.',
                before,
                after: `<!-- Review WCAG rule: ${ruleId} -->\n${before}`,
            };
        }
    }
}
