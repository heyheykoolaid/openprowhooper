import asyncio,json,pathlib,sys
from playwright.async_api import async_playwright
async def main():
 async with async_playwright() as pw:
  b=await pw.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  for mid,view in [('tcwarehouse',[[-3,3.4,-15.5],[5,1.8,-32]]),('tcreal',[[6.6,3.2,-1.3],[-9.9,1.4,-18.5]])]:
   pg=await b.new_page(viewport={'width':640,'height':360})
   async def route(r):
    await (r.continue_() if r.request.url.startswith(('file:', 'data:', 'blob:')) else r.abort())
   await pg.route('**/*',route)
   errors=[]
   pg.on('pageerror',lambda e:errors.append(str(e)))
   pg.on('console',lambda m:errors.append(m.text[:450]) if 'Shader Error' in m.text else None)
   await pg.add_init_script("localStorage.setItem('pw.map',JSON.stringify('"+mid+"')); localStorage.setItem('pw.pilotName',JSON.stringify('thumbs')); localStorage.setItem('pw.screenFx','false');window.__pwView="+json.dumps(dict(p=view[0],l=view[1]))+";")
   await pg.goto(pathlib.Path('dist/standalone.html').resolve().as_uri(),timeout=90000)
   await pg.evaluate('window.PW_MAPTHUMBS={}')
   await pg.wait_for_function("!!window.warehouseProbe",timeout=90000)
   for mode in ['off','few','full']:
    result=await pg.evaluate("""async mode=>{
       window.warehouseProbe(mode);
       const samples=[];
       for(let i=0;i<10;i++){await new Promise(requestAnimationFrame);if(i>=4)samples.push(window.warehouseProbe())}
       return samples[5].slice(0,4).concat(samples.map(x=>x[4]-samples[0][4]));
    }""",mode)
    print('METRIC',sys.argv[1],mid,mode,result,flush=True)
    assert result[0]==mid and result[1]>0
   print('ERRORS',errors,flush=True)
   assert not errors
   await pg.close()
  await b.close()
asyncio.run(main())
