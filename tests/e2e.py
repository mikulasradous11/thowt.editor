# Spuštění: viz README → Vývoj (mock GitHub na :4010, editor na :3100, SETUP_TOKEN=tajny-kod-pro-setup-123)
import re, sys
from playwright.sync_api import sync_playwright, expect
B="http://localhost:3100"
S="/tmp/t/shots/"
with sync_playwright() as p:
    br=p.chromium.launch(executable_path="/usr/bin/google-chrome")
    pg=br.new_page(viewport={"width":1200,"height":900})
    # 1 setup: wrong token
    pg.goto(B+"/setup")
    pg.fill("#token","spatne"); pg.fill("#name","Mikuláš"); pg.fill("#email","mikulas@thowt.cz"); pg.fill("#heslo","admin-heslo-123")
    pg.click("text=Založit správce"); expect(pg.locator(".msg.err")).to_contain_text("Nesprávný kód")
    expect(pg.locator("#email")).to_have_value("mikulas@thowt.cz"); pg.fill("#token","tajny-kod-pro-setup-123"); pg.fill("#heslo","admin-heslo-123")
    pg.click("text=Založit správce"); pg.wait_for_url(B+"/admin")
    # setup is now closed
    pg.goto(B+"/setup"); assert pg.url.endswith("/admin") or "/login" in pg.url or pg.url.endswith("/"), pg.url
    # 2 create user Jana
    pg.goto(B+"/admin")
    pg.fill("#n-name","Jana Nováková"); pg.fill("#n-email","Jana@Restaurace.cz"); pg.check("input[name=weby][value=via-ferrata]")
    pg.click("text=Založit uživatele")
    sec=pg.locator(".secret").first; expect(sec).to_be_visible(); tmp=sec.inner_text()
    print("dočasné heslo:", tmp)
    pg.screenshot(path=S+"1-admin.png", full_page=True)
    # duplicate
    pg.fill("#n-name","Jana 2"); pg.fill("#n-email","jana@restaurace.cz"); pg.check("input[name=weby][value=via-ferrata]")
    pg.click("text=Založit uživatele"); expect(pg.locator(".msg.err")).to_contain_text("už existuje")
    expect(pg.locator("#n-name")).to_have_value("Jana 2")
    br.close()

    # 3 Jana logs in on a phone
    br=p.chromium.launch(executable_path="/usr/bin/google-chrome")
    ctx=br.new_context(viewport={"width":390,"height":844}, device_scale_factor=2, is_mobile=True, has_touch=True)
    pg=ctx.new_page()
    pg.goto(B+"/via-ferrata/menu"); pg.wait_for_url(B+"/login")
    pg.fill("#email","jana@restaurace.cz"); pg.fill("#heslo","spatne-heslo"); pg.click("text=Přihlásit se")
    expect(pg.locator(".msg.err")).to_contain_text("Nesprávný")
    pg.fill("#heslo",tmp); pg.click("text=Přihlásit se")
    pg.wait_for_url(re.compile(r".*/ucet\?prvni=1"))
    pg.screenshot(path=S+"2-prvni-heslo.png", full_page=True)
    pg.goto(B+"/via-ferrata/menu"); assert "/ucet" in pg.url, "musí si nejdřív změnit heslo"
    pg.fill("#stare",tmp); pg.fill("#nove","jana-heslo-456"); pg.fill("#znovu","jana-heslo-456"); pg.click("text=Uložit heslo")
    pg.wait_for_url(B+"/via-ferrata")  # 1 web → rovnou na něj
    pg.click("text=Týdenní menu"); pg.wait_for_url(B+"/via-ferrata/menu")
    expect(pg.locator(".menu-layout img.menu-img").last).to_have_js_property("naturalWidth", 1080)
    pg.screenshot(path=S+"3-menu-mobil.png", full_page=True)
    # 4 upload phone photo 3:4
    pg.set_input_files("input[type=file]","/tmp/t/foto.jpg")
    expect(pg.locator("text=doplnili jsme bílé okraje")).to_be_visible()
    pg.screenshot(path=S+"4-nahled.png", full_page=True)
    pg.click("text=Zveřejnit na web")
    expect(pg.locator(".msg.ok")).to_contain_text("Menu je odeslané", timeout=20000)
    pg.screenshot(path=S+"5-odeslano.png", full_page=True)
    # 5 upload exact PNG
    pg.set_input_files("input[type=file]","/tmp/t/menu.png")
    expect(pg.locator("text=Zveřejnit na web")).to_be_visible()
    pg.click("text=Zveřejnit na web")
    expect(pg.locator(".msg.ok")).to_contain_text("Na webu bude", timeout=20000)
    expect(pg.locator("table tr")).to_have_count(2)
    # 6 no access to admin / other things
    pg.goto(B+"/admin"); assert not pg.url.endswith("/admin"), pg.url
    r=ctx.request.get(B+"/api/neexistuje/menu"); assert r.status==403, r.status
    r=ctx.request.get(B+"/api/via-ferrata/menu"); assert r.status==200 and r.headers["content-type"]=="image/png"
    pg.goto(B+"/via-ferrata"); pg.screenshot(path=S+"6-prehled.png", full_page=True)
    br.close()

    # 7 anonymous API
    br=p.chromium.launch(executable_path="/usr/bin/google-chrome")
    c=br.new_context(); r=c.request.get(B+"/api/via-ferrata/menu"); assert r.status==403
    br.close()
print("E2E OK")
