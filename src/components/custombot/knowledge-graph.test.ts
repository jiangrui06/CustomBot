import { expect, it } from 'vitest';
import { documentLinks, graphLayout, graphIndex, layoutGraph } from './knowledge-graph';
it('resolves explicit wiki and encoded markdown references without duplicate or self edges', () => {
 const docs=[{id:'a',name:'计划.md',text:'[[资料]] [来源](%E8%B5%84%E6%96%99.md#heading) [[计划]] [[不存在]]'},{id:'b',name:'资料.md',text:'[[计划]]'}];
 expect(documentLinks(docs)).toEqual([{source:'a',target:'b'},{source:'b',target:'a'}]);
 expect(graphLayout(docs).nodes.every(n=>Number.isFinite(n.x)&&Number.isFinite(n.y))).toBe(true);
});
it('ignores code, external links, malformed URLs and ambiguous stems',()=>{
 expect(documentLinks([{id:'a',name:'a.md',text:'`[[b]]`\n```md\n[[b]]\n```\n[[c]] [bad](%ZZ) [external](https://a/b.md)'},{id:'b',name:'b.md',text:''},{id:'c',name:'c.md',text:''},{id:'d',name:'c.txt',text:''}])).toEqual([]);
 expect(graphLayout([]).nodes).toEqual([]);
});
it('resolves memory-relative links without confusing duplicate leaf names',()=>{
 const docs=[{id:'root',name:'MEMORY.md',text:'[项目](memory/project.md)'},{id:'project',name:'memory/project.md',text:'[日志](log/day.md)'},{id:'log',name:'memory/log/day.md',text:'[返回](../project.md)'},{id:'other',name:'other/project.md',text:''}];
 expect(documentLinks(docs)).toEqual([{source:'root',target:'project'},{source:'project',target:'log'},{source:'log',target:'project'}]);
});

it('shortens graph paths without breaking Unicode characters',async()=>{
 const {graphLabel}=await import('./knowledge-graph');
 expect(graphLabel('memory/log/2026-11-27.md')).toBe('2026-11-27');
 expect(graphLabel('memory/preferences.md')).toBe('preferences');
 expect(graphLabel('MEMORY.md')).toBe('MEMORY');
 expect(Array.from(graphLabel('🦉'.repeat(30)+'.md'))).toHaveLength(18);
});
it('groups explicit tags, paths and direct references without introducing inferred edges', () => {
  const docs = [
    { id: 'a', name: '主题.md', text: '# 标题' },
    { id: 'b', name: '笔记.md', text: '[[主题]]' },
    { id: 'c', name: '路线.md', text: '`#code` #旅行 [[主题]]' },
    { id: 'd', name: '日记.md', text: '#旅行' },
    { id: 'e', name: 'memory/计划.md', text: '无引用' },
    { id: 'f', name: '独立.md', text: '无引用' },
  ];
  const index = graphIndex(docs);
  expect(index.groups.get('#旅行')).toEqual(['c', 'd']);
  expect(index.groups.get('↗ 主题.md')).toEqual(['a', 'b']);
  expect(index.groups.get('memory/')).toEqual(['e']);
  expect(index.groups.get('unlinked')).toEqual(['f']);
  expect(index.links).toHaveLength(2);
  const layout = layoutGraph(docs.map(doc => doc.id), index.links, 350, 290, index.membership);
  expect(layout.nodes.every(n => n.x > 0 && n.x < 350 && n.y > 0 && n.y < 290)).toBe(true);
  expect(index.links[0]?.target).toBe('a');
});
