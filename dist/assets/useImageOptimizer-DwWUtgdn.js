import{c as l}from"./index-CAmhqtZK.js";/**
 * @license @tabler/icons-vue v3.44.0 - MIT
 *
 * This source code is licensed under the MIT license.
 * See the LICENSE file in the root directory of this source tree.
 */var U=l("outline","door","Door",[["path",{d:"M14 12v.01",key:"svg-0"}],["path",{d:"M3 21h18",key:"svg-1"}],["path",{d:"M6 21v-16a2 2 0 0 1 2 -2h8a2 2 0 0 1 2 2v16",key:"svg-2"}]]);async function x(c,d){const{maxWidth:s,maxHeight:m,quality:h=.85}=d;return new Promise((w,r)=>{const a=new Image,i=URL.createObjectURL(c);a.onload=()=>{URL.revokeObjectURL(i);let{width:e,height:t}=a;if(e>s||t>m){const o=Math.min(s/e,m/t);e=Math.round(e*o),t=Math.round(t*o)}const n=document.createElement("canvas");n.width=e,n.height=t;const g=n.getContext("2d");if(!g){r(new Error("Canvas no disponible"));return}g.drawImage(a,0,0,e,t);const v=c.name.replace(/\.[^.]+$/,"");n.toBlob(o=>{if(!o){r(new Error("Error generando imagen optimizada"));return}const p=o.type==="image/webp",u=p?"webp":"jpg",b=p?"image/webp":"image/jpeg";w(new File([o],`${v}.${u}`,{type:b}))},"image/webp",h)},a.onerror=()=>{URL.revokeObjectURL(i),r(new Error("No se pudo cargar la imagen"))},a.src=i})}export{U as I,x as o};
