import {PUBLIC_ORIGIN} from '../worker/seo.js';

const text=value=>value.replaceAll('&amp;','&').replaceAll('&#39;',"'").replaceAll('&quot;','"');
const attr=value=>value.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;');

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
 const page={name,url,description,inLanguage:'en',hasPart:sections};
 const schema={'@context':'https://schema.org','@graph':[
  {'@type':'TechArticle','@id':url+'#article',headline:name,description,url,inLanguage:'en',
   mainEntityOfPage:{'@id':url+'#page'},articleSection:sections.map(s=>s.name),
   hasPart:sections.filter(section=>section.url),
   mentions:{'@id':PUBLIC_ORIGIN+'/#software','@type':'SoftwareApplication',name:'SafePrice',url:PUBLIC_ORIGIN+'/'},
   publisher:{'@type':'Organization','@id':PUBLIC_ORIGIN+'/#organization',name:'SafePrice',url:PUBLIC_ORIGIN+'/'},
   isPartOf:{'@type':'WebSite','@id':PUBLIC_ORIGIN+'/#website',name:'SafePrice',url:PUBLIC_ORIGIN+'/'}},
  {'@type':'BreadcrumbList','@id':url+'#breadcrumbs',itemListElement:[
   {'@type':'ListItem',position:1,name:'Home',item:PUBLIC_ORIGIN+'/'},
   {'@type':'ListItem',position:2,name,item:url}
  ]},
  {'@type':'WebPage','@id':url+'#page',name,description,url,inLanguage:'en',
   breadcrumb:{'@id':url+'#breadcrumbs'},isPartOf:{'@id':PUBLIC_ORIGIN+'/#website'},
   mainEntity:{'@id':url+'#article'}}
 ]};
 const tags=[
  '<meta name="twitter:title" content="'+attr(text(title))+'">',
  '<meta name="twitter:description" content="'+attr(description)+'">',
  '<meta property="og:site_name" content="SafePrice">',
  '<script type="application/ld+json">'+JSON.stringify(schema).replaceAll('<','\\u003c')+'</script>'
 ];
 return {page,html:html.replace('</head>',()=>tags.join('\n')+'</head>')};
}
