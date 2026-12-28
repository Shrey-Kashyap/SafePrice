import {PUBLIC_ORIGIN} from '../worker/seo.js';

const guideKeywords={
 '/guides/shopify-csv-tutorial.html':[
  'Shopify CSV import tutorial',
  'supplier Excel to Shopify CSV',
  'Shopify variant mapping',
  'test product import',
  'verify Shopify price changes',
  'Shopify product export CSV',
  'map supplier item codes',
  'Shopify import preview',
  'review blocked variants',
  'fresh catalogue check'
 ],
 '/guides/shopify-price-update.html':[
  'bulk update Shopify prices',
  'Shopify price-only CSV',
  'Shopify CSV overwrite rules',
  'blank CSV columns',
  'reverse a price discount',
  'Shopify decimal price error',
  'change variant prices by CSV',
  'preserve Shopify product images',
  'supplier selling price update',
  'price drop percentage'
 ],
 '/guides/shopify-cost-per-item.html':[
  'Shopify cost per item',
  'case pack unit cost calculator',
  'gross margin calculator',
  'margin versus markup',
  'target margin selling price',
  'cost per unit from carton price',
  'wholesale cost per SKU',
  'profit per unit',
  'bulk cost update',
  'supplier cost increase'
 ],
 '/guides/supplier-sku-matching.html':[
  'match supplier SKUs in Excel',
  'Shopify variant SKU lookup',
  'duplicate SKU check',
  'preserve leading zeros',
  'supplier price list reconciliation',
  'Excel EXACT formula',
  'SKU match count',
  'missing supplier SKU',
  'duplicate Excel lookup',
  'saved supplier column mapping'
 ],
 '/guides/stale-export-rollback.html':[
  'Shopify price rollback CSV',
  'undo Shopify price import',
  'stale product export',
  'partial import recovery',
  'compare recovery manifest',
  'Shopify recovery JSON',
  'restore previous variant prices',
  'post-import conflict check',
  'fresh catalogue comparison',
  'recover Shopify product prices'
 ],
};

const text=value=>value.replaceAll('&amp;','&').replaceAll('&#39;',"'").replaceAll('&quot;','"');
const attr=value=>value.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;');
const plain=value=>text(value.replace(/<[^>]+>/g,'').replace(/\s+/g,' ').trim());

// These are the fixed templates in public/guides. Fail the build on missing evidence.
function guideContext(html,article,url){
 const trail=html.match(/<nav aria-label="Breadcrumb">([\s\S]*?)<\/nav>/)?.[1]||'';
 const topic=trail.match(/<span aria-current="page">([^<]+)<\/span>/)?.[1];
 const answer=article.match(/<p class="guide-answer">([\s\S]*?)<\/p>/)?.[1];
 const citation=[...new Set(Array.from(article.matchAll(/<a href="(https:\/\/help\.shopify\.com\/[^"]+)"/g),m=>text(m[1])))];
 if(!topic||!answer||!citation.length||!article.includes('<p class="muted">By SafePrice</p>')){
  throw Error('Missing guide topic, answer, sources or byline for '+url);
 }
 const crumbs=Array.from(trail.matchAll(/<a href="(\/[^"]*)">([^<]+)<\/a>/g),m=>({
  name:text(m[2]),item:PUBLIC_ORIGIN+m[1]
 }));
 crumbs.push({name:text(topic),item:url});
 return {abstract:plain(answer),citation,topic:text(topic),
  items:crumbs.map((crumb,i)=>({'@type':'ListItem',position:i+1,...crumb}))};
}

// Use the visible source headings for both the homepage directory and each article.
export function describeGuide(path,html){
 const url=PUBLIC_ORIGIN+path;
 const title=html.match(/<title>([^<]+)<\/title>/)?.[1];
 const heading=html.match(/<h1>([^<]+)<\/h1>/)?.[1];
 const summary=html.match(/<meta name="description" content="([^"]+)"/)?.[1];
 const article=html.match(/<article\b[^>]*>([\s\S]*?)<\/article>/)?.[1];
 if(!title||!heading||!summary||!article||!html.includes('rel="canonical" href="'+url+'"')){
  throw Error('Incomplete guide metadata for '+path);
 }
 const sections=Array.from(article.matchAll(/<h2(?: id="([^"]+)")?>([^<]+)<\/h2>/g),m=>({
  '@type':'WebPageElement',name:text(m[2]),...(m[1]?{url:url+'#'+m[1]}:{})
 }));
 if(!sections.length)throw Error('Missing tutorial sections for '+path);
 const name=text(heading),description=text(summary);
 const {abstract,citation,topic,items}=guideContext(html,article,url);
 const keywords=guideKeywords[path]??[topic];
 const page={name,url,description,inLanguage:'en',hasPart:sections};
 const schema={'@context':'https://schema.org','@graph':[
  {'@type':'TechArticle','@id':url+'#article',headline:name,description,url,inLanguage:'en',
   abstract,citation,keywords,about:{'@type':'Thing',name:topic},
   author:{'@id':PUBLIC_ORIGIN+'/#organization'},
   audience:{'@type':'BusinessAudience',audienceType:'Shopify merchants and catalog managers'},
   mainEntityOfPage:{'@id':url+'#page'},articleSection:sections.map(s=>s.name),
   hasPart:sections.filter(section=>section.url),
   mentions:{'@id':PUBLIC_ORIGIN+'/#software','@type':'SoftwareApplication',name:'SafePrice',url:PUBLIC_ORIGIN+'/'},
   publisher:{'@type':'Organization','@id':PUBLIC_ORIGIN+'/#organization',name:'SafePrice',url:PUBLIC_ORIGIN+'/',logo:PUBLIC_ORIGIN+'/safeprice-logo.png'},
   isPartOf:{'@type':'WebSite','@id':PUBLIC_ORIGIN+'/#website',name:'SafePrice',url:PUBLIC_ORIGIN+'/'}},
  {'@type':'BreadcrumbList','@id':url+'#breadcrumbs',itemListElement:items},
  {'@type':'WebPage','@id':url+'#page',name,description,url,inLanguage:'en',
   breadcrumb:{'@id':url+'#breadcrumbs'},isPartOf:{'@id':PUBLIC_ORIGIN+'/#website'},
   mainEntity:{'@id':url+'#article'}}
 ]};
 const tags=[
  '<meta name="author" content="SafePrice">',
  '<meta name="keywords" content="'+attr(keywords.join(', '))+'">',
  '<meta property="article:section" content="'+attr(topic)+'">',
  '<meta name="twitter:title" content="'+attr(text(title))+'">',
  '<meta name="twitter:description" content="'+attr(description)+'">',
  '<meta property="og:site_name" content="SafePrice">',
  '<script type="application/ld+json">'+JSON.stringify(schema).replaceAll('<','\\u003c')+'</script>'
 ];
 return {page,html:html.replace('</head>',()=>tags.join('\n')+'</head>')};
}
