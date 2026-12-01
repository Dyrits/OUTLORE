# go(title) opens a quest from the pinned sidebar; its pane then shows the Missives tab.
def go(title):
    pg.wait_for_timeout(800)
    vis(pg, title, exact=True).click(); pg.wait_for_timeout(1200)
    if pg.get_by_text('Missives', exact=True).locator('visible=true').count() > 0: vis(pg, 'Missives').click(); pg.wait_for_timeout(900)
