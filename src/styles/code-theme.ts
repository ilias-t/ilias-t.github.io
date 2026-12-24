// The site's Shiki theme. Three colours, each with one meaning; names, operators and punctuation stay ink.
// The colours are palette roles, so code follows the palette, light and dark, and the reader's contrast settings.
import type { ShikiConfig } from 'astro';

const rule = (role: string, ...scope: string[]) => ({ scope, settings: { foreground: `var(--${role})` } });

export default {
  name: 'site',
  type: 'light',
  fg: 'var(--ink)',
  bg: 'var(--paper)',
  settings: [
    rule('quiet', 'comment', 'punctuation.definition.comment'),
    // What the language says.
    rule('keyword', 'keyword', 'storage', 'variable.language', 'entity.name.tag', 'support.type.property-name.css', 'markup.heading'),
    rule('ink', 'keyword.operator', 'storage.type.function.arrow', 'punctuation.separator.key-value', 'entity.name.tag.wildcard'),
    rule('keyword', 'keyword.operator.new', 'keyword.operator.expression', 'keyword.operator.logical.python'),
    // What the author wrote out in full: text, then values.
    rule('string', 'string', 'punctuation.definition.string', 'markup.inserted', 'markup.inline.raw'),
    rule('ink', 'string.unquoted'),
    rule('value', 'constant.numeric', 'constant.language', 'constant.character', 'constant.other.color', 'keyword.other.unit', 'support.constant', 'markup.deleted'),
    rule('ink', 'meta.template.expression', 'punctuation.definition.template-expression', 'support.constant.math', 'support.constant.property.math'),
    rule('value', 'meta.template.expression constant.numeric', 'meta.template.expression constant.language'),
    rule('string', 'meta.template.expression string'),
  ],
} satisfies ShikiConfig['theme'];
