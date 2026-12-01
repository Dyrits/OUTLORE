box().click(); pg.wait_for_timeout(300)
typed('Ship the checkout fix and tell me what is left for 2.4.'); pg.wait_for_timeout(400)
pg.keyboard.press('Enter'); pg.wait_for_timeout(5500)
vis(pg, 'Resting · continue this quest', exact=False).click(); pg.wait_for_timeout(4000)
