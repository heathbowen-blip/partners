# partners

## studio-review-links.json

One place for each studio's Google "write a review" link, keyed by studio slug (the same slug as the `<slug>-trial` folder). Use it for the HighLevel custom value `google_review_url` and for any page that needs a review link.

Each link is `https://g.page/r/<code>/review`. The code is derived from the Google Maps listing ID on the studio's trial page, so it can be reproduced without opening Google Business Profile:

1. Take the Maps link on the trial page. It contains `!1s0x<hex>:0x<hex>`.
2. Take the hex after the second colon (the listing's CID), e.g. `a624b2ede10d4254`.
3. Write it as 8 bytes, little-endian (least significant byte first): `54 42 0d e1 ed b2 24 a6`.
4. Wrap it: byte `0x09`, the 8 CID bytes, then `0x10 0x08`.
5. Base64url-encode those 10 bytes (`+` becomes `-`, `/` becomes `_`) and strip the `=` padding. Result: `CVRCDeHtsiSmEAg`.
6. Link: `https://g.page/r/CVRCDeHtsiSmEAg/review`.

Check a new link by opening it once; it should land on that studio's review box.

**New studios:** when a studio's trial page is built, add its `slug: link` entry to `studio-review-links.json` in the same change.