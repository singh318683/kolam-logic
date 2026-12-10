import json, subprocess, sys, time
from playwright.sync_api import sync_playwright
URL = sys.argv[1]
wd = int(sys.argv[2]); seed = sys.argv[3]
info = json.loads(subprocess.check_output(['node','--experimental-strip-types','scripts/sol.ts',str(wd),seed],cwd='/workspace/kolam-logic',stderr=subprocess.DEVNULL))
n, sol = info['n'], info['sol']
with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={'width':390,'height':844}, device_scale_factor=2, has_touch=False)
    pg = ctx.new_page()
    errs=[]
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('console', lambda m: errs.append(m.text) if m.type=='error' else None)
    pg.goto(URL); pg.wait_for_timeout(800)
    pg.screenshot(path=f'/workspace/kolam-logic/shots/help.png')
    pg.click('text=Let\'s draw')
    if len(sys.argv)>4:
        pg.click(sys.argv[4]); pg.wait_for_timeout(300)
    pg.screenshot(path=f'/workspace/kolam-logic/shots/start-{wd}.png')
    box = pg.locator('svg.board').bounding_box()
    def pt(i):
        r,c = divmod(i,n)
        return (box['x']+(c+.5)*box['width']/n, box['y']+(r+.5)*box['height']/n)
    x,y = pt(sol[0]); pg.mouse.move(x,y); pg.mouse.down()
    half = len(sol)//2
    for i,c in enumerate(sol[1:],1):
        x,y = pt(c); pg.mouse.move(x,y,steps=4)
        if i==half: pg.screenshot(path=f'/workspace/kolam-logic/shots/mid-{wd}.png')
    pg.mouse.up(); pg.wait_for_timeout(3800)
    pg.screenshot(path=f'/workspace/kolam-logic/shots/solved-{wd}.png', full_page=True)
    print('win visible:', pg.locator('text=Kolam complete').count(), 'errors:', errs)
    print(pg.evaluate("JSON.stringify(Object.fromEntries(Object.entries(localStorage)))")[:300])
    b.close()
