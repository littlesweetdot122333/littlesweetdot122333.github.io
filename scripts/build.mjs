import {readFile, readdir, mkdir, writeFile, cp, rm} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {marked} from 'marked';
import sanitizeHtml from 'sanitize-html';

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'dist');
let cssVersion = '';
export const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
export function safeImage(value) {
  const text = String(value || '');
  return /^\/assets\/[a-zA-Z0-9_\-./\u0080-\uFFFF% ]+$/.test(text) && !text.includes('..') ? text : '';
}
export function safeVideo(value) {
  const src = safeImage(value);
  return /\.(mp4|webm)$/i.test(src) ? src : '';
}
export function coffeeeGallery(profile) {
  const entries = (profile.entries || []).filter(entry => entry.type === 'video' ? safeVideo(entry.src) : safeImage(entry.src));
  const photos = entries.filter(entry => entry.type !== 'video');
  const videos = entries.filter(entry => entry.type === 'video');
  const cover = safeImage(profile.cover);
  return `<section class="intro coffeee-intro"><div><p class="eyebrow">Meet Coffeee</p><h1>Coffeee本尊</h1><p>${escape(profile.intro)}</p><p class="coffeee-count">${photos.length} 张照片 · ${videos.length} 段视频</p></div>${cover ? `<img class="coffeee-portrait" src="${escape(cover)}" alt="黑白猫 Coffeee" fetchpriority="high">` : ''}</section>
  <div class="gallery-filters" role="group" aria-label="筛选 Coffeee 的照片和视频"><button type="button" data-media-filter="all" aria-pressed="true">全部</button><button type="button" data-media-filter="photos" aria-pressed="false">照片 ${photos.length}</button><button type="button" data-media-filter="videos" aria-pressed="false">视频 ${videos.length}</button></div>
  <section class="section" data-media-section="photos"><div class="section-head"><h2>我的相册</h2><span class="meta">点击照片，放大看看</span></div>${photos.length ? `<div class="cat-gallery">${photos.map((entry,i)=>`<figure class="cat-photo"><button type="button" class="photo-open" data-photo-src="${escape(safeImage(entry.src))}" data-photo-caption="${escape(entry.caption || entry.title)}" aria-label="放大照片：${escape(entry.title || `Coffeee ${i+1}`)}"><img src="${escape(safeImage(entry.thumbnail) || safeImage(entry.src))}" alt="${escape(entry.alt || entry.title || '黑白猫 Coffeee')}" loading="lazy" decoding="async"${entry.width && entry.height ? ` width="${Number(entry.width)}" height="${Number(entry.height)}"` : ''}></button><figcaption>${escape(entry.caption || entry.title)}</figcaption></figure>`).join('')}</div>` : '<p class="empty">我的下一张照片还没放上来。</p>'}</section>
  <section class="section" data-media-section="videos"><div class="section-head"><h2>我的小日常</h2><span class="meta">点开播放</span></div>${videos.length ? `<div class="cat-videos">${videos.map(entry=>`<figure><video controls playsinline preload="none"${safeImage(entry.poster) ? ` poster="${escape(safeImage(entry.poster))}"` : ''} aria-label="${escape(entry.title || 'Coffeee 的视频')}"><source src="${escape(safeVideo(entry.src))}" type="${entry.src.endsWith('.webm') ? 'video/webm' : 'video/mp4'}">你的浏览器暂不支持播放视频。<a href="${escape(safeVideo(entry.src))}">下载视频</a></video><figcaption>${escape(entry.caption || entry.title)}</figcaption></figure>`).join('')}</div>` : '<p class="empty">我的下一段视频还没放上来。</p>'}</section>
  <dialog class="photo-viewer" aria-label="Coffeee 照片查看器"><div class="viewer-toolbar"><span data-photo-number></span><button type="button" data-photo-close aria-label="关闭照片">关闭 ×</button></div><img data-photo-image alt=""><p data-photo-description></p><div class="viewer-controls"><button type="button" data-photo-prev aria-label="上一张照片">← 上一张</button><button type="button" data-photo-next aria-label="下一张照片">下一张 →</button></div></dialog><script defer src="/coffeee.js"></script>`;
}
export function markdown(body) {
  return sanitizeHtml(marked.parse(String(body || '')), {
    allowedTags: [...sanitizeHtml.defaults.allowedTags, 'img'],
    allowedAttributes: {...sanitizeHtml.defaults.allowedAttributes, a: [...sanitizeHtml.defaults.allowedAttributes.a, 'download'], img: ['src', 'alt', 'title', 'loading']},
    allowedSchemes: ['https', 'http', 'mailto'],
    allowProtocolRelative: false,
    transformTags: {img: (_, attrs) => ({tagName:'img', attribs:{src:safeImage(attrs.src), alt:attrs.alt || '', loading:'lazy'}})}
  });
}
async function readJSON(file) { return JSON.parse(await readFile(path.join(root, file), 'utf8')); }
async function collection(folder, travel = false) {
  const entries = [];
  for (const name of await readdir(path.join(root, folder))) {
    if (!name.endsWith('.json')) continue;
    const post = await readJSON(`${folder}/${name}`);
    if (!post.title || !post.body || !/^\d{4}-\d{2}-\d{2}$/.test(post.date || '') || Number.isNaN(Date.parse(post.date))) throw new Error(`内容字段不完整：${folder}/${name}`);
    const slug = name.slice(0, -5);
    entries.push({...post, category:travel ? '旅行日记' : post.category, travel, href:`/posts/${travel ? 'travel-' : ''}${encodeURIComponent(slug)}.html`});
  }
  return entries.sort((a,b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title, 'zh-CN'));
}
function rows(posts, summaries = false) {
  return `<ul class="post-list">${posts.map(post => {
    const cover = safeImage(post.cover);
    return `<li class="post-row" data-post>${cover ? `<img class="thumbnail" src="${escape(cover)}" alt="" loading="lazy">` : `<span class="thumbnail post-symbol" aria-hidden="true">${post.travel ? '↗' : post.category === '技术与学习' ? '⌘' : '✎'}</span>`}<div class="post-detail"><h3><a href="${post.href}">${escape(post.title)}</a></h3><p class="meta"><time datetime="${post.date}">${post.date}</time> · ${escape(post.category)}${post.location ? ` · ${escape(post.location)}` : ''}</p>${summaries && post.description ? `<p class="summary">${escape(post.description)}</p>` : ''}</div></li>`;
  }).join('')}</ul>`;
}
function layout(settings, title, section, content, description = settings.intro) {
  const nav = [['/', 'HOME', 'home'], ['/articles/', '文章', 'articles'], ['/projects/', '项目', 'projects'], ['/travel/', '旅行日记', 'travel'], ['/coffeee/', 'Coffeee本尊', 'coffeee'], ['/about/', '关于', 'about']];
  const github = /^https:\/\/github\.com\/[a-zA-Z0-9_-]+\/?$/.test(settings.github) ? settings.github : 'https://github.com/littlesweetdot122333';
  return `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escape(title)} · ${escape(settings.name)}</title><meta name="description" content="${escape(description)}"><link rel="stylesheet" href="/blog.css?v=${cssVersion}">${section === 'home' ? '<link rel="stylesheet" href="/home.css">' : ''}<script>try{document.documentElement.dataset.theme=localStorage.getItem('blog-theme')==='dark'?'dark':'light'}catch{}</script><script defer src="/theme.js"></script></head>
<body><a class="skip" href="#main">跳到正文</a><div class="shell${section === 'home' ? ' shell-home' : ''}"><header class="site-header"><a class="brand" href="/">${escape(settings.name)}'s Blog</a><nav class="nav" aria-label="主导航">${nav.map(([href,label,id]) => `<a href="${href}"${section === id ? ' aria-current="page"' : ''}>${label}</a>`).join('')}<button class="theme-toggle" type="button" data-theme-toggle aria-label="切换到深色模式">☾</button></nav></header><main id="main">${content}</main><footer class="footer"><span>© ${new Date().getFullYear()} ${escape(settings.name)} · 记录与分享</span><span class="footer-links"><a href="${github}">GitHub</a><a href="/admin/">写文章 ↗</a></span></footer></div></body></html>`;
}
async function save(file, html) {
  await mkdir(path.dirname(path.join(out,file)), {recursive:true});
  await writeFile(path.join(out,file), html);
}
export async function build() {
  if (path.resolve(out) !== path.join(root, 'dist')) throw new Error('Invalid output path');
  await rm(out, {recursive:true, force:true});
  await mkdir(out, {recursive:true});
  cssVersion = createHash('sha256').update(await readFile(path.join(root,'public/blog.css'))).digest('hex').slice(0,10);
  const settings = await readJSON('content/settings.json');
  const coffeee = await readJSON('content/coffeee.json');
  const projects = [];
  for (const file of await readdir(path.join(root,'content/projects'))) {
    if (!file.endsWith('.json')) continue;
    const project = await readJSON(`content/projects/${file}`);
    if (!/^\/projects\/[a-z0-9-]+\/$/.test(project.href)) throw new Error('Invalid project URL');
    projects.push(project);
  }
  projects.sort((a,b)=>Number(Boolean(b.featured))-Number(Boolean(a.featured)) || b.date.localeCompare(a.date));
  const articles = await collection('content/articles');
  const travel = await collection('content/travel', true);
  const all = [...articles,...travel].sort((a,b)=>b.date.localeCompare(a.date));
  const intro = (label,title,text) => `<section class="intro"><p class="eyebrow">${label}</p><h1>${escape(title)}</h1><p>${escape(text)}</p></section>`;
  const catCover = safeImage(coffeee.cover);
  const coverEntry = coffeee.entries.find(entry => entry.src === catCover || entry.thumbnail === catCover);
  const homeCover = safeImage(coverEntry?.src) || catCover;
  await save('index.html',layout(settings,'HOME','home',`<section class="home-cover" aria-label="Coffeee 的主页">${homeCover ? `<img class="home-cover-photo" src="${escape(homeCover)}" alt="${escape(coverEntry?.alt || 'Coffeee 的主页封面')}" fetchpriority="high" decoding="async">` : ''}<h1 class="home-title" aria-label="Coffeee"><span data-typewriter aria-hidden="true">Coffeee</span><span class="typing-cursor" aria-hidden="true">|</span></h1></section><script defer src="/home.js"></script>`));
  await save('coffeee/index.html',layout(settings,'Coffeee本尊','coffeee',coffeeeGallery(coffeee),'我是 COFFEEE，这是我的相册和视频日记。'));
  const categories = [...new Set(articles.map(post=>post.category))];
  await save('projects/index.html',layout(settings,'我的项目','projects',`${intro('Things I made','我的项目','我把做过的项目和复现的网页放在这里。挑一个，点进去看看。')}<section class="section project-list"><article class="project-card"><h2><a href="/shortwave/">短波接收 ↗</a></h2><p>查看 9.650 MHz 附近的实时频谱和每两分钟的采集摘要。</p><a class="project-launch" href="/shortwave/">打开接收页 →</a></article>${projects.map(project=>`<article class="project-card"><a href="${escape(project.href)}" aria-label="打开项目：${escape(project.title)}"><img src="${escape(safeImage(project.cover))}" alt="${escape(project.title)} 项目封面" loading="lazy"></a><p class="meta">${escape(project.date)} · ${escape(project.type)}</p><h2><a href="${escape(project.href)}">${escape(project.title)} ↗</a></h2><p>${escape(project.description)}</p><p class="meta">${escape(project.note)}</p><a class="project-launch" href="${escape(project.href)}">打开体验 →</a></article>`).join('')}</section>`));
  for (const project of projects) {
    const slug = project.href.split('/')[2];
    await cp(path.join(root,'projects',slug),path.join(out,'projects',slug),{recursive:true,filter:src=>!src.endsWith('README.md')});
  }
  await save('articles/index.html',layout(settings,'文章列表','articles',`${intro('Archive','文章列表','我写下的技术笔记、生活小事，还有读书时的一点想法。')}<label for="search" class="meta">搜索标题、分类或摘要</label><input class="search" id="search" type="search" data-search placeholder="输入关键词…">${categories.map(category=>`<section class="section" data-category><div class="section-head"><h2>${escape(category)}</h2><span class="meta">${articles.filter(post=>post.category===category).length} 篇</span></div>${rows(articles.filter(post=>post.category===category),true)}</section>`).join('')}${articles.length ? '' : '<p class="empty">我还没写下新的记录。</p>'}<p class="empty" data-no-results hidden role="status">没有找到匹配的文章，试试其他关键词。</p>`));
  await save('travel/index.html',layout(settings,'旅行日记','travel',`${intro('On the road','旅行日记','我把路上的见闻，留在文字和照片里。')}<section class="section">${travel.length ? `<div class="travel-grid">${travel.map(post=>`<article class="travel-card">${safeImage(post.cover) ? `<a href="${post.href}" tabindex="-1" aria-hidden="true"><img src="${escape(safeImage(post.cover))}" alt="" loading="lazy"></a>` : ''}<p class="meta">${post.date} · ${escape(post.location)}</p><h2><a href="${post.href}">${escape(post.title)}</a></h2><p class="summary">${escape(post.description)}</p></article>`).join('')}</div>` : '<p class="empty">还没有旅行日记。我先把这个位置留着。</p>'}</section>`));
  await save('about/index.html',layout(settings,'关于我','about',`${intro('Hello','关于我',settings.intro)}<section class="section prose">${markdown(settings.about)}</section>`));
  for (const post of all) await save(decodeURIComponent(post.href.slice(1)),layout(settings,post.title,post.travel ? 'travel' : 'articles',`<article class="article"><a class="back-link" href="${post.travel ? '/travel/' : '/articles/'}">← ${post.travel ? '旅行日记' : '文章列表'}</a><header class="article-header"><p class="meta"><time datetime="${post.date}">${post.date}</time> · ${escape(post.category)}${post.location ? ` · ${escape(post.location)}` : ''}</p><h1>${escape(post.title)}</h1>${post.description ? `<p class="summary">${escape(post.description)}</p>` : ''}</header>${safeImage(post.cover) ? `<img class="article-cover" src="${escape(safeImage(post.cover))}" alt="${escape(post.title)}">` : ''}<div class="prose">${markdown(post.body)}</div></article>`,post.description));
  await save('404.html',layout(settings,'页面不存在','',`${intro('404','我没找到这一页。','可能是地址有误，也可能是我把文章挪了个位置。')}<section class="section"><a href="/">返回首页 →</a></section>`));
  for (const dir of ['assets','admin','shortwave']) await cp(path.join(root,dir),path.join(out,dir),{recursive:true});
  for (const file of ['blog.css','theme.js','coffeee.js','home.js','home.css']) await cp(path.join(root,'public',file),path.join(out,file));
  await cp(path.join(root,'CNAME'),path.join(out,'CNAME'));
  await writeFile(path.join(out,'.nojekyll'),'');
  console.log(`Built ${articles.length} articles and ${travel.length} travel entries → ${out}`);
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await build();
