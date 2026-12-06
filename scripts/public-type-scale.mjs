import fs from 'node:fs';
import path from 'node:path';
import postcss from 'postcss';
import parseValue from 'postcss-value-parser';
import {parse} from 'parse5';

// Leave ordinary body text and captions alone. Relative sizes can resolve
// against an already large parent, so cap those after the cascade resolves.
function sizeToken(node) {
  if (node.type === 'function') return ['calc','clamp','min','max','var'].includes(node.value);
  return node.type === 'word' && /^(?:\d*\.)?\d+(?:px|rem|em|vw|vh|svh|%)$/i.test(node.value);
}

function capStyles(source) {
  const sheet = postcss.parse(source);
  sheet.walkDecls(/^(font-size|font)$/i, declaration => {
    const parsed = parseValue(declaration.value);
    const size = parsed.nodes.find(sizeToken);
    if (!size) return;
    // A var() in the family portion of a shorthand isn't a size.
    if (declaration.prop === 'font' && size.type === 'function' && size.value === 'var') return;
    if (size.type === 'word' && /(?:px|rem)$/.test(size.value)) {
      const amount = parseFloat(size.value);
      if (amount <= (size.value.endsWith('rem') ? 1.25 : 20)) return;
    }
    const text = parseValue.stringify(size);
    declaration.value = declaration.value.slice(0,size.sourceIndex) +
      'min(' + text + ', var(--site-type-limit))' + declaration.value.slice(size.sourceEndIndex);
  });
  return sheet.toString();
}

function capPage(source) {
  const edits = [];
  function visit(node) {
    const loc = node.sourceCodeLocation;
    if (node.tagName === 'head' && loc?.startTag) {
      edits.push([loc.startTag.endOffset,loc.startTag.endOffset,
        '\n<link rel="stylesheet" href="/site-type-scale.css">']);
    }
    if (node.tagName === 'style' && loc?.endTag) {
      const start = loc.startTag.endOffset, end = loc.endTag.startOffset;
      edits.push([start,end,capStyles(source.slice(start,end))]);
    }
    const inline = loc?.attrs?.style;
    if (inline) {
      const original = source.slice(inline.startOffset,inline.endOffset);
      const attribute = /^(style\s*=\s*)(["'])([\s\S]*)\2$/i.exec(original);
      if (attribute && /\bfont(?:-size)?\s*:/i.test(attribute[3])) {
        edits.push([inline.startOffset,inline.endOffset,attribute[1]+attribute[2]+capStyles(attribute[3])+attribute[2]]);
      }
    }
    for (const child of node.childNodes || []) visit(child);
  }
  visit(parse(source,{sourceCodeLocationInfo:true}));
  for (const [start,end,value] of edits.sort((a,b)=>b[0]-a[0])) source=source.slice(0,start)+value+source.slice(end);
  return source;
}

export function applyPublicTypeScale(directory) {
  for (const entry of fs.readdirSync(directory,{withFileTypes:true})) {
    const file=path.join(directory,entry.name);
    if (entry.isDirectory()) applyPublicTypeScale(file);
    else if (entry.name !== 'site-type-scale.css' && /\.(css|html)$/.test(entry.name)) {
      const source=fs.readFileSync(file,'utf8');
      const output=entry.name.endsWith('.css') ? capStyles(source) : capPage(source);
      if (output !== source) fs.writeFileSync(file,output);
    }
  }
}
