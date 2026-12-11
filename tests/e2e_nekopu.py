import re, subprocess, json
from playwright.sync_api import sync_playwright, expect
B="http://localhost:3100"; S="/tmp/t/shots/"; R="/tmp/t/nk-repo"
git=lambda *a: subprocess.run(["git","-C",R,*a],capture_output=True,text=True).stdout
with sync_playwright() as p:
    br=p.chromium.launch(executable_path="/usr/bin/google-chrome"); pg=br.new_page(viewport={"width":1400,"height":950})
    odpovedi=[]
    pg.on("dialog", lambda d: d.accept(odpovedi.pop(0) if odpovedi else ""))
    pg.goto(B+"/setup"); pg.fill("#token","tajny-kod-pro-setup-123"); pg.fill("#name","Mikuláš"); pg.fill("#email","mikulas@thowt.cz"); pg.fill("#heslo","admin-heslo-123"); pg.click("text=Založit správce"); pg.wait_for_url(B+"/admin")
    pg.goto(B+"/nekopu"); expect(pg.locator("a.card", has_text="Blog")).to_be_visible(); expect(pg.locator("a.card", has_text="Ceník")).to_be_visible()
    pg.screenshot(path=S+"n-web.png")
    pg.click("a.card:has-text('Blog')"); pg.wait_for_url(B+"/nekopu/blog")
    expect(pg.locator("table.listy tbody tr")).to_have_count(2)
    pg.screenshot(path=S+"n-blog.png", full_page=True)
    # nový článek – nejdřív chyba (chybí perex)
    pg.click("text=+ Nový článek"); pg.wait_for_url(B+"/nekopu/blog/novy")
    pg.fill("#titulek","Protlak pod dálnicí D1: jak to šlo")
    pg.click("text=Zveřejnit na web"); expect(pg.locator(".msg.err")).to_contain_text("Ke zveřejnění chybí")
    pg.fill("#perex","Krátký příběh jedné realizace pod dálnicí za plného provozu.")
    pg.set_input_files("input[type=file]","/tmp/t/foto.jpg")  # úvodní fotka (výchozí cíl = obrázek)
    expect(pg.locator(".uvodni-radek img")).to_be_visible(timeout=20000)
    pg.fill("#obrazek_alt","Vrtná souprava u dálnice")
    pg.fill("#telo","Úvodní odstavec s [odkazem](/rizene-protlaky/).")
    pg.click(".nastroje button:text('Nadpis')")
    odpovedi[:]=["Souprava v jámě","Startovací jáma u dálnice"]
    pg.locator(".nastroje button", has_text="Fotka").click(); pg.set_input_files("input[type=file]","/tmp/t/menu.png")
    expect(pg.locator(".nk-prose figure img")).to_be_visible(timeout=20000)
    expect(pg.locator(".nk h1")).to_have_text("Protlak pod dálnicí D1: jak to šlo")
    expect(pg.locator(".nk-prose figcaption")).to_have_text("Startovací jáma u dálnice")
    pg.screenshot(path=S+"n-clanek.png", full_page=True)
    pg.click("text=Zveřejnit na web"); pg.wait_for_url(re.compile(r".*/nekopu/blog/protlak-pod-dalnici-d1-jak-to-slo\?ulozeno=zverejneno"), timeout=20000)
    expect(pg.locator(".msg.ok").first).to_contain_text("zveřejněný")
    md=git("show","main:content/blog/protlak-pod-dalnici-d1-jak-to-slo.md"); assert "stav: zverejneno" in md and "## Nadpis" in md and "![Souprava v jámě](/assets/blog/" in md, md
    # galerie: vybrat úvodní fotku z existujících
    pg.click("text=Vybrat z fotek"); expect(pg.locator(".galerie-mrizka button").first).to_be_visible(); n=pg.locator(".galerie-mrizka button").count(); assert n>=8, n
    pg.locator(".galerie-mrizka button[title='tym-03.jpg']").click()
    pg.fill("#perex","Upravený perex."); pg.click("text=Stáhnout z webu (koncept)"); expect(pg.locator(".clanek-form .msg.ok")).to_contain_text("Koncept", timeout=20000)
    expect(pg.locator("text=Článek je zveřejněný")).to_have_count(0); expect(pg.locator(".hlavicka .tag")).to_have_text("Koncept")
    md=git("show","main:content/blog/protlak-pod-dalnici-d1-jak-to-slo.md"); assert "stav: koncept" in md and "obrazek: /assets/tym-03.jpg" in md and "upravil: Mikuláš" in md, md
    pg.goto(B+"/nekopu/blog"); expect(pg.locator("tr", has_text="Protlak pod dálnicí").locator(".tag")).to_have_text("Koncept")
    # ceník
    pg.goto(B+"/nekopu/cenik"); expect(pg.locator(".cenik-tab")).to_have_count(4)
    pg.screenshot(path=S+"n-cenik.png", full_page=True)
    prvni=pg.locator(".cenik-tab").first
    prvni.locator("tbody tr").first.locator("td input").nth(2).fill("1 250")
    expect(prvni.locator(".tag.plan")).to_have_text("na webu „od 1 250 Kč/m“")
    pg.locator(".cenik-tab").nth(1).locator("label:text('Minimální cena zakázky (Kč)') + input").fill("55000")
    pg.locator(".cenik-tab").nth(3).locator("tbody tr").nth(1).locator("button.odebrat").click()
    pg.click("text=Uložit ceník na web"); expect(pg.locator(".msg.ok")).to_contain_text("Ceník je uložený", timeout=20000)
    c=json.loads(git("show","main:content/cenik.json")); assert c["tabulky"][0]["radky"][0]["ceny"][2]==1250 and c["tabulky"][1]["minimum"]==55000 and len(c["tabulky"][3]["radky"])==1, c
    # špatná cena
    prvni.locator("tbody tr").first.locator("td input").first.fill("abc"); pg.click("text=Uložit ceník na web"); expect(pg.locator(".msg.err")).to_contain_text("číslicemi")
    # smazat článek
    pg.goto(B+"/nekopu/blog")
    pg.locator("tr", has_text="Protlak pod dálnicí").locator("text=Smazat").click()
    expect(pg.locator("table.listy tbody tr")).to_have_count(2, timeout=20000)
    assert "protlak-pod-dalnici" not in git("ls-tree","-r","--name-only","main","content/blog")
    pg.goto(B+"/nekopu"); expect(pg.locator("text=Smazaný článek: Protlak pod dálnicí D1")).to_be_visible()
    br.close()
print("NEKOPU EDITOR OK")
