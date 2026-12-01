exec(open("/tmp/outlore-demo/scripts/vis.py").read())
exec(open("/tmp/outlore-demo/scripts/nav.py").read())
def bottom(): pg.mouse.move(700, 420); pg.mouse.wheel(0, 4000); pg.wait_for_timeout(300); pg.mouse.move(1275, 795); pg.wait_for_timeout(200)
def box(): return pg.locator("[role=textbox][contenteditable=true]").locator("visible=true").last
def tab(name): vis(pg, name).click(); pg.wait_for_timeout(900)
def pin():
    if pg.get_by_label('Unpin the sidebar (⌘B)').count() == 0: pg.get_by_label('Pin the sidebar (⌘B)').first.click(); pg.wait_for_timeout(900)
def fresh(): pg.reload(); vis(pg, 'Studio', exact=False).wait_for(timeout=20000); pg.wait_for_timeout(2500); pin()
