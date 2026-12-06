/**
 * Lightweight pure TypeScript XML DOM tree & tokenizer.
 * Zero external binary dependencies; operates in Node, Vitest, Workers, and Browser.
 */

export interface XmlElement {
  tag: string;
  attributes: Record<string, string>;
  children: XmlElement[];
  text: string;
}

export function escapeXml(str: string): string {
  if (typeof str !== 'string') return String(str);
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function unescapeXml(str: string): string {
  if (typeof str !== 'string') return String(str);
  return str
    .replace(/&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&gt;/g, '>')
    .replace(/&lt;/g, '<')
    .replace(/&amp;/g, '&');
}

export function serializeValue(val: any): string {
  if (val === undefined || val === null) return '';
  if (typeof val === 'number' || typeof val === 'boolean') return String(val);
  if (typeof val === 'string') return val;
  if (typeof val === 'object') {
    if ('x' in val && 'y' in val && 'z' in val) {
      return `${val.x},${val.y},${val.z}`;
    }
    if ('x' in val && 'y' in val) {
      return `${val.x},${val.y}`;
    }
  }
  return JSON.stringify(val);
}

export function parseValue(str: string | undefined): any {
  if (str === undefined || str === null || str === '') return undefined;
  const trimmed = str.trim();
  if (trimmed === 'true') return true;
  if (trimmed === 'false') return false;
  if (trimmed.includes(',')) {
    const parts = trimmed.split(',').map((p) => Number(p.trim()));
    if (!parts.some(isNaN)) {
      if (parts.length === 2) return { x: parts[0], y: parts[1] };
      if (parts.length === 3) return { x: parts[0], y: parts[1], z: parts[2] };
    }
  }
  const num = Number(trimmed);
  if (!isNaN(num) && trimmed !== '') return num;
  return unescapeXml(trimmed);
}

export function parseXmlTree(xml: string): XmlElement {
  if (typeof xml !== 'string' || !xml.trim()) {
    throw new Error('Invalid XML: empty or non-string input');
  }

  const stripped = xml
    .replace(/<\?[\s\S]*?\?>/g, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .trim();

  const root: XmlElement = { tag: '__root__', attributes: {}, children: [], text: '' };
  const stack: XmlElement[] = [root];

  const tagRegex = /<(\/?)\s*([a-zA-Z0-9_\-:]+)((?:\s+[^=>\/]+(?:=(?:"[^"]*"|'[^']*'|[^>\s]+))?)*)\s*(\/?)>/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = tagRegex.exec(stripped)) !== null) {
    const textBetween = stripped.slice(lastIndex, match.index).trim();
    if (textBetween && stack.length > 0) {
      const top = stack[stack.length - 1];
      top.text += (top.text ? ' ' : '') + unescapeXml(textBetween);
    }
    lastIndex = tagRegex.lastIndex;

    const isClosing = match[1] === '/';
    const tagName = match[2];
    const rawAttrs = match[3] || '';
    const isSelfClosing = match[4] === '/' || rawAttrs.trim().endsWith('/');

    if (isClosing) {
      if (stack.length > 1 && stack[stack.length - 1].tag === tagName) {
        stack.pop();
      }
    } else {
      const attributes: Record<string, string> = {};
      const attrRegex = /([a-zA-Z0-9_\-:]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g;
      let attrMatch: RegExpExecArray | null;
      while ((attrMatch = attrRegex.exec(rawAttrs)) !== null) {
        const attrName = attrMatch[1];
        const attrValue = attrMatch[2] ?? attrMatch[3] ?? attrMatch[4] ?? '';
        attributes[attrName] = unescapeXml(attrValue);
      }

      const element: XmlElement = { tag: tagName, attributes, children: [], text: '' };
      stack[stack.length - 1].children.push(element);
      if (!isSelfClosing) {
        stack.push(element);
      }
    }
  }

  if (root.children.length === 0) {
    throw new Error('Invalid XML: No root element found');
  }
  return root.children[0];
}

export function getChild(elem: XmlElement, tag: string): XmlElement | undefined {
  return elem.children.find((c) => c.tag === tag);
}

export function getChildren(elem: XmlElement, tag: string): XmlElement[] {
  return elem.children.filter((c) => c.tag === tag);
}
