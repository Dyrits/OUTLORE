# Locator helpers for the demo scenes. Several panes can be on screen at once, so a text is looked up among the visible matches.
def vis(pg, text, exact=True, nth=0):
    return pg.get_by_text(text, exact=exact).locator('visible=true').nth(nth)
def right(pg, text, exact=True):
    # The rightmost visible match above the composer's footer: the companion editor sits right of the preset list and the footer chip.
    loc = pg.get_by_text(text, exact=exact).locator('visible=true')
    limit = pg.evaluate('innerHeight') * 0.9
    best, bx = None, -1
    for i in range(loc.count()):
        b = loc.nth(i).bounding_box()
        if b and b['y'] + b['height'] < limit and b['x'] > bx: best, bx = loc.nth(i), b['x']
    return best
