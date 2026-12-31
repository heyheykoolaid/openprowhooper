const svg=(markup,v='0 0 100 100')=>'<svg viewBox="'+v+'" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">'+markup+'</svg>'
const paths={edit:'m4 16 12-12 4 4L8 20H4z M14 6l4 4',back:'M20 12H4m7-7-7 7 7 7',go:'M3 12h17m-6-6 6 6-6 6',close:'M5 5l14 14M5 19 19 5',check:'m3 12 6 6L21 5',user:'M8 7a4 4 0 1 0 8 0 4 4 0 1 0-8 0M4 21v-3a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v3',radio:'M9 8a5 5 0 0 0 0 8m6-8a5 5 0 0 1 0 8M5 4a10 10 0 0 0 0 16M19 4a10 10 0 0 1 0 16M11 12h2m-1 0v9',lock:'M5 10h14v11H5z M8 10V7a4 4 0 1 1 8 0v3',badge:'m5 4 7-2 7 2v8l-7 5-7-5zM8 15v7l4-3 4 3v-7',cup:'M6 3h12v6a6 6 0 0 1-12 0z M6 5H2q0 7 5 7M18 5h4q0 7-5 7M12 15v6m-5 0h10',lab:'M9 3h6m-5 0v7L3 20h18l-7-10V3M7 14h10',book:'M5 3h15v18H5zM3 7h4M3 12h4M3 17h4M10 8h6M10 12h4',pin:'M12 22Q4 13 4 9a8 8 0 0 1 16 0q0 4-8 13ZM9 9a3 3 0 1 0 6 0 3 3 0 1 0-6 0'}
const icon=n=>svg('<path d="'+paths[n]+'" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>','0 0 24 24')
const star=(x,y,r,c)=>'<polygon fill="'+c+'" points="'+Array.from({length:10},(_,i)=>{let a=i*Math.PI/5,t=i%2?r*.46:r;return [x+Math.sin(a)*t,y-Math.cos(a)*t].join(',')}).join(' ')+'"/>'
const wings='<path d="M47 46 1 30l5 12 27 9-24-4 6 9 20 4-15 1 8 7 19-3zm6 0 46-16-5 12-27 9 24-4-6 9-20 4 15 1-8 7-19-3z" fill="currentColor" stroke="#121212" stroke-width="2"/>'
const goose=(visor='var(--a)')=>`<g stroke="#100f10" stroke-linejoin="round" stroke-linecap="round" stroke-width="5">
<path fill="#fff4d9" d="M133 209q35-35 25-75l-32-20 3-47q18-46 91-38l36-8-10 17 39-4-19 22 34 3-28 25q-16 42 11 72l-23-7 40 47-28-4 20 28-112 16z"/>
<path fill="#9b9691" stroke="none" d="m224 95 39-7-11 26 8 17-12-2 16 38-23-9 30 40-57-23 4 16-50-28 27-7 29-33z"/>
<path d="M133 119q0 53 55 53l-13-14q34 6 58-43" fill="#fff4d9"/>
<path d="m145 128 23-6 36-7q-8 27-48 26z" fill="#130f0c"/>
<path d="M142 112q-11 8-32 18-19 10-45 11-15 2-18 16 4 14 48 9 27-3 57-22l17-14z" fill="#ff9f2e"/>
<path d="m60 163 68-10 34-15q-17 33-68 39-20 0-34-14z" fill="#dd5626"/>
<path d="M58 162q57 1 99-24" fill="none" stroke-width="4"/>
<path d="M116 137q5-5 15-4l-11 6z" stroke="none"/>
<path d="m128 125-26-20q-6-6-3-18l6-20q3-7 13-7l84 11 69-7 1 28-66 12-16 25-22 1-15-11-11 7z" fill="#28282a"/>
<path d="M105 81q0-15 9-14l85 12q7 2 4 10l-13 28-17 4-17-12-15 9-31-17z" fill="${visor}"/>
<path d="m125 69 13 1-25 31-5-8zm21 4 8 1-30 34-5-3zM182 77l9 1-24 30-5-4z" fill="#fff" stroke="none" opacity=".72"/>
<path d="M204 76q26-56 87-68M258 85l52-45" fill="none" stroke-width="6"/>
<path d="m284 11 14-3m6 37 11-9" stroke-width="12"/>
<path d="M198 72q20-31 50-27M156 51l32 4M230 210l-12-11m25 4-11-13M69 149l22-4" fill="none" stroke-width="3"/>
<path d="M137 192q54-18 95-11l43 16-9 27-112 5z" fill="#ff512c"/>
<path d="M150 202q57-20 118 7M172 212l-8-15m24 12-6-15" fill="none"/>
<circle fill="#333335" cx="237" cy="95" r="29"/><circle fill="#131214" cx="237" cy="95" r="20"/>
<path fill="${visor}" stroke="none" d="m236 79 14 1-12 13 9 1-21 19 7-15h-8z"/>
</g>`
function quad(){
 const duct=(x,y,t)=>`<g transform="translate(${x} ${y})"><circle r="77" stroke="#111" stroke-width="25" fill="#232226"/><circle cy="-7" r="77" stroke="#fff2d8" fill="none" stroke-width="11"/><g transform="rotate(${t})" fill="var(--a)" stroke="#100f11" stroke-width="3">${[0,120,240].map(a=>'<path transform="rotate('+a+')" d="M-6 0Q-37-72-9-66Q20-65 6 0Z"/>').join('')}</g><circle r="14" fill="#ff5834" stroke="#111" stroke-width="6"/></g>`
 return `<g transform="translate(191 139) rotate(-14)"><g transform="scale(.92 .62)">${duct(-72,-64,20)}${duct(72,-64,70)}${duct(-72,64,90)}${duct(72,64,10)}</g><path d="M40-52l27-64" stroke="#111" stroke-width="6"/><path fill="#ff5934" stroke="#111" stroke-width="7" d="M-58-21-38-70 12-81 50-57 62-1 21 28-31 23Z"/><path fill="#ffb445" d="m-29-65 38-9 22 13-38 6Z"/><circle cx="-17" cy="-27" r="40" fill="#fff2d8" stroke="#111" stroke-width="6"/><circle cx="-19" cy="-27" r="30" fill="#111"/><circle cx="-19" cy="-27" r="21" fill="#353553"/><circle cx="-28" cy="-34" r="8" fill="#fff2d8"/><path d="M30-47 39-41m-7 6 10 7m-10 6 12 6" stroke="#111" stroke-width="4"/></g>`
}
const clappySrc=()=>ART.clappy?.src || (window.PW_ART||[]).find(a=>a.name==='clappy')?.src || ''
const clappyHero=()=>'<image class="clappy" href="'+clappySrc()+'" x="68" y="3" width="245" height="315" transform="rotate(9 190 118)"/>'
const heroArt=p=>svg(`<defs><pattern id="dots" width="7" height="7" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.6" fill="#171515"/></pattern></defs>
<g transform="translate(36 10) rotate(-7 170 130)">
<circle cx="191" cy="129" r="114" fill="var(--a)"/><circle cx="191" cy="129" r="111" fill="url(#dots)" opacity=".35"/>
<g fill="var(--a)"><path d="M114 43 23 57l108 2M94 76 2 100l109-9M97 180 9 206l126-9M256 215l131-9-128-13z"/></g>
<path d="m310 126 64-46-13 31 35-10-73 55 17-35zM71 88 13 45l17 37-30 5 64 30-15-29z" fill="#ff502f" stroke="#131211" stroke-width="4"/>
${star(71,26,11,'#fff3d6')}${star(326,181,14,'var(--a)')}${star(342,41,7,'#fff3d6')}
${p.art==='Clappy'?clappyHero():p.art==='Whoop'?quad():'<g transform="translate(3 17)">'+goose()+'</g>'}</g>`,'0 0 445 240')
const colors=['#ffcf65','#65e4f2','#ffae41','#d9f839','#fb6235','#dfc1ff','#56e7b4','#f8d480','#fd805a','#e7e2d5']
const symbols=()=>[`<image href="${clappySrc()}" x="27" y="18" width="46" height="58"/>`,`<g transform="translate(24 22) scale(2.15)" fill="none" stroke="currentColor" stroke-width="2.5"><path d="${paths.radio}"/><path d="m7 21 5-10 5 10" /></g>`,`<g transform="translate(24 21) scale(2.2)" stroke="#141214" stroke-width="1.6" fill="currentColor"><path d="${paths.cup}"/><path d="M8 19h8v3H8z" /></g>${star(50,38,8,'#161411')}`,`<path d="M42 23h16m-12 0v18l-16 26h40L54 41V23" stroke="currentColor" fill="none" stroke-width="5"/><path fill="currentColor" d="M35 63l8-12h14l8 12z"/>`,`<path fill="currentColor" d="m40 24 25 0-17 22h15L33 76l10-25H30z"/>`,`<path d="M24 49q26-34 52 0-26 35-52 0" fill="currentColor"/><circle fill="#131211" cx="50" cy="49" r="13"/>${star(50,49,10,'currentColor')}`,`<path d="M35 24c1 27 29 21 30 52M65 24C64 51 36 45 35 76M35 31h30M42 41h16M40 60h19M35 69h30" fill="none" stroke="currentColor" stroke-width="4"/>`,`<g transform="translate(7 17) scale(.23)">${goose('#ffbc48')}</g>`,`<path d="M38 23l6 9m18-9-6 9M27 45h46M26 60h48" stroke="currentColor" stroke-width="5"/><ellipse fill="currentColor" cx="50" cy="50" rx="15" ry="21"/><path d="M50 38v33" stroke="black" stroke-width="4"/>`,`<path d="M64 39a18 18 0 1 0 1 18M53 41l14 3 2-16" stroke="currentColor" fill="none" stroke-width="6"/>`]
function patch(i){
 return svg(`<g color="${colors[i]}" stroke-linejoin="round"><path d="M50 5 85 19 87 54 76 74 50 94 24 74 13 54 15 19Z" fill="#121316" stroke="currentColor" stroke-width="5"/><path d="M50 12 79 24 80 52 71 69 50 86 29 69 20 52 21 24Z" stroke="currentColor" stroke-dasharray="2.2 1.8" stroke-width="1.4" fill="none"/>${[0,2,4,7].includes(i)?wings:''}<circle cx="50" cy="48" r="27" fill="#161619"/>${symbols()[i]}${star(50,77,4,'currentColor')}${star(41,73,2.3,'currentColor')}${star(59,73,2.3,'currentColor')}</g>`)
}
