import pdfMake from "npm:pdfmake@0.3.15/build/pdfmake.js";
import fonts from "npm:pdfmake@0.3.15/build/vfs_fonts.js";
import {parseDocument,DomUtils} from "npm:htmlparser2@10.0.0";
import {Element,type ChildNode} from "npm:domhandler@5.0.3";
import logo from "./document-logo.json" with {type:"json"};

pdfMake.addVirtualFileSystem(fonts);
const ink="#102c48", rule="#d7e2ec", pearl="#eff4f8";
const text=(n:ChildNode)=>DomUtils.textContent(n).trim();
const elements=(n:Element)=>n.children.filter((c):c is Element=>c instanceof Element);
function inline(n:ChildNode):any {
 if(!(n instanceof Element))return DomUtils.textContent(n).replace(/\s+/g," ");
 if(n.name==="br")return "\n";
 return {text:n.children.map(inline),bold:["b","strong"].includes(n.name),...(n.name==="a"?{link:n.attribs.href,color:"#0a497b"}:{})};
}
function block(n:Element):any {
 const children=n.children.map(inline);
 if(n.name==="h1")return {text:text(n),fontSize:24,bold:true,margin:[0,0,0,13]};
 if(n.name==="h2")return {text:text(n),fontSize:13,bold:true,margin:[0,9,0,3],...(text(n)==="Maintenance and missed payments"?{pageBreak:"before"}:{})};
 if(n.name==="section")return {stack:elements(n).map(block),unbreakable:true};
 if(n.name==="svg"){
   const paths=elements(n).filter(p=>p.name==="polyline").map(p=>({type:"polyline",lineWidth:1.1,lineColor:ink,
     points:p.attribs.points.split(/\s+/).map(pair=>{const [x,y]=pair.split(",").map(Number);return {x:x*.42,y:y*.42};})}));
   return {canvas:paths,margin:[0,0,0,3]};
 }
 if(n.name==="table"){
   const rows=DomUtils.findAll(e=>e.name==="tr",n.children).map(r=>elements(r).map((c,i)=>({text:c.children.map(inline),bold:c.name==="th",alignment:i===1?"right":"left",margin:[3,3,3,3]})));
   return {table:{widths:rows[0].length===3?["*","auto","auto"]:["*","auto"],body:rows,dontBreakRows:true},layout:{vLineWidth:()=>0,hLineWidth:()=>0.55,hLineColor:()=>rule,fillColor:(i:number)=>i===0?pearl:null},margin:[0,2,0,7]};
 }
 if(n.attribs.class==="meta")return {table:{widths:["*"],body:[[{text:children,fillColor:pearl,margin:[9,6,9,6]}]]},layout:"noBorders",margin:[0,0,0,7]};
 if(n.attribs.class==="signature")return {text:children,italics:true,fontSize:18,margin:[0,4,0,3]};
 return {text:children,margin:[0,0,0,5]};
}
export async function pdfAttachment(name:string,html:string){
 const main=DomUtils.findOne(e=>e.name==="main",parseDocument(html).children);
 if(!main)throw new Error("Missing stored document");
 const doc={pageSize:"LETTER",pageMargins:[44,80,44,46],defaultStyle:{font:"Roboto",fontSize:10,lineHeight:1.16,color:ink},
   info:{title:name,author:"REIMAGE BUSINESS SOLUTIONS LLC"},
   header:()=>({margin:[44,23,44,0],stack:[{columns:[{image:logo,fit:[34,34],width:46},{text:"REIMAGE BUSINESS SOLUTIONS LLC",bold:true,fontSize:10,color:ink,margin:[0,10,0,0]}]},{canvas:[{type:"line",x1:0,y1:7,x2:524,y2:7,lineWidth:1.5,lineColor:ink}]}]}),
   footer:(page:number,total:number)=>({margin:[44,12,44,0],columns:[{text:"RE IMAGE Business Solutions",fontSize:8,color:"#527084"},{text:page+" / "+total,fontSize:8,color:"#527084",alignment:"right"}]}),
   content:elements(main).filter(n=>n.name!=="header").map(block)};
 return {name:name+".pdf",content:await pdfMake.createPdf(doc).getBase64()};
}
