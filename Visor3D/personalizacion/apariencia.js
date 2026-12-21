/* PAU apariencia v0.2 | Componente de interfaz, aislado de la geometria */
(function(){
 'use strict';
 const myself=document.currentScript;
 if(!myself || !myself.src) return;
 const base=new URL('.',myself.src);
 const palettes={
   green:['#14543b','#237052','#e9c64b','#effaf1','#91c9ab','#0b1718','#132923','#18382c','#2d604c','#1a3b31','#225243','#e6f4eb','#b2c9bd'],
   blue:['#153a5b','#285f8e','#7ed3ec','#edf7fc','#89c7e6','#0b1626','#13283d','#1b3852','#2e5672','#193a57','#234c70','#ebf4ff','#b6cadd'],
   purple:['#382b57','#62478a','#d7b1ee','#fcf5ff','#b29cd6','#1b1427','#29203d','#392c52','#66508a','#43345e','#574579','#f6edff','#cfc0e2'],
   red:['#6c342c','#a35744','#f1bd76','#fff7ef','#d89e7a','#211615','#33211e','#432923','#7b4b3b','#543129','#6e4034','#fff0e4','#e4c4b8'],
   slate:['#233843','#395c66','#b3ddd0','#f2fbf8','#9bb9bb','#0d191e','#182b31','#203b40','#426168','#254149','#325660','#eaf7f5','#b4cfd0']
 };
 const css=document.createElement('link'); css.rel='stylesheet';css.href=new URL('apariencia.css',base).href;
 document.head.appendChild(css);
 function apply(){
   const settings=window.PAU_VISOR_CONFIG;
   if(!settings || typeof settings !== 'object')return;
   const theme=palettes[settings.theme]||palettes.green;
   const names=['primary','primary2','accent','ink','outline','bg','surface','surface2','border','button','hover','text','muted'];
   names.forEach((key,i)=>document.documentElement.style.setProperty('--paubrand-'+key,theme[i]));
   document.body.classList.toggle('paubrand-theme-ui',settings.fullTheme!==false);
   document.body.classList.toggle('paubrand-reduce-motion',settings.motion===true);
   const header=document.querySelector('header.portal-header,header.demo-head,header.brand');
   if(!header)return;
   header.classList.add('paubrand-enabled');
   // La familia de transformaciones usa una marca de texto, no un IMG.
   if(header.matches('header.brand') && !header.querySelector('.paubrand-logo')){
     const mark=header.querySelector('.mark');
     if(mark){const img=document.createElement('img');img.className='paubrand-logo';img.alt='Escudo del centro';img.src=new URL('assets/logo_defecto.svg',base).href;mark.replaceWith(img);}
   }
   const logo=header.querySelector('.portal-logo,.logo,.paubrand-logo');
   if(logo && settings.logo && typeof settings.logo==='string'){
     try {logo.src=new URL(settings.logo,base).href;} catch(e){}
   }
   if(header.matches('header.portal-header')){
     const strong=header.querySelector('.portal-brand strong');
     if(strong && settings.center)strong.textContent=settings.center;
   } else if(header.matches('header.brand')){
     const strong=header.querySelector('strong');
     if(strong && settings.center)strong.textContent=settings.center;
   }
   const title=header.querySelector('.paubrand-center');
   if(title)title.textContent=settings.center||'Banco PAU · Dibujo Técnico';
   if(header.matches('header.brand')){
     const small=header.querySelector('small');
     if(small && settings.subtitle)small.textContent=settings.subtitle;
   }else if(header.matches('header.portal-header')){
     const small=header.querySelector('.portal-brand small');
     if(small && settings.subtitle)small.textContent=settings.subtitle;
   }
   const subtitle=header.querySelector('.paubrand-subtitle');
   if(subtitle)subtitle.textContent=settings.subtitle||'Visores 3D';
   const originalBrand=header.querySelector('.portal-brand-text');
   if(originalBrand){
     let small=originalBrand.querySelector('.paubrand-added-center');
     if(!small){small=document.createElement('small');small.className='paubrand-added-center';originalBrand.appendChild(small)}
     small.textContent=settings.center||'';
   }
   if(!settings.publicSite && !header.querySelector('.paubrand-settings-link')){
     const link=document.createElement('a');link.className='paubrand-settings-link';
     link.href=new URL('ajustes.html',base).href;link.textContent='⚙ Ajustes';
     link.title='Abre ABRIR_AJUSTES_VISOR3D.cmd para poder guardar los cambios';
     header.appendChild(link);
   }
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',apply,{once:true});
 else apply();
})();
