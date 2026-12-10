
import json, subprocess, sys
from playwright.sync_api import sync_playwright
URL = sys.argv[1]
info = json.loads(subprocess.check_output(['node','--experimental-strip-types','scripts/sol.ts','4','kolam:2026-12-10'],cwd='/workspace/kolam-logic',stderr=subprocess.DEVNULL))
n, sol = info['n'], info['sol']
with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={'width':390,'height':844}, device_scale_factor=2)
    pg = ctx.new_page()
    pg.clock.install()
    errs=[]
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(URL); pg.wait_for_timeout(500)
    if pg.locator("text=Let's draw").count(): pg.click("text=Let's draw")
    print('initial timer:', pg.locator('.timer').inner_text())
    box = pg.locator('svg.board').bounding_box()
    def pt(i):
        r,c = divmod(i,n)
        return (box['x']+(c+.5)*box['width']/n, box['y']+(r+.5)*box['height']/n)
    # wait 5s before first move: timer must not move
    pg.clock.run_for(5000)
    print('after 5s idle:', pg.locator('.timer').inner_text())
    x,y = pt(sol[0]); pg.mouse.move(x,y); pg.mouse.down()
    x,y = pt(sol[1]); pg.mouse.move(x,y,steps=4)
    pg.clock.run_for(3000)
    print('after first moves +3s:', pg.locator('.timer').inner_text())
    # advance to last 10s
    pg.clock.run_for(108000)
    print('late:', pg.locator('.timer').inner_text(), 'urgent class:', pg.locator('.timer.urgent').count())
    pg.screenshot(path='/workspace/kolam-logic/shots/urgent.png')
    pg.clock.run_for(12000)
    pg.mouse.up()
    print('timesup visible:', pg.locator("text=Time's up").count(), 'timer:', pg.locator('.timer').inner_text())
    pg.screenshot(path='/workspace/kolam-logic/shots/timesup.png')
    pg.click("text=See the board"); pg.wait_for_timeout(300)
    print('overlay after see board:', pg.locator('.timesup').count(), 'retry buttons:', pg.locator("text=Retry").count())
    pg.screenshot(path='/workspace/kolam-logic/shots/peek.png')
    pg.click("text=Retry"); pg.wait_for_timeout(300)
    print('after retry timer:', pg.locator('.timer').inner_text(), 'progress:', pg.locator('.progress').inner_text(), 'overlay:', pg.locator('.timesup').count())
    # solve
    x,y = pt(sol[0]); pg.mouse.move(x,y); pg.mouse.down()
    for c in sol[1:]:
        x,y = pt(c); pg.mouse.move(x,y,steps=3)
    pg.mouse.up(); pg.wait_for_timeout(4000)
    print('win:', pg.locator('text=Kolam complete').count(), '|', pg.locator('.result').inner_text())
    pg.screenshot(path='/workspace/kolam-logic/shots/solved-timer.png', full_page=True)
    pg.evaluate("navigator.clipboard.writeText = async (t) => { window.__copied = t }")
    pg.click("text=Share"); pg.wait_for_timeout(300)
    print('share:', pg.evaluate("window.__copied"))
    print('errors:', errs)
    b.close()
