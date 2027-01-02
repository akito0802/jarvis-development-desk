import { chromium, webkit } from '@playwright/test';
const url='https://akito0802.github.io/jarvis-development-desk/';
for(const engine of [chromium,webkit]){
 const browser=await engine.launch();
 try{
  const page=await browser.newPage({viewport:{width:390,height:844}});
  const errors=[];page.on('pageerror',e=>errors.push(e.name)); 
  const response=await page.goto(url,{waitUntil:'domcontentloaded',timeout:30000});
  if(!response?.ok())throw Error('Public root HTTP failure: '+response?.status());
  await page.locator('#main-content h1').filter({hasText:'開発司令室'}).waitFor({state:'visible',timeout:30000});
  await page.locator('.startup').waitFor({state:'hidden',timeout:30000});
  if(await page.locator('#jdd-boot-fallback').count())throw Error('Static fallback remained after load');
  if(await page.locator('main [role="alert"]').count())throw Error('Application reported startup error');
  await page.getByRole('button',{name:'管理室メニュー',exact:true}).click();
  if(await page.locator('#workspace-navigation button').count()!==16)throw Error('Workspace navigation missing');
  await page.locator('#workspace-navigation').getByRole('button',{name:'公式仕様',exact:true}).click();
  await page.locator('#main-content h1').waitFor({state:'visible'});
  if(await page.locator('#main-content').getAttribute('data-room')!=='specs')throw Error('Workspace route failed');
  if(errors.length)throw Error('Public page JavaScript exception: '+errors.join(','));
  console.log(engine.name()+': public workspace rendered and navigation passed');
 }finally{await browser.close()}
}
